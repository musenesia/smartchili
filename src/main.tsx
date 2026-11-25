import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import App from "./App.tsx";
import { FirestoreErrorBoundary } from "./components/FirestoreErrorBoundary.tsx";
import { AuthProvider } from "./contexts/AuthContext.tsx";
import "./index.css";

registerSW({ immediate: true });

// When the Google Maps API key is not set or quota is reached, PestAlertMap
// automatically falls back to Leaflet/OpenStreetMap — no client-side shim needed.

createRoot(document.getElementById("root")!).render(
  <FirestoreErrorBoundary>
    <AuthProvider>
      <App />
    </AuthProvider>
  </FirestoreErrorBoundary>
);
