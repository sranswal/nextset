const fs = require('node:fs')
const path = require('node:path')

module.exports = ({ config }) => {
  const file = path.resolve(__dirname, config.android.googleServicesFile)
  if (!fs.existsSync(file)) return config
  const { client } = JSON.parse(fs.readFileSync(file, 'utf8'))
  const android = client.find(
    (c) =>
      c.client_info.android_client_info?.package_name ===
      config.android.package,
  )
  const googleWebClientId = android?.oauth_client?.find(
    (c) => c.client_type === 3,
  )?.client_id
  const voiceEndpoint = process.env.EXPO_PUBLIC_VOICE_URL
  if (voiceEndpoint && new URL(voiceEndpoint).protocol !== 'https:') {
    throw new Error('EXPO_PUBLIC_VOICE_URL must use HTTPS')
  }
  return {
    ...config,
    extra: { ...config.extra, googleWebClientId, voiceEndpoint },
  }
}
