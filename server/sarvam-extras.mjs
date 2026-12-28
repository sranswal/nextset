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

export async function handleDictate(req, res, sarvamKey) {
  if (req.method !== 'POST') return sendJson(res, 404, { error: 'Route not found.' })
  if (!sarvamKey) return sendJson(res, 503, { error: 'Sarvam API key is not configured.' })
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
  const baseType = (audio.type || 'audio/mp4').split(';')[0].trim()
  const ext = baseType.includes('webm') ? 'webm' : baseType.includes('ogg') ? 'ogg' : 'm4a'

  const form = new FormData()
  form.set('file', audio, `dictate.${ext}`)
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

  let dictateOk = false
  try {
    const upstream = await fetch('https://api.sarvam.ai/v2/dictate', {
      method: 'POST',
      headers: { 'api-subscription-key': sarvamKey },
      body: form,
      signal: AbortSignal.timeout(6000),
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
  if (dictateOk) return

  // Fast fallback to Saaras v4
  const fbForm = new FormData()
  fbForm.set('file', audio, `set.${ext}`)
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
      reasoning_effort: 'low',
      max_tokens: 1200,
      temperature: 0.2,
      messages: [
        {
          role: 'system',
          content:
            'Extract exercises from the workout chart into a JSON array only: [{"name":"Exercise Name","sets":3,"reps":"8-10"}]. Return valid JSON array only, no markdown.',
        },
        { role: 'user', content: rawText.slice(0, 3000) },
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
  const rawText = JSON.stringify(outData).slice(0, 3000)
  const exercises = await structureWorkoutChart(rawText, sarvamKey)
  return sendJson(res, 200, { exercises, rawText, jobId, source: 'doc-ai' })
}

export async function handleSuggestPlan(req, res, sarvamKey) {
  if (req.method !== 'POST') return sendJson(res, 404, { error: 'Route not found.' })
  if (!sarvamKey) return sendJson(res, 503, { error: 'Sarvam API key is not configured.' })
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
      reasoning_effort: 'low',
      max_tokens: 1200,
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
  const tLower = transcript.toLowerCase()
  let action = 'none'
  if (/\b(quick|10 min|ten min)\b/.test(tLower)) action = 'quick_workout'
  else if (/\b(start|begin|resume)\b.*\b(workout|session|train|gym)\b|\blet'?s train\b/.test(tLower)) action = 'start_workout'
  else if (/\b(progress|analytics|chart|streak)\b/.test(tLower) && /\b(show|open|go|see|view)\b/.test(tLower)) action = 'nav_progress'
  else if (/\b(plans?|import|document|custom)\b/.test(tLower) && /\b(show|open|go|see|view)\b/.test(tLower)) action = 'nav_plans'
  else if (/\b(history|past|previous)\b/.test(tLower) && /\b(show|open|go|see|view)\b/.test(tLower)) action = 'nav_history'
  else if (/\b(edit profile|edit plan|customize)\b/.test(tLower)) action = 'nav_edit_profile'
  else if (/\b(profile|settings|language|account)\b/.test(tLower) && /\b(show|open|go|see|view)\b/.test(tLower)) action = 'nav_profile'
  else if (/\b(home|today)\b/.test(tLower) && /\b(show|open|go|back)\b/.test(tLower)) action = 'nav_home'
  else if (/\b(beat|tired|exhausted|sore)\b/.test(tLower)) action = 'set_readiness_beat'
  else if (/\b(fresh|energized|strong|hyped)\b/.test(tLower)) action = 'set_readiness_fresh'
  else if (/\b(normal readiness|feeling normal|back to normal)\b/.test(tLower)) action = 'set_readiness_normal'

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

  let reply = ''
  const emotion =
    action === 'set_readiness_beat'
      ? 'focused'
      : action === 'start_workout' || action === 'quick_workout'
        ? 'hyped'
        : 'proud'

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
        temperature: 0.6,
        messages: [
          {
            role: 'system',
            content:
              `You are ${broName}, a real ${broGender} gym bro and training partner inside the NextSet app (personality: ${personality}, strength tier: ${tier}). ` +
              `Reply naturally as a friend and coach in ${languageCode} (1 to 2 short spoken sentences, no markdown, no emojis). ` +
              `Use the user's real NextSet data to answer questions accurately (PRs, weights, weekly goal, today's workout, notes). ` +
              `If they just say hi or chat casually, respond warmly in character. ` +
              `User context: ${JSON.stringify(stats).slice(0, 1500)}`,
          },
          { role: 'user', content: transcript },
        ],
      }),
      signal: AbortSignal.timeout(20000),
    })
    if (aiRes.ok) {
      const data = await aiRes.json()
      const txt = String(data?.choices?.[0]?.message?.content || '')
        .replace(/[*_`#]/g, '')
        .trim()
        .slice(0, 320)
      if (txt) reply = txt
    }
  } catch {}

  if (!reply) {
    reply =
      action === 'nav_progress'
        ? `Opening your Progress! You have logged ${stats.weeklyDays ?? 0} of ${stats.goalDays ?? 3} days this week.`
        : `Hey, I'm ${broName} — ready when you are! Ask about your PRs, today's ${stats.activeWorkoutName || 'workout'}, or tell me to start.`
  }

  let audioBase64 = null
  if (body.speak !== false && reply) {
    try {
      const tts = await fetch('https://api.sarvam.ai/text-to-speech', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'api-subscription-key': sarvamKey,
        },
        body: JSON.stringify({
          text: reply,
          target_language_code: languageCode,
          model: 'bulbul:v3',
          speaker: broGender === 'female' ? 'priya' : 'shubh',
        }),
        signal: AbortSignal.timeout(12000),
      })
      if (tts.ok) {
        const td = await tts.json()
        audioBase64 = td?.audios?.[0] ?? null
      }
    } catch {}
  }

  return sendJson(res, 200, { action, emotion, switchWorkout: switchTarget, reply, audioBase64 })
}
