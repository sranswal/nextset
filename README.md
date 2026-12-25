# NextSet

A mobile workout tracker built with Expo, React Native, and Firebase. Tell NextSet what you lifted — it remembers when you come back.

## Screenshots

| Sign In | Today | Active Workout | Recovery Timer |
| :---: | :---: | :---: | :---: |
| ![Sign In](docs/screenshots/sign-in.png) | ![Today](docs/screenshots/today.png) | ![Active Workout](docs/screenshots/workout.png) | ![Recovery Timer](docs/screenshots/recovery.png) |

## Features

- **Accounts & Guest Mode** — Sign in with Firebase Email/Password or Google Sign-In, or train without an account. Local MMKV storage is scoped per account.
- **Guided Onboarding** — Pick your goal, experience level, weekly training target, session length, and available equipment.
- **Structured Workouts** — Run your full plan or a 10-minute quick start, swap exercises, skip sets or exercises, and review a session summary.
- **Rest Timer & Audio Cues** — Timestamp-based recovery countdown with `+15s` controls and offline spoken cues bundled under `assets/coach/`.
- **Optional Voice Set Logging** — Speak a set (supports Hinglish, Devanagari, and decimal weights) through an authenticated Node proxy (`server/voice.mjs`) with a confirmation step before saving.
- **History & Progress** — Completed workouts sync to Cloud Firestore under `nextsetUsers/{uid}/sessions/{sessionId}`. Active sessions stay local on device.

## Tech Stack

- **Mobile:** Expo SDK 56, React Native 0.85, React 19, Expo Router, TypeScript
- **State & Storage:** Zustand, MMKV, TanStack Query
- **Backend & Auth:** Firebase Auth, Cloud Firestore, Google Sign-In
- **Audio & Voice:** `expo-audio`, optional Node.js voice proxy (`server/voice.mjs`)

## Getting Started

Native builds are required (Expo Go and web are not supported for Firebase/MMKV features).

1. **Install dependencies:**
   ```bash
   npm ci
   ```
2. **Add Firebase configuration** (ignored by Git):
   - Place `google-services.json` (Android) and/or `GoogleService-Info.plist` (iOS) in the project root matching `com.shubhamranswal.nextset`.
   - Verify Android config:
     ```bash
     npm run check:firebase
     ```
3. **Run the app:**
   ```bash
   npm run android
   # or on macOS:
   npm run ios
   ```

## Scripts

| Command | Description |
| :--- | :--- |
| `npm run typecheck` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm run check:firebase` | Validate Firebase config and debug SHA-1 fingerprint |
| `npm run test:workout` | Run workout store and session sync unit tests |
| `node scripts/test-voice.cjs` | Run voice set parser tests (Hinglish, Devanagari, edge cases) |
| `npm run test:rules` | Test Firestore security rules against the local emulator |

### Optional Voice Proxy

`server/voice.mjs` verifies Firebase ID tokens, enforces upload and daily rate limits, and forwards short M4A clips to Sarvam speech-to-text without storing audio or transcripts.

```bash
# Requires SARVAM_API_KEY in env and google-services.json beside package.json
node server/voice.mjs
```

Set `EXPO_PUBLIC_VOICE_URL` (HTTPS, including `/voice/set`) in the mobile build environment to enable voice logging.

## License

Licensed under the [Apache License 2.0](LICENSE).
