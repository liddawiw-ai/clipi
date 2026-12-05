import {Buffer} from 'node:buffer';
import {WalletError} from './wallet-device.mjs';

const mailbox=/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i;
const subject='=?UTF-8?B?'+Buffer.from('Clipi Wallet · رمز تأكيد المحفظة').toString('base64')+'?=';
function mailUnavailable() {
  return new WalletError('unavailable','خدمة بريد المحفظة غير متاحة حالياً.');
}

export async function sendWalletCode(env,email,code) {
  const sender=env.CLIPI_WALLET_MAIL_FROM?.trim();
  const password=env.CLIPI_WALLET_MAIL_KEY?.replace(/\s/g,'');
  if(!sender||!/^[-.a-z0-9]+@gmail\.com$/i.test(sender)||!password||
     !mailbox.test(email)||!/^\d{8}$/.test(code))throw mailUnavailable();
  const {connect}=await import('cloudflare:sockets');
  const socket=connect({hostname:'smtp.gmail.com',port:465},{secureTransport:'on'});
  const reader=socket.readable.getReader(),writer=socket.writable.getWriter();
  const timer=setTimeout(()=>{void socket.close().catch(()=>{});},8000);
  const decoder=new TextDecoder(),encoder=new TextEncoder();
  let buffered='';
  async function expect(...codes) {
    while(buffered.length<=16_384) {
      const newline=buffered.indexOf('\r\n');
      if(newline>=0){
        const line=buffered.slice(0,newline);
        buffered=buffered.slice(newline+2);
        const match=/^(\d{3})([ -])/.exec(line);
        if(!match||!codes.includes(Number(match[1])))throw mailUnavailable();
        if(match[2]===' ')return;
        continue;
      }
      const {value,done}=await reader.read();
      if(done)break;
      buffered+=decoder.decode(value,{stream:true});
    }
    throw mailUnavailable();
  }
  async function write(line) {
    await writer.write(encoder.encode(line+'\r\n'));
  }
  try {
    await expect(220);
    await write('EHLO clipi');await expect(250);
    const credentials=Buffer.from('\0'+sender+'\0'+password).toString('base64');
    await write('AUTH PLAIN '+credentials);await expect(235);
    await write('MAIL FROM:<'+sender+'>');await expect(250);
    await write('RCPT TO:<'+email+'>');await expect(250,251);
    await write('DATA');await expect(354);
    const body=Buffer.from('رمز محفظة كليبي: '+code+'\nالرمز صالح لمدة 10 دقائق. لا تشاركه مع أي شخص.').toString('base64');
    await write([
      'From: Clipi Wallet <'+sender+'>','To: '+email,'Subject: '+subject,
      'MIME-Version: 1.0','Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64',
      '',...body.match(/.{1,76}/g),'.'
    ].join('\r\n'));
    await expect(250);
  } catch {
    throw mailUnavailable();
  } finally {
    clearTimeout(timer);
    await socket.close().catch(()=>{});
  }
}
