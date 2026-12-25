import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'

const key = process.env.SARVAM_API_KEY
const project = JSON.parse(
  readFileSync(new URL('../google-services.json', import.meta.url), 'utf8'),
)
if (!key || project.project_info.project_id !== 'myhack-projects')
  throw Error('Missing Sarvam or Firebase configuration')
const firebaseKey = project.client.find(
  (c) =>
    c.client_info.android_client_info?.package_name ===
    'com.shubhamranswal.nextset',
)?.api_key[0]?.current_key
if (!firebaseKey) throw Error('Missing Firebase application API key')

const maxBytes = 512 * 1024
const usage = new Map()
let running = 0
let daily = 0
let day = ''
function reserve(uid) {
  const date = new Date().toISOString().slice(0, 10)
  if (date !== day) {
    day = date
    daily = 0
    usage.clear()
  }
  if (daily >= 200 || (usage.get(uid) ?? 0) >= 40) return false
  daily++
  usage.set(uid, (usage.get(uid) ?? 0) + 1)
  return true
}

async function transcribe(req) {
  const token = req.headers.authorization?.match(/^Bearer ([\w.-]+)$/)?.[1]
  if (!token || token.length > 4096)
    return [401, { error: 'Sign in to use the microphone.' }]
  const projectId = project.project_info.project_id
  try {
    const claims = JSON.parse(
      Buffer.from(token.split('.')[1], 'base64url').toString(),
    )
    if (
      claims.aud !== projectId ||
      claims.iss !== 'https://securetoken.google.com/' + projectId
    ) {
      return [401, { error: 'Sign in to NextSet to use the microphone.' }]
    }
  } catch {
    return [401, { error: 'Sign in to NextSet to use the microphone.' }]
  }
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > maxBytes) return [413, { error: 'Recording too large.' }]
    chunks.push(chunk)
  }
  const identity = await fetch(
    'https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' +
      encodeURIComponent(firebaseKey),
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken: token }),
      signal: AbortSignal.timeout(8000),
    },
  )
  if (!identity.ok)
    return [401, { error: 'Sign in again to use the microphone.' }]
  const { users } = await identity.json()
  const uid = users?.[0]?.localId
  if (!uid || users[0].disabled)
    return [401, { error: 'Sign in again to use the microphone.' }]
  const upload = await new Response(Buffer.concat(chunks), {
    headers: { 'content-type': req.headers['content-type'] ?? '' },
  })
    .formData()
    .catch(() => null)
  const audio = upload?.get('file')
  if (
    !(audio instanceof File) ||
    audio.size === 0 ||
    !['audio/mp4', 'audio/m4a', 'audio/x-m4a'].includes(audio.type)
  )
    return [400, { error: 'Record an M4A audio clip.' }]
  if (!reserve(uid)) return [429, { error: 'Voice limit reached for today.' }]
  const form = new FormData()
  form.set('file', audio, 'set.m4a')
  form.set('model', 'saaras:v4')
  form.set('mode', 'codemix')
  const upstream = await fetch('https://api.sarvam.ai/speech-to-text', {
    method: 'POST',
    headers: { 'api-subscription-key': key },
    body: form,
    signal: AbortSignal.timeout(20000),
  })
  if (!upstream.ok)
    return [
      502,
      {
        error:
          'Speech is temporarily unavailable. You can still log your set manually.',
      },
    ]
  const { transcript } = await upstream.json()
  return [
    200,
    {
      transcript:
        typeof transcript === 'string' ? transcript.slice(0, 500) : '',
    },
  ]
}

const server = createServer(async (req, res) => {
  const send = (status, data) =>
    res
      .writeHead(status, {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      })
      .end(JSON.stringify(data))
  if (req.method !== 'POST' || req.url !== '/voice/set')
    return send(404, { error: 'Route not found.' })
  if (Number(req.headers['content-length']) > maxBytes)
    return send(413, { error: 'Recording too large.' })
  if (running >= 4)
    return send(429, { error: 'Voice is busy. Try again in a moment.' })
  running++
  try {
    send(...(await transcribe(req)))
  } catch {
    if (!res.headersSent)
      send(502, { error: 'Speech is temporarily unavailable.' })
  } finally {
    running--
  }
})
server.requestTimeout = 15000
server.listen(
  Number(process.env.PORT || 8787),
  process.env.VOICE_HOST || '127.0.0.1',
)
