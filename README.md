<div align="center">

# SmartChilli

**Hybrid AI field assistant for Indonesian chili farmers — built for the #BuildHybridAI hackathon with Firebase AI Logic**

</div>

SmartChilli helps smallholder chili farmers in Indonesia diagnose plant disease from a photo, weigh market timing and oversupply risk, and plan their next planting cycle. It is a bilingual (Bahasa Indonesia / English) **Progressive Web App** whose generative-AI features run through **Firebase AI Logic** using **hybrid inference**: lightweight summaries run **on-device on Gemini Nano** (in Chrome) and fall back to a **cloud-hosted Gemini model** for full structured analysis — all through one Firebase AI Logic SDK, gated by **Firebase App Check**.

This submission targets the **Web (Chrome)** platform of the #BuildHybridAI challenge.

## Value proposition

Indonesian chili farmers lose income to misdiagnosed disease and to planting every plot at once (oversupply price crashes). SmartChilli pairs three AI features with offline-friendly local data so a farmer can act on a photo and a price question in the field, even on a metered connection:

- **Plant Doctor** — photo diagnosis (Anthracnose vs. Cercospora vs. Leaf Curl Virus vs. wilt vs. healthy) with severity, targeted spraying guidance, and a plain-language summary.
- **Price & Timing Advisor** — decision-support answers on price and oversupply risk across varieties and harvest windows.
- **Planting Insights** — next-cycle transplant date recommendation blending block history, disease history and 12-month price forecasts.

## How it uses Firebase AI Logic (the core of #BuildHybridAI)

All generative inference is made through the **Firebase AI Logic** web SDK (`firebase/ai`), initialized on the same Firebase app as Auth and Firestore:

```ts
// src/services/firebaseAi.ts
const ai = getAI(app, { backend: new GoogleAIBackend() });

// Lightweight summary → on-device Gemini Nano, no network used:
const model = getGenerativeModel(ai, {
  mode: InferenceMode.ONLY_ON_DEVICE,
  onDeviceParams: { createOptions: { initialPrompts: [{ role: "system", content: [{ type: "text", value: systemPrompt }] }] } },
});

// Full structured analysis → cloud-hosted Gemini, JSON schema enforced:
const model = getGenerativeModel(ai, {
  mode: InferenceMode.ONLY_IN_CLOUD,
  inCloudParams: { model: CLOUD_MODEL, systemInstruction, generationConfig: { responseMimeType: "application/json", responseSchema, thinkingConfig } },
});
```

Hybrid routing is intentional and observable in the UI:

- **On-device (`PREFER`/`ONLY` on-device)** — when the device has Gemini Nano, the 2-sentence diagnosis/market/planting summary is generated on-device at no cost and works offline. If Nano is unavailable, the app falls back to a deterministic **local cached triage** built from on-device price/disease data (no network).
- **Cloud (`ONLY_IN_CLOUD`)** — full-resolution image diagnosis, multi-variety market comparison, and full planting synthesis run on the cloud Gemini model. The result's `response.inferenceSource` is surfaced to the user as the inference engine that produced each answer.

This means **no Gemini API key is shipped to the client or server** — requests are proxied and protected by **Firebase App Check** (required for Firebase AI Logic, auto-enforced since November 2026).

### Files that demonstrate Firebase AI Logic at runtime

- `src/services/firebaseAi.ts` — initializes `getAI`, builds hybrid `GenerativeModel` instances, and exposes `runOnDeviceText()` + `runCloudStructured()` (the only inference entry points).
- `src/services/aiPrompts.ts` — system instructions, prompts and `SchemaRequest` structured-output schemas for the three features.
- `src/services/hybridAi.ts` — routes each feature between on-device Nano, local cached triage, and cloud inference, mapping `inferenceSource` to the app's `InferenceEngine` telemetry.
- `src/services/firebase.ts` — Firebase initialization + **App Check** (reCAPTCHA Enterprise in production, debug provider in dev).

## Firebase products used

- **Firebase AI Logic** — hybrid on-device + cloud Gemini inference (the SDK the hackathon requires).
- **Firebase App Check** — enforced for Firebase AI Logic (reCAPTCHA Enterprise for the hosted PWA; debug tokens accepted for the submission).
- **Cloud Firestore** — user profiles, planting records, fertilizer applications, community pest reports (named database, role-based security rules in `firestore.rules`).
- **Firebase Authentication** — Google sign-in with role-based access (admin / agronomist / farmer / viewer).

## Tech stack

React 19 + Vite 8 + TypeScript, Tailwind CSS, Recharts, `vite-plugin-pwa`, Firebase (Auth, Firestore, App Check, AI Logic). The Express server in `server.ts` now only serves the PWA shell plus non-AI endpoints (`/api/health`, `/api/maps/config`, `/api/weather`); **all AI runs in the browser through Firebase AI Logic**.

## Prerequisites

1. **Firebase console** → *AI Services → AI Logic → Get started* (choose **Gemini Developer API**). This enables the AI Logic API and auto-enforces App Check.
2. **Firebase console** → *Security → App Check → Apps* → register this web app with **reCAPTCHA Enterprise** and put the site key in `firebase-applet-config.json` → `recaptchaSiteKey`.
3. **Chrome** (desktop, v139+): enable `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input`, restart, then in DevTools run `await LanguageModel.availability()` and download the on-device model if it reports `"downloadable"`.
4. Confirm *App Check → APIs → Firebase AI Logic* is **Enforced**.

## Run locally

**Prerequisites:** Node.js.

1. Install dependencies: `npm install`
2. Set `GOOGLE_MAPS_API_KEY` (weather/maps) and `VITE_ADMIN_EMAIL` in `.env.local`. No `GEMINI_API_KEY` is needed — AI uses Firebase AI Logic.
3. On first run, open the browser console and copy the printed `AppCheck debug token: "..."`, then register it under *App Check → Apps → Manage debug tokens*.
4. Run the app: `npm run dev`

## Build

- Typecheck: `npm run lint` (`tsc --noEmit`)
- Production build: `npm run build` (outputs to `dist/`)
- Preview the production build via the same server: `npm start`

## Project structure

```
src/
  services/
    firebase.ts        # Firebase init + App Check
    firebaseAi.ts      # Firebase AI Logic: getAI, hybrid model + runners
    aiPrompts.ts       # prompts + JSON schemas (structured output)
    hybridAi.ts        # feature routing: on-device Nano / local triage / cloud
    firestoreSync.ts    pestAlertSync.ts   plantingSchedule.ts   rbac.ts ...
  contexts/             # Auth, AppConfig, Weather, Community, Planting, Intelligence
  components/           # PlantDoctorView, PriceAdvisorView, PlantingRecordsView, ...
server.ts              # PWA shell + /api/health + /api/maps/config + /api/weather (non-AI)
firestore.rules        # role-based security rules
firebase-applet-config.json  # Firebase web config (incl. recaptchaSiteKey)
```

## License

Licensed under the **Apache License, Version 2.0** — see [LICENSE](LICENSE).
