import { handleVoice } from '../voice-handler.mjs'

export default function voice(request, response) {
  return handleVoice(request, response, {
    sarvamKey: process.env.SARVAM_API_KEY,
    firebaseKey: process.env.FIREBASE_API_KEY,
  })
}
