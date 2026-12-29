import { handleAssistant, handleDictate, handleDocumentImport, handleReadiness, handleSuggestPlan, humanizeForSpeech } from './sarvam-extras.mjs'

const maxUploadBytes = 512 * 1024
const maxJsonBytes = 32 * 1024

export const SUPPORTED_LANGUAGES = [
  { code: 'hi-IN', label: 'Hindi', native: 'हिन्दी', sample: '95 kilo, 12 reps' },
  { code: 'en-IN', label: 'English (IN)', native: 'English', sample: '95 kg, 12 reps' },
  { code: 'bn-IN', label: 'Bengali', native: 'বাংলা', sample: '95 কেজি, 12 রেপ্স' },
  { code: 'ta-IN', label: 'Tamil', native: 'தமிழ்', sample: '95 கிலோ, 12 ரெப்ஸ்' },
  { code: 'te-IN', label: 'Telugu', native: 'తెలుగు', sample: '95 కిలో, 12 రెప్స్' },
  { code: 'kn-IN', label: 'Kannada', native: 'ಕನ್ನಡ', sample: '95 ಕೆಜಿ, 12 ರೆಪ್ಸ್' },
  { code: 'ml-IN', label: 'Malayalam', native: 'മലയാളം', sample: '95 കിലോ, 12 റെപ്സ്' },
  { code: 'mr-IN', label: 'Marathi', native: 'मराठी', sample: '95 किलो, 12 रेप्स' },
  { code: 'gu-IN', label: 'Gujarati', native: 'ગુજરાતી', sample: '95 કિલો, 12 રેપ્સ' },
  { code: 'pa-IN', label: 'Punjabi', native: 'ਪੰਜਾਬੀ', sample: '95 ਕਿਲੋ, 12 ਰੈਪਸ' },
  { code: 'od-IN', label: 'Odia', native: 'ଓଡ଼ିଆ', sample: '95 କିଲୋ, 12 ରେପ୍ସ' },
]

const validLangs = new Set(SUPPORTED_LANGUAGES.map((l) => l.code))
const allowedAudio = [
  'audio/mp4',
  'audio/m4a',
  'audio/x-m4a',
  'audio/webm',
  'audio/ogg',
  'audio/wav',
  'audio/mpeg',
]

let dailyCount = 0
let dayKey = ''
let activeCount = 0

function reserveDemoSlot() {
  const today = new Date().toISOString().slice(0, 10)
  if (today !== dayKey) {
    dayKey = today
    dailyCount = 0
  }
  if (dailyCount >= 500) return false
  dailyCount++
  return true
}

function sendJson(res, status, data) {
  res
    .writeHead(status, {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    })
    .end(JSON.stringify(data))
}

async function readBody(req, limit) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > limit) return null
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}

async function handleTranscribe(req, res, sarvamKey) {
  if (Number(req.headers['content-length']) > maxUploadBytes) {
    return sendJson(res, 413, { error: 'Recording too large.' })
  }
  const raw = await readBody(req, maxUploadBytes)
  if (!raw) return sendJson(res, 413, { error: 'Recording too large.' })

  const upload = await new Response(raw, {
    headers: { 'content-type': req.headers['content-type'] ?? '' },
  })
    .formData()
    .catch(() => null)
  const audio = upload?.get('file')
  const lang = String(upload?.get('language_code') || 'hi-IN')
  const baseType = (audio instanceof File ? audio.type : '').split(';')[0].trim()
  if (!(audio instanceof File) || audio.size === 0 || !allowedAudio.includes(baseType)) {
    return sendJson(res, 400, { error: 'Record an audio clip first.' })
  }
  if (!reserveDemoSlot()) {
    return sendJson(res, 429, { error: 'Daily demo limit reached.' })
  }

  const ext = baseType.includes('webm')
    ? 'webm'
    : baseType.includes('ogg')
      ? 'ogg'
      : baseType.includes('wav')
        ? 'wav'
        : baseType.includes('mpeg')
          ? 'mp3'
          : 'm4a'
  const cleanType =
    baseType === 'audio/x-m4a' || baseType === 'audio/m4a'
      ? 'audio/mp4'
      : baseType
  // Strip MediaRecorder codec parameters (e.g. ";codecs=opus") before forwarding to Sarvam.
  const cleanAudio = new File([await audio.arrayBuffer()], `set.${ext}`, {
    type: cleanType,
  })
  const form = new FormData()
  form.set('file', cleanAudio, `set.${ext}`)
  form.set('model', 'saaras:v4')
  form.set('mode', 'codemix')
  if (validLangs.has(lang)) form.set('language_code', lang)

  const upstream = await fetch('https://api.sarvam.ai/speech-to-text', {
    method: 'POST',
    headers: { 'api-subscription-key': sarvamKey },
    body: form,
    signal: AbortSignal.timeout(20000),
  })
  if (!upstream.ok) {
    return sendJson(res, 502, { error: 'Sarvam speech recognition is temporarily unavailable.' })
  }
  const { transcript } = await upstream.json()
  return sendJson(res, 200, {
    transcript: typeof transcript === 'string' ? transcript.slice(0, 500) : '',
  })
}

async function handleCoach(req, res, sarvamKey) {
  const raw = await readBody(req, maxJsonBytes)
  if (!raw) return sendJson(res, 413, { error: 'Request too large.' })
  let body
  try {
    body = JSON.parse(raw.toString('utf8') || '{}')
  } catch {
    return sendJson(res, 400, { error: 'Invalid JSON.' })
  }

  if (!reserveDemoSlot()) {
    return sendJson(res, 429, { error: 'Daily demo limit reached.' })
  }

  const languageCode = validLangs.has(body.languageCode) ? body.languageCode : 'hi-IN'
  const langInfo = SUPPORTED_LANGUAGES.find((l) => l.code === languageCode) ?? SUPPORTED_LANGUAGES[0]
  const exercise = String(body.exercise || 'Leg Press').slice(0, 60)
  const weight = body.weight ? `${String(body.weight).slice(0, 10)} kg` : 'bodyweight'
  const reps = body.reps ? `${String(body.reps).slice(0, 6)} reps` : ''
  const prev =
    body.previousWeight && body.previousReps
      ? `Last session: ${String(body.previousWeight).slice(0, 10)} kg x ${String(body.previousReps).slice(0, 6)}.`
      : ''
  const question = typeof body.question === 'string' ? body.question.trim().slice(0, 240) : ''
  const lastNote = typeof body.lastNote === 'string' ? body.lastNote.trim().slice(0, 280) : ''
  const mode = body.mode === 'preview' ? 'preview' : body.mode === 'roast' ? 'roast' : 'post-set'
  const noteCtx = lastNote ? `Previous workout note from lifter: "${lastNote}".` : ''
  const bro = body.bro && typeof body.bro === 'object' ? body.bro : {}
  const broGender = bro.broGender === 'female' ? 'female' : 'male'
  const broName = String(bro.broName || (broGender === 'female' ? 'Rhea' : 'Kabir')).slice(0, 24)
  const broPersonality = ['roast', 'hype', 'stoic', 'science'].includes(bro.broPersonality)
    ? bro.broPersonality
    : 'roast'
  const broTier = ['stronger', 'equal', 'beginner'].includes(bro.broTier)
    ? bro.broTier
    : 'stronger'
  const daysSince = Number(body.daysSinceLast)
  const gapCtx =
    Number.isFinite(daysSince) && daysSince >= 5
      ? `The lifter has been inconsistent (${daysSince} days since last workout).`
      : ''

  const personalityGuide = {
    roast: 'Give tough love and playfully roast skipped sets, light weights, or inconsistency like a real gym buddy.',
    hype: 'Bring high energy, hype them up, and celebrate every rep like a best friend spotting them.',
    stoic: 'Be calm, grounded, and disciplined—short cues focused on breath and control.',
    science: 'Focus on tempo, full range of motion, RPE, and smart progressive overload.',
  }[broPersonality]

  const tierGuide = {
    stronger: 'You lift heavier than them and challenge them to push up in weight.',
    equal: 'You train at the same level and compete rep-for-rep with them.',
    beginner: 'You lift a bit lighter than them and learn alongside them while cheering them on.',
  }[broTier]

  const systemPrompt =
    `You are ${broName}, a real ${broGender} gym bro and training partner (never call yourself an AI). ` +
    `${personalityGuide} ${tierGuide} ` +
    `Reply in ${langInfo.label} (${langInfo.native}) using natural spoken phrasing. ` +
    `Keep your reply to 1 or 2 short sentences with no markdown or emojis.`

  const userPrompt = question
    ? `Current exercise: ${exercise}. Logged set: ${weight} ${reps}. ${prev} ${noteCtx} ${gapCtx} Your training partner asks: "${question}". Answer in character.`
    : mode === 'roast'
      ? `Your partner just skipped a set or exercise on ${exercise}. ${gapCtx} Call them out in character and get them back on track.`
      : mode === 'preview'
        ? `About to start ${exercise}. ${prev} ${noteCtx} ${gapCtx} Suggest today's target weight/reps in character (account for any soreness or inconsistency).`
        : `Current exercise: ${exercise}. Just logged: ${weight} ${reps}. ${prev} ${noteCtx} Give a short in-character rest-time reaction and focus cue for the next set.`

  let emotion = 'focused'
  if (mode === 'roast' || (Number.isFinite(daysSince) && daysSince >= 7)) emotion = 'roasting'
  else if (
    mode === 'post-set' &&
    body.previousWeight &&
    Number(body.weight) > Number(body.previousWeight)
  ) {
    emotion = 'proud'
  } else if (mode === 'post-set') {
    emotion = broPersonality === 'roast' && Number(body.weight) < Number(body.previousWeight) ? 'roasting' : 'hyped'
  }

  const chatRes = await fetch('https://api.sarvam.ai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'api-subscription-key': sarvamKey,
    },
    body: JSON.stringify({
      model: 'sarvam-105b',
      reasoning_effort: null,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      max_tokens: 200,
      temperature: 0.6,
    }),
    signal: AbortSignal.timeout(12000),
  })

  if (!chatRes.ok) {
    return sendJson(res, 502, { error: 'Sarvam 105B coach is temporarily unavailable.' })
  }
  const chatData = await chatRes.json()
  const reply = String(chatData?.choices?.[0]?.message?.content || '')
    .replace(/[*_`#]/g, '')
    .trim()
    .slice(0, 400)

  if (!reply) {
    return sendJson(res, 502, { error: 'Empty reply from Sarvam 105B.' })
  }

  let audioBase64 = null
  let translatedExercise = exercise
  if (languageCode !== 'en-IN') {
    try {
      const trRes = await fetch('https://api.sarvam.ai/translate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'api-subscription-key': sarvamKey,
        },
        body: JSON.stringify({
          input: exercise,
          source_language_code: 'en-IN',
          target_language_code: languageCode,
          model: 'sarvam-translate:v1',
        }),
        signal: AbortSignal.timeout(8000),
      })
      if (trRes.ok) {
        const trData = await trRes.json()
        if (typeof trData?.translated_text === 'string' && trData.translated_text.trim()) {
          translatedExercise = trData.translated_text.trim().slice(0, 80)
        }
      }
    } catch {
      /* Keep English exercise name if translate times out */
    }
  }
  if (body.speak !== false) {
    try {
      const ttsRes = await fetch('https://api.sarvam.ai/text-to-speech', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'api-subscription-key': sarvamKey,
        },
        body: JSON.stringify({
          text: humanizeForSpeech(reply, languageCode),
          target_language_code: languageCode,
          model: 'bulbul:v3',
          speaker: broGender === 'female' ? 'priya' : 'shubh',
        }),
        signal: AbortSignal.timeout(15000),
      })
      if (ttsRes.ok) {
        const ttsData = await ttsRes.json()
        audioBase64 = ttsData?.audios?.[0] ?? null
      }
    } catch {
      /* Return text reply even if TTS times out */
    }
  }

  const qLower = question.toLowerCase()
  let action = null
  if (qLower) {
    if (/\b(skip rest|end rest|start set|ready now)\b/.test(qLower)) {
      action = { type: 'skip_rest' }
    } else if (/\b(more rest|add rest|15 sec|extra rest)\b/.test(qLower)) {
      action = { type: 'add_rest', value: 15 }
    } else if (/\b(add (a )?set|one more set|extra set)\b/.test(qLower)) {
      action = { type: 'add_set', value: 1 }
    } else {
      const dropMatch = qLower.match(/(?:drop|lower|reduce|minus)\s*(\d+)/)
      const addMatch = qLower.match(/(?:add|increase|up|plus)\s*(\d+)/)
      if (dropMatch) action = { type: 'adjust_weight', value: -Number(dropMatch[1]) }
      else if (addMatch) action = { type: 'adjust_weight', value: Number(addMatch[1]) }
    }
  }

  return sendJson(res, 200, { reply, emotion, action, audioBase64, languageCode, translatedExercise })
}

async function handleDemoLogin(req, res, firebaseKey) {
  if (!firebaseKey) return sendJson(res, 503, { error: 'Auth is not configured.' })
  const raw = await readBody(req, 8 * 1024)
  if (!raw) return sendJson(res, 413, { error: 'Request too large.' })
  let body = {}
  try {
    body = JSON.parse(raw.toString('utf8') || '{}')
  } catch {
    return sendJson(res, 400, { error: 'Invalid JSON.' })
  }
  const email = body.demo
    ? String(process.env.DEMO_EMAIL || '').trim()
    : String(body.email || '').trim()
  const password = body.demo
    ? String(process.env.DEMO_PASSWORD || '')
    : String(body.password || '')
  if (body.demo && (!email || !password)) {
    return sendJson(res, 503, { error: 'Demo login is not configured.' })
  }
  if (!email || !password) {
    return sendJson(res, 400, { error: 'Enter email and password.' })
  }
  const authRes = await fetch(
    'https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' +
      encodeURIComponent(firebaseKey),
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
      signal: AbortSignal.timeout(10000),
    },
  )
  const data = await authRes.json()
  if (!authRes.ok || !data?.idToken) {
    return sendJson(res, 401, { error: 'Invalid email or password.' })
  }
  return sendJson(res, 200, {
    uid: data.localId,
    email: data.email,
    idToken: data.idToken,
  })
}

export async function handleDemo(req, res, { sarvamKey, firebaseKey, action }) {
  if (action === 'login' && req.method === 'POST') {
    return await handleDemoLogin(req, res, firebaseKey || process.env.FIREBASE_API_KEY)
  }
  if (action === 'health' && req.method === 'GET') {
    return sendJson(res, 200, {
      ok: true,
      products: [
        'saaras:v4',
        'dictate-v1',
        'sarvam-105b',
        'bulbul:v3',
        'sarvam-translate:v1',
        'doc-ai',
      ],
      languages: SUPPORTED_LANGUAGES,
    })
  }
  if (!sarvamKey) {
    return sendJson(res, 503, { error: 'Sarvam API key is not configured.' })
  }
  if (activeCount >= 6) {
    return sendJson(res, 429, { error: 'Demo is busy. Try again in a moment.' })
  }
  activeCount++
  try {
    if (action === 'transcribe' && req.method === 'POST') {
      return await handleTranscribe(req, res, sarvamKey)
    }
    if (action === 'dictate' && req.method === 'POST') {
      return await handleDictate(req, res, sarvamKey)
    }
    if (action === 'import-chart' && req.method === 'POST') {
      return await handleDocumentImport(req, res, sarvamKey)
    }
    if (action === 'suggest-plan' && req.method === 'POST') {
      return await handleSuggestPlan(req, res, sarvamKey)
    }
    if (action === 'readiness' && req.method === 'POST') {
      return await handleReadiness(req, res, sarvamKey)
    }
    if (action === 'assistant' && req.method === 'POST') {
      return await handleAssistant(req, res, sarvamKey)
    }
    if (action === 'coach' && req.method === 'POST') {
      return await handleCoach(req, res, sarvamKey)
    }
    return sendJson(res, 404, { error: 'Route not found.' })
  } catch {
    if (!res.headersSent) {
      return sendJson(res, 502, { error: 'Sarvam service is temporarily unavailable.' })
    }
  } finally {
    activeCount--
  }
}
