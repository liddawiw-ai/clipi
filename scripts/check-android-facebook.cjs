const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { readdirSync } = require('node:fs');
const { join } = require('node:path');
const { AndroidConfig, XML } = require('expo/config-plugins');

const profile = process.env.EAS_BUILD_PROFILE ?? '';
const releaseProfile = profile === 'production' || profile === 'playAuth74' || profile === 'playArcade75' || profile === 'playArcade76' || profile === 'playArcade77' ||
  process.env.CLIPI_DISTRIBUTION === 'store' || /^(walletDirect|facebookDirect)/.test(profile);
const facebookMetadata = {
  'com.facebook.sdk.ApplicationId': 'facebook_app_id',
  'com.facebook.sdk.ClientToken': 'facebook_client_token',
};

async function checkGeneratedAndroid() {
  const { expo } = require('../app.config.js');
  const facebook = expo.plugins.find(plugin => Array.isArray(plugin) && plugin[0] === 'react-native-fbsdk-next')?.[1];
  assert(expo.extra.facebookConfigured && facebook, 'Facebook login is disabled in the Expo config');
  const manifest = await AndroidConfig.Manifest.readAndroidManifestAsync('android/app/src/main/AndroidManifest.xml');
  const { resources } = await XML.readXMLAsync({ path: 'android/app/src/main/res/values/strings.xml' });
  for (const [name, resource] of Object.entries(facebookMetadata)) {
    assert(AndroidConfig.Manifest.getMainApplicationMetaDataValue(manifest, name) === '@string/' + resource,
      'Generated Android manifest is missing ' + name);
  }
  const values = new Map(resources.string.map(item => [item.$.name, item._]));
  assert(String(values.get('facebook_app_id')) === facebook.appID, 'Generated Facebook app ID does not match');
  assert(values.get('facebook_client_token') === facebook.clientToken, 'Generated Facebook client token does not match');
  assert(values.get('fb_login_protocol_scheme') === facebook.scheme, 'Generated Facebook login scheme does not match');
  console.log('Verified Facebook login in generated Android files.');
}

function checkArchive(file) {
  const prefix = file.endsWith('.aab') ? 'base/' : '';
  const readEntry = name => execFileSync('unzip', ['-p', file, prefix + name]);
  const config = JSON.parse(readEntry('assets/app.config'));
  assert(config.android.package === 'com.walid.clipi', 'Unexpected Android package');
  if (profile === 'playArcade75') assert(config.android.versionCode === 75, 'Unexpected Android arcade build version');
  if (profile === 'playArcade77') assert(config.android.versionCode === 77, 'Unexpected Android Arena ground-contact build version');
  if (profile === 'playArcade76') assert(config.android.versionCode === 76, 'Unexpected Android arcade parity build version');
  if (profile === 'playAuth74') assert(config.android.versionCode === 74, 'Unexpected Android session test build version');
  assert(config.extra.facebookConfigured === true, 'Facebook login is disabled in the packaged Expo config');
  const manifest = readEntry(prefix ? 'manifest/AndroidManifest.xml' : 'AndroidManifest.xml');
  for (const name of Object.keys(facebookMetadata)) {
    assert(manifest.includes(Buffer.from(name)) || manifest.includes(Buffer.from(name, 'utf16le')),
      'Packaged Android manifest is missing ' + name);
  }
  if (config.extra.playStore) {
    const blocked = require('../app.config.js').expo.android.blockedPermissions;
    for (const permission of blocked) {
      assert(!manifest.includes(Buffer.from(permission)) && !manifest.includes(Buffer.from(permission, 'utf16le')),
        'Packaged Play Store manifest contains blocked permission ' + permission);
    }
  }
  console.log('Verified Facebook login in ' + file);
}

async function main() {
  const [mode, file] = process.argv.slice(2);
  if (mode === 'archive' && file) {
    checkArchive(file);
    return;
  }
  if (process.env.EAS_BUILD_PLATFORM !== 'android' || !releaseProfile) return;
  if (mode === 'generated') {
    await checkGeneratedAndroid();
    return;
  }
  assert(mode === 'archive', 'Expected generated or archive verification mode');
  const outputDirectory = 'android/app/build/outputs';
  const archives = readdirSync(outputDirectory, { recursive: true })
    .filter(output => /\.(apk|aab)$/.test(output));
  assert(archives.length, 'No Android release archive to verify');
  for (const archive of archives) checkArchive(join(outputDirectory, archive));
}

main().catch(error => {
  console.error('Android Facebook verification failed: ' + error.message);
  process.exitCode = 1;
});
