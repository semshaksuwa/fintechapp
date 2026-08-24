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



const firebaseConfig = {
  apiKey: "AIzaSyDpeyMB0qPIbpflqE-8qPIbpflqE-8qKhwxjR9mcujwAU",
  authDomain: "suwadata-6d4f3.firebaseapp.com",
  projectId: "suwadata-6d4f3",
  storageBucket: "suwadata-6d4f3.firebasestorage.app",
  messagingSenderId: "975964553666",
  appId: "1:975964553666:web:c2c1e0897b645575ced65b"
};


const app = initializeApp(firebaseConfig);


export const auth = getAuth(app);

export const db = getFirestore(app);

export default app;
