import { useAudioPlayer } from 'expo-audio'
import { useState, useCallback } from 'react'
import { useFocusEffect } from 'expo-router'
import cues from '@/constants/cues.json'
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
export function useCoach() {
  const player = useAudioPlayer(null)
  const [line, setLine] = useState('')
  const speak = useCallback(
    (id: Cue, audible: boolean) => {
      setLine(cues[id])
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
  const silence = useCallback(() => {
    try {
      player.pause()
    } catch {}
  }, [player])
  useFocusEffect(useCallback(() => silence, [silence]))
  return { speak, silence, line }
}
