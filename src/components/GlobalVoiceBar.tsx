import { useEffect, useState } from 'react'
import { Modal, Pressable, Text, View } from 'react-native'
import Constants from 'expo-constants'
import { router } from 'expo-router'
import { Icon, Tap, c, s } from '@/components/Kit'
import { VoiceSet } from '@/components/VoiceSet'
import { GymBroAvatar } from '@/components/GymBroAvatar'
import { useCoach } from '@/components/coach'
import { resolveBro, type BroEmotion } from '@/constants/gymbro'
import { choices, trainingDays } from '@/constants/training'
import { useAuthStore } from '@/stores/authStore'
import {
  getActiveWorkout,
  resolveExercise,
  useWorkoutStore,
} from '@/stores/workoutStore'
import { newSessionId } from '@/services/workouts/workoutService'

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
  const [reply, setReply] = useState('')
  const [emotion, setEmotion] = useState<BroEmotion>('focused')
  const [busy, setBusy] = useState(false)
  const [listenTick, setListenTick] = useState(0)
  const user = useAuthStore((st) => st.user)
  const st = useWorkoutStore()
  const { silence, playAudio } = useCoach()

  useEffect(() => {
    if (visible) {
      setReply('')
      setEmotion('hyped')
      const t = setTimeout(() => setListenTick((n) => n + 1), 220)
      return () => clearTimeout(t)
    } else {
      silence()
    }
  }, [visible, silence])

  if (!user || !st.prefs) return null
  const p = st.prefs
  const bro = resolveBro(p.bro)
  const voiceEndpoint = Constants.expoConfig?.extra?.voiceEndpoint as
    | string
    | undefined

  async function handleVoiceCommand(transcript: string) {
    if (!voiceEndpoint || !user) return
    const endpoint = voiceEndpoint.replace(/\/voice\/set$/, '/voice/assistant')
    setBusy(true)
    try {
      const exerciseRecords = Object.entries(st.exerciseHistory).map(
        ([k, v]) => ({
          name: resolveExercise(k)?.name ?? k,
          last: v.lastWeight ? `${v.lastWeight}kg x ${v.lastReps}` : `${v.lastReps} reps`,
          est1RM_PR: v.pr1 ? `${v.pr1}kg` : undefined,
        }),
      )
      const availableWorkouts = [
        ...(st.customWorkouts ?? []),
        ...choices(p),
      ].map((w) => w.name)
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'global',
          transcript,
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
            activeWorkoutName: getActiveWorkout(st).name,
            availableWorkouts,
            lastNote: [...st.history].reverse().find((h) => h.note)?.note,
            exerciseRecords,
          },
        }),
      })
      if (!res.ok) return
      const data = (await res.json()) as {
        action?: string
        emotion?: BroEmotion
        switchWorkout?: string
        reply?: string
        audioBase64?: string | null
      }
      if (data.reply) {
        setReply(data.reply)
        setEmotion(data.emotion ?? 'proud')
      }
      if (p.voice && data.audioBase64) playAudio(data.audioBase64)

      if (data.switchWorkout && !st.isWorkoutActive) {
        const all = [...(st.customWorkouts ?? []), ...choices(p)]
        const q = data.switchWorkout.toLowerCase()
        const match = all.find((w) => w.name.toLowerCase().includes(q))
        if (match) st.setActiveWorkout(match.id)
      }

      if (data.action === 'start_workout' || data.action === 'quick_workout') {
        if (!useWorkoutStore.getState().isWorkoutActive) {
          useWorkoutStore.setState({ quick: data.action === 'quick_workout' })
          st.startWorkout(newSessionId(user.id))
        }
        onClose()
        router.push('/workout')
      } else if (data.action === 'nav_progress') {
        onClose()
        router.push('/analytics')
      } else if (data.action === 'nav_history') {
        onClose()
        router.push('/history')
      } else if (data.action === 'nav_plans') {
        onClose()
        router.push('/plans')
      } else if (data.action === 'nav_edit_profile') {
        onClose()
        router.push('/edit-profile')
      } else if (data.action === 'nav_profile') {
        onClose()
        router.push('/profile')
      } else if (data.action === 'nav_home') {
        onClose()
        router.push('/home')
      } else if (data.action === 'set_readiness_beat') {
        st.setReadiness('beat', data.reply || 'Adjusted for low readiness.')
      } else if (data.action === 'set_readiness_fresh') {
        st.setReadiness('fresh', data.reply || 'Ready to push!')
      } else if (data.action === 'set_readiness_normal') {
        st.setReadiness('normal', 'Normal readiness — full planned sets & weights active.')
      }
    } catch {
      setReply('Could not reach voice assistant.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: 'rgba(8, 8, 12, 0.88)',
          justifyContent: 'flex-end',
          padding: 18,
          paddingBottom: 28,
          gap: 14,
        }}
      >
        <View
          style={{
            backgroundColor: c.surface,
            borderRadius: 26,
            padding: 20,
            borderWidth: 1,
            borderColor: c.primary + '55',
            gap: 14,
          }}
        >
          <View style={s.between}>
            <Text style={[s.small, { color: c.primary }]}>
              🎙️ {bro.broName} · Voice Assistant
            </Text>
            <Tap onPress={onClose}>
              <Text style={s.link}>Close ✕</Text>
            </Tap>
          </View>
          <GymBroAvatar
            bro={bro}
            emotion={emotion}
            asking={busy}
            line={
              reply ||
              `Hey! Say "Start workout", "Show my PRs", "Open plans", or "I'm feeling beat".`
            }
          />
          {voiceEndpoint && !user.guest ? (
            <VoiceSet
              purpose="ask"
              languageCode={p.language}
              onRecord={silence}
              onLog={() => {}}
              autoListenSignal={listenTick}
              onNote={(text) => void handleVoiceCommand(text)}
            />
          ) : (
            <Text style={s.body}>
              Sign in with an account to talk live with {bro.broName}.
            </Text>
          )}
        </View>
      </View>
    </Modal>
  )
}
