const maxAudioBytes = 512 * 1024
const maxDocBytes = 2 * 1024 * 1024

const GYM_VOCABULARY = [
  'Leg Press',
  'Machine Chest Press',
  'Seated Cable Row',
  'Leg Curl',
  'Lateral Raise',
  'Dead Bug',
  'Bench Press',
  'Incline Dumbbell Press',
  'Lat Pulldown',
  'Romanian Deadlift',
  'Shoulder Press',
  'Bicep Curl',
  'Tricep Pushdown',
  'Squat',
  'Deadlift',
  'kilos',
  'kg',
  'reps',
  'sets',
]

function sendJson(res, status, data) {
  res
    .writeHead(status, {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    })
    .end(JSON.stringify(data))
}

export function humanizeForSpeech(text, languageCode = 'en-IN') {
  const isHindi = /^hi/i.test(languageCode)
  const isMarathi = /^mr/i.test(languageCode)
  const isDevanagari = isHindi || isMarathi
  const kgWord = isDevanagari ? 'किलो' : 'kilos'
  const repsWord = isDevanagari ? 'रेप्स' : 'reps'
  const setsWord = isDevanagari ? 'सेट' : 'sets'
  const maxWord = isDevanagari ? 'अनुमानित एक रेप मैक्स' : 'estimated one-rep max'
  const joinWord = isMarathi ? 'चे' : isHindi ? 'के' : 'for'
  return String(text || '')
    .replace(/\best\.?\s*1\s*rm\s*pr\b|\best1rm_?pr\b|\best1rm\b/gi, maxWord)
    .replace(/\b1\s*rm\s*pr\b|\b1\s*rm\b/gi, isDevanagari ? 'एक रेप मैक्स' : 'one-rep max')
    .replace(
      /(\d+(?:\.\d+)?)\s*(?:kgs?|किलो)\s*[x×]\s*(\d+(?:[-–]\d+)?)/gi,
      `$1 ${kgWord} ${joinWord} $2 ${repsWord}`,
    )
    .replace(
      /(\d+)\s*[x×]\s*(\d+(?:[-–]\d+)?)/g,
      isDevanagari ? `$1 ${setsWord}, $2 ${repsWord}` : `$1 ${setsWord} of $2 ${repsWord}`,
    )
    .replace(/(\d+(?:\.\d+)?)\s*kgs?\b/gi, `$1 ${kgWord}`)
    .replace(/\s+/g, ' ')
    .trim()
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

let extraDaily = 0
let extraDay = ''
function reserveExtra(limit = 400) {
  const today = new Date().toISOString().slice(0, 10)
  if (today !== extraDay) {
    extraDay = today
    extraDaily = 0
  }
  if (extraDaily >= limit) return false
  extraDaily++
  return true
}

export async function handleDictate(req, res, sarvamKey) {
  if (req.method !== 'POST') return sendJson(res, 404, { error: 'Route not found.' })
  if (!sarvamKey) return sendJson(res, 503, { error: 'Sarvam API key is not configured.' })
  if (!reserveExtra()) return sendJson(res, 429, { error: 'Daily voice limit reached. Try again tomorrow.' })
  if (Number(req.headers['content-length']) > maxAudioBytes) {
    return sendJson(res, 413, { error: 'Recording too large.' })
  }
  const raw = await readBody(req, maxAudioBytes)
  if (!raw) return sendJson(res, 413, { error: 'Recording too large.' })

  const upload = await new Response(raw, {
    headers: { 'content-type': req.headers['content-type'] ?? '' },
  })
    .formData()
    .catch(() => null)
  const audio = upload?.get('file')
  if (!(audio instanceof File) || audio.size === 0) {
    return sendJson(res, 400, { error: 'Record an audio clip first.' })
  }

  const lang = String(upload?.get('language_code') || '').trim()
  const exercise = String(upload?.get('exercise') || 'Leg Press').slice(0, 60)
  const purpose = String(upload?.get('purpose') || 'set')
  const baseType = (audio.type || 'audio/mp4').split(';')[0].trim().toLowerCase()
  const cleanType =
    baseType === 'audio/webm'
      ? 'audio/webm'
      : baseType === 'audio/ogg'
        ? 'audio/ogg'
        : baseType === 'audio/wav' || baseType === 'audio/x-wav'
          ? 'audio/wav'
          : baseType === 'audio/mpeg'
            ? 'audio/mpeg'
            : 'audio/mp4'
  const ext =
    cleanType === 'audio/webm'
      ? 'webm'
      : cleanType === 'audio/ogg'
        ? 'ogg'
        : cleanType === 'audio/wav'
          ? 'wav'
          : cleanType === 'audio/mpeg'
            ? 'mp3'
            : 'm4a'
  // Sarvam rejects MediaRecorder MIME strings containing codec params like "audio/webm;codecs=opus".
  const cleanAudio = new File([await audio.arrayBuffer()], `audio.${ext}`, {
    type: cleanType,
  })

  const form = new FormData()
  form.set('file', cleanAudio, `dictate.${ext}`)
  form.set('model', 'dictate-v1')
  form.set('mode', 'transcribe')
  if (/^[a-z]{2}-IN$/.test(lang)) form.set('language_code', lang)
  form.set('vocabulary', JSON.stringify(GYM_VOCABULARY))
  form.set(
    'context',
    JSON.stringify({
      app: 'NextSet',
      purpose,
      exercise,
      instruction:
        purpose === 'note'
          ? 'Workout session reflection note.'
          : 'Gym set log with weight in kg and rep count, possibly self-corrected.',
    }),
  )

  // Keep live conversational turns snappy by hitting Saaras v4 directly (~240ms).
  // Use Dictate v1 with a short timeout for set logging and workout notes.
  let dictateOk = false
  if (purpose !== 'ask') {
    try {
      const upstream = await fetch('https://api.sarvam.ai/v2/dictate', {
        method: 'POST',
        headers: { 'api-subscription-key': sarvamKey },
        body: form,
        signal: AbortSignal.timeout(2500),
      })
      if (upstream.ok) {
        const data = await upstream.json()
        const text = String(data?.transcript || data?.text || data?.output || '').trim()
        if (text) {
          dictateOk = true
          return sendJson(res, 200, { text, model: 'dictate-v1' })
        }
      }
    } catch {
      /* Fast fallback to Saaras v4 below */
    }
  }
  if (dictateOk) return

  // Fast fallback to Saaras v4
  const fbForm = new FormData()
  fbForm.set('file', cleanAudio, `set.${ext}`)
  fbForm.set('model', 'saaras:v4')
  fbForm.set('mode', 'codemix')
  if (/^[a-z]{2}-IN$/.test(lang)) fbForm.set('language_code', lang)
  const fbRes = await fetch('https://api.sarvam.ai/speech-to-text', {
    method: 'POST',
    headers: { 'api-subscription-key': sarvamKey },
    body: fbForm,
    signal: AbortSignal.timeout(15000),
  })
  if (!fbRes.ok) {
    return sendJson(res, 502, { error: 'Speech service is temporarily busy. Please try again.' })
  }
  const fbData = await fbRes.json()
  return sendJson(res, 200, {
    text: typeof fbData?.transcript === 'string' ? fbData.transcript.slice(0, 500) : '',
    model: 'saaras:v4',
  })
}

async function structureWorkoutChart(rawText, sarvamKey) {
  const res = await fetch('https://api.sarvam.ai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'api-subscription-key': sarvamKey,
    },
      body: JSON.stringify({
        model: 'sarvam-105b',
        reasoning_effort: null,
        max_tokens: 800,
        temperature: 0.1,
        messages: [
          {
            role: 'system',
            content:
              'Extract ONLY the exercises explicitly written in the workout chart (do NOT invent or add extra exercises). Return valid JSON array only: [{"name":"Exercise Name","sets":3,"reps":"8-10"}]. No markdown.',
          },
          { role: 'user', content: rawText.slice(0, 4000) },
        ],
      }),
    signal: AbortSignal.timeout(18000),
  })
  if (!res.ok) return []
  const data = await res.json()
  const content = String(data?.choices?.[0]?.message?.content || '')
    .replace(/```json|```/g, '')
    .trim()
  try {
    const parsed = JSON.parse(content)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((x) => x && typeof x.name === 'string')
      .slice(0, 12)
      .map((x) => ({
        name: x.name.trim().slice(0, 50),
        sets: Math.max(1, Math.min(8, Number(x.sets) || 3)),
        reps: String(x.reps || '8-12').slice(0, 16),
      }))
  } catch {
    return []
  }
}

export async function handleDocumentImport(req, res, sarvamKey) {
  if (req.method !== 'POST') return sendJson(res, 404, { error: 'Route not found.' })
  if (!sarvamKey) return sendJson(res, 503, { error: 'Sarvam API key is not configured.' })
  if (!reserveExtra()) return sendJson(res, 429, { error: 'Daily document import limit reached. Try again tomorrow.' })
  if (Number(req.headers['content-length']) > maxDocBytes) {
    return sendJson(res, 413, { error: 'Document too large (max 2 MB).' })
  }
  const raw = await readBody(req, maxDocBytes)
  if (!raw) return sendJson(res, 413, { error: 'Document too large (max 2 MB).' })

  const contentType = req.headers['content-type'] ?? ''
  if (contentType.includes('application/json')) {
    let body = {}
    try {
      body = JSON.parse(raw.toString('utf8') || '{}')
    } catch {
      return sendJson(res, 400, { error: 'Invalid JSON.' })
    }
    const text = String(body.text || '').trim()
    if (!text) return sendJson(res, 400, { error: 'Provide workout chart text or file.' })
    const exercises = await structureWorkoutChart(text, sarvamKey)
    return sendJson(res, 200, { exercises, rawText: text, source: 'text' })
  }

  const upload = await new Response(raw, { headers: { 'content-type': contentType } })
    .formData()
    .catch(() => null)
  const doc = upload?.get('file')
  if (!(doc instanceof File) || doc.size === 0) {
    return sendJson(res, 400, { error: 'Upload a PDF or image of your workout chart.' })
  }

  const lang = String(upload?.get('language_code') || 'en-IN')
  const docForm = new FormData()
  docForm.set('file', doc, doc.name || 'chart.png')
  docForm.set('language', /^[a-z]{2}-IN$/.test(lang) ? lang : 'en-IN')
  docForm.set('output_format', 'md')

  const jobRes = await fetch('https://api.sarvam.ai/doc-ai/v1/job/parse', {
    method: 'POST',
    headers: { 'api-subscription-key': sarvamKey },
    body: docForm,
    signal: AbortSignal.timeout(15000),
  })
  if (!jobRes.ok) {
    return sendJson(res, 502, { error: 'Sarvam Document AI could not accept this file.' })
  }
  const job = await jobRes.json()
  const jobId = job?.job_id
  if (!jobId) return sendJson(res, 502, { error: 'Missing Document AI job ID.' })

  let status = job?.status || 'pending'
  for (let i = 0; i < 12 && status !== 'completed' && status !== 'failed'; i++) {
    await new Promise((r) => setTimeout(r, 1200))
    const stRes = await fetch(`https://api.sarvam.ai/doc-ai/v1/job/${jobId}/status`, {
      headers: { 'api-subscription-key': sarvamKey },
      signal: AbortSignal.timeout(8000),
    })
    if (stRes.ok) {
      const stData = await stRes.json()
      status = stData?.status || status
    }
  }
  if (status !== 'completed') {
    return sendJson(res, 504, { error: 'Document AI is still processing. Try a smaller image.' })
  }

  const outRes = await fetch(`https://api.sarvam.ai/doc-ai/v1/job/${jobId}/results`, {
    headers: { 'api-subscription-key': sarvamKey },
    signal: AbortSignal.timeout(10000),
  })
  if (!outRes.ok) {
    return sendJson(res, 502, { error: 'Could not read Document AI results.' })
  }
  const outData = await outRes.json()
  // Extract ordered OCR text blocks directly so huge S3 source_file URLs never truncate chart rows.
  const extractedBlocks = []
  for (const docItem of outData?.documents || []) {
    for (const page of docItem?.pages || []) {
      const sorted = [...(page?.blocks || [])].sort(
        (a, b) => (a?.reading_order ?? 0) - (b?.reading_order ?? 0),
      )
      for (const blk of sorted) {
        if (blk?.text) extractedBlocks.push(String(blk.text).trim())
      }
    }
  }
  const rawText = (
    extractedBlocks.length ? extractedBlocks.join('\n') : JSON.stringify(outData)
  ).slice(0, 4000)
  const exercises = await structureWorkoutChart(rawText, sarvamKey)
  return sendJson(res, 200, { exercises, rawText, jobId, source: 'doc-ai' })
}

export async function handleSuggestPlan(req, res, sarvamKey) {
  if (req.method !== 'POST') return sendJson(res, 404, { error: 'Route not found.' })
  if (!sarvamKey) return sendJson(res, 503, { error: 'Sarvam API key is not configured.' })
  if (!reserveExtra()) return sendJson(res, 429, { error: 'Daily plan suggestion limit reached. Try again tomorrow.' })
  const raw = await readBody(req, 16 * 1024)
  if (!raw) return sendJson(res, 413, { error: 'Request too large.' })
  let body = {}
  try {
    body = JSON.parse(raw.toString('utf8') || '{}')
  } catch {
    return sendJson(res, 400, { error: 'Invalid JSON.' })
  }
  const goal = String(body.goal || 'Stay consistent').slice(0, 40)
  const level = String(body.level || 'Beginner').slice(0, 24)
  const minutes = Number(body.minutes) || 30
  const gym = body.gym !== false
  const focus = String(body.focus || 'Balanced full-body session').slice(0, 140)

  const aiRes = await fetch('https://api.sarvam.ai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'api-subscription-key': sarvamKey,
    },
      body: JSON.stringify({
        model: 'sarvam-105b',
        reasoning_effort: null,
        max_tokens: 600,
        temperature: 0.4,
      messages: [
        {
          role: 'system',
          content:
            'Design a concise workout plan as valid JSON only: {"name":"Short Plan Title","exercises":[{"name":"Exercise Name","sets":3,"reps":"8-10"}]}. Return 4 to 6 exercises. No markdown.',
        },
        {
          role: 'user',
          content: `Goal: ${goal}. Level: ${level}. Duration: ${minutes} min. Equipment: ${gym ? 'Full gym' : 'Bodyweight only'}. Focus: ${focus}.`,
        },
      ],
    }),
    signal: AbortSignal.timeout(20000),
  })
  if (!aiRes.ok) {
    return sendJson(res, 502, { error: 'Sarvam 105B plan generator is temporarily unavailable.' })
  }
  const data = await aiRes.json()
  const content = String(data?.choices?.[0]?.message?.content || '')
    .replace(/```json|```/g, '')
    .trim()
  try {
    const parsed = JSON.parse(content)
    const exercises = Array.isArray(parsed?.exercises)
      ? parsed.exercises
          .filter((x) => x && typeof x.name === 'string')
          .slice(0, 8)
          .map((x) => ({
            name: x.name.trim().slice(0, 50),
            sets: Math.max(1, Math.min(6, Number(x.sets) || 3)),
            reps: String(x.reps || '8-12').slice(0, 16),
          }))
      : []
    if (!exercises.length) throw Error('Empty plan')
    return sendJson(res, 200, {
      name: String(parsed?.name || focus).slice(0, 48),
      exercises,
    })
  } catch {
    return sendJson(res, 502, { error: 'Could not parse suggested plan.' })
  }
}

export async function handleReadiness(req, res, sarvamKey) {
  if (req.method !== 'POST') return sendJson(res, 404, { error: 'Route not found.' })
  const raw = await readBody(req, 16 * 1024)
  if (!raw) return sendJson(res, 413, { error: 'Request too large.' })
  let body = {}
  try {
    body = JSON.parse(raw.toString('utf8') || '{}')
  } catch {
    return sendJson(res, 400, { error: 'Invalid JSON.' })
  }

  const readiness = ['fresh', 'normal', 'beat'].includes(body.readiness)
    ? body.readiness
    : 'normal'
  const workoutName = String(body.workoutName || 'Today’s workout').slice(0, 60)
  const exercises = Array.isArray(body.exercises)
    ? body.exercises.slice(0, 8).map((x) => String(x).slice(0, 48))
    : []
  const broName = String(body.bro?.broName || 'Your Gym Bro').slice(0, 24)

  const fallback =
    readiness === 'beat'
      ? {
          readiness,
          setDelta: -1,
          swapLighter: true,
          advice: `${broName}: Running on fumes? I trimmed 1 set per lift and queued lighter variations so you keep momentum.`,
        }
      : readiness === 'fresh'
        ? {
            readiness,
            setDelta: 0,
            swapLighter: false,
            advice: `${broName}: Feeling locked in! Push for +2.5 kg or 1 extra rep on your top sets today.`,
          }
        : {
            readiness,
            setDelta: 0,
            swapLighter: false,
            advice: `${broName}: Normal readiness — hit your planned numbers with clean form.`,
          }

  if (!sarvamKey || readiness === 'normal') {
    return sendJson(res, 200, fallback)
  }
  if (!reserveExtra()) {
    return sendJson(res, 200, fallback)
  }

  try {
    const aiRes = await fetch('https://api.sarvam.ai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-subscription-key': sarvamKey,
      },
      body: JSON.stringify({
        model: 'sarvam-105b',
        reasoning_effort: null,
        max_tokens: 160,
        temperature: 0.5,
        messages: [
          {
            role: 'system',
            content: `You are ${broName}, a real gym bro. Return 1 short plain sentence (max 22 words, no markdown/emojis) explaining how you adjusted today's ${workoutName} for a lifter feeling "${readiness}".`,
          },
          {
            role: 'user',
            content: `Workout: ${workoutName}. Exercises: ${exercises.join(', ')}. Readiness: ${readiness}.`,
          },
        ],
      }),
      signal: AbortSignal.timeout(12000),
    })
    if (!aiRes.ok) return sendJson(res, 200, fallback)
    const data = await aiRes.json()
    const advice = String(data?.choices?.[0]?.message?.content || '')
      .replace(/[*_`#]/g, '')
      .trim()
      .slice(0, 220)
    return sendJson(res, 200, {
      ...fallback,
      advice: advice || fallback.advice,
    })
  } catch {
    return sendJson(res, 200, fallback)
  }
}

export async function handleAssistant(req, res, sarvamKey) {
  if (req.method !== 'POST') return sendJson(res, 404, { error: 'Route not found.' })
  const raw = await readBody(req, 24 * 1024)
  if (!raw) return sendJson(res, 413, { error: 'Request too large.' })
  let body = {}
  try {
    body = JSON.parse(raw.toString('utf8') || '{}')
  } catch {
    return sendJson(res, 400, { error: 'Invalid JSON.' })
  }
  const transcript = String(body.transcript || '').trim().slice(0, 400)
  if (!transcript) return sendJson(res, 400, { error: 'Speak a command or question first.' })
  const mode = body.mode === 'onboard' ? 'onboard' : 'global'
  const languageCode = /^[a-z]{2}-IN$/.test(body.languageCode) ? body.languageCode : 'hi-IN'
  const broGender = body.bro?.broGender === 'female' ? 'female' : 'male'
  const broName = String(body.bro?.broName || (broGender === 'female' ? 'Rhea' : 'Kabir')).slice(0, 24)

  if (!sarvamKey) {
    return sendJson(res, 200, {
      action: 'none',
      reply: 'Voice assistant is ready once connected.',
      audioBase64: null,
    })
  }
  if (!reserveExtra()) {
    return sendJson(res, 429, {
      action: 'none',
      reply: 'Daily voice assistant limit reached. Try again tomorrow.',
      audioBase64: null,
    })
  }

  if (mode === 'onboard') {
    let parsed = {
      goal: 'Build Muscle',
      level: 'Beginner',
      days: 3,
      gym: true,
      languageCode,
      broGender,
      reply: `Got it! Let's build your plan and hit your first session together.`,
    }
    try {
      const aiRes = await fetch('https://api.sarvam.ai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'api-subscription-key': sarvamKey,
        },
        body: JSON.stringify({
          model: 'sarvam-105b',
          reasoning_effort: 'low',
          max_tokens: 1500,
          temperature: 0.2,
          messages: [
            {
              role: 'system',
              content:
                'Extract onboarding preferences as valid JSON only: {"goal":"Build Muscle|Strength|Stay consistent|Lose Fat|Maintain|Athletic","level":"Beginner|Intermediate|Advanced","days":3,"gym":true,"languageCode":"en-IN|hi-IN|bn-IN|ta-IN|te-IN|kn-IN|ml-IN|mr-IN|gu-IN|pa-IN|od-IN","broGender":"male|female","reply":"1 short welcoming sentence in their chosen language"}. No markdown.',
            },
            { role: 'user', content: transcript },
          ],
        }),
        signal: AbortSignal.timeout(15000),
      })
      if (aiRes.ok) {
        const data = await aiRes.json()
        const txt = String(data?.choices?.[0]?.message?.content || '')
          .replace(/```json|```/g, '')
          .trim()
        const obj = JSON.parse(txt)
        parsed = { ...parsed, ...obj }
      }
    } catch {
      /* Use safe defaults */
    }
    let audioBase64 = null
    if (body.speak !== false && parsed.reply) {
      try {
        const tts = await fetch('https://api.sarvam.ai/text-to-speech', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'api-subscription-key': sarvamKey,
          },
          body: JSON.stringify({
            text: parsed.reply,
            target_language_code: parsed.languageCode || languageCode,
            model: 'bulbul:v3',
            speaker: parsed.broGender === 'female' ? 'priya' : 'shubh',
          }),
          signal: AbortSignal.timeout(12000),
        })
        if (tts.ok) {
          const td = await tts.json()
          audioBase64 = td?.audios?.[0] ?? null
        }
      } catch {}
    }
    return sendJson(res, 200, { ...parsed, audioBase64 })
  }

  // Global multi-action agentic Gym Bro assistant — complete allowlisted registry over all NextSet store mutations
  const ALLOWED_ACTIONS = new Set([
    'none',
    'nav_home',
    'nav_progress',
    'nav_history',
    'nav_plans',
    'nav_bro',
    'nav_edit_profile',
    'nav_profile',
    'start_workout',
    'quick_workout',
    'switch_workout',
    'swap_exercise',
    'update_exercise_target',
    'add_exercise_to_plan',
    'remove_exercise_from_plan',
    'create_custom_workout',
    'delete_custom_workout',
    'log_set',
    'skip_set',
    'skip_exercise',
    'skip_rest',
    'add_rest',
    'finish_workout',
    'add_session_note',
    'set_readiness',
    'set_language',
    'set_voice',
    'set_bar_weight',
    'set_hands_free',
    'set_goal',
    'set_level',
    'set_equipment',
    'set_goal_days',
    'set_session_minutes',
    'set_bro_name',
    'set_bro_personality',
    'set_bro_tier',
    'set_bro_gender',
  ])
  const VALID_LANGS = new Set([
    'en-IN', 'hi-IN', 'bn-IN', 'ta-IN', 'te-IN', 'kn-IN', 'ml-IN', 'mr-IN', 'gu-IN', 'pa-IN', 'od-IN',
  ])
  const stats = body.stats && typeof body.stats === 'object' ? body.stats : {}
  const personality = body.bro?.broPersonality || 'roast'
  const tier = body.bro?.broTier || 'stronger'
  const rawHistory = Array.isArray(body.history) ? body.history.slice(-6) : []
  const chatHistory = rawHistory
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string' && m.text.trim())
    .map((m) => ({
      role: m.role,
      content:
        m.role === 'assistant'
          ? JSON.stringify({
              reply: m.text.trim().slice(0, 260),
              emotion: 'proud',
              actions: [],
            })
          : m.text.trim().slice(0, 260),
    }))

  let actions = []
  let switchTarget = ''
  let emotion = 'proud'
  let reply = ''
  let speakLang = languageCode
  let speakGender = broGender

  const agentPrompt =
    `You are ${broName}, a real ${broGender} gym bro and FULL-CAPABILITY voice agent inside NextSet (personality: ${personality}, strength tier: ${tier}). ` +
    `You know every screen and built-in feature:\n` +
    `- Today (/home): active workout, readiness (fresh/normal/beat), 10-min quick start, weekly tracker, Gym Bro card.\n` +
    `- Progress (/analytics): weekly goal, flexible streak, 4-week Est. 1RM chart, PRs.\n` +
    `- History (/history): completed sessions and dictated workout notes.\n` +
    `- Plans (/plans): switch routines, Sarvam Document AI Upload Photo/PDF chart import (images or PDFs up to 2 MB), AI Plan Generator, Create Custom Plan/Exercises.\n` +
    `- Customize Gym Bro (/edit-bro): gender (Kabir/Rhea), name, personality, strength tier, 11-language voice.\n` +
    `- Edit Profile & Plan (/edit-profile): body stats, goal, level, days/week, minutes, equipment, language.\n` +
    `- Profile (/profile): voice toggle, sync, sign out, delete account.\n` +
    `- Active Workout (/workout): voice set logging, plate math (20/15 kg bar), warm-up ramp, hands-free loop, rest clock, exercise swaps, PR badges.\n\n` +
    `Return ONLY valid JSON (no markdown, no code fences):\n` +
    `{"reply":"1-2 crisp natural spoken sentences","emotion":"hyped|roasting|proud|focused","actions":[{"action":"<name>","params":{}}]}\n` +
    `You may return 0, 1, or MULTIPLE actions in "actions" when the user asks for several changes in one sentence (e.g. set_readiness + swap_exercise + start_workout).\n` +
    `CRITICAL: Use actions: [] for ANY question — including "आज क्या workout करना है?", "अच्छा आज workout कौन सा करना है?", "what is today's workout?", "what is my PR?", "how many sets?", or advice! NEVER emit nav_home or any nav_* unless the user explicitly commands you to open/navigate to a screen (e.g. "open Progress", "go to Plans", "take me home") OR asks how to upload/import a workout chart/PDF (-> nav_plans).\n\n` +
    `Available actions & params:\n` +
    `- nav_home | nav_progress | nav_history | nav_plans | nav_bro | nav_edit_profile | nav_profile (when user asks how to import/upload a workout PDF/photo -> emit nav_plans and tell them to use Upload Photo / PDF there!)\n` +
    `- switch_workout: {"workoutName":"exact name from availableWorkouts"}\n` +
    `- swap_exercise: {"fromExercise":"existing exercise","toExercise":"replacement exercise"}\n` +
    `- update_exercise_target: {"exerciseName":"existing exercise","sets":4,"reps":"8"}\n` +
    `- add_exercise_to_plan: {"name":"Exercise","sets":3,"reps":"10-12"}\n` +
    `- remove_exercise_from_plan: {"exerciseName":"existing exercise"}\n` +
    `- create_custom_workout: {"name":"Plan Title","exercises":[{"name":"Exercise","sets":3,"reps":"8-10"}]}\n` +
    `- delete_custom_workout: {"workoutName":"custom plan name"}\n` +
    `- start_workout / quick_workout\n` +
    `- log_set: {"weight":"80","reps":"10"} (when active workout is true)\n` +
    `- skip_set | skip_exercise | skip_rest | finish_workout\n` +
    `- add_rest: {"seconds":15}\n` +
    `- add_session_note: {"note":"text"}\n` +
    `- set_readiness: {"level":"fresh|normal|beat"}\n` +
    `- set_language: {"languageCode":"en-IN|hi-IN|bn-IN|ta-IN|te-IN|kn-IN|ml-IN|mr-IN|gu-IN|pa-IN|od-IN"}\n` +
    `- set_voice: {"enabled":true|false}\n` +
    `- set_bar_weight: {"kg":20|15}\n` +
    `- set_hands_free: {"enabled":true|false}\n` +
    `- set_goal: {"goal":"Build Muscle|Strength|Stay consistent|Lose Fat|Maintain|Athletic"}\n` +
    `- set_level: {"level":"Beginner|Intermediate|Advanced"}\n` +
    `- set_equipment: {"gym":true|false}\n` +
    `- set_goal_days: {"days":2|3|4|5|6}\n` +
    `- set_session_minutes: {"minutes":10|20|30|35|60}\n` +
    `- set_bro_name: {"name":"Arjun"}\n` +
    `- set_bro_personality: {"personality":"roast|hype|stoic|science"}\n` +
    `- set_bro_tier: {"tier":"stronger|equal|beginner"}\n` +
    `- set_bro_gender: {"gender":"male|female"}\n\n` +
    `Speech rules: Match user language/script. NEVER say shorthand ("60kg x 10", "3x10", "est1RMPR", "1RM"). Speak naturally (Hindi: "60 किलो के 10 रेप्स", "3 सेट 8 से 10 रेप्स", "एक रेप मैक्स 80 किलो"; Marathi: "60 किलो चे 10 रेप्स"; English: "60 kilos for 10 reps", "estimated one-rep max of 80 kilos"). NEVER claim you cannot update a plan or setting listed above.\n` +
    `User context: ${JSON.stringify(stats).slice(0, 3200)}`

  const llmStart = Date.now()
  let llmOk = false
  try {
    const aiRes = await fetch('https://api.sarvam.ai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-subscription-key': sarvamKey,
      },
      body: JSON.stringify({
        model: 'sarvam-105b',
        reasoning_effort: null,
        max_tokens: 700,
        temperature: 0.3,
        messages: [
          { role: 'system', content: agentPrompt },
          ...chatHistory,
          { role: 'user', content: transcript },
        ],
      }),
      signal: AbortSignal.timeout(12000),
    })
    if (aiRes.ok) {
      const data = await aiRes.json()
      const rawTxt = String(data?.choices?.[0]?.message?.content || '')
        .replace(/<think>[\s\S]*?<\/think>/gi, '')
        .replace(/```json|```/gi, '')
        .trim()
      const jsonMatch = rawTxt.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        try {
          const obj = JSON.parse(jsonMatch[0])
          if (typeof obj.reply === 'string' && obj.reply.trim()) {
            reply = obj.reply.replace(/[*_`#]/g, '').trim().slice(0, 320)
            llmOk = true
          }
          if (['hyped', 'roasting', 'proud', 'focused'].includes(obj.emotion)) {
            emotion = obj.emotion
          }
          if (Array.isArray(obj.actions)) {
            actions = obj.actions
              .filter((a) => a && typeof a.action === 'string' && ALLOWED_ACTIONS.has(a.action) && a.action !== 'none')
              .slice(0, 6)
              .map((a) => ({
                action: a.action,
                params: a.params && typeof a.params === 'object' ? a.params : {},
              }))
          } else if (typeof obj.action === 'string' && ALLOWED_ACTIONS.has(obj.action) && obj.action !== 'none') {
            actions = [{ action: obj.action, params: obj.params && typeof obj.params === 'object' ? obj.params : {} }]
          }
        } catch {}
      }
      if (!reply && rawTxt && !rawTxt.startsWith('{')) {
        reply = rawTxt.replace(/[*_`#]/g, '').trim().slice(0, 320)
        llmOk = true
      }
    }
  } catch {}
  const llmMs = Date.now() - llmStart

  for (const act of actions) {
    if ((act.action === 'switch_workout' || act.action === 'start_workout') && typeof act.params.workoutName === 'string') {
      switchTarget = act.params.workoutName.trim().slice(0, 60)
    }
    if (act.action === 'set_language' && VALID_LANGS.has(act.params.languageCode)) {
      speakLang = act.params.languageCode
    }
    if (act.action === 'set_bro_gender' && (act.params.gender === 'male' || act.params.gender === 'female')) {
      speakGender = act.params.gender
    }
  }

  // Fallback regex only if the LLM failed or returned empty
  if (!llmOk && !actions.length) {
    const tLower = transcript.toLowerCase().trim()
    if (/\b(import|upload|chart|pdf|plan.*add|add.*plan)\b/.test(tLower)) {
      actions = [{ action: 'nav_plans', params: {} }]
    } else if (/\b(start workout|begin workout|shuru)\b/.test(tLower)) {
      actions = [{ action: 'start_workout', params: {} }]
    } else if (/\b(quick|10 min)\b/.test(tLower)) {
      actions = [{ action: 'quick_workout', params: {} }]
    } else if (/\b(beat|tired|sore|thak)\b/.test(tLower)) {
      actions = [{ action: 'set_readiness', params: { level: 'beat' } }]
    } else if (/\b(fresh|energized)\b/.test(tLower)) {
      actions = [{ action: 'set_readiness', params: { level: 'fresh' } }]
    }
  }

  const primaryAction = actions[0]?.action || 'none'
  const primaryParams = actions[0]?.params || {}

  if (!reply) {
    const topRecs = Array.isArray(stats.exerciseRecords)
      ? stats.exerciseRecords
          .slice(0, 3)
          .map((r) => `${r.name}: ${r.estimatedOneRepMax || r.lastSet || r.last}`)
          .join(', ')
      : ''
    reply =
      primaryAction === 'nav_progress'
        ? `Opening Progress! You have logged ${stats.weeklyDays ?? 0} of ${stats.goalDays ?? 4} days this week.`
        : primaryAction === 'nav_bro'
          ? `Opening ${broName}'s customization screen.`
          : primaryAction === 'nav_plans'
            ? `Opening the Plans tab — tap Upload Photo or PDF to import your workout chart with Document AI!`
            : primaryAction === 'nav_history'
              ? `Opening your workout history.`
              : primaryAction === 'start_workout' || primaryAction === 'quick_workout'
                ? `Let's get after ${switchTarget || stats.activeWorkoutName || 'today’s workout'} — starting now!`
                : primaryAction === 'set_readiness'
                  ? `Got it, updated your readiness to ${primaryParams.level || 'normal'}.`
                  : topRecs && /\bpr\b|प्र|रिकॉर्ड/i.test(transcript)
                    ? `Your current PRs are ${topRecs}.`
                    : `Sorry, I missed that for a second — say it again?`
  }

  let audioBase64 = null
  const ttsStart = Date.now()
  if (body.speak !== false && reply) {
    try {
      const tts = await fetch('https://api.sarvam.ai/text-to-speech', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'api-subscription-key': sarvamKey,
        },
        body: JSON.stringify({
          text: humanizeForSpeech(reply, speakLang),
          target_language_code: speakLang,
          model: 'bulbul:v3',
          speaker: speakGender === 'female' ? 'priya' : 'shubh',
        }),
        signal: AbortSignal.timeout(10000),
      })
      if (tts.ok) {
        const td = await tts.json()
        audioBase64 = td?.audios?.[0] ?? null
      }
    } catch {}
  }
  const ttsMs = body.speak !== false ? Date.now() - ttsStart : 0

  return sendJson(res, 200, {
    action: primaryAction,
    params: primaryParams,
    actions,
    emotion,
    switchWorkout: switchTarget,
    reply,
    audioBase64,
    llmOk,
    llmMs,
    ttsMs,
  })
}
