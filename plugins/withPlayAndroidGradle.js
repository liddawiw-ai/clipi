const fs = require('node:fs/promises');
const path = require('node:path');
const {withDangerousMod} = require('expo/config-plugins');

// Expo 53 ships AGP 8.8.2. Google requires at least 8.9.1 for Android API 36.
// The React Native Gradle plugin is a composite build with its own version catalog.
module.exports = (config, options = {}) => withDangerousMod(config, ['android', async config => {
  const root = config.modRequest.projectRoot;
  for (const dependency of ['@react-native/gradle-plugin', 'react-native']) {
    const packageDir = path.dirname(require.resolve(dependency + '/package.json', {paths: [root]}));
    const catalog = path.join(packageDir, 'gradle', 'libs.versions.toml');
    const current = await fs.readFile(catalog, 'utf8');
    if (!/^agp = "(?:8\.8\.2|8\.9\.2)"$/m.test(current))
      throw new Error('Recheck Android API 36 Gradle compatibility after upgrading ' + dependency);
    const updated = current.replace(/^agp = "8\.8\.2"$/m, 'agp = "8.9.2"');
    if (updated !== current) await fs.writeFile(catalog, updated);
  }
  if (options.firebaseAuthVersion) {
    const authPackage = path.dirname(require.resolve('@react-native-firebase/auth/package.json', {paths: [root]}));
    const authGradle = path.join(authPackage, 'android', 'build.gradle');
    const contents = await fs.readFile(authGradle, 'utf8');
    const firebaseAuthDependency = /^([ \t]*implementation "com\.google\.firebase:firebase-auth)(?::[\d.]+)?"[ \t]*$/m;
    if (!firebaseAuthDependency.test(contents)) throw new Error('Recheck the Android Firebase Auth dependency declaration.');
    const updated = contents.replace(firebaseAuthDependency, `$1:${options.firebaseAuthVersion}"`);
    if (updated !== contents) await fs.writeFile(authGradle, updated);
  }
  return config;
}]);
