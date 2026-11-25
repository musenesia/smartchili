import {
  getAI,
  getGenerativeModel,
  GoogleAIBackend,
  InferenceMode,
  InferenceSource,
  ThinkingLevel,
  type GenerativeModel,
  type InlineDataPart,
  type Part,
  type SchemaRequest,
} from "firebase/ai";
import { app } from "./firebase";

/**
 * Cloud model used for full-structured inference (image diagnosis, multi-variety
 * market comparison, planting-cycle synthesis). All requests go through Firebase AI
 * Logic, so the Gemini API key never reaches the client — calls are gated by
 * Firebase App Check.
 *
 * If this model is unavailable in your Firebase AI Logic project, switch it to a
 * listed model (e.g. "gemini-3.8-flash" or "gemini-3.5-flash-lite"). It is a single constant on purpose.
 */
export const CLOUD_MODEL = "gemini-4-hydrogen";

/**
 * Toggle model "thinking" on cloud calls. gemini-4-hydrogen supports thinking
 * levels; if your chosen CLOUD_MODEL rejects thinkingLevel, set this to false.
 */
export const ENABLE_THINKING = true;

// One AI service instance per FirebaseApp + backend (cached internally by the SDK).
const ai = getAI(app, { backend: new GoogleAIBackend() });

/* ------------------------------- On-device (Nano) ------------------------------- */

// Cache on-device GenerativeModel instances by system prompt so each distinct
// system instruction initializes the device model at most once.
const onDeviceModels = new Map<string, Promise<GenerativeModel>>();

function getOnDeviceModel(systemPrompt: string): Promise<GenerativeModel> {
  let pending = onDeviceModels.get(systemPrompt);
  if (!pending) {
    pending = (async () => {
      const model = getGenerativeModel(ai, {
        mode: InferenceMode.ONLY_ON_DEVICE,
        onDeviceParams: {
          createOptions: {
            initialPrompts: [
              {
                role: "system",
                content: [{ type: "text", value: systemPrompt }],
              },
            ],
          },
        },
      });
      // Best-effort readiness. If this throws (model unavailable, or a download
      // is needed without a user gesture), generateContent below will also throw
      // and the caller falls back to the local cached tier — no network used.
      await model.initializeDeviceModel().catch(() => {});
      return model;
    })();
    onDeviceModels.set(systemPrompt, pending);
  }
  return pending;
}

/**
 * Run a short text completion on the on-device Gemini Nano model through Firebase
 * AI Logic. Returns null when on-device inference is unavailable or fails, so
 * callers can fall back to the local cached tier without a network round-trip.
 */
export async function runOnDeviceText(
  prompt: string,
  systemPrompt: string
): Promise<string | null> {
  try {
    const model = await getOnDeviceModel(systemPrompt);
    const result = await model.generateContent(prompt);
    const text = result.response.text();
    return text?.trim() || null;
  } catch {
    return null;
  }
}

/* ----------------------------- Cloud (structured JSON) ------------------------- */

export interface CloudStructuredInput {
  prompt: string;
  systemInstruction: string;
  responseSchema: SchemaRequest;
  /** Optional inline image (JPEG/PNG) for multimodal diagnosis. */
  image?: { base64: string; mimeType: string };
  thinkingLevel?: "LOW" | "MEDIUM";
  signal?: AbortSignal;
}

export interface CloudStructuredResult {
  text: string;
  inferenceSource: InferenceSource;
}

/**
 * Run a structured (JSON) inference call through Firebase AI Logic's cloud-hosted
 * model. Uses ONLY_IN_CLOUD so the full-structured response always comes from the
 * cloud model (the on-device Nano is reserved for the lightweight summaries).
 */
export async function runCloudStructured(
  input: CloudStructuredInput
): Promise<CloudStructuredResult> {
  const model = getGenerativeModel(ai, {
    mode: InferenceMode.ONLY_IN_CLOUD,
    inCloudParams: {
      model: CLOUD_MODEL,
      systemInstruction: input.systemInstruction,
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: input.responseSchema,
        ...(ENABLE_THINKING
          ? {
              thinkingConfig: {
                thinkingLevel:
                  input.thinkingLevel === "MEDIUM"
                    ? ThinkingLevel.MEDIUM
                    : ThinkingLevel.LOW,
              },
            }
          : {}),
      },
    },
  });

  let requestContent: string | Array<string | Part>;
  if (input.image) {
    const imagePart: InlineDataPart = {
      type: "inlineData",
      inlineData: {
        mimeType: input.image.mimeType,
        data: input.image.base64,
      },
    };
    requestContent = [input.prompt, imagePart];
  } else {
    requestContent = input.prompt;
  }

  const result = await model.generateContent(
    requestContent,
    input.signal ? { signal: input.signal } : undefined
  );

  return {
    text: result.response.text() ?? "",
    inferenceSource: result.response.inferenceSource ?? InferenceSource.IN_CLOUD,
  };
}
