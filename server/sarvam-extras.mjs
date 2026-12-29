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

  // Global voice-first app navigation + stats + agentic Gym Bro assistant
  const tLower = transcript.toLowerCase().trim()
  const isQuestion =
    /\?/.test(tLower) ||
    /\b(what|what's|whats|which|when|how\s+much|how\s+many|did\s+i|have\s+i|is\s+my|are\s+my|kya|kitna|kitni|kitne|kab|kaun|batao)\b/.test(
      tLower,
    )
  const hasNavVerb = /\b(open|go\s+to|take\s+me|navigate|show\s+me|switch\s+to|view|see|kholo|dikhao)\b/.test(
    tLower,
  )
  let action = 'none'
  if (/\b(quick|10 min|ten min|jaldi)\b/.test(tLower) && !isQuestion) action = 'quick_workout'
  else if (
    !isQuestion &&
    /\b(start|begin|resume|shuru)\b.*\b(workout|session|train|gym|leg|push|pull|karo|karte)\b|\blet'?s train\b|\bworkout\s+shuru\b/.test(tLower)
  ) action = 'start_workout'
  else if (
    !isQuestion &&
    /\b(customize|change|edit|configure|switch)\b.*\b(gym\s*bro|bro|partner|coach|rhea|kabir)\b/.test(tLower)
  ) action = 'nav_bro'
  else if (
    !isQuestion &&
    (
      (/\b(progress|analytics|chart|charts|streak|prs?|personal\s+records?|records?|stats)\b/.test(tLower) &&
        (hasNavVerb || /\bshow\b/.test(tLower))) ||
      /^\s*(my\s+)?(progress|analytics|prs?)\s*[.!]*$/.test(tLower)
    )
  ) action = 'nav_progress'
  else if (
    !isQuestion &&
    /\b(plans?|import|document|custom)\b/.test(tLower) &&
    (hasNavVerb || /\bshow\b/.test(tLower))
  ) action = 'nav_plans'
  else if (
    !isQuestion &&
    /\b(history|past|previous|purane)\b/.test(tLower) &&
    (hasNavVerb || /\bshow\b/.test(tLower))
  ) action = 'nav_history'
  else if (!isQuestion && /\b(edit profile|edit plan|change plan)\b/.test(tLower)) action = 'nav_edit_profile'
  else if (
    !isQuestion &&
    /\b(profile|settings|language|account|bhasha)\b/.test(tLower) &&
    (hasNavVerb || /\b(show|change)\b/.test(tLower))
  ) action = 'nav_profile'
  else if (
    !isQuestion &&
    /\b(home|today|dashboard)\b/.test(tLower) &&
    (hasNavVerb || /\b(show|back)\b/.test(tLower))
  ) action = 'nav_home'
  else if (!isQuestion && /\b(beat|tired|exhausted|sore|thak|low energy)\b/.test(tLower)) action = 'set_readiness_beat'
  else if (!isQuestion && /\b(fresh|energized|strong|hyped|full energy)\b/.test(tLower)) action = 'set_readiness_fresh'
  else if (!isQuestion && /\b(normal readiness|feeling normal|back to normal)\b/.test(tLower)) action = 'set_readiness_normal'

  const stats = body.stats && typeof body.stats === 'object' ? body.stats : {}
  const personality = body.bro?.broPersonality || 'roast'
  const tier = body.bro?.broTier || 'stronger'
  let switchTarget = ''
  if (Array.isArray(stats.availableWorkouts)) {
    const found = stats.availableWorkouts.find((name) =>
      tLower.includes(String(name).toLowerCase()),
    )
    if (found && /\b(switch|change|use|open|select|load|set)\b/.test(tLower)) {
      switchTarget = String(found)
    }
  }

  const rawHistory = Array.isArray(body.history) ? body.history.slice(-6) : []
  const chatHistory = rawHistory
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string' && m.text.trim())
    .map((m) => ({ role: m.role, content: m.text.trim().slice(0, 260) }))

  let reply = ''
  const emotion =
    action === 'set_readiness_beat'
      ? 'focused'
      : action === 'start_workout' || action === 'quick_workout'
        ? 'hyped'
        : 'proud'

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
        max_tokens: 220,
        temperature: 0.6,
        messages: [
          {
            role: 'system',
            content:
              `You are ${broName}, a real ${broGender} gym bro and training partner inside NextSet (personality: ${personality}, strength tier: ${tier}). ` +
              `Reply naturally like a close gym friend talking aloud (1 to 2 crisp spoken sentences, no markdown, no emojis). ` +
              `Match the user's language and script (Hindi/Hinglish/English/regional). ` +
              `NEVER write shorthand like "60kg x 10", "3x10", "est1RMPR", "1RM", or field names. Always say numbers the way humans speak them: e.g. in Hindi "60 किलो के 10 रेप्स", "3 सेट 8 से 10 रेप्स", "एक रेप मैक्स 80 किलो"; in English "60 kilos for 10 reps", "3 sets of 8 to 10 reps", "estimated one-rep max of 80 kilos". ` +
              `Use the user's real NextSet data (activeWorkoutPlan with exact exercises/sets/reps, allPlans for switching days, and exerciseRecords with lastSet and estimatedOneRepMax). Quote exact sets, reps, and weights directly when asked. ` +
              `Remember prior messages in this chat for follow-up questions. ` +
              `User context: ${JSON.stringify(stats).slice(0, 3200)}`,
          },
          ...chatHistory,
          { role: 'user', content: transcript },
        ],
      }),
      signal: AbortSignal.timeout(12000),
    })
    if (aiRes.ok) {
      const data = await aiRes.json()
      const txt = String(data?.choices?.[0]?.message?.content || '')
        .replace(/<think>[\s\S]*?<\/think>/gi, '')
        .replace(/[*_`#]/g, '')
        .trim()
        .slice(0, 320)
      if (txt) {
        reply = txt
        llmOk = true
      }
    }
  } catch {}
  const llmMs = Date.now() - llmStart

  if (!reply) {
    const topRecs = Array.isArray(stats.exerciseRecords)
      ? stats.exerciseRecords
          .slice(0, 3)
          .map((r) => `${r.name}: ${r.estimatedOneRepMax || r.lastSet || r.last}`)
          .join(', ')
      : ''
    reply =
      action === 'nav_progress'
        ? `Opening Progress! You have logged ${stats.weeklyDays ?? 0} of ${stats.goalDays ?? 4} days this week.`
        : action === 'nav_bro'
          ? `Opening ${broName}'s customization screen.`
          : action === 'nav_plans'
            ? `Opening your workout plans.`
            : action === 'nav_history'
              ? `Opening your workout history.`
              : action === 'start_workout' || action === 'quick_workout'
                ? `Let's get after ${stats.activeWorkoutName || 'today’s workout'} — starting now!`
                : action === 'set_readiness_beat'
                  ? `Got it, adjusted today for lower energy. Move clean!`
                  : action === 'set_readiness_fresh'
                    ? `Love that energy! Push for a PR today.`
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
          text: humanizeForSpeech(reply, languageCode),
          target_language_code: languageCode,
          model: 'bulbul:v3',
          speaker: broGender === 'female' ? 'priya' : 'shubh',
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
    action,
    emotion,
    switchWorkout: switchTarget,
    reply,
    audioBase64,
    llmOk,
    llmMs,
    ttsMs,
  })
}
