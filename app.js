// app.js
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-analytics.js";
import { getStorage } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-storage.js";
import { CONFIG } from './config.js';

const app = initializeApp(CONFIG.FIREBASE);
const analytics = getAnalytics(app);
const storage = getStorage(app);

console.log("Firebase initialized");

export { app, analytics, storage };