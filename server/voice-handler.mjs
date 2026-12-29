const maxBytes = 512 * 1024
const projectId = 'myhack-projects'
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

async function transcribe(req, { sarvamKey, firebaseKey }) {
  const token = req.headers.authorization?.match(/^Bearer ([\w.-]+)$/)?.[1]
  if (!token || token.length > 4096)
    return [401, { error: 'Sign in to use the microphone.' }]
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
  const languageCode = String(upload?.get('language_code') || '').trim()
  const baseType = (audio instanceof File ? audio.type : '').split(';')[0].trim().toLowerCase()
  if (
    !(audio instanceof File) ||
    audio.size === 0 ||
    !['audio/mp4', 'audio/m4a', 'audio/x-m4a'].includes(baseType)
  )
    return [400, { error: 'Record an M4A audio clip.' }]
  if (!reserve(uid)) return [429, { error: 'Voice limit reached for today.' }]
  const cleanAudio = new File([await audio.arrayBuffer()], 'set.m4a', {
    type: 'audio/mp4',
  })
  const form = new FormData()
  form.set('file', cleanAudio, 'set.m4a')
  form.set('model', 'saaras:v4')
  form.set('mode', 'codemix')
  if (/^[a-z]{2}-IN$/.test(languageCode))
    form.set('language_code', languageCode)
  const upstream = await fetch('https://api.sarvam.ai/speech-to-text', {
    method: 'POST',
    headers: { 'api-subscription-key': sarvamKey },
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

export async function handleVoice(req, res, credentials) {
  const send = (status, data) =>
    res
      .writeHead(status, {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      })
      .end(JSON.stringify(data))
  if (req.method !== 'POST')
    return send(404, { error: 'Route not found.' })
  if (!credentials.sarvamKey || !credentials.firebaseKey)
    return send(503, { error: 'Speech is temporarily unavailable.' })
  if (Number(req.headers['content-length']) > maxBytes)
    return send(413, { error: 'Recording too large.' })
  if (running >= 4)
    return send(429, { error: 'Voice is busy. Try again in a moment.' })
  running++
  try {
    send(...(await transcribe(req, credentials)))
  } catch {
    if (!res.headersSent)
      send(502, { error: 'Speech is temporarily unavailable.' })
  } finally {
    running--
  }
}
