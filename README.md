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

## Watch NextSet

<div align="center">

| Full Live Demo (3 min - YouTube) | 50s Product Launch Trailer |
| :---: | :---: |
| <a href="https://youtu.be/eKhQXb4PMW0"><img src="docs/demo/demo-thumbnail.png" alt="Watch the NextSet Full Live Demo on YouTube" width="460" /></a> | <img src="docs/demo/nextset-launch-trailer.gif" alt="NextSet 50-second animated product launch trailer" width="460" /> |
| **[Watch full live demo on YouTube](https://youtu.be/eKhQXb4PMW0)** | **Auto-playing 50s launch trailer (v1.1.0)** |

</div>

---

## What Makes NextSet Different

### Animated AI Gym Bro & Multi-Action Voice Agent
- **A Real Gym Bro Identity:** Customize your partner's **name**, **gender** (`male` / `female` - defaults to `Kabir` / `Rhea`), **personality** (`Tough Love / Roast`, `Hype Partner`, `Stoic Mentor`, `Form Nerd / Science`), and **strength tier** (`Stronger than me`, `Same level`, `Beginner partner`).
- **Live In-App Character:** Animated SVG Gym Bro reacts with `HYPED`, `PROUD`, `ROASTING`, and `FOCUSED` states plus `NEW PR` celebration badges directly on Today and your active workout screen.
- **Conversational Voice Orb (Multi-Turn Memory):** Tap the center lime mic anywhere in the app to talk hands-free with your Gym Bro. Scrollable chat bubbles display both sides of the conversation, prior turns stay in context (last 6 messages in matching JSON format), and pure questions (like *"What is my leg press PR?"* or *"आज क्या workout करना है?"*) answer inline with exact numbers instead of navigating away.
- **37-Action Multi-Action Agent (`actions: [...]`):** One sentence can trigger multiple real store mutations at once (e.g. *"I'm beat today, swap Barbell Row for Dumbbell Row, remove Weighted Pull-Up, and add Lateral Raises 3x12"*). Pre-workout voice swaps stay preserved when you tap **Start workout**.
- **Hands-Free Loop & Web AEC Barge-In:** Toggle `AUTO-LISTEN ON` so the mic re-opens automatically `350 ms` after your Gym Bro finishes speaking. On web browsers (Chrome/Edge/Safari), an `AudioContext` `AnalyserNode` runs with `echoCancellation: true` + `noiseSuppression: true` + `autoGainControl: true` so speaking over Kabir/Rhea immediately pauses TTS and opens the mic hands-free.
- **Natural Spoken Coaching (`humanizeForSpeech`):** Before audio goes to `bulbul:v3`, shorthand like `60kg x 10`, `3x8-10`, `kg`, and `est1RMPR` is converted to natural spoken phrasing (Hindi: `"60 किलो के 10 रेप्स"`, Marathi: `"60 किलो चे 10 रेप्स"`, English: `"60 kilos for 10 reps"`).
- **Low-Latency Sarvam Pipeline:** Live voice chat (`purpose: "ask"`) hits `saaras:v4` directly, runs `sarvam-105b` with `reasoning_effort: null` (cutting ~4s empty-thinking failures down to ~`140-400 ms` LLM replies), and strips browser `MediaRecorder` codec suffixes (`audio/webm;codecs=opus`) cleanly on both client and server.
- **Dedicated Gym Bro Customizer & 11-Language Pickers:** Tap your Gym Bro on **Today** to open the dedicated `/edit-bro` screen (partner settings only with live avatar preview). 11-language pickers are built directly into **Onboarding**, **Edit Profile**, **Customize Gym Bro**, and **Profile**.

### Real-Gym Utility (Zero Clutter)
- **Voice-First Onboarding:** Describe your goal, level, weekly days, language, and Gym Bro on Step 1 to auto-fill onboarding.
- **1-Tap Readiness (`Fresh / Normal / Beat`):** Tap **Beat** on Today and Sarvam 105B trims 1 set per lift and swaps heavy movements for lighter bodyweight variations automatically (explicit voice swaps still take priority).
- **Per-Exercise PR Badges & 4-Week Trend Charts:** Detects weight, rep, and Epley Est. 1RM PRs on every set and plots 4-week lift progression in **Progress**.
- **Plate Math & 2-Set Warm-Up Ramp:** Tap the plate-math chip under any weighted lift for a `20 kg` / `15 kg` bar toggle, exact per-side plate breakdown, and 1-tap `50% x 8` and `75% x 4` warm-up sets.
- **Smart Missed-Day Rotation:** Skipped days shift smoothly into your rotation and preserve a flexible multi-week streak instead of punishing missed days.
- **Document AI Chart Import & Custom Plans:** Upload a photo or PDF (up to `2 MB`) of any trainer's workout chart. NextSet extracts ordered OCR text blocks (`pages[].blocks[]` sorted by `reading_order`) so presigned S3 URLs never truncate chart rows, and turns the chart into a runnable NextSet workout. You can also generate AI splits or create custom plans, exercises, and variations.
- **Dictated Session Notes & History:** Dictate how a workout felt on **Summary**; notes save locally and to Firestore, show up in **History**, and feed back into your Gym Bro's context on future sessions.

---

## Live Voice & Gym Bro Loop

<div align="center">
  <img src="docs/demo/voice-loop.svg" alt="NextSet Animated Voice & Gym Bro Loop" width="960" />
</div>

---

## How Everything Connects

```mermaid
flowchart LR
    A[1-Tap Readiness\nFresh · Normal · Beat] --> B[Start Workout\nAuto-scaled sets & preserved swaps]
    B --> C[Speak or Type Set\nSaaras v4 / Dictate v1 + VAD]
    C --> D{New PR?\nEpley 1RM Check}
    D -- Yes --> E[PR Badge + Hype\nAnimated SVG Gym Bro]
    D -- No --> F[Timestamp Rest Clock\nSurvives backgrounding]
    E --> F
    F --> G[Sarvam 105B + Bulbul v3\nNatural spoken cue in 11 languages]
    G --> H{Hands-Free / Barge-In?}
    H -- Yes --> C
    H -- Next Set --> B
```

```mermaid
flowchart TD
    APP[NextSet App - Expo SDK 56 + Zustand + MMKV] --> AUTH[Firebase Auth\nEmail · Google · 1-Click Demo · Guest]
    APP --> DB[Cloud Firestore\nSessions · Dictated Notes · PRs]
    APP --> API[Vercel Serverless Proxy - server/api/*]
    API --> STT[Sarvam Saaras v4 & Dictate v1\nCode-mixed STT + Gym Vocabulary]
    API --> LLM[Sarvam 105B\n37-Action Agent · Plan Gen · Readiness]
    API --> TTS[Sarvam Bulbul v3\nMale & Female Spoken Coaching]
    API --> TR[Sarvam Translate v1\nLocalized Exercise Names]
    API --> DOC[Sarvam Document AI\nOrdered OCR for Chart Images / PDFs]
```

---

## Sarvam AI Stack (6 Models / APIs)

| Product / Model | NextSet Endpoints | Role in NextSet |
| :--- | :--- | :--- |
| **`saaras:v4`** | `/voice/set`, `/voice/dictate` (`purpose: "ask"`), `/demo/transcribe` | Low-latency code-mixed STT for voice commands, set logging, and fast fallback |
| **`dictate-v1`** | `/voice/dictate` (`set` / `note`) | Gym-vocabulary dictation for sets and post-workout reflection notes (`2.5s` timeout fallback to `saaras:v4`) |
| **`sarvam-105b`** | `/voice/assistant`, `/voice/coach`, `/voice/suggest-plan`, `/voice/readiness`, `/voice/import-chart` | 37-action multi-action Gym Bro (`reasoning_effort: null`), workout plan builder, readiness scaling, and chart structuring |
| **`bulbul:v3`** | `/voice/assistant`, `/voice/coach` | Expressive spoken coaching (`priya` / `shubh`) across 11 languages with `humanizeForSpeech()` normalization |
| **`sarvam-translate:v1`** | `/voice/coach` | Real-time exercise name translation across 10 Indian languages |
| **`doc-ai`** | `/voice/import-chart` | Ordered OCR block extraction (`reading_order`) from uploaded workout chart images & PDFs (up to `2 MB`) |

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
<summary><strong>37-Action Voice Agent Registry (<code>/voice/assistant</code>)</strong></summary>

| Category | Count | Actions |
| :--- | :---: | :--- |
| **Navigation** | 7 | `nav_home`, `nav_progress`, `nav_history`, `nav_plans`, `nav_bro`, `nav_edit_profile`, `nav_profile` |
| **Plan & Routine Edits** | 7 | `switch_workout`, `swap_exercise`, `update_exercise_target`, `add_exercise_to_plan`, `remove_exercise_from_plan`, `create_custom_workout`, `delete_custom_workout` |
| **Live Workout Controls** | 9 | `start_workout`, `quick_workout`, `log_set`, `skip_set`, `skip_exercise`, `skip_rest`, `add_rest`, `finish_workout`, `add_session_note` |
| **Preferences & Gym Bro** | 14 | `set_readiness`, `set_language`, `set_voice`, `set_bar_weight`, `set_hands_free`, `set_goal`, `set_level`, `set_equipment`, `set_goal_days`, `set_session_minutes`, `set_bro_name`, `set_bro_personality`, `set_bro_tier`, `set_bro_gender` |

- Pure Q&A prompts return `actions: []` and answer inline without closing the modal.
- Responses still include `action` / `params` (first item) alongside `actions` for backward compatibility with older APK builds.

</details>

<details>
<summary><strong>App Screens, Repository Structure, Setup, Security & Limitations</strong></summary>

### Screens (`app/`)
- **Public:** `login.tsx`, `signup.tsx` (Email, Google Sign-In on Android, **1-click Demo User** on web, Guest mode)
- **Tabs:** `home.tsx` (**Today**), `analytics.tsx` (**Progress**), `voice.tsx` (**Center Voice Orb**), `history.tsx` (**History**), `plans.tsx` (**Plans & Doc AI**)
- **Hidden / Stack:** `profile.tsx` (**Profile & Settings**), `onboarding.tsx`, `edit-bro.tsx` (**Customize Gym Bro**), `edit-profile.tsx` (**Edit Profile & Plan**), `workout-selector.tsx`, `workout.tsx`, `summary.tsx`

### Repository Structure
```text
nextset/
├── app/                      # Expo Router screens (public, tabs, workout, summary, edit-bro, edit-profile)
├── src/
│   ├── components/           # Kit, GymBroAvatar (SVG), GlobalVoiceBar (37-action agent + AEC barge-in), VoiceSet (VAD), coach hook
│   ├── constants/            # Exercises, programs, training rotation, workoutMath, gymbro, languages
│   ├── services/             # Firebase client, Firestore workouts/profile, MMKV, voice parser
│   ├── stores/               # Zustand stores (authStore, workoutStore, appStore)
│   └── web-shims/            # Browser shims (Firebase Auth/Firestore REST, localStorage MMKV, seeded Demo User)
├── server/
│   ├── api/                  # Vercel serverless handlers (voice, coach, dictate, import-chart, suggest-plan, demo)
│   ├── demo-handler.mjs      # Health, env-backed demo login, transcribe, coach (humanizeForSpeech + rate cap)
│   ├── sarvam-extras.mjs     # Dictate, Document AI ordered OCR, suggest-plan, readiness, 37-action assistant
│   ├── voice-handler.mjs     # Authenticated native M4A Saaras v4 transcription handler
│   ├── public/index.html     # try-nextset.vercel.app landing page & interactive phone modal
│   └── vercel.json           # Rewrites (/voice/*, /demo/*, /app/assets/node_modules/* -> vendor)
├── assets/                   # App icons, avatars, and offline coaching WAV clips
├── docs/                     # Hero banner, demo thumbnail, 50s trailer GIF, 15s GIF, animated SVGs, screenshots
└── scripts/                  # Firebase check, workout/voice unit tests, Firestore rules tests
```

### Local Mobile Development
```bash
npm ci
npm run check:firebase   # Requires local google-services.json for com.shubhamranswal.nextset
npm run android          # Android native build (or npm run ios / npm run web)
```

### Exporting the Web Bundle (`server/public/app/` - gitignored)
```powershell
$env:EXPO_WEB_SUBPATH = '1'
$env:EXPO_PUBLIC_VOICE_URL = 'https://try-nextset.vercel.app/voice/set'
npx expo export --platform web --output-dir server/public/app --clear
# Rename server/public/app/assets/node_modules -> vendor (Vercel ignores node_modules inside public/)
```

### Verification Commands
| Command | Scope |
| :--- | :--- |
| `npm run typecheck` | TypeScript check (`tsc --noEmit`) |
| `npm run test:workout` | Account switching, offline resume, skipped sets, pending upload, duplicate replay, weekly boundaries, guest isolation |
| `node scripts/test-voice.cjs` | Hinglish, Devanagari, decimal loads, and ambiguous speech parsing |
| `npm run test:rules` | Cloud Firestore security rules against local emulator |

### Server, Env Vars & Safety (`server/`)
- **Root Directory:** `server/` (Vercel region `bom1`, `maxDuration: 35s`)
- **Required Env Vars:** `SARVAM_API_KEY`, `FIREBASE_API_KEY`, `DEMO_EMAIL`, `DEMO_PASSWORD` (stored strictly in Vercel Secrets - zero API keys or passwords in `HEAD`)
- **Quota & Auth Guards:** Daily slot caps (`500/day` in `demo-handler.mjs`, `400/day` in `sarvam-extras.mjs`) plus Firebase ID token verification on `/voice/set`, `/voice/coach`, `/voice/dictate`, `/voice/import-chart`, and `/voice/suggest-plan`.
- **Live Web Demo:** `https://try-nextset.vercel.app/` (includes **1-click Demo User** seeding 7 workouts across 4 weeks with `exerciseBests` and `pr1` in `localStorage`)
- **Mobile Build Env:** `EXPO_PUBLIC_VOICE_URL=https://try-nextset.vercel.app/voice/set`

### Known Notes & Limitations
- **Barge-in:** Continuous voice interruption via browser AEC (`echoCancellation: true`) is active on web Chrome/Edge/Safari with `AUTO-LISTEN ON`. On native Android/iOS, `expo-audio` does not expose full-duplex hardware AEC inside `useAudioRecorder`, so native relies on auto-relisten after speech and tap-to-interrupt.
- **Document AI uploads:** Supports workout chart images and PDFs up to `2 MB` (diet plans are intentionally out of scope).
- **Android APK:** Latest universal release (`v1.1.0`) is available on [GitHub Releases](https://github.com/sranswal/nextset/releases/latest).

</details>

---

<div align="center">

Built with **Sarvam AI** · Version **v1.1.0** · Licensed under **[Apache 2.0](LICENSE)**

</div>
