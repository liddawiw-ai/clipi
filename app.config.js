const buildProfile = process.env.EAS_BUILD_PROFILE;
const androidArenaGroundContact = buildProfile === 'playArcade77';
const androidArcadeUpdate = buildProfile === 'playArcade76' || androidArenaGroundContact;
const androidArcadeBuild = buildProfile === 'playArcade75' || androidArcadeUpdate;
const androidAuthTest = buildProfile === 'playAuth74' || androidArcadeBuild;
const playStore = androidAuthTest || buildProfile === 'production' || process.env.CLIPI_DISTRIBUTION === 'store';
const androidRelease = process.env.EAS_BUILD_PLATFORM !== 'ios' &&
  (playStore ||
    /^(walletDirect|facebookDirect)/.test(buildProfile ?? ''));
// The client token is supplied by the build environment.
const fbId = process.env.EXPO_PUBLIC_FACEBOOK_APP_ID?.trim() || '1141915368807928';
const fbToken = process.env.EXPO_PUBLIC_FACEBOOK_CLIENT_TOKEN?.trim();
const facebookConfigured = /^\d+$/.test(fbId) && Boolean(fbToken);
if (androidRelease && process.env.EAS_BUILD === 'true' && !facebookConfigured) {
  throw new Error('Set EXPO_PUBLIC_FACEBOOK_CLIENT_TOKEN in the Clipi build environment.');
}
const androidPackage = 'com.walid.clipi';
const easProjectId = '8b7b92e2-ebd2-48a4-a617-16b83bc83449';
const isInternalUpdate = process.env.CLIPI_DISTRIBUTION === 'internal' ||
  ['preview', 'development'].includes(buildProfile);
const directFacebook63 = buildProfile === 'facebookDirect63';
const directWallet62 = buildProfile === 'walletDirect62';
const directWallet61 = buildProfile === 'walletDirect61';
const directWallet60 = buildProfile === 'walletDirect60';
const androidUpdateChannel = directFacebook63 ? 'facebook-direct-63' : directWallet62 ? 'wallet-direct-62' : directWallet61 ? 'wallet-direct-61' : directWallet60 ? 'wallet-direct-60' : buildProfile === 'walletDirect59'
  ? 'wallet-direct-59'
  : isInternalUpdate ? 'preview' : 'production';
const directCheckout = !playStore;
const internalAndroidApk = directCheckout &&
  (process.env.CLIPI_DISTRIBUTION === 'internal' || process.env.EAS_BUILD_PROFILE === 'preview');
// The signed APK 57 already embeds the Facebook configuration. An OTA export
// does not rebuild native config and may not have the signing workflow's env.
const apk57Ota = internalAndroidApk && process.env.CLIPI_APK_57_OTA === '1';
const firebase = require('./google-services.json');
const googleWebClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim() ||
  firebase.client.find(client => client.client_info.android_client_info.package_name === androidPackage)
    ?.oauth_client?.find(client => client.client_type === 3)?.client_id || '';
const googleIosScheme = process.env.EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME?.trim();
const plugins = [
  ['expo-notifications', {defaultChannel:'clipi-social'}],
  '@livekit/react-native-expo-plugin',
  '@config-plugins/react-native-webrtc',
  '@react-native-firebase/app',
  '@react-native-firebase/auth',
  '@react-native-firebase/app-check',
  ['expo-local-authentication', {faceIDPermission: 'السماح لـ Clipi باستخدام Face ID لفتح محفظة النقاط والأرباح بأمان'}],
  googleIosScheme ? ['@react-native-google-signin/google-signin', {iosUrlScheme: googleIosScheme}] : '@react-native-google-signin/google-signin',
  ['expo-image-picker', {photosPermission: 'السماح لكليبي باختيار صورة الحساب أو خلفية الغرفة'}],
  ['expo-camera', {
    cameraPermission: 'السماح لـ Clipi باستخدام الكاميرا للبث المباشر',
    microphonePermission: 'السماح لـ Clipi باستخدام الميكروفون في البث المباشر'
  }],
  ['expo-build-properties', {
    ios: {useFrameworks: 'static'},
    ...(playStore ? {android: {compileSdkVersion: 36, targetSdkVersion: 36}} : {})
  }]
];
if (playStore) plugins.push(androidAuthTest
  ? ['./plugins/withPlayAndroidGradle', {firebaseAuthVersion: '24.2.0'}]
  : './plugins/withPlayAndroidGradle');
if (process.env.EAS_BUILD_PLATFORM !== 'ios') plugins.push(['react-native-google-mobile-ads', {
  androidAppId: playStore ? 'ca-app-pub-2822782804433613~2557535986' : 'ca-app-pub-3940256099942544~3347511713',
  delayAppMeasurementInit: true
}]);
if (facebookConfigured) {
  plugins.push(['react-native-fbsdk-next', {
    appID: fbId,
    clientToken: fbToken,
    displayName: 'Clipi',
    scheme: `fb${fbId}`,
    advertiserIDCollectionEnabled: false,
    autoLogAppEventsEnabled: false,
    isAutoInitEnabled: true
  }]);
}
module.exports = {
  expo: {
    name: 'Clipi Live', slug: 'clipi2', version: '1.1.0',
    updates: {
      url: `https://u.expo.dev/${easProjectId}`,
      requestHeaders: {'expo-channel-name': androidUpdateChannel}
    },
    orientation: 'portrait', scheme: 'clipi', icon: './assets/clipi-icon.png',
    userInterfaceStyle: 'light', newArchEnabled: true,
    ios: {
      supportsTablet: true,
      infoPlist: {ITSAppUsesNonExemptEncryption: false},
      bundleIdentifier: 'com.walid.clipi',
      buildNumber: '1',
      googleServicesFile: './GoogleService-Info.plist'
    },
    android: {
      package: androidPackage,
      versionCode: playStore ? (androidArenaGroundContact ? 77 : androidArcadeUpdate ? 76 : androidArcadeBuild ? 75 : androidAuthTest ? 74 : 73) : directFacebook63 ? 63 : directWallet62 ? 62 : directWallet61 ? 61 : directWallet60 ? 60 : apk57Ota ? 57 : 59,
      runtimeVersion: {policy: 'nativeVersion'},
      googleServicesFile: './google-services.json',
      permissions: ['CAMERA', 'RECORD_AUDIO'],
      ...(playStore ? {blockedPermissions: [
        'android.permission.SYSTEM_ALERT_WINDOW',
        'android.permission.READ_EXTERNAL_STORAGE',
        'android.permission.WRITE_EXTERNAL_STORAGE',
        'android.permission.READ_MEDIA_IMAGES',
        'android.permission.READ_MEDIA_VIDEO',
        // Expo Video adds this permission even when background media playback is off.
        'android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK',
        'android.permission.ACCESS_ADSERVICES_AD_ID',
        'com.google.android.gms.permission.AD_ID'
      ]} : {})
    },
    extra: {
      internalIosCheckout: ['development','preview'].includes(process.env.EAS_BUILD_PROFILE) ||
        process.env.CLIPI_DISTRIBUTION === 'internal',
      directCheckout, internalAndroidApk, playStore, googleWebClientId,
      androidBannerUnitId: playStore && process.env.CLIPI_ADMOB_LIVE === '1'
        ? 'ca-app-pub-2822782804433613/8800821183' : null,
      facebookConfigured: facebookConfigured || apk57Ota,
      eas: {projectId:easProjectId}
    },
    plugins
  }
};
