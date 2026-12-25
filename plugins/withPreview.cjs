// Opt in to bundling JS and offline speech into a locally signed debug APK.
// Normal expo run:android builds still use Metro.
const { withAppBuildGradle } = require('expo/config-plugins')
module.exports = (config) =>
  withAppBuildGradle(config, (result) => {
    const android = result.modResults
    if (!android.contents.includes('nextsetPreview')) {
      if (!/^react \{/m.test(android.contents))
        throw Error('Missing React Gradle configuration')
      android.contents = android.contents.replace(
        /^react \{/m,
        `react {
    if (project.hasProperty("nextsetPreview")) {
        debuggableVariants = []
        extraPackagerArgs = ["--max-workers", "2"]
    }`,
      )
    }
    return result
  })
