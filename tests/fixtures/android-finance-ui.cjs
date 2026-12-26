// Actual component entry points under local mock native surface, no external calls or transactions.
const assert=require('node:assert/strict');
const path=require('node:path');
const os=require('node:os');
const fs=require('node:fs');
const dependencies=process.env.CLIPI_UI_TEST_DEPS||'/tmp/clipi-host-ui-deps/node_modules';
const React=require(path.join(dependencies,'react'));
const {create,act}=require(path.join(dependencies,'react-test-renderer'));
const {build}=require(path.join(dependencies,'esbuild'));
global.IS_REACT_ACT_ENVIRONMENT=true;
const repo=process.cwd(),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'clipi-host-ui-'));
const reactPath=path.join(dependencies,'react','index.js');
const stub={
 'react-native':"export const View='View',StyleSheet={create:x=>x},Platform={OS:'android'},Linking={openURL:()=>{throw Error('external navigation disabled')}},Share={share:()=>{throw Error('external share disabled')}};",
 './ControlSurface':"export const Text='Text',Pressable='Pressable',TouchableOpacity='TouchableOpacity';",
 './ClipiTheme':"export const theme={};",
 './interface-language.mjs':"export const ui=x=>x,uiError=x=>x.message,interfaceLocale=()=> 'en',isRTL=()=>false;",
 './ClipiHub':"export function HubRows(){return null}",
 './OwnerPlayMarkets':"export default function OwnerPlayMarkets(){return null}",
 './storeBilling':"export async function storeBilling(input){globalThis.billingCalls.push(input);if(input.productIds)return Object.fromEntries(input.productIds.map(id=>[id,'JOD 0.710']));return 'JOD 0.710';}",
 'expo-crypto':"export const randomUUID=()=> 'mock-uuid'",
};
(async()=>{
 global.billingCalls=[];
 await build({entryPoints:[path.join(repo,'HostCenterReport.js'),path.join(repo,'DiamondShop.js')],outdir:tmp,format:'cjs',platform:'node',bundle:true,loader:{'.js':'jsx'},plugins:[{name:'fixture',setup(b){
 b.onResolve({filter:/^react$/},()=>({path:reactPath,external:true}));
 b.onResolve({filter:/.*/},args=>Object.hasOwn(stub,args.path)?{path:args.path,namespace:'stub'}:null);
 b.onLoad({filter:/.*/,namespace:'stub'},args=>({contents:stub[args.path],loader:'js'}));
 }}]});
 let v,shop;
 const serialized=component=>JSON.stringify(component.toJSON());
 const report={
  timeZone:'UTC',gifts:[{date:'2026-12-01',diamonds:1000}],eligibleFinance:{policyVersion:'android-2026-12-v2',collectionEnabled:true,verified:true,pointsPerUsd:1000,minWithdrawalPoints:10000,grossDiamonds:1000,earnedPoints:700,withdrawablePoints:null},
  welcome:{status:'firstMonth',month1:'2026-12',month2:'2027-01',first:{grossDiamonds:10000,audioSeconds:18000,audioDays:5,videoSeconds:7200,videoDays:2},second:{grossDiamonds:0,audioSeconds:0,audioDays:0,videoSeconds:0,videoDays:0}}
 };
 const Host=require(path.join(tmp,'HostCenterReport.js')).default;
 await act(async()=>{v=create(React.createElement(Host,{section:'gifts',request:async(op,body)=>{assert.equal(op,'hostCenterReport');assert.equal(body.policyVersion,'android-2026-12-v2');return report;}}));await new Promise(r=>setTimeout(r,20))});
 let output=serialized(v);assert(output.includes('700'));assert(output.includes('$0.70'));assert(output.includes('10,000'));assert(output.includes('25,000'));assert(output.includes('نقاط مؤكدة قابلة للسحب'));assert(output.includes('—'));
 await act(async()=>v.unmount());
 await act(async()=>{v=create(React.createElement(Host,{section:'gifts',request:async()=>({timeZone:'UTC',gifts:[{date:'2026-12-01',diamonds:9000}]})}));await new Promise(r=>setTimeout(r,20))});
 output=serialized(v);assert(!output.includes('9,000'));assert(output.includes('لم يتم بعد التحقق'));await act(async()=>v.unmount());
 const Shop=require(path.join(tmp,'DiamondShop.js')).default;
 const props={request:async()=>({}),externalAllowed:false,piAllowed:false,uid:'native-one',isCurrentUser:()=>true,endpoint:'https://not-contacted.invalid',balance:0};
 for(const version of [undefined,'1000-v2']){
  global.fetch=async()=>({json:async()=>({play:true,playCatalogVersion:version})});global.billingCalls=[];
  await act(async()=>{shop=create(React.createElement(Shop,props));await new Promise(r=>setTimeout(r,30))});
  await act(async()=>{await new Promise(r=>setTimeout(r,30))});
  assert(global.billingCalls[0]?.productIds.includes('clipi_diamonds_'+(version?1000:670)));
  assert(serialized(shop).includes('JOD 0.710'));
  assert(!global.billingCalls.some(c=>c.buy));
  await act(async()=>shop.unmount());
 }
 console.log('PASS actual HostCenterReport eligible/legacy views and DiamondShop legacy/v2 catalog through native fixture');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>fs.rmSync(tmp,{recursive:true,force:true}));
