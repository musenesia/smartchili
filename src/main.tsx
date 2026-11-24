import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import App from "./App.tsx";
import { FirestoreErrorBoundary } from "./components/FirestoreErrorBoundary.tsx";
import { AuthProvider } from "./contexts/AuthContext.tsx";
import "./index.css";

registerSW({ immediate: true });

// Tier 1 Google Maps Platform Demo Key Quota Defense
(window as any).gm_authFailure = () => {
  window.dispatchEvent(new CustomEvent("gmp-quota-exceeded"));
};
const origError = console.error;
console.error = (...args: unknown[]) => {
  origError.apply(console, args);
  const msg = args.map((a) => String(a)).join(" ");
  if (msg.includes("OverQuotaMapError") || msg.includes("QuotaExceededError")) {
    window.dispatchEvent(new CustomEvent("gmp-quota-exceeded"));
  }
};

createRoot(document.getElementById("root")!).render(
  <FirestoreErrorBoundary>
    <AuthProvider>
      <App />
    </AuthProvider>
  </FirestoreErrorBoundary>
);
