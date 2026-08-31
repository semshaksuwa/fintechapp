import { initializeApp } from
  "https://www.gstatic.com/firebasejs/12.1.0/firebase-app.js";

import {
  getAuth
} from
  "https://www.gstatic.com/firebasejs/12.1.0/firebase-auth.js";

import {
  getFirestore
} from
  "https://www.gstatic.com/firebasejs/12.1.0/firebase-firestore.js";


// Firebase configuration (provided by user)
export const firebaseConfig = {
  apiKey: "AIzaSyBPxAVDgrdkPWxhC34nEcPFs1zQ67kfze0",
  authDomain: "suwadata-6d4f3.firebaseapp.com",
  projectId: "suwadata-6d4f3",
  storageBucket: "suwadata-6d4f3.firebasestorage.app",
  messagingSenderId: "975964553666",
  appId: "1:975964553666:web:c2c1e0897b645575ced65b",
  measurementId: "G-4836E64JY5"
};

function isValidConfig(cfg) {
  if (!cfg || typeof cfg.apiKey !== "string") return false;
  // Firebase apiKey usually starts with 'AIza' and is reasonably long.
  if (!cfg.apiKey.startsWith("AIza") || cfg.apiKey.length < 30) return false;
  if (!cfg.projectId || !cfg.authDomain) return false;
  // storageBucket may use either appspot.com or the newer firebasestorage.app
  if (
    !cfg.storageBucket ||
    (!cfg.storageBucket.includes("appspot.com") && !cfg.storageBucket.includes("firebasestorage.app"))
  )
    return false;
  return true;
}

let app = null;
export let auth = null;
export let db = null;

if (!isValidConfig(firebaseConfig)) {
  console.error(
    "Invalid Firebase config in public/firebase.js.\n" +
      "Please copy your web app config from the Firebase Console (Project settings → SDK setup) and replace the placeholders in public/firebase.js.\n" +
      "Example: https://console.firebase.google.com/project/<your-project>/settings/general"
  );
  // Expose a flag consumers can check
  window.firebaseConfigInvalid = true;
} else {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
  window.firebaseConfigInvalid = false;
}

// Provide helpful runtime diagnostics for development.
try {
  // Temporary diagnostic: print the full apiKey and projectId so you can verify
  // exactly which key the browser is using. Remove this after verification.
  const apiKeyValue = firebaseConfig && firebaseConfig.apiKey ? firebaseConfig.apiKey : "(none)";
  const projectIdValue = firebaseConfig && firebaseConfig.projectId ? firebaseConfig.projectId : "(none)";
  console.info("Firebase config valid:", !window.firebaseConfigInvalid, "apiKey:", apiKeyValue, "projectId:", projectIdValue);

  // If running locally, automatically unregister any service workers (dev convenience).
  if (typeof window !== "undefined" && window.location && window.location.hostname) {
    const hostname = window.location.hostname;
    const isLocal = hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";

    if (isLocal && typeof navigator !== "undefined" && 'serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations()
        .then((regs) => {
          regs.forEach((reg) => {
            reg.unregister().then((ok) => {
              console.info("Unregistered service worker:", reg.scope, ok);
            }).catch((err) => {
              console.warn("Failed to unregister service worker:", reg.scope, err);
            });
          });
        })
        .catch((err) => {
          console.warn("Error while getting service worker registrations:", err);
        });
    }
  }
} catch (e) {
  // Non-fatal diagnostics errors should not break the app.
  console.warn("Firebase diagnostic helpers failed:", e);
}

export default app;
