<div align="center">

<img src="docs/demo/readme-hero.png" alt="NextSet - Your brain is wired for code reviews and PRs, not remembering your gym PRs" width="960" />

<p>
  <a href="https://try-nextset.vercel.app/"><img src="docs/demo/cta-live.png" alt="Try Live at try-nextset.vercel.app" width="290" height="44" /></a>
  &nbsp;&nbsp;
  <a href="https://github.com/sranswal/nextset/releases/latest"><img src="docs/demo/cta-apk.png" alt="Download Android APK" width="220" height="44" /></a>
</p>

<p>
  <img src="https://img.shields.io/badge/Expo-SDK_56-000020?style=flat-square&logo=expo" alt="Expo SDK 56" />
  <img src="https://img.shields.io/badge/React_Native-0.85-61DAFB?style=flat-square&logo=react&logoColor=101010" alt="React Native 0.85" />
  <img src="https://img.shields.io/badge/TypeScript-6.0-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Firebase-Auth_%26_Firestore-FFCA28?style=flat-square&logo=firebase&logoColor=101010" alt="Firebase" />
  <img src="docs/demo/badge-sarvam.svg" alt="Sarvam AI - 6 Models" height="20" />
  <a href="LICENSE"><img src="docs/demo/badge-license.svg" alt="Apache 2.0 License" height="20" /></a>
</p>

</div>

---

## What Makes NextSet Different

### Animated AI Gym Bro & Hands-Free Loop
- **A Real Gym Bro Identity:** Customize your partner's **name**, **gender** (`male` / `female`), **personality** (`Roast`, `Hype`, `Stoic`, `Science`), and **strength tier** (`Stronger`, `Equal`, `Beginner`).
- **Live In-App Character:** Animated SVG Gym Bro reacts with `HYPED`, `PROUD`, `ROASTING`, `LOCKED IN`, and `RESTING` states plus `NEW PR` celebration badges directly on your workout screen.
- **Hands-Free Conversational Mode:** Toggle hands-free loop so the mic re-opens automatically after your Gym Bro finishes speaking. Issue live voice commands like *"add 15 seconds"*, *"skip rest"*, *"drop 5 kg"*, or *"add a set"*.
- **11-Language Voice + Coaching:** Understands natural speech, self-corrections, and regional numerals across `en-IN` and 10 Indian languages in [`parseSet.ts`](src/services/voice/parseSet.ts).

### Real-Gym Utility (Zero Clutter)
- **1-Tap Readiness (`Fresh / Normal / Beat`):** Feeling beat? Tap **Beat** on Today and Sarvam 105B trims 1 set per lift and swaps heavy movements for lighter bodyweight variations automatically.
- **Per-Exercise PR Badges & 4-Week Trend Charts:** Detects weight, rep, and Epley Est. 1RM PRs on every set and plots 4-week lift progression in **Progress**.
- **Plate Math & 2-Set Warm-Up Ramp:** Tap the plate-math chip under any weighted lift for a `20 kg` / `15 kg` bar toggle, exact per-side plate breakdown, and 1-tap `50% x 8` and `75% x 4` warm-up sets.
- **Smart Missed-Day Rotation:** Skipped days shift smoothly into your rotation and preserve a flexible multi-week streak instead of punishing missed days.
- **Document AI Chart Import & Custom Plans:** Upload a photo or PDF of any gym chart to turn it into a runnable NextSet workout, generate AI plans, or build custom exercises & variations.

---

## Live Voice & Gym Bro Loop

<div align="center">
  <img src="docs/demo/voice-loop.svg" alt="NextSet Animated Voice & Gym Bro Loop" width="960" />
</div>

---

## How Everything Connects

```mermaid
flowchart LR
    A[1-Tap Readiness\nFresh · Normal · Beat] --> B[Start Workout\nAuto-scaled sets & lighter swaps]
    B --> C[Speak or Type Set\nSaaras v4 / Dictate v1 + VAD]
    C --> D{New PR?\nEpley 1RM Check}
    D -- Yes --> E[PR Badge + Hype\nAnimated SVG Gym Bro]
    D -- No --> F[Timestamp Rest Clock\nSurvives backgrounding]
    E --> F
    F --> G[Sarvam 105B + Bulbul v3\nSpoken Cue in 11 Languages]
    G --> H{Hands-Free Loop?}
    H -- Yes --> C
    H -- Next Set --> B
```

```mermaid
flowchart TD
    APP[NextSet App - Expo SDK 56 + Zustand + MMKV] --> AUTH[Firebase Auth\nEmail · Google · 1-Click Demo · Guest]
    APP --> DB[Cloud Firestore\nSessions · Dictated Notes · PRs]
    APP --> API[Vercel Serverless Proxy - server/api/*]
    API --> STT[Sarvam Saaras v4 & Dictate v1\nCode-mixed STT + Gym Vocabulary]
    API --> LLM[Sarvam 105B\nGym Bro · Plan Generator · Readiness]
    API --> TTS[Sarvam Bulbul v3\nMale & Female Spoken Coaching]
    API --> TR[Sarvam Translate v1\nLocalized Exercise Names]
    API --> DOC[Sarvam Document AI\nWorkout Chart Photo / PDF Import]
```

---

## Sarvam AI Stack

| Product / Model | Endpoint | Role in NextSet |
| :--- | :--- | :--- |
| **`saaras:v4`** | `/voice/set` | Code-mixed speech-to-text for hands-free set logging (`"Bees kilo, dus reps"`) |
| **`dictate-v1`** | `/voice/dictate` | Gym-vocabulary dictation for sets, post-workout notes, and mid-rest questions |
| **`sarvam-105b`** | `/voice/coach`, `/voice/suggest-plan`, `/voice/readiness` | In-character Gym Bro coaching, custom plan builder, and readiness scaling |
| **`bulbul:v3`** | `/voice/coach` | Expressive spoken coaching cues (`priya` / `shubh`) across 11 languages |
| **`sarvam-translate:v1`** | `/voice/coach` | Real-time exercise name translation across 10 Indian languages |
| **`doc-ai`** | `/voice/import-chart` | Extracts exercises, sets, and reps from uploaded workout chart images/PDFs |

---

## 11 Supported Languages

<div align="center">
  <img src="docs/demo/languages-strip.svg" alt="11 Supported Languages" width="100%" />
</div>

---

## In Action

<div align="center">

| 15s Voice & Recovery | Sign In | Today | Active Workout | Recovery Clock |
| :---: | :---: | :---: | :---: | :---: |
| <img src="docs/demo/nextset-voice-demo.gif" alt="NextSet voice logging demo" height="260" /> | <img src="docs/screenshots/sign-in.png" alt="Sign In" height="260" /> | <img src="docs/screenshots/today.png" alt="Today" height="260" /> | <img src="docs/screenshots/workout.png" alt="Active Workout" height="260" /> | <img src="docs/screenshots/recovery.png" alt="Recovery" height="260" /> |

</div>

---

<details>
<summary><strong>Repository Structure, Local Setup & Verification Scripts</strong></summary>

```text
nextset/
├── app/                      # Expo Router screens (login, onboarding, tabs, workout, summary)
├── src/
│   ├── components/           # Kit, GymBroAvatar (animated SVG), VoiceSet (VAD), coach hook
│   ├── constants/            # Exercises, programs, training rotation, workoutMath, gymbro, languages
│   ├── services/             # Firebase client, Firestore workouts/profile, MMKV, voice parser
│   └── stores/               # Zustand stores (authStore, workoutStore, appStore)
├── server/                   # Node.js / Vercel Functions proxy + try-nextset landing & web bundle
├── assets/                   # App icons, avatars, and offline coaching WAV clips
├── docs/                     # GitHub hero banner, animated SVGs, 15s GIF, and screenshots
└── scripts/                  # Firebase check, workout/voice unit tests, Firestore rules tests
```

### Local Development
```bash
npm ci
npm run check:firebase   # Requires google-services.json for com.shubhamranswal.nextset
npm run android          # Android native build (or npm run ios / npm run web)
```

### Verification Commands
| Command | Scope |
| :--- | :--- |
| `npm run typecheck` | TypeScript check (`tsc --noEmit`) |
| `npm run test:workout` | Account switching, offline resume, skipped sets, duplicate replay, weekly boundaries, guest isolation |
| `node scripts/test-voice.cjs` | Hinglish, Devanagari, decimal loads, and ambiguous speech parsing |
| `npm run test:rules` | Cloud Firestore security rules against local emulator |

### Server & Vercel Deployment (`server/`)
- **Root Directory:** `server/`
- **Required Env Vars:** `SARVAM_API_KEY`, `FIREBASE_API_KEY`
- **Mobile Build Env:** `EXPO_PUBLIC_VOICE_URL=https://try-nextset.vercel.app/voice/set`

</details>

---

<div align="center">

Built with **Sarvam AI** · Licensed under **[Apache 2.0](LICENSE)**

</div>
