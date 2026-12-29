import { useEffect, useRef, useState } from 'react'
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native'
import Constants from 'expo-constants'
import { router, usePathname } from 'expo-router'
import { Icon, Tap, c, s } from '@/components/Kit'
import { VoiceSet } from '@/components/VoiceSet'
import { GymBroAvatar } from '@/components/GymBroAvatar'
import { useCoach } from '@/components/coach'
import {
  defaultBro,
  resolveBro,
  type BroEmotion,
  type BroPersonality,
  type BroTier,
} from '@/constants/gymbro'
import { EXERCISES } from '@/constants/exercises'
import { COACH_LANGUAGES, getCoachLanguage } from '@/constants/languages'
import { choices, goals, levels, plan, trainingDays } from '@/constants/training'
import { useAuthStore } from '@/stores/authStore'
import {
  getActiveWorkout,
  resolveExercise,
  useWorkoutStore,
} from '@/stores/workoutStore'
import { newSessionId, saveSessionNote } from '@/services/workouts/workoutService'

type ChatMsg = {
  id: string
  role: 'user' | 'assistant'
  text: string
}

type AgentActionItem = {
  action: string
  params?: Record<string, any>
}

export function CenterVoiceOrb({ onPress }: { onPress: () => void }) {
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', top: -14 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Talk to Gym Bro"
        onPress={onPress}
        style={({ pressed }) => ({
          width: 60,
          height: 60,
          borderRadius: 30,
          backgroundColor: c.primary,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 4,
          borderColor: '#161719',
          shadowColor: c.primary,
          shadowOpacity: 0.45,
          shadowRadius: 12,
          elevation: 8,
          transform: [{ scale: pressed ? 0.94 : 1 }],
        })}
      >
        <Icon name="mic" color={c.background} size={28} />
      </Pressable>
    </View>
  )
}

export function GymBroVoiceModal({
  visible,
  onClose,
}: {
  visible: boolean
  onClose: () => void
}) {
  const [messages, setMessages] = useState<ChatMsg[]>([])
  const [draft, setDraft] = useState('')
  const [statusBadge, setStatusBadge] = useState('')
  const [emotion, setEmotion] = useState<BroEmotion>('focused')
  const [busy, setBusy] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [micPhase, setMicPhase] = useState<
    'idle' | 'preparing' | 'recording' | 'sending'
  >('idle')
  const [autoLoop, setAutoLoop] = useState(true)
  const [listenTick, setListenTick] = useState(0)
  const navTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const loopTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const scrollRef = useRef<ScrollView | null>(null)
  const visibleRef = useRef(visible)
  const autoLoopRef = useRef(autoLoop)
  visibleRef.current = visible
  autoLoopRef.current = autoLoop

  const user = useAuthStore((st) => st.user)
  const st = useWorkoutStore()
  const pathname = usePathname()
  const { silence, playAudio } = useCoach()

  // Hands-free web barge-in: uses browser AEC (echoCancellation: true) to detect
  // when the user speaks over Kabir's TTS, pauses speech, and opens the mic automatically.
  useEffect(() => {
    if (Platform.OS !== 'web' || !visible || !speaking || !autoLoop) return
    const nav = (globalThis as any).navigator
    const AudioCtx =
      (globalThis as any).AudioContext ||
      (globalThis as any).webkitAudioContext
    if (!nav?.mediaDevices?.getUserMedia || !AudioCtx) return

    let cancelled = false
    let stream: MediaStream | null = null
    let ctx: AudioContext | null = null
    let timer: ReturnType<typeof setInterval> | undefined

    const cleanup = () => {
      if (timer) clearInterval(timer)
      if (stream) {
        stream.getTracks().forEach((t) => {
          try {
            t.stop()
          } catch {}
        })
        stream = null
      }
      if (ctx) {
        void ctx.close().catch(() => {})
        ctx = null
      }
    }

    const startedAt = Date.now()
    let loudSince = 0
    void nav.mediaDevices
      .getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      })
      .then((sStream: MediaStream) => {
        if (cancelled) {
          sStream.getTracks().forEach((t) => t.stop())
          return
        }
        stream = sStream
        ctx = new AudioCtx()
        const src = ctx!.createMediaStreamSource(stream)
        const analyser = ctx!.createAnalyser()
        analyser.fftSize = 512
        src.connect(analyser)
        const buf = new Uint8Array(analyser.fftSize)
        timer = setInterval(() => {
          if (cancelled || Date.now() - startedAt < 350) return
          analyser.getByteTimeDomainData(buf)
          let sumSq = 0
          for (let i = 0; i < buf.length; i++) {
            const v = (buf[i] - 128) / 128
            sumSq += v * v
          }
          const rms = Math.sqrt(sumSq / buf.length)
          if (rms > 0.085) {
            if (!loudSince) loudSince = Date.now()
            else if (Date.now() - loudSince >= 260) {
              cleanup()
              silence()
              setSpeaking(false)
              setStatusBadge('Listening to your interruption…')
              setListenTick((n) => n + 1)
            }
          } else {
            loudSince = 0
          }
        }, 60)
      })
      .catch(() => {})

    return () => {
      cancelled = true
      cleanup()
    }
  }, [visible, speaking, autoLoop, silence])

  useEffect(() => {
    if (visible) {
      setMessages([])
      setDraft('')
      setStatusBadge('')
      setEmotion('hyped')
      setSpeaking(false)
      const t = setTimeout(() => {
        if (visibleRef.current && autoLoopRef.current) {
          setListenTick((n) => n + 1)
        }
      }, 240)
      return () => {
        clearTimeout(t)
        clearTimeout(navTimer.current)
        clearTimeout(loopTimer.current)
      }
    } else {
      clearTimeout(navTimer.current)
      clearTimeout(loopTimer.current)
      setSpeaking(false)
      silence()
    }
  }, [visible, silence])

  useEffect(() => {
    if (messages.length) {
      const t = setTimeout(
        () => scrollRef.current?.scrollToEnd({ animated: true }),
        60,
      )
      return () => clearTimeout(t)
    }
  }, [messages])

  if (!user || !st.prefs) return null
  const p = st.prefs
  const bro = resolveBro(p.bro)
  const voiceEndpoint = Constants.expoConfig?.extra?.voiceEndpoint as
    | string
    | undefined

  let pendingNavRoute = ''
  function queueNavigate(route: string, label: string) {
    const normalized = route.replace(/\/$/, '')
    const cur = (pathname || '').replace(/\/$/, '')
    if (cur === normalized || (normalized === '/home' && (!cur || cur === '/'))) {
      return ''
    }
    pendingNavRoute = route
    return label
  }

  function scheduleNextListen() {
    if (!visibleRef.current || !autoLoopRef.current) return
    clearTimeout(loopTimer.current)
    loopTimer.current = setTimeout(() => {
      if (visibleRef.current && autoLoopRef.current) {
        setListenTick((n) => n + 1)
      }
    }, 350)
  }

  async function handleVoiceCommand(transcript: string, fromVoice = true) {
    const clean = transcript.trim()
    if (!clean || !voiceEndpoint || !user) return
    const endpoint = voiceEndpoint.replace(/\/voice\/set$/, '/voice/assistant')
    const priorHistory = messages.slice(-6).map((m) => ({
      role: m.role,
      text: m.text,
    }))
    setMessages((prev) => [
      ...prev,
      { id: 'u-' + Date.now(), role: 'user', text: clean },
    ])
    setDraft('')
    setBusy(true)
    setStatusBadge('')
    setSpeaking(false)
    clearTimeout(loopTimer.current)
    try {
      const curState = useWorkoutStore.getState()
      const curPrefs = curState.prefs ?? p
      const curBro = resolveBro(curPrefs.bro)
      const exerciseRecords = Object.entries(curState.exerciseHistory).map(
        ([k, v]) => ({
          name: resolveExercise(k)?.name ?? k,
          lastSet: v.lastWeight
            ? `${v.lastWeight} kg for ${v.lastReps} reps`
            : `${v.lastReps} reps`,
          estimatedOneRepMax: v.pr1 ? `${v.pr1} kg` : undefined,
        }),
      )
      const allWorkoutObjects = [
        ...(curState.customWorkouts ?? []),
        ...choices(curPrefs),
      ]
      const availableWorkouts = allWorkoutObjects.map((w) => w.name)
      const summarizeWorkout = (
        w: (typeof allWorkoutObjects)[number],
        useSwaps = false,
      ) => {
        const tmpl = w.id.startsWith('custom-') ? w : plan(curPrefs, w.id)
        return {
          name: tmpl.name,
          minutes: tmpl.estimatedDuration,
          exercises: tmpl.steps
            .filter((step) => step.type === 'exercise')
            .slice(0, 8)
            .map((step) => {
              const effectiveId = useSwaps
                ? curState.actualExerciseMap[step.exerciseId] || step.exerciseId
                : step.exerciseId
              return {
                name: resolveExercise(effectiveId)?.name ?? effectiveId,
                sets: step.sets,
                reps: step.reps,
              }
            }),
        }
      }
      const activeWorkoutPlan = summarizeWorkout(
        getActiveWorkout(curState),
        true,
      )
      const allPlans = allWorkoutObjects
        .slice(0, 7)
        .map((w) => summarizeWorkout(w))
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'global',
          transcript: clean,
          history: priorHistory,
          languageCode: curPrefs.language || 'hi-IN',
          bro: curBro,
          speak: curPrefs.voice,
          stats: {
            userName: curPrefs.name,
            goal: curPrefs.goal,
            level: curPrefs.level,
            equipment: curPrefs.gym ? 'Full gym' : 'Bodyweight',
            barWeightKg: curState.barWeightKg,
            handsFree: curState.handsFree,
            readiness: curState.readiness,
            isWorkoutActive: curState.isWorkoutActive,
            isResting: curState.isResting,
            currentSetNumber: curState.currentSetNumber,
            weeklyDays: trainingDays(curState.history),
            goalDays: curPrefs.days,
            minutes: curPrefs.minutes,
            totalSessions: curState.history.length,
            activeWorkoutName: activeWorkoutPlan.name,
            activeWorkoutPlan,
            allPlans,
            availableWorkouts,
            lastNote: [...curState.history].reverse().find((h) => h.note)?.note,
            exerciseRecords,
          },
        }),
      })
      const data = (await res.json().catch(() => ({}))) as {
        action?: string
        params?: Record<string, any>
        actions?: AgentActionItem[]
        emotion?: BroEmotion
        switchWorkout?: string
        reply?: string
        audioBase64?: string | null
      }
      const replyText =
        data.reply ||
        (res.ok ? 'Got it!' : 'Voice assistant is busy — try again in a moment.')
      setMessages((prev) => [
        ...prev,
        { id: 'a-' + Date.now(), role: 'assistant', text: replyText },
      ])
      if (res.ok && data.emotion) setEmotion(data.emotion)
      if (!res.ok) return

      const actionList: AgentActionItem[] =
        Array.isArray(data.actions) && data.actions.length
          ? data.actions
          : data.action && data.action !== 'none'
            ? [{ action: data.action, params: data.params ?? {} }]
            : []

      const badges: string[] = []
      let navTargetRoute = ''
      let speakVoice = curPrefs.voice
      const setNav = (route: string, label: string) => {
        const msg = queueNavigate(route, label)
        if (msg) {
          navTargetRoute = pendingNavRoute
          badges.push(msg)
        }
      }

      const patchPrefs = (patch: Partial<typeof curPrefs>) => {
        const latest = useWorkoutStore.getState().prefs ?? curPrefs
        useWorkoutStore.setState({ prefs: { ...latest, ...patch } })
      }
      const patchBro = (
        patch: Partial<ReturnType<typeof resolveBro>>,
      ) => {
        const latest = useWorkoutStore.getState().prefs ?? curPrefs
        const b = resolveBro(latest.bro)
        useWorkoutStore.setState({
          prefs: { ...latest, bro: { ...b, ...patch } },
        })
      }
      const applyWorkoutSwitch = (targetName: string) => {
        const latest = useWorkoutStore.getState()
        const latestPrefs = latest.prefs ?? curPrefs
        if (!targetName || latest.isWorkoutActive) return
        const all = [...(latest.customWorkouts ?? []), ...choices(latestPrefs)]
        const q = targetName.toLowerCase()
        const match = all.find(
          (w) =>
            w.name.toLowerCase() === q ||
            w.name.toLowerCase().includes(q) ||
            q.includes(w.name.toLowerCase()),
        )
        if (match) {
          latest.setActiveWorkout(match.id)
          badges.push(`Switched to ${match.name}`)
        }
      }

      if (data.switchWorkout && !actionList.some((a) => a.action === 'switch_workout')) {
        applyWorkoutSwitch(data.switchWorkout)
      }

      for (const item of actionList) {
        const act = item.action
        const pr = item.params ?? {}
        const latest = useWorkoutStore.getState()
        const latestPrefs = latest.prefs ?? curPrefs
        const latestBro = resolveBro(latestPrefs.bro)

        if (act === 'switch_workout') {
          applyWorkoutSwitch(String(pr.workoutName || data.switchWorkout || ''))
        } else if (act === 'swap_exercise') {
          const fromRaw = String(pr.fromExercise || '').toLowerCase().trim()
          const toRaw = String(pr.toExercise || '').trim()
          if (fromRaw && toRaw) {
            const active = getActiveWorkout(latest)
            const steps = active.steps.filter((step) => step.type === 'exercise')
            const matched = steps.find((step) => {
              const origName = (
                resolveExercise(step.exerciseId)?.name ?? step.exerciseId
              ).toLowerCase()
              const mappedName = (
                resolveExercise(
                  latest.actualExerciseMap[step.exerciseId] || step.exerciseId,
                )?.name ?? ''
              ).toLowerCase()
              return (
                origName === fromRaw ||
                origName.includes(fromRaw) ||
                fromRaw.includes(origName) ||
                (mappedName &&
                  (mappedName === fromRaw ||
                    mappedName.includes(fromRaw) ||
                    fromRaw.includes(mappedName)))
              )
            })
            if (matched) {
              const toLower = toRaw.toLowerCase()
              const existingEx =
                Object.values(EXERCISES).find(
                  (e) =>
                    e.name.toLowerCase() === toLower ||
                    e.name.toLowerCase().includes(toLower),
                ) ??
                Object.values(latest.customExercises ?? {}).find(
                  (e) =>
                    e.name.toLowerCase() === toLower ||
                    e.name.toLowerCase().includes(toLower),
                )
              const targetId =
                existingEx?.id ??
                latest.addCustomExercise(
                  toRaw,
                  latestPrefs.gym ? 'gym' : 'bodyweight',
                  matched.exerciseId,
                )
              latest.replaceExercise(matched.exerciseId, targetId)
              const fromLabel =
                resolveExercise(matched.exerciseId)?.name ?? pr.fromExercise
              const toLabel = resolveExercise(targetId)?.name ?? toRaw
              badges.push(`Swapped ${fromLabel} → ${toLabel}`)
            }
          }
        } else if (act === 'update_exercise_target') {
          const ok = latest.updateExerciseTarget(
            String(pr.exerciseName || ''),
            pr.sets !== undefined ? Number(pr.sets) : undefined,
            pr.reps !== undefined ? String(pr.reps) : undefined,
          )
          if (ok) {
            badges.push(`Updated ${pr.exerciseName}`)
          }
        } else if (act === 'add_exercise_to_plan') {
          const added = latest.addExerciseToActivePlan(
            String(pr.name || ''),
            pr.sets !== undefined ? Number(pr.sets) : 3,
            pr.reps !== undefined ? String(pr.reps) : '8-12',
          )
          if (added) badges.push(`Added ${added}`)
        } else if (act === 'remove_exercise_from_plan') {
          const ok = latest.removeExerciseFromActivePlan(
            String(pr.exerciseName || ''),
          )
          if (ok) badges.push(`Removed ${pr.exerciseName}`)
        } else if (act === 'create_custom_workout') {
          const items = Array.isArray(pr.exercises)
            ? pr.exercises
                .filter((e: any) => e && typeof e.name === 'string' && e.name.trim())
                .slice(0, 8)
                .map((e: any) => ({
                  name: String(e.name).trim(),
                  sets: Math.max(1, Math.min(6, Number(e.sets) || 3)),
                  reps: String(e.reps || '8-12'),
                }))
            : []
          if (items.length && !latest.isWorkoutActive) {
            const title = String(pr.name || 'Custom Plan').trim()
            latest.addCustomWorkout(title, items)
            badges.push(`Created ${title}`)
          }
        } else if (act === 'delete_custom_workout') {
          const q = String(pr.workoutName || '').toLowerCase().trim()
          const target = (latest.customWorkouts ?? []).find((w) =>
            w.name.toLowerCase().includes(q),
          )
          if (target && !latest.isWorkoutActive) {
            latest.removeCustomWorkout(target.id)
            badges.push(`Deleted ${target.name}`)
          }
        } else if (act === 'start_workout' || act === 'quick_workout') {
          if (pr.workoutName) applyWorkoutSwitch(String(pr.workoutName))
          if (!useWorkoutStore.getState().isWorkoutActive) {
            useWorkoutStore.setState({ quick: act === 'quick_workout' })
            useWorkoutStore.getState().startWorkout(newSessionId(user.id))
          }
          setNav('/workout', 'Starting workout…')
        } else if (act === 'log_set' && latest.isWorkoutActive) {
          const w = String(pr.weight ?? '').trim()
          const r = String(pr.reps ?? '').trim()
          if (r && /^\d+$/.test(r)) {
            latest.logSet(w, r, false)
            badges.push(`Logged ${w ? w + ' kg × ' : ''}${r}`)
          }
        } else if (act === 'skip_set' && latest.isWorkoutActive) {
          latest.skipSet()
          badges.push('Skipped set')
        } else if (act === 'skip_exercise' && latest.isWorkoutActive) {
          latest.skipExercise()
          badges.push('Skipped exercise')
        } else if (act === 'skip_rest' && latest.isResting) {
          latest.stopRestTimer()
          badges.push('Skipped rest')
        } else if (act === 'add_rest' && latest.isResting) {
          const sec = Math.max(5, Math.min(180, Number(pr.seconds) || 15))
          latest.addRestTime(sec)
          badges.push(`+${sec}s rest`)
        } else if (act === 'finish_workout' && latest.isWorkoutActive) {
          latest.completeWorkout()
          setNav('/summary', 'Finishing workout…')
        } else if (act === 'add_session_note') {
          const noteText = String(pr.note || '').trim()
          if (noteText) {
            latest.saveLastNote(noteText)
            const last = useWorkoutStore.getState().history.at(-1)
            if (!user.guest && last) {
              void saveSessionNote(user.id, last.id, noteText)
            }
            badges.push('Saved note')
          }
        } else if (act === 'nav_progress') {
          setNav('/analytics', 'Opening Progress…')
        } else if (act === 'nav_history') {
          setNav('/history', 'Opening History…')
        } else if (act === 'nav_plans') {
          setNav('/plans', 'Opening Plans…')
        } else if (act === 'nav_bro') {
          setNav('/edit-bro', `Opening ${latestBro.broName} settings…`)
        } else if (act === 'nav_edit_profile') {
          setNav('/edit-profile', 'Opening Edit Profile…')
        } else if (act === 'nav_profile') {
          setNav('/profile', 'Opening Profile…')
        } else if (act === 'nav_home') {
          setNav('/home', 'Opening Today…')
        } else if (act === 'set_readiness') {
          const lvl =
            pr.level === 'beat'
              ? 'beat'
              : pr.level === 'fresh'
                ? 'fresh'
                : 'normal'
          latest.setReadiness(
            lvl,
            lvl === 'normal'
              ? 'Normal readiness — full planned sets & weights active.'
              : replyText,
          )
          badges.push(`Readiness: ${lvl[0].toUpperCase() + lvl.slice(1)}`)
        } else if (act === 'set_language') {
          const code = String(pr.languageCode || '')
          if (COACH_LANGUAGES.some((l) => l.code === code)) {
            patchPrefs({ language: code })
            badges.push(`Language: ${getCoachLanguage(code).label}`)
          }
        } else if (act === 'set_voice') {
          const enabled = Boolean(pr.enabled)
          speakVoice = enabled
          patchPrefs({ voice: enabled })
          badges.push(enabled ? 'Voice ON' : 'Voice muted')
        } else if (act === 'set_bar_weight') {
          const kg = Number(pr.kg) === 15 ? 15 : 20
          latest.setBarWeightKg(kg)
          badges.push(`Bar: ${kg} kg`)
        } else if (act === 'set_hands_free') {
          const enabled = Boolean(pr.enabled)
          latest.setHandsFree(enabled)
          badges.push(enabled ? 'Hands-free ON' : 'Hands-free OFF')
        } else if (act === 'set_goal') {
          const g = goals.find((x) => x.toLowerCase() === String(pr.goal || '').toLowerCase())
          if (g) {
            patchPrefs({ goal: g })
            badges.push(`Goal: ${g}`)
          }
        } else if (act === 'set_level') {
          const lv = levels.find((x) => x.toLowerCase() === String(pr.level || '').toLowerCase())
          if (lv) {
            patchPrefs({ level: lv })
            badges.push(`Level: ${lv}`)
          }
        } else if (act === 'set_equipment') {
          const gym = Boolean(pr.gym)
          patchPrefs({ gym })
          badges.push(gym ? 'Full gym' : 'Bodyweight')
        } else if (act === 'set_goal_days') {
          const days = Math.max(2, Math.min(6, Math.round(Number(pr.days) || latestPrefs.days)))
          patchPrefs({ days })
          badges.push(`${days} days/wk`)
        } else if (act === 'set_session_minutes') {
          const allowed = [10, 20, 30, 35, 60]
          const target = Number(pr.minutes) || latestPrefs.minutes
          const minutes = allowed.reduce((a, b) =>
            Math.abs(b - target) < Math.abs(a - target) ? b : a,
          )
          patchPrefs({ minutes })
          badges.push(`${minutes} min`)
        } else if (act === 'set_bro_name') {
          const n = String(pr.name || '').trim().slice(0, 24)
          if (n) {
            patchBro({ broName: n })
            badges.push(`Name: ${n}`)
          }
        } else if (act === 'set_bro_personality') {
          const pers = String(pr.personality || '') as BroPersonality
          if (['roast', 'hype', 'stoic', 'science'].includes(pers)) {
            patchBro({ broPersonality: pers })
            badges.push(`Vibe: ${pers}`)
          }
        } else if (act === 'set_bro_tier') {
          const tr = String(pr.tier || '') as BroTier
          if (['stronger', 'equal', 'beginner'].includes(tr)) {
            patchBro({ broTier: tr })
            badges.push(`Tier: ${tr}`)
          }
        } else if (act === 'set_bro_gender') {
          const g = pr.gender === 'female' ? 'female' : 'male'
          const isDefault =
            latestBro.broName === 'Kabir' || latestBro.broName === 'Rhea'
          const nextName = isDefault ? defaultBro(g).broName : latestBro.broName
          patchBro({
            broGender: g,
            broName: nextName,
            broAvatar: g === 'female' ? 'avatar_5' : 'avatar_1',
          })
          badges.push(`Partner: ${nextName}`)
        }
      }

      const willNavigate = Boolean(navTargetRoute)
      const finishNav = () => {
        if (!navTargetRoute) return
        clearTimeout(navTimer.current)
        clearTimeout(loopTimer.current)
        navTimer.current = setTimeout(() => {
          onClose()
          router.push(navTargetRoute as any)
        }, 250)
      }

      if (badges.length) setStatusBadge(badges.join(' · '))

      if (speakVoice && data.audioBase64) {
        setSpeaking(true)
        playAudio(data.audioBase64, () => {
          setSpeaking(false)
          if (willNavigate) finishNav()
          else if (fromVoice) scheduleNextListen()
        })
      } else if (willNavigate) {
        navTimer.current = setTimeout(() => {
          onClose()
          router.push(navTargetRoute as any)
        }, 900)
      } else if (fromVoice) {
        scheduleNextListen()
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: 'e-' + Date.now(),
          role: 'assistant',
          text: 'Could not reach voice assistant — check your connection.',
        },
      ])
    } finally {
      setBusy(false)
    }
  }

  const lastAssistantMsg = [...messages]
    .reverse()
    .find((m) => m.role === 'assistant')?.text
  const stateLabel = busy
    ? 'THINKING…'
    : micPhase === 'sending'
      ? 'TRANSCRIBING…'
      : micPhase === 'recording'
        ? 'LISTENING…'
        : speaking
          ? 'SPEAKING…'
          : 'READY'

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{
          flex: 1,
          backgroundColor: 'rgba(8, 8, 12, 0.90)',
          justifyContent: 'flex-end',
          padding: 14,
          paddingBottom: 20,
        }}
      >
        <View
          style={{
            backgroundColor: c.surface,
            borderRadius: 26,
            padding: 16,
            borderWidth: 1,
            borderColor: c.primary + '55',
            gap: 10,
            maxHeight: '86%',
          }}
        >
          <View style={s.between}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={[s.small, { color: c.primary }]}>
                {bro.broName} · {stateLabel}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Tap
                onPress={() => {
                  const next = !autoLoop
                  setAutoLoop(next)
                  if (!next) clearTimeout(loopTimer.current)
                }}
                style={{
                  paddingHorizontal: 9,
                  paddingVertical: 4,
                  borderRadius: 999,
                  backgroundColor: autoLoop ? c.primary : c.surface2,
                }}
              >
                <Text
                  style={{
                    fontSize: 10,
                    fontFamily: 'Bold',
                    color: autoLoop ? c.background : c.textMuted,
                  }}
                >
                  {autoLoop ? 'AUTO-LISTEN ON' : 'AUTO-LISTEN OFF'}
                </Text>
              </Tap>
              <Tap onPress={onClose}>
                <Text style={s.link}>Close ✕</Text>
              </Tap>
            </View>
          </View>

          <GymBroAvatar
            bro={bro}
            emotion={emotion}
            asking={busy}
            line={
              lastAssistantMsg ||
              `Ask about PRs, swap exercises, build plans, or say "I'm beat, swap Barbell Row for Dumbbell Row".`
            }
          />

          {!!messages.length && (
            <ScrollView
              ref={scrollRef}
              style={{ maxHeight: 150 }}
              contentContainerStyle={{ gap: 6, paddingVertical: 4 }}
              showsVerticalScrollIndicator={false}
            >
              {messages.map((m) => (
                <View
                  key={m.id}
                  style={{
                    alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                    maxWidth: '88%',
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    borderRadius: 14,
                    backgroundColor:
                      m.role === 'user' ? c.primary : c.surface2,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 13,
                      lineHeight: 18,
                      color: m.role === 'user' ? c.background : c.text,
                      fontFamily: m.role === 'user' ? 'Bold' : 'Regular',
                    }}
                  >
                    {m.text}
                  </Text>
                </View>
              ))}
            </ScrollView>
          )}

          {!!statusBadge && (
            <Text style={[s.small, { color: c.primary, textAlign: 'center' }]}>
              ✓ {statusBadge}
            </Text>
          )}

          {voiceEndpoint && !user.guest ? (
            <>
              {speaking && (
                <Text
                  style={[
                    s.body,
                    { color: c.lilac, fontSize: 11, textAlign: 'center' },
                  ]}
                >
                  {Platform.OS === 'web' && autoLoop
                    ? 'Hands-free barge-in active — speak anytime.'
                    : 'Tap the mic below to interrupt.'}
                </Text>
              )}
              <VoiceSet
                purpose="ask"
                hideTranscript
                languageCode={p.language}
                onPhaseChange={setMicPhase}
                onRecord={() => {
                  setSpeaking(false)
                  clearTimeout(loopTimer.current)
                  silence()
                }}
                onLog={() => {}}
                autoListenSignal={listenTick}
                onNote={(text) => void handleVoiceCommand(text, true)}
              />
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <TextInput
                  placeholder={`Type to ${bro.broName}…`}
                  placeholderTextColor={c.textMuted}
                  value={draft}
                  onChangeText={setDraft}
                  onSubmitEditing={() => void handleVoiceCommand(draft, false)}
                  editable={!busy}
                  style={{
                    flex: 1,
                    height: 40,
                    paddingHorizontal: 12,
                    borderRadius: 12,
                    backgroundColor: c.background,
                    borderWidth: 1,
                    borderColor: c.border,
                    color: c.text,
                    fontSize: 13,
                  }}
                />
                <Tap
                  disabled={busy || !draft.trim()}
                  onPress={() => void handleVoiceCommand(draft, false)}
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 12,
                    backgroundColor: draft.trim() ? c.primary : c.surface2,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Icon
                    name="arrow-up"
                    color={draft.trim() ? c.background : c.textMuted}
                    size={18}
                  />
                </Tap>
              </View>
            </>
          ) : (
            <Text style={s.body}>
              Sign in with an account to talk live with {bro.broName}.
            </Text>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}
