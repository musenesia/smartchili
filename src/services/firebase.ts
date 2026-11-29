import { initializeApp } from "firebase/app";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "firebase/app-check";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { doc, getDocFromServer, getFirestore } from "firebase/firestore";
import firebaseConfig from "../../firebase-applet-config.json";

export const app = initializeApp(firebaseConfig);

// Firebase AI Logic requires Firebase App Check (auto-enforced since Nov 2026).
// Register a reCAPTCHA Enterprise site key for this web app in the Firebase console
// (Security > App Check > Apps) and put it in firebase-applet-config.json -> recaptchaSiteKey.
// In dev or hackathon evaluation/preview deployments (e.g. Railway), VITE_APPCHECK_DEBUG_TOKEN
// can be passed to bypass reCAPTCHA and use a registered App Check debug token.
const recaptchaSiteKey = (firebaseConfig as { recaptchaSiteKey?: string }).recaptchaSiteKey;
const explicitDebugToken =
  typeof import.meta.env.VITE_APPCHECK_DEBUG_TOKEN === "string" &&
  import.meta.env.VITE_APPCHECK_DEBUG_TOKEN.trim()
    ? import.meta.env.VITE_APPCHECK_DEBUG_TOKEN.trim()
    : null;

if (explicitDebugToken) {
  (self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN?: unknown }).FIREBASE_APPCHECK_DEBUG_TOKEN =
    explicitDebugToken;
} else if (import.meta.env.DEV) {
  // Local development fallback: use auto-generated debug token.
  (self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN?: unknown }).FIREBASE_APPCHECK_DEBUG_TOKEN = true;
}

if (recaptchaSiteKey || explicitDebugToken) {
  initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(recaptchaSiteKey || "dummy-key"),
    isTokenAutoRefreshEnabled: true,
  });
} else {
  // eslint-disable-next-line no-console
  console.warn(
    "[SmartChilli] App Check is not configured. Firebase AI Logic will reject " +
      "requests until a reCAPTCHA Enterprise site key or VITE_APPCHECK_DEBUG_TOKEN is configured."
  );
}
const firestoreDatabaseId = (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId;
export const db = firestoreDatabaseId
  ? getFirestore(app, firestoreDatabaseId)
  : getFirestore(app);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      console.error("Please check your Firebase configuration.");
    }
  }
}

void testConnection();
