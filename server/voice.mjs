import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { handleVoice } from './voice-handler.mjs'
import { handleDemo } from './demo-handler.mjs'
import { handleAssistant, handleDictate, handleDocumentImport, handleReadiness, handleSuggestPlan } from './sarvam-extras.mjs'

const sarvamKey = process.env.SARVAM_API_KEY
const project = JSON.parse(
  readFileSync(new URL('../google-services.json', import.meta.url), 'utf8'),
)
const firebaseKey = project.client.find(
  (client) =>
    client.client_info.android_client_info?.package_name ===
    'com.shubhamranswal.nextset',
)?.api_key[0]?.current_key
if (
  !sarvamKey ||
  !firebaseKey ||
  project.project_info.project_id !== 'myhack-projects'
) throw Error('Missing Sarvam or Firebase configuration')

const server = createServer((request, response) => {
  const path = request.url?.split('?')[0]
  if (path === '/voice/set') {
    return handleVoice(request, response, { sarvamKey, firebaseKey })
  }
  if (path === '/voice/coach') {
    return handleDemo(request, response, { sarvamKey, action: 'coach' })
  }
  if (path === '/voice/dictate' || path === '/demo/dictate') {
    return handleDictate(request, response, sarvamKey)
  }
  if (path === '/voice/import-chart' || path === '/demo/import-chart') {
    return handleDocumentImport(request, response, sarvamKey)
  }
  if (path === '/voice/suggest-plan' || path === '/demo/suggest-plan') {
    return handleSuggestPlan(request, response, sarvamKey)
  }
  if (path === '/voice/readiness' || path === '/demo/readiness') {
    return handleReadiness(request, response, sarvamKey)
  }
  if (path === '/voice/assistant' || path === '/demo/assistant') {
    return handleAssistant(request, response, sarvamKey)
  }
  if (path === '/demo/health') {
    return handleDemo(request, response, { sarvamKey, firebaseKey, action: 'health' })
  }
  if (path === '/demo/login') {
    return handleDemo(request, response, { sarvamKey, firebaseKey, action: 'login' })
  }
  if (path === '/demo/transcribe') {
    return handleDemo(request, response, { sarvamKey, action: 'transcribe' })
  }
  if (path === '/demo/coach') {
    return handleDemo(request, response, { sarvamKey, action: 'coach' })
  }
  response.writeHead(404, { 'Content-Type': 'application/json' })
  response.end(JSON.stringify({ error: 'Route not found.' }))
})
server.requestTimeout = 15000
server.listen(
  Number(process.env.PORT || 8787),
  process.env.VOICE_HOST || '127.0.0.1',
)
