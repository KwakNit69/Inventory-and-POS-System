import { initializeApp } from "https://www.gstatic.com/firebasejs/12.16.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/12.16.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyByYgG1K3z9EWLw2ETgNMMeq4xzjxaqy44",
  authDomain: "inventorymati.firebaseapp.com",
  projectId: "inventorymati",
  storageBucket: "inventorymati.firebasestorage.app",
  messagingSenderId: "894644131936",
  appId: "1:894644131936:web:0e88605805b1b5d1128b05"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

export { app, auth, db };
