import { handleDemo } from '../demo-handler.mjs'

export default function demo(request, response) {
  const url = new URL(request.url, 'http://localhost')
  const action = url.searchParams.get('action') || ''
  return handleDemo(request, response, {
    sarvamKey: process.env.SARVAM_API_KEY,
    firebaseKey: process.env.FIREBASE_API_KEY,
    action,
  })
}
