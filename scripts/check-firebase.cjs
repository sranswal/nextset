const fs = require('node:fs')
const app = require('../app.json').expo.android
const path = require('node:path').resolve(
  __dirname,
  '..',
  app.googleServicesFile,
)
if (!fs.existsSync(path))
  throw Error(
    'Download google-services.json for ' +
      app.package +
      ' from myhack-projects into the NextSet project root.',
  )
const { project_info, client } = JSON.parse(fs.readFileSync(path, 'utf8'))
if (
  project_info.project_id !== 'myhack-projects' ||
  String(project_info.project_number) !== '375833167140' ||
  !client.some(
    (c) => c.client_info.android_client_info?.package_name === app.package,
  )
)
  throw Error('Wrong Firebase project or Android package')
console.log('Firebase configuration matches myhack-projects and ' + app.package)

const oauth =
  client.find(
    (c) => c.client_info.android_client_info?.package_name === app.package,
  ).oauth_client ?? []
if (!oauth.some((c) => c.client_type === 3))
  throw Error('No Google web client ID found.')
const androidClients = oauth.filter(
  (c) => c.client_type === 1 && c.android_info?.package_name === app.package,
)
if (!androidClients.length) throw Error('No Android OAuth client for NextSet.')

const { join } = require('node:path')
const native = join(__dirname, '..', 'android', 'app')
const keystore = join(native, 'debug.keystore')
if (fs.existsSync(keystore)) {
  const keytool = process.env.JAVA_HOME
    ? join(process.env.JAVA_HOME, 'bin', 'keytool')
    : 'keytool'
  const certificate = require('node:child_process').execFileSync(
    keytool,
    [
      '-exportcert',
      '-keystore',
      keystore,
      '-alias',
      'androiddebugkey',
      '-storepass',
      'android',
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  )
  const fingerprint = new (require('node:crypto').X509Certificate)(
    certificate,
  ).fingerprint
    .replaceAll(':', '')
    .toLowerCase()
  if (
    !androidClients.some(
      (c) => c.android_info.certificate_hash?.toLowerCase() === fingerprint,
    )
  )
    throw Error(
      'Register the debug SHA-1 in Firebase and refresh google-services.json.',
    )
  console.log('Android OAuth matches the debug signing certificate.')
  const copy = join(native, 'google-services.json')
  if (
    !fs.existsSync(copy) ||
    !fs.readFileSync(path).equals(fs.readFileSync(copy))
  )
    throw Error(
      'Refresh native configuration with npx expo prebuild --platform android --no-install.',
    )
}
