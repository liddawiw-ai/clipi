import React from 'react';
import {createRoot} from 'react-dom/client';
import {AccountHub} from '../../ClipiHub';
import ProfileShorts from '../../ProfileShorts';
import {ShortVideoHome} from '../../ShortVideoHome';
import {accountLabels} from '../../AccountLabels';
import {configureInterface} from '../../interface-language.mjs';

const params=new URLSearchParams(location.search);
const locale=params.get('lang'),uid=params.get('role');
configureInterface('',locale,null,accountLabels);
const clip={id:'fixture',owner:'host',title:'حفظ',canDelete:uid==='host'};
const followsYou=params.has('mutual');
let following=false;
async function request(path,input){
  if(input.op==='shortFriend'){
    if(input.action!=='request'||!input.followOnRequest)throw Error('Expected add friend to follow');
    following=true;
  }
  if(['shortProfileSocial','shortFriend'].includes(input.op))
    return {following,followsYou,friendship:following&&followsYou?'friends':'none',followers:following?1:0,followingCount:1,friends:following?1:0};
  if(input.op==='shortFollow'){
    following=input.following;
    return {following,followsYou,friends:following&&followsYou};
  }
  switch(input.op){
    case 'shortProfileList':
      if(input.owner!=='host'||uid!=='user') throw Error('Expected a visitor viewing the host');
      return {clips:['one','two','three'].map(id=>({...clip,id,title:id})),canDelete:false,nextCursor:null};
    case 'shortList':
      window.catalogReads=(window.catalogReads||0)+1;
      if(params.has('reconnect')&&window.catalogReads===1)throw Error('Network unavailable');
      if(params.has('empty'))return {clips:[]};
      if(params.has('swipe'))return {clips:[clip,{...clip,id:'two',streamReady:true},{...clip,id:'three'}]};
      if(params.has('slow'))await new Promise(resolve=>{window.releaseCatalog=resolve});
      return {clips:[clip]};
    case 'shortLike': return {liked:input.liked,likes:Number(input.liked)};
    case 'shortState': return {owner:'host',authorName:'إغلاق',canDelete:clip.canDelete,social:true,commentCount:1,following,followsYou,friends:following&&followsYou};
    case 'shortComments': return {comments:[{id:'1',uid:'guest',name:'مشاركة',body:'حفظ',created:Date.now()}],social:true};
    default: throw Error('Unexpected test request: '+input.op);
  }
}
createRoot(document.getElementById('app')).render(
  params.has('account')?<AccountHub name="Creator" copy={accountLabels[locale]}
    socialProfile={{request,owner:'host',viewer:uid,viewerName:'Viewer',locale,blocked:[],onFollowChange:()=>{}}}/>:
  params.has('profile') ? <ProfileShorts authorUid="host" request={request} endpoint={location.origin}
    playerProps={{viewer:{uid},roomLabels:accountLabels[locale],gifts:[]}}/> : <ShortVideoHome initialId={params.has('empty')||params.has('slow')?undefined:'fixture'} viewer={{uid}} request={request} endpoint={location.origin} roomLabels={accountLabels[locale]}
    onReport={()=>{}} gifts={[]}/>
);
