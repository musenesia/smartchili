<div align="center">

# SmartChilli

**Hybrid AI farm intelligence for Indonesian chili growers** 
<p><em>Built for the #BuildHybridAI hackathon with Firebase AI Logic</em></p>

</div>

SmartChilli helps smallholder chili farmers in Indonesia diagnose plant disease from a photo, weigh market timing and oversupply risk, and plan their next planting cycle. It is a bilingual (English default / Bahasa Indonesia toggle) **Progressive Web App** whose generative-AI features run through **Firebase AI Logic** using **hybrid inference**: lightweight summaries run **on-device on Gemini Nano** (in Chrome) and fall back to a **cloud-hosted Gemini model** for full structured analysis, all through one Firebase AI Logic SDK, gated by **Firebase App Check**.

This submission targets the **Web (Chrome)** platform of the #BuildHybridAI challenge. SmartChilli is a **fresh project** created entirely during the submission period for this hackathon.

---

## Deploying (Railway / Cloud Run / similar)

The app is a standard Node.js Express server + Vite PWA that works on any container host:

```bash
# Build environment variables needed at deploy time:
NODE_ENV=production
VITE_ADMIN_EMAIL=your@email.com
VITE_APPCHECK_DEBUG_TOKEN=<uuid registered in Firebase App Check → Manage debug tokens>

# Optional — if omitted, Open-Meteo + OSM replace Google Maps entirely (free, no key):
GOOGLE_MAPS_API_KEY=...
VITE_GOOGLE_MAPS_API_KEY=...
```

> **App Check on hosted deployments:** `VITE_APPCHECK_DEBUG_TOKEN` bypasses reCAPTCHA Enterprise so Firebase AI Logic calls work immediately on any domain without domain allow-listing. The debug token UUID must be registered in *Firebase Console → App Check → Apps → Manage debug tokens* first.

> **Demo role accounts:** On `.railway.app` and `localhost`, the sign-in dialog shows four **Demo Role Accounts** (Admin, Agronomist, Farmer, Viewer) that bypass Google Auth so reviewers and judges can test each permission tier without a Google account.

---

<div align="center">
  <img src="public/assets/Screenshot-168.png" alt="SmartChilli landing page — four field tools, hybrid inference status badge" width="100%">
  <p><em>Landing page — four field tools with hybrid inference status ("Offline Triage + Cloud Fallback") and role-aware navigation</em></p>
</div>

<div align="center">

| Price & Timing Advisor | Plant Doctor |
|---|---|
<img src="public/assets/Screenshot-169.png" alt="Price & Timing Advisor — 12-month forecast chart and harvest window simulator" width="460"> | <img src="public/assets/Screenshot-173.png" alt="Plant Doctor — photo upload with on-device offline triage and cloud fallback" width="460"> 
| 12-month historical + forecast chart, harvest window simulator, and staggered-planting suggestion | Photo diagnosis: Anthracnose vs. Cercospora vs. Leaf Curl Virus — offline triage on-device, full analysis via Firebase AI Logic cloud |

| Planting Log & AI Insights | Regional Pest Alert Map |
|---|---|
<img src="public/assets/Screenshot-170.png" alt="Planting Log — Gantt chart of growth stages across all blocks" width="460"> | <img src="public/assets/Screenshot-171.png" alt="Regional Pest Alert Map — community outbreak reports with severity filter" width="460"> 
| Gantt chart of growth stages per block, fertilizer schedule reminders, and next-cycle AI planting insights | Community outbreak reports with regional radar, severity breakdown, and expert-verification workflow |

</div>

<div align="center">
  <table>
    <tr>
      <td align="center"><img src="public/assets/Screenshot-172.png" alt="Pilot Study — held-out accuracy benchmark with on-device vs cloud engine labels" width="460"><br><em>Pilot Study: held-out accuracy benchmark showing inference engine per diagnosis (on-device vs cloud)</em></td>
      <td align="center"><img src="public/assets/Screenshot-175.png" alt="PWA install — QR code scan to add to home screen, offline mode toggle" width="460"><br><em>PWA install via QR — add to home screen on Android/iOS, offline/online mode toggle, hybrid inference status</em></td>
    </tr>
  </table>
</div>

---

## Problem statement

Indonesia is one of the world's largest chili producers, but smallholder farmers, who grow the majority of that output on plots under 0.5 hectares, routinely face two compounding crises that erase their margins.

### The oversupply price crash

Chili prices in Indonesia are among the most volatile of any food commodity. The underlying mechanism is straightforward and well-documented:

**1. Synchronized planting.** When the price is high, farmers across many growing centres (*sentra*) plant at the same time. Without coordinated information, every farmer makes the individually rational decision, which collectively produces a synchronized harvest 3–4 months later across dozens of districts simultaneously.

**2. An extremely perishable crop.** Fresh chili has a shelf life of only a few days without cold-chain infrastructure, which most smallholders and local traders do not have access to. When a harvest arrives, it must be sold immediately at whatever price the market offers. There is no option to hold stock and wait for a better price.

**3. Market absorption limits.** When daily supply to wholesale markets (*pasar induk*) surges to multiples of normal volume, buyers and traders simply cannot absorb it. They either reject incoming stock outright or force prices down to near zero to manage their own spoilage risk. Prices that were Rp 60,000/kg (~ 3.5$/kg) one month can fall to Rp 3,000–5,000/kg (~ 0.25$/kg) three months later, below the cost of production, simply because too many farmers harvested at once.

The result is a poverty trap: farmers who saw high prices and planted more end up earning less than farmers who planted less, because the act of collective expansion destroyed the price they were chasing.

### The disease diagnosis gap

The second crisis is on-farm. Chili crops are highly susceptible to disease: Anthracnose (*Patek*) can destroy 60–80 % of fruit on a plot in days if misidentified or treated with the wrong fungicide. Farmers in the field typically have no access to an agronomist when symptoms first appear. The practical options are to guess, wait for an extension officer's next scheduled visit, or spray pesticide "just in case", all of which either delay treatment, waste input costs, or accelerate fungicide resistance.

### Why both problems are hard to solve without AI

Both problems share the same structural barrier: the information a farmer needs (what does this lesion mean? when will my neighbours' harvests flood the market?) is either expert knowledge locked in a university or a statistical pattern across thousands of planting records that no individual can see. A price chart helps somewhat; a symptom checklist helps somewhat. Neither is fast enough, specific enough, or accessible enough for a farmer standing in a field.

## Value proposition

SmartChili addresses both problems with a single offline-friendly field tool. Three AI features, running through Firebase AI Logic with hybrid on-device and cloud inference, give a farmer decision support at the moment they need it, without requiring a data connection for every interaction:

- **Plant Doctor** : photo diagnosis (Anthracnose vs. Cercospora vs. Leaf Curl Virus vs. wilt vs. healthy) with severity level, targeted spraying guidance, and a plain-language summary. On-device Gemini Nano produces the 2-sentence farmer summary; full structured diagnosis runs on the cloud model when connectivity is available.
- **Price & Timing Advisor** : decision-support answers on price and oversupply risk across varieties and harvest windows. Single-variety questions are answered on-device from cached price series; multi-variety comparisons and staggered-planting analysis route to the cloud.
- **Planting Insights** : next-cycle transplant date recommendation that blends block history, disease scan history, and 12-month price forecasts to suggest a planting window that avoids both a disease-break failure and a synchronized regional harvest.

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

- **On-device (`ONLY_ON_DEVICE`)** : when the device has Gemini Nano, the 2-sentence diagnosis/market/planting summary is generated on-device at no cost and works offline. If Nano is unavailable, the app falls back to a deterministic **local cached triage** built from on-device price/disease data (no network).
- **Cloud (`ONLY_IN_CLOUD`)** : full-resolution image diagnosis, multi-variety market comparison, and full planting synthesis run on the cloud Gemini model. The result's `response.inferenceSource` is surfaced to the user as the inference engine that produced each answer.

This means **no Gemini API key is shipped to the client or server** : requests are proxied and protected by **Firebase App Check** (required for Firebase AI Logic, auto-enforced since November 2026).

### Files that demonstrate Firebase AI Logic at runtime

- `src/services/firebaseAi.ts` : initializes `getAI`, builds hybrid `GenerativeModel` instances, and exposes `runOnDeviceText()` + `runCloudStructured()` (the only inference entry points).
- `src/services/aiPrompts.ts` : system instructions, prompts and `SchemaRequest` structured-output schemas for the three features.
- `src/services/hybridAi.ts` : routes each feature between on-device Nano, local cached triage, and cloud inference, mapping `inferenceSource` to the app's `InferenceEngine` telemetry.
- `src/services/firebase.ts` : Firebase initialization + **App Check** (reCAPTCHA Enterprise or `VITE_APPCHECK_DEBUG_TOKEN` in hosted/preview deployments, auto debug provider in local dev).

## Firebase products used

- **Firebase AI Logic** : hybrid on-device + cloud Gemini inference (the SDK the hackathon requires).
- **Firebase App Check** : enforced for Firebase AI Logic (reCAPTCHA Enterprise or registered debug tokens via `VITE_APPCHECK_DEBUG_TOKEN`).
- **Cloud Firestore** : user profiles, planting records, fertilizer applications, community pest reports (role-based security rules in `firestore.rules`).
- **Firebase Authentication** : Google sign-in with role-based access (admin / agronomist / farmer / viewer), plus built-in demo role accounts in dev/preview deployments for testing each permission tier.

## Role-based access control (RBAC)

SmartChilli is designed for cooperative deployment, not just a single farmer. A local cooperative (*poktan*) might share one SmartChilli workspace across a field coordinator, a government agronomist, several growing households, and a price-data observer. Each of these people needs different capabilities, and some AI features are expensive or sensitive enough that they shouldn't be freely available to every account.

The four roles reflect exactly the humans who actually use a chili cooperative's shared tooling in Indonesia:

### Admin / Cooperative Lead (*Koordinator Poktan*)

The cooperative lead manages the workspace and is accountable for how the tool is used. They get every permission: all six screens, RBAC role assignment, workspace data resets, pest report moderation (including deleting unverified or abusive community reports), and the full AI stack including the Pilot Benchmark tool. The bootstrap admin is seeded from `VITE_ADMIN_EMAIL` so there is always at least one verified admin even before anyone else has signed in.

**Why these extras matter:** Without a role that can assign roles, every new member would need manual database edits. Without pest-report moderation, bad data from one member can mislead everyone else's planting decisions.

### Agronomist / Field Advisor (*Penyuluh*)

The government extension officer or hired agronomist visits a plot to advise, not to run the farm's business. They need to see planting records (to audit disease trends), use Plant Doctor (to verify on-site diagnoses), run the Pilot Benchmark (to evaluate model accuracy across test sets), and verify community pest-alert reports with their expert sign-off. They do not need the Price Advisor, price strategy is the farmer's commercial decision, not the agronomist's, and they cannot delete plots (that data belongs to the farmer).

**Why the exclusions matter:** Giving an external advisor write-access to price data or plot deletion would create liability. An agronomist verifying a pest alert needs elevated trust (`alerts:verify`) but no AI market quota (`market:ask_cloud`) since cloud calls cost against the project's quota.

### Farmer / Chili Grower (*Petani Cabai*)

The default role for any new authenticated user. A farmer can run the core loop: upload a photo to Plant Doctor, track their planting blocks and fertilizer schedule, log harvests, ask the market advisor for price timing, and read community pest alerts. They can report a new pest alert but cannot verify others' reports (that requires the agronomist's field expertise). They cannot access the Pilot Benchmark, that screen is for evaluating the AI, not for end-users.

**Why not give farmers everything?** The Pilot Benchmark (`pilot:run_benchmark`) runs batched cloud inference against 10+ held-out test images in a loop, inappropriate as an everyday feature for a general user and costly on quota. Expert pest-alert verification (`alerts:verify`) requires domain knowledge that a general farmer account should not silently provide.

### Viewer / Read-Only Observer (*Pengamat*)

A buyer's representative, a researcher, a development-agency officer, or a household member who needs to see but not change anything. They can read the Price Advisor, Planting Log, and Pest Map, and export data to CSV or QR scan. They cannot run any AI inference at all (no `doctor:diagnose`, no `market:ask_cloud`, no `insights:run`) and cannot write any records.

**Why provide this role at all?** Sharing a live read-only view with an off-taker (price buyer) or a researcher without giving them any ability to corrupt data is a common cooperative need. Without it the only safe option is "no account", which prevents legitimate observation.

### Permission → feature mapping

| Permission | Farmer | Agronomist | Admin | Viewer |
|---|:---:|:---:|:---:|:---:|
| Price Advisor screen + cloud ask | ✓ | — | ✓ | read-only |
| Planting records (write / delete) | ✓ | ✓ / — | ✓ | — |
| Plant Doctor (diagnose) | ✓ | ✓ | ✓ | — |
| AI Planting Insights | ✓ | ✓ | ✓ | — |
| Community pest alert (report) | ✓ | ✓ | ✓ | — |
| Expert pest alert verification | — | ✓ | ✓ | — |
| Pilot Benchmark (batch AI test) | — | ✓ | ✓ | — |
| RBAC role management | — | — | ✓ | — |
| CSV export / QR print | ✓ | ✓ | ✓ | ✓ |

Roles are stored in Firestore (`users/{uid}.role`) and enforced in both `firestore.rules` (server-side, independent of the client) and `src/services/rbac.ts` (client-side UI gating). An admin's role assignment takes effect on the next auth-state refresh without requiring a re-login.

## Tech stack

React 19 + Vite 8 + TypeScript, Tailwind CSS, Recharts, `vite-plugin-pwa`, Firebase (Auth, Firestore, App Check, AI Logic). The Express server in `server.ts` now only serves the PWA shell plus non-AI endpoints (`/api/health`, `/api/weather`); **all AI runs in the browser through Firebase AI Logic**. When a Google Maps API key is not configured, weather falls back to [Open-Meteo](https://open-meteo.com) + [Nominatim](https://nominatim.org) (OSM) and the map falls back to [Leaflet](https://leafletjs.com) + OpenStreetMap — all free, no key required.

## Prerequisites

1. **Firebase console** → *AI Services → AI Logic → Get started* (choose **Gemini Developer API**). This enables the AI Logic API and auto-enforces App Check.
2. **Firebase console** → *Security → App Check → Apps* → register this web app with **reCAPTCHA Enterprise** and put the site key in `firebase-applet-config.json` → `recaptchaSiteKey`.
3. **Chrome** (desktop, v139+): enable `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input`, restart, then in DevTools run `await LanguageModel.availability()` and download the on-device model if it reports `"downloadable"`.
4. Confirm *App Check → APIs → Firebase AI Logic* is **Enforced**.

## Run locally

**Prerequisites:** Node.js.

1. Install dependencies: `npm install --legacy-peer-deps` *(required for `react-leaflet`'s React 18 peer dependency under React 19)*.
2. Copy `.env.example` to `.env.local` and set `VITE_ADMIN_EMAIL`.
   - `GOOGLE_MAPS_API_KEY` and `VITE_GOOGLE_MAPS_API_KEY` are **optional**. If not set, weather data comes from [Open-Meteo](https://open-meteo.com) (free, no key) and the in-app map uses [Leaflet + OpenStreetMap](https://leafletjs.com) (free, no key) automatically.
3. On first run, open the browser console and copy the printed `AppCheck debug token: "..."`, then register it under *App Check → Apps → Manage debug tokens*. (For hosted preview deployments without reCAPTCHA Enterprise domain setup, set `VITE_APPCHECK_DEBUG_TOKEN` at build time.)
4. Run the app: `npm run dev`

## Build

- Typecheck: `npm run lint` (`tsc --noEmit`)
- Production build: `npm run build` (outputs to `dist/`)
- Preview the production build via the same server: `npm start`

## Project structure

```
src/
  services/
    firebase.ts        # Firebase init + App Check (reCAPTCHA / debug token)
    firebaseAi.ts      # Firebase AI Logic: getAI, hybrid GenerativeModel runners
    aiPrompts.ts       # System prompts + JSON SchemaRequest for structured output
    hybridAi.ts        # Feature routing: on-device Nano → local triage → cloud
    firestoreSync.ts   pestAlertSync.ts   plantingSchedule.ts   rbac.ts   localStore.ts  ...
  contexts/            # Auth, AppConfig, Weather, Community, Planting, Intelligence
  components/          # PlantDoctorView, PriceAdvisorView, PlantingRecordsView, PestAlertView, ...
server.ts              # Express: PWA shell + /api/health + /api/weather (non-AI)
firestore.rules        # Firestore role-based security rules
firebase-applet-config.json  # Firebase web app config (apiKey, projectId, recaptchaSiteKey, ...)
.env.example           # Environment variable reference
```

## License

Licensed under the **Apache License, Version 2.0** — see [LICENSE](LICENSE).
