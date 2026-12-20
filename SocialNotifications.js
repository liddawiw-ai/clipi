import {useEffect,useRef} from 'react';
import {AppState,Platform} from 'react-native';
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

export function useSocialNotifications({uid,locale,request,onOpen}){
  const open=useRef(onOpen);
  const registration=useRef(null);
  const closing=useRef(false);
  open.current=onOpen;

  useEffect(()=>{
    if(!uid)return;
    const api=getNotifications();
    const projectId=Constants.easConfig?.projectId??Constants.expoConfig?.extra?.eas?.projectId;
    if(!api||!projectId)return;
    closing.current=false;
    let mounted=true;
    let busy=false;
    let refreshNeeded=false;
    let refreshedAt=0;
    async function register(force=false){
      if(!mounted||closing.current)return;
      if(busy){refreshNeeded=refreshNeeded||force;return;}
      if(!force&&Date.now()-refreshedAt<15*60*1000)return;
      busy=true;
      try{
        await api.setNotificationChannelAsync(channel,{
          name:'Clipi',importance:api.AndroidImportance.DEFAULT,
        });
        const current=await api.getPermissionsAsync();
        if(!current.granted&&current.status==='undetermined'&&current.canAskAgain&&mounted&&!closing.current)
          await api.requestPermissionsAsync();
        const permission=await api.getPermissionsAsync();
        if(!mounted||closing.current)return;
        if(!permission.granted){
          const previous=registration.current;
          if(previous?.uid===uid){
            await request('/account-number',{op:'pushUnregister',token:previous.token});
            if(registration.current===previous)registration.current=null;
          }
          return;
        }
        const {data:token}=await api.getExpoPushTokenAsync({projectId});
        if(!mounted||closing.current)return;
        registration.current={uid,token};
        await request('/account-number',{op:'pushRegister',token,locale});
        refreshedAt=Date.now();
      }catch{
        // Retry the next time the app returns to the foreground.
      }finally{
        busy=false;
        if(refreshNeeded){refreshNeeded=false;void register(true);}
      }
    }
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
    const refreshed=api.addPushTokenListener(()=>{void register(true);});
    const foreground=AppState.addEventListener('change',state=>{if(state==='active')void register();});
    void api.getLastNotificationResponseAsync().then(handle).catch(()=>{});
    void register(true);
    return ()=>{
      mounted=false;
      tapped.remove();
      refreshed.remove();
      foreground.remove();
    };
  },[uid,locale,request]);

  return async function unregister(){
    closing.current=true;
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
  };
}
