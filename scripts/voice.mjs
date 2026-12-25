import fs from 'node:fs'
import cues from '../src/constants/cues.json' with { type: 'json' }
const { SARVAM_API_KEY: key, SARVAM_TTS_MODEL: model } = process.env
if (!key || !model) throw Error('Set server-only Sarvam credentials and model.')
fs.mkdirSync('assets/coach', { recursive: true })
for (const [name, text] of Object.entries(cues)) {
  if (name === 'skipped') continue
  if (process.argv[2] && process.argv[2] !== name) continue
  const path = 'assets/coach/' + name + '.wav'
  if (fs.existsSync(path)) continue
  const response = await fetch('https://api.sarvam.ai/text-to-speech', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'api-subscription-key': key,
    },
    body: JSON.stringify({
      model,
      text,
      speaker: 'aparna_en_companion',
      language_code: 'en-IN',
      output_audio_codec: 'wav',
    }),
    signal: AbortSignal.timeout(90000),
  })
  if (!response.ok) {
    console.error(name, response.status)
    process.exit(1)
  }
  const { audios } = await response.json()
  const bytes = Buffer.from(audios[0], 'base64')
  if (bytes.toString('ascii', 0, 4) !== 'RIFF')
    throw Error('Unexpected response format')
  fs.writeFileSync(path, bytes)
  console.log(name, bytes.length)
}
