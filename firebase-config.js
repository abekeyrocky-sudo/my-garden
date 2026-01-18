// Firebase SDK Import
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

// তোমার ক্রেডেনশিয়াল
const firebaseConfig = {
  apiKey: "AIzaSyC3i_xEplZvy3ddiHjyLUd0nynrPEKWxeA",
  authDomain: "my-garden-fb9b4.firebaseapp.com",
  projectId: "my-garden-fb9b4",
  storageBucket: "my-garden-fb9b4.firebasestorage.app",
  messagingSenderId: "316596289309",
  appId: "1:316596289309:web:27cbb761992e46cc6f2bf4",
  measurementId: "G-Q04JY1EXN4"
};

// অ্যাপ এবং ডাটাবেস ইনিশিলাইজ করা
const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);