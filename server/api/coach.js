import { handleDemo } from '../demo-handler.mjs'

const projectId = 'myhack-projects'

export default async function coach(request, response) {
  const token = request.headers.authorization?.match(/^Bearer ([\w.-]+)$/)?.[1]
  const firebaseKey = process.env.FIREBASE_API_KEY
  if (!token || token.length > 4096 || !firebaseKey) {
    response
      .writeHead(401, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      .end(JSON.stringify({ error: 'Sign in to use the AI coach.' }))
    return
  }
  try {
    const claims = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString())
    if (
      claims.aud !== projectId ||
      claims.iss !== 'https://securetoken.google.com/' + projectId
    ) {
      throw Error('Invalid project')
    }
    const idRes = await fetch(
      'https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' +
        encodeURIComponent(firebaseKey),
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: token }),
        signal: AbortSignal.timeout(8000),
      },
    )
    if (!idRes.ok) throw Error('Invalid token')
  } catch {
    response
      .writeHead(401, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      .end(JSON.stringify({ error: 'Sign in again to use the AI coach.' }))
    return
  }
  return handleDemo(request, response, {
    sarvamKey: process.env.SARVAM_API_KEY,
    action: 'coach',
  })
}
