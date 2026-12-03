// Native Facebook plugin configuration must match the values visible to App.js.
const fbId = process.env.EXPO_PUBLIC_FACEBOOK_APP_ID?.trim();
const fbToken = process.env.EXPO_PUBLIC_FACEBOOK_CLIENT_TOKEN?.trim();
const facebookConfigured = Boolean(fbId && fbToken);
const androidPackage = 'com.walid.clipi';
const easProjectId = '8b7b92e2-ebd2-48a4-a617-16b83bc83449';
const androidUpdateChannel = process.env.CLIPI_DISTRIBUTION === 'internal' ||
  ['preview', 'development'].includes(process.env.EAS_BUILD_PROFILE) ? 'preview' : 'production';
const directCheckout = process.env.EAS_BUILD_PROFILE !== 'production' &&
  process.env.CLIPI_DISTRIBUTION !== 'store';
const internalAndroidApk = directCheckout &&
  (process.env.CLIPI_DISTRIBUTION === 'internal' || process.env.EAS_BUILD_PROFILE === 'preview');
const agentName = process.env.EXPO_PUBLIC_CLIPI_ANDROID_AGENT_NAME?.trim();
const agentPhone = process.env.EXPO_PUBLIC_CLIPI_ANDROID_AGENT_WHATSAPP?.trim();
const androidRechargeAgent = internalAndroidApk && agentName && /^[1-9]\d{7,14}$/.test(agentPhone ?? '')
  ? {name: agentName, url: 'https://wa.me/' + agentPhone} : null;
const firebase = require('./google-services.json');
const googleWebClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim() ||
  firebase.client.find(client => client.client_info.android_client_info.package_name === androidPackage)
    ?.oauth_client?.find(client => client.client_type === 3)?.client_id || '';
const googleIosScheme = process.env.EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME?.trim();
const plugins = [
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
  ['expo-build-properties', {ios: {useFrameworks: 'static'}}]
];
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
      versionCode: 53,
      runtimeVersion: {policy: 'nativeVersion'},
      googleServicesFile: './google-services.json',
      permissions: ['CAMERA', 'RECORD_AUDIO']
    },
    extra: {
      internalIosCheckout: ['development','preview'].includes(process.env.EAS_BUILD_PROFILE) ||
        process.env.CLIPI_DISTRIBUTION === 'internal',
      directCheckout, internalAndroidApk, androidRechargeAgent, googleWebClientId, facebookConfigured,
      eas: {projectId:easProjectId}
    },
    plugins
  }
};
