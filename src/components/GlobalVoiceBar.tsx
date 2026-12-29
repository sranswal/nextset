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
import { router } from 'expo-router'
import { Icon, Tap, c, s } from '@/components/Kit'
import { VoiceSet } from '@/components/VoiceSet'
import { GymBroAvatar } from '@/components/GymBroAvatar'
import { useCoach } from '@/components/coach'
import { resolveBro, type BroEmotion } from '@/constants/gymbro'
import { choices, plan, trainingDays } from '@/constants/training'
import { useAuthStore } from '@/stores/authStore'
import {
  getActiveWorkout,
  resolveExercise,
  useWorkoutStore,
} from '@/stores/workoutStore'
import { newSessionId } from '@/services/workouts/workoutService'

type ChatMsg = {
  id: string
  role: 'user' | 'assistant'
  text: string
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
  const { silence, playAudio } = useCoach()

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

  function navigateSoon(route: string, label: string) {
    setStatusBadge(label)
    clearTimeout(navTimer.current)
    clearTimeout(loopTimer.current)
    navTimer.current = setTimeout(() => {
      onClose()
      router.push(route as any)
    }, 950)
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
      const exerciseRecords = Object.entries(st.exerciseHistory).map(
        ([k, v]) => ({
          name: resolveExercise(k)?.name ?? k,
          lastSet: v.lastWeight
            ? `${v.lastWeight} kg for ${v.lastReps} reps`
            : `${v.lastReps} reps`,
          estimatedOneRepMax: v.pr1 ? `${v.pr1} kg` : undefined,
        }),
      )
      const allWorkoutObjects = [
        ...(st.customWorkouts ?? []),
        ...choices(p),
      ]
      const availableWorkouts = allWorkoutObjects.map((w) => w.name)
      const summarizeWorkout = (w: (typeof allWorkoutObjects)[number]) => {
        const tmpl = w.id.startsWith('custom-') ? w : plan(p, w.id)
        return {
          name: tmpl.name,
          minutes: tmpl.estimatedDuration,
          exercises: tmpl.steps
            .filter((step) => step.type === 'exercise')
            .slice(0, 8)
            .map((step) => ({
              name: resolveExercise(step.exerciseId)?.name ?? step.exerciseId,
              sets: step.sets,
              reps: step.reps,
            })),
        }
      }
      const activeWorkoutPlan = summarizeWorkout(getActiveWorkout(st))
      const allPlans = allWorkoutObjects.slice(0, 7).map(summarizeWorkout)
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'global',
          transcript: clean,
          history: priorHistory,
          languageCode: p.language || 'hi-IN',
          bro,
          speak: p.voice,
          stats: {
            userName: p.name,
            goal: p.goal,
            level: p.level,
            readiness: st.readiness,
            weeklyDays: trainingDays(st.history),
            goalDays: p.days,
            totalSessions: st.history.length,
            activeWorkoutName: activeWorkoutPlan.name,
            activeWorkoutPlan,
            allPlans,
            availableWorkouts,
            lastNote: [...st.history].reverse().find((h) => h.note)?.note,
            exerciseRecords,
          },
        }),
      })
      const data = (await res.json().catch(() => ({}))) as {
        action?: string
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

      if (data.switchWorkout && !st.isWorkoutActive) {
        const all = [...(st.customWorkouts ?? []), ...choices(p)]
        const q = data.switchWorkout.toLowerCase()
        const match = all.find((w) => w.name.toLowerCase().includes(q))
        if (match) {
          st.setActiveWorkout(match.id)
          setStatusBadge(`Switched to ${match.name}`)
        }
      }

      let willNavigate = false
      if (data.action === 'start_workout' || data.action === 'quick_workout') {
        willNavigate = true
        if (!useWorkoutStore.getState().isWorkoutActive) {
          useWorkoutStore.setState({ quick: data.action === 'quick_workout' })
          st.startWorkout(newSessionId(user.id))
        }
        navigateSoon('/workout', 'Starting workout…')
      } else if (data.action === 'nav_progress') {
        willNavigate = true
        navigateSoon('/analytics', 'Opening Progress…')
      } else if (data.action === 'nav_history') {
        willNavigate = true
        navigateSoon('/history', 'Opening History…')
      } else if (data.action === 'nav_plans') {
        willNavigate = true
        navigateSoon('/plans', 'Opening Plans…')
      } else if (data.action === 'nav_bro') {
        willNavigate = true
        navigateSoon('/edit-bro', `Opening ${bro.broName} settings…`)
      } else if (data.action === 'nav_edit_profile') {
        willNavigate = true
        navigateSoon('/edit-profile', 'Opening Edit Profile…')
      } else if (data.action === 'nav_profile') {
        willNavigate = true
        navigateSoon('/profile', 'Opening Profile…')
      } else if (data.action === 'nav_home') {
        willNavigate = true
        navigateSoon('/home', 'Opening Today…')
      } else if (data.action === 'set_readiness_beat') {
        st.setReadiness('beat', replyText)
        setStatusBadge('Readiness set to Beat')
      } else if (data.action === 'set_readiness_fresh') {
        st.setReadiness('fresh', replyText)
        setStatusBadge('Readiness set to Fresh')
      } else if (data.action === 'set_readiness_normal') {
        st.setReadiness(
          'normal',
          'Normal readiness — full planned sets & weights active.',
        )
        setStatusBadge('Readiness set to Normal')
      }

      if (p.voice && data.audioBase64) {
        setSpeaking(true)
        playAudio(data.audioBase64, () => {
          setSpeaking(false)
          if (!willNavigate && fromVoice) scheduleNextListen()
        })
      } else if (!willNavigate && fromVoice) {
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
              `Ask "What is my leg press PR?", follow up freely, or say "Start workout".`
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
