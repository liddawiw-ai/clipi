const fs = require('node:fs/promises');
const path = require('node:path');
const {withDangerousMod} = require('expo/config-plugins');

// Expo 53 ships AGP 8.8.2. Google requires at least 8.9.1 for Android API 36.
// The React Native Gradle plugin is a composite build with its own version catalog.
module.exports = config => withDangerousMod(config, ['android', async config => {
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
  return config;
}]);
