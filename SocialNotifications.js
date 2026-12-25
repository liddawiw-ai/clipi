import {useEffect,useRef,useState} from 'react';
import {AppState,Linking,Platform} from 'react-native';
import Constants from 'expo-constants';

const channel='clipi-social';
let notifications;
function getNotifications(){
  if(Platform.OS!=='android')return null;
  if(notifications!==undefined)return notifications;
  try{
    notifications=require('expo-notifications');
    notifications.setNotificationHandler({
      handleNotification:async()=>({
        shouldShowBanner:true,shouldShowList:true,shouldPlaySound:true,shouldSetBadge:false,
      }),
    });
  }catch{
    notifications=null;
  }
  return notifications;
}

export function useSocialNotifications({uid,locale,request,onOpen,onReceive}){
  const open=useRef(onOpen),receive=useRef(onReceive);
  receive.current=onReceive;
  const registration=useRef(null);
  const closing=useRef(false);
  const activate=useRef(null);
  const [status,setStatus]=useState('checking');
  const [registeredDevice,setRegisteredDevice]=useState(null);
  open.current=onOpen;

  useEffect(()=>{
    setRegisteredDevice(null);
    if(!uid)return;
    const api=getNotifications();
    const projectId=Constants.easConfig?.projectId??Constants.expoConfig?.extra?.eas?.projectId;
    if(!api||!projectId){setStatus('unavailable');return;}
    closing.current=false;
    setStatus('checking');
    let mounted=true;
    let busy=false;
    let pendingOptions=null;
    let asked=false;
    let refreshedAt=0;
    async function register({force=false,interactive=false,devicePushToken}={}){
      if(!mounted||closing.current)return;
      if(busy){
        if(force||interactive)pendingOptions={force:true,interactive:interactive||pendingOptions?.interactive,
          devicePushToken:devicePushToken??pendingOptions?.devicePushToken};
        return;
      }
      busy=true;
      try{
        await api.setNotificationChannelAsync(channel,{
          name:'Clipi',importance:api.AndroidImportance.HIGH,
          lockscreenVisibility:api.AndroidNotificationVisibility.SECRET,
        });
        let permission=await api.getPermissionsAsync();
        if(!permission.granted&&permission.canAskAgain&&mounted&&!closing.current&&
          (interactive||(!asked&&permission.status==='undetermined'))){
          asked=true;
          permission=await api.requestPermissionsAsync();
        }
        const configuredChannel=permission.granted?await api.getNotificationChannelAsync(channel):null;
        if(!mounted||closing.current)return;
        const channelDisabled=configuredChannel?.importance===api.AndroidImportance.NONE;
        if(!permission.granted||channelDisabled){
          setStatus('permission');setRegisteredDevice(null);
          const previous=registration.current;
          if(previous?.uid===uid){
            await request('/account-number',{op:'pushUnregister',token:previous.token});
            if(registration.current===previous)registration.current=null;
          }
          if(interactive&&(!permission.canAskAgain||channelDisabled))await Linking.openSettings();
          return;
        }
        if(!force&&registration.current?.uid===uid&&Date.now()-refreshedAt<15*60*1000)return;
        setStatus('checking');
        const {data:token}=await api.getExpoPushTokenAsync({projectId,...(devicePushToken?{devicePushToken}:{})});
        if(!mounted||closing.current)return;
        const previous=registration.current;
        await request('/account-number',{op:'pushRegister',token,locale});
        if(!mounted||closing.current)return;
        registration.current={uid,token};setRegisteredDevice({uid,token});
        refreshedAt=Date.now();
        setStatus('registered');
        if(previous?.uid===uid&&previous.token!==token)
          await request('/account-number',{op:'pushUnregister',token:previous.token}).catch(()=>{});
      }catch{
        if(mounted&&!closing.current)setStatus('failed');
      }finally{
        busy=false;
        if(pendingOptions){const options=pendingOptions;pendingOptions=null;void register(options);}
      }
    }
    activate.current=()=>register({force:true,interactive:true});
    let handled;
    function handle(response){
      const notification=response?.notification;
      const data=notification?.request.content.data;
      if(!mounted||closing.current||!data||data.recipient!==uid||handled===notification.request.identifier)return;
      handled=notification.request.identifier;
      open.current(data);
      void api.clearLastNotificationResponseAsync().catch(()=>{});
    }
    const tapped=api.addNotificationResponseReceivedListener(handle);
    const arrivals=api.addNotificationReceivedListener(event=>{if(mounted&&!closing.current&&event?.request?.content?.data?.recipient===uid&&event.request.content.data.kind!=='piRelay')receive.current?.();});
    const refreshed=api.addPushTokenListener(devicePushToken=>{void register({force:true,devicePushToken});});
    const foreground=AppState.addEventListener('change',state=>{if(state==='active')void register();});
    void api.getLastNotificationResponseAsync().then(handle).catch(()=>{});
    void register({force:true});
    return ()=>{
      mounted=false;
      activate.current=null;
      tapped.remove();
      arrivals.remove();
      refreshed.remove();
      foreground.remove();
    };
  },[uid,locale,request]);

  async function unregister(){
    closing.current=true;setRegisteredDevice(null);
    const previous=registration.current;
    if(previous?.uid===uid){
      const controller=new AbortController();
      const timeout=setTimeout(()=>controller.abort(),3500);
      try{await request('/account-number',{op:'pushUnregister',token:previous.token},controller.signal);}
      catch{}
      finally{clearTimeout(timeout);}
      if(registration.current===previous)registration.current=null;
    }
    await getNotifications()?.dismissAllNotificationsAsync().catch(()=>{});
  }
  return {status,deviceToken:status==='registered'&&registeredDevice?.uid===uid?registeredDevice.token:null,activate:()=>activate.current?.(),unregister};
}
