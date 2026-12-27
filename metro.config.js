const { getDefaultConfig } = require('expo/metro-config')
const path = require('node:path')

const config = getDefaultConfig(__dirname)

const webShims = {
  '@react-native-firebase/auth': path.resolve(__dirname, 'src/web-shims/firebaseAuth.ts'),
  '@react-native-firebase/firestore': path.resolve(__dirname, 'src/web-shims/firebaseFirestore.ts'),
  '@react-native-firebase/app': path.resolve(__dirname, 'src/web-shims/empty.ts'),
  '@react-native-google-signin/google-signin': path.resolve(__dirname, 'src/web-shims/googleSignin.ts'),
  'react-native-mmkv': path.resolve(__dirname, 'src/web-shims/mmkv.ts'),
}

const originalResolveRequest = config.resolver.resolveRequest
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === 'web' && webShims[moduleName]) {
    return {
      filePath: webShims[moduleName],
      type: 'sourceFile',
    }
  }
  if (originalResolveRequest) {
    return originalResolveRequest(context, moduleName, platform)
  }
  return context.resolveRequest(context, moduleName, platform)
}

module.exports = config
