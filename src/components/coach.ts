import { useAudioPlayer } from 'expo-audio'
import Constants from 'expo-constants'
import { useState, useCallback, useEffect, useRef } from 'react'
import { useFocusEffect } from 'expo-router'
import cues from '@/constants/cues.json'
import { type BroEmotion, type GymBroConfig } from '@/constants/gymbro'
import { auth } from '@/services/firebase/client'

const tracks = {
  start: require('../../assets/coach/start.wav'),
  back: require('../../assets/coach/back.wav'),
  ready: require('../../assets/coach/ready.wav'),
  rest: require('../../assets/coach/rest.wav'),
  next: require('../../assets/coach/next.wav'),
  last: require('../../assets/coach/last.wav'),
  half: require('../../assets/coach/half.wav'),
  progress: require('../../assets/coach/progress.wav'),
  done: require('../../assets/coach/done.wav'),
  goal: require('../../assets/coach/goal.wav'),
}
export type Cue = keyof typeof cues

export type CoachAction =
  | { type: 'skip_rest' }
  | { type: 'add_rest'; value: number }
  | { type: 'add_set'; value: number }
  | { type: 'adjust_weight'; value: number }

export type CoachContext = {
  exercise: string
  weight?: string
  reps?: string
  previousWeight?: string
  previousReps?: string
  lastNote?: string
  mode?: 'preview' | 'post-set' | 'ask' | 'roast'
  languageCode?: string
  question?: string
  userGender?: string
  bro?: GymBroConfig
  daysSinceLast?: number
  audible: boolean
  onAction?: (action: CoachAction) => void
  onSpeechDone?: () => void
}

export function useCoach() {
  const player = useAudioPlayer(null)
  const [line, setLine] = useState('')
  const [emotion, setEmotion] = useState<BroEmotion>('focused')
  const [asking, setAsking] = useState(false)
  const onDoneRef = useRef<(() => void) | undefined>(undefined)

  useEffect(() => {
    const sub = player.addListener('playbackStatusUpdate', (status) => {
      if (status.didJustFinish && onDoneRef.current) {
        const cb = onDoneRef.current
        onDoneRef.current = undefined
        cb()
      }
    })
    return () => sub.remove()
  }, [player])

  const speak = useCallback(
    (id: Cue, audible: boolean) => {
      setLine(cues[id])
      const hasLiveVoice =
        !!Constants.expoConfig?.extra?.voiceEndpoint && !!auth.currentUser
      if (hasLiveVoice) return
      try {
        player.pause()
        if (audible && id !== 'skipped') {
          player.replace(tracks[id])
          player.play()
        }
      } catch {
        /* The transcript stays visible when playback is unavailable. */
      }
    },
    [player],
  )

  const askCoach = useCallback(
    async (ctx: CoachContext) => {
      const voiceEndpoint = Constants.expoConfig?.extra?.voiceEndpoint as
        | string
        | undefined
      const user = auth.currentUser
      if (!voiceEndpoint || !user) return
      const coachEndpoint = voiceEndpoint.replace(/\/voice\/set$/, '/voice/coach')
      setAsking(true)
      try {
        const token = await user.getIdToken()
        const res = await fetch(coachEndpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: 'Bearer ' + token,
          },
          body: JSON.stringify({
            exercise: ctx.exercise,
            weight: ctx.weight,
            reps: ctx.reps,
            previousWeight: ctx.previousWeight,
            previousReps: ctx.previousReps,
            lastNote: ctx.lastNote,
            mode: ctx.mode,
            languageCode: ctx.languageCode || 'hi-IN',
            question: ctx.question,
            userGender: ctx.userGender,
            bro: ctx.bro,
            daysSinceLast: ctx.daysSinceLast,
            speak: ctx.audible,
          }),
        })
        if (!res.ok) return
        const data = (await res.json()) as {
          reply?: string
          emotion?: BroEmotion
          action?: CoachAction | null
          audioBase64?: string | null
        }
        if (data.reply) setLine(data.reply)
        if (data.emotion) setEmotion(data.emotion)
        if (data.action && ctx.onAction) ctx.onAction(data.action)
        if (ctx.audible && data.audioBase64) {
          try {
            onDoneRef.current = ctx.onSpeechDone
            player.pause()
            player.replace({
              uri: 'data:audio/wav;base64,' + data.audioBase64,
            })
            player.play()
          } catch {
            onDoneRef.current = undefined
            ctx.onSpeechDone?.()
          }
        } else {
          ctx.onSpeechDone?.()
        }
      } catch {
        /* Keep offline cue if coach endpoint is unreachable */
      } finally {
        setAsking(false)
      }
    },
    [player],
  )

  const silence = useCallback(() => {
    try {
      player.pause()
    } catch {}
  }, [player])

  const playAudio = useCallback(
    (audioBase64?: string | null, onDone?: () => void) => {
      if (!audioBase64) {
        onDone?.()
        return
      }
      try {
        onDoneRef.current = onDone
        player.pause()
        player.replace({ uri: 'data:audio/wav;base64,' + audioBase64 })
        player.play()
      } catch {
        onDoneRef.current = undefined
        onDone?.()
      }
    },
    [player],
  )

  useFocusEffect(useCallback(() => silence, [silence]))
  return { speak, askCoach, asking, silence, playAudio, line, emotion }
}
