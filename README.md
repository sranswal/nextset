# NextSet

**Your voice-first gym companion — not another workout spreadsheet.**  
Tell NextSet what you lifted in natural English, Hinglish, or 10 Indian languages. It remembers your last session when you come back, paces your recovery with a timestamp-accurate rest clock, and coaches you aloud through your next set.

[![Try NextSet Live](https://img.shields.io/badge/Try_NextSet_in_Browser-try--nextset.vercel.app-D6FF3E?style=for-the-badge&logoColor=101010)](https://try-nextset.vercel.app/)
[![License: Apache 2.0](https://img.shields.io/badge/License-Apache_2.0-C8B6FF?style=for-the-badge)](LICENSE)

![NextSet — Voice-first gym companion](docs/demo/nextset-hero.jpg)

---

## Try It Without Installing

Open **[try-nextset.vercel.app](https://try-nextset.vercel.app/)** in any desktop or mobile browser to test the interactive NextSet phone experience—speak a set (or tap a one-click sample phrase across 11 languages), log it, and hear the AI gym bro respond during recovery.

---

## In Action

| Voice Logging & Recovery Demo | Sign In | Today | Active Workout | Recovery Timer |
| :---: | :---: | :---: | :---: | :---: |
| <img src="docs/demo/nextset-voice-demo.gif" alt="NextSet voice logging demo" width="180" /> | ![Sign In](docs/screenshots/sign-in.png) | ![Today](docs/screenshots/today.png) | ![Active Workout](docs/screenshots/workout.png) | ![Recovery Timer](docs/screenshots/recovery.png) |

---

## Features (Built & Verified)

### Voice & AI Gym Companion
- **Voice Set Logging (`saaras:v4` codemix):** Tap **Say your set**, speak naturally (e.g., *"Yes, done. 95 kilos, 12 reps"* or *"Bees kilo, dus reps"*), and confirm with one tap (`Log 95 kg × 12`) before saving.
- **11-Language Parsing & Coaching:** Supports `en-IN`, Hindi (`hi-IN`), Bengali (`bn-IN`), Tamil (`ta-IN`), Telugu (`te-IN`), Kannada (`kn-IN`), Malayalam (`ml-IN`), Marathi (`mr-IN`), Gujarati (`gu-IN`), Punjabi (`pa-IN`), and Odia (`od-IN`)—including Devanagari and regional script digits/units in [`parseSet.ts`](src/services/voice/parseSet.ts).
- **Conversational Gym Bro (`sarvam-105b`):** Generates short, context-aware recovery cues and answers mid-rest questions in your chosen language via `/demo/coach`.
- **Spoken Audio Cues (`bulbul:v3` & Offline WAVs):** Live synthesized voice responses in the browser preview plus 10 bundled offline coaching clips under `assets/coach/` on mobile.

### Structured Workout Engine
- **Guided Onboarding & Plans:** Configure your training goal, experience level, weekly day target, session duration, and equipment (gym vs. bodyweight).
- **Full Plan or 10-Minute Quick Start:** Run the full session or jump into a 2-exercise, 1-set-each quick workout when short on time.
- **Mid-Session Flexibility:** Swap exercises to equipment-appropriate variations, repeat your last set, prefill from your previous session, skip sets or exercises, or finish early with a summary.
- **Timestamp-Based Recovery Clock:** Survives app backgrounding/minimizing, with `+15 seconds` and `End rest` controls.
- **Force-Close & Offline Resilience:** Active sessions stay persisted locally on device via MMKV; completed workouts queue and sync reliably without duplicate replay.

### Accounts, Sync & Progress
- **Accounts & Guest Mode:** Sign in with Firebase Email/Password or Google Sign-In, or **Train without an account**. Local MMKV storage is strictly isolated per account and guest profile.
- **Weekly Goal & History:** Counts distinct local training dates (Monday–Sunday) and syncs completed sessions to Cloud Firestore under `nextsetUsers/{uid}/sessions/{sessionId}`.

---

## Architecture & Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Mobile App** | Expo SDK 56, React Native 0.85, React 19, Expo Router, TypeScript |
| **State & Storage** | Zustand, React Native MMKV (per-account isolation), TanStack Query |
| **Auth & Cloud Sync** | Firebase Auth (Email/Password + Google Sign-In), Cloud Firestore |
| **Audio & Voice** | `expo-audio`, `XMLHttpRequest` multipart upload, offline WAV cues (`assets/coach/`) |
| **Voice & Coach API** | Node.js / Vercel Functions (`server/`), Sarvam `saaras:v4`, `sarvam-105b`, `bulbul:v3` |
| **Web Preview** | Interactive mobile-in-browser experience at [`try-nextset.vercel.app`](https://try-nextset.vercel.app/) |

---

## Getting Started (Mobile)

Native builds are required (Expo Go and web are not supported for Firebase/MMKV native modules).

1. **Install dependencies:**
   ```bash
   npm ci
   ```
2. **Add Firebase configuration** (ignored by Git):
   - Place `google-services.json` (Android) and/or `GoogleService-Info.plist` (iOS) in the project root matching `com.shubhamranswal.nextset`.
   - Verify Android config and debug SHA-1 fingerprint:
     ```bash
     npm run check:firebase
     ```
3. **Run on Android or iOS:**
   ```bash
   npm run android
   # or on macOS:
   npm run ios
   ```

---

## Verification & Test Scripts

| Command | Description |
| :--- | :--- |
| `npm run typecheck` | TypeScript type checking (`tsc --noEmit`) |
| `npm run check:firebase` | Validate Firebase config and debug SHA-1 fingerprint |
| `npm run test:workout` | Unit tests for account switching, offline resume, skipped sets, duplicate replay, weekly boundaries, and guest isolation |
| `node scripts/test-voice.cjs` | Unit tests for Hinglish, Devanagari, decimal loads, and ambiguous speech parsing |
| `npm run test:rules` | Test Firestore security rules against the local emulator |

---

## Voice Proxy & Web Preview (`server/`)

The `server/` directory powers both the authenticated mobile voice endpoint (`https://nextset-voice.vercel.app/voice/set`) and the public interactive web preview (`https://try-nextset.vercel.app/`).

- **Local run:**
  ```bash
  # Requires SARVAM_API_KEY in env and google-services.json beside package.json
  node server/voice.mjs
  ```
- **Vercel deployment:**
  - Set Vercel Root Directory to `server/` and configure `SARVAM_API_KEY` and `FIREBASE_API_KEY` as server-side environment variables.
  - Set `EXPO_PUBLIC_VOICE_URL=https://nextset-voice.vercel.app/voice/set` in the mobile build environment.
  - `/voice/set` verifies Firebase ID tokens before forwarding M4A clips to Sarvam `saaras:v4` (`codemix`), without storing audio or transcripts.
  - `/demo/transcribe` and `/demo/coach` power the public browser preview with per-process daily rate limits.

## License

Licensed under the [Apache License 2.0](LICENSE).
