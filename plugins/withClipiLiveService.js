const {withAndroidManifest,withMainApplication,withDangerousMod}=require('@expo/config-plugins');
const fs=require('node:fs/promises'),path=require('node:path');
const serviceName='com.walid.clipi.live.ClipiLiveService';
const permissions=[
  'android.permission.FOREGROUND_SERVICE','android.permission.FOREGROUND_SERVICE_CAMERA',
  'android.permission.FOREGROUND_SERVICE_MICROPHONE','android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK',
  'android.permission.POST_NOTIFICATIONS'
];
module.exports=function withClipiLiveService(config){
  config=withAndroidManifest(config,mod=>{
    const manifest=mod.modResults.manifest;
    const list=manifest['uses-permission']??(manifest['uses-permission']=[]);
    for(const name of permissions){
      const existing=list.find(item=>item.$?.['android:name']===name);
      if(existing?.$?.['tools:node']==='remove')throw Error('Clipi foreground service permission is still blocked: '+name);
      if(!existing)list.push({$:{'android:name':name}});
    }
    const application=manifest.application?.[0];
    if(!application)throw Error('Missing Android application manifest');
    const services=application.service??(application.service=[]);
    if(!services.some(item=>item.$?.['android:name']===serviceName)){
      services.push({$:{'android:name':serviceName,'android:exported':'false','android:stopWithTask':'true',
        'android:foregroundServiceType':'camera|microphone|mediaPlayback'}});
    }
    return mod;
  });
  config=withMainApplication(config,mod=>{
    if(mod.modResults.language!=='kt')throw Error('Expected Expo SDK53 Kotlin MainApplication');
    const registration='add(com.walid.clipi.live.ClipiLiveServicePackage())';
    if(!mod.modResults.contents.includes(registration)){
      const declaration=/val packages\s*=\s*PackageList\(this\)\.packages[^\n]*/;
      const apply=/PackageList\(this\)\.packages\.apply\s*\{/;
      if(declaration.test(mod.modResults.contents)&&!apply.test(mod.modResults.contents)){
        mod.modResults.contents=mod.modResults.contents.replace(declaration,match=>match+'\n            packages.'+registration);
      }else if(apply.test(mod.modResults.contents)){
        mod.modResults.contents=mod.modResults.contents.replace(apply,match=>match+'\n              '+registration);
      }else throw Error('Clipi foreground package registration template changed');
    }
    return mod;
  });
  return withDangerousMod(config,['android',async mod=>{
    const destination=path.join(mod.modRequest.platformProjectRoot,'app','src','main','java','com','walid','clipi','live');
    await fs.mkdir(destination,{recursive:true});
    for(const file of ['ClipiLiveService.java','ClipiLiveServiceModule.java','ClipiLiveServicePackage.java']){
      await fs.copyFile(path.join(__dirname,'native-live-service',file),path.join(destination,file));
    }
    return mod;
  }]);
};
