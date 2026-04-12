# Resume Forge - AI-Powered Resume & Portfolio Builder

Welcome to **Resume Forge**, a fully functional, modern serverless web application that empowers users to seamlessly build, manage, and instantly output professional AI-assisted ATS-friendly resumes and dynamic portfolios.

Built entirely using Vanilla Javascript, CSS3, and HTML5, the app is powered by the highly optimized managed backend services of Firebase and integrates LLMs for AI-driven summaries and evaluations.

---

## 🚀 Features
- **Firebase Authentication Validation**: Secure Signup, Login, and state management endpoints.
- **Dedicated Dashboard**: Real-time Firestore document syncing to track generated resumes and portfolios.
- **Interactive Multi-Step Resume Builder**: A sleek pipeline where users populate sections with dynamic AI inputs utilizing the Google Gemini prompt structure.
- **ATS Evaluation Engine**: Integrated LLaMA 3.1 8B (via Groq API) scoring engine that tests and gives feedback on standard industry ATS (Applicant Tracking Systems) formatting and Keyword optimization!
- **Dynamic Portfolios Page**: A highly responsive live web representation of users' portfolios drawn directly from Firestore.
- **1-Click PDF Generation**: Features built-in `html2pdf.js` configurations paired with a custom `AllOrigins` CORS proxy for instantaneous, 1-click A4 PDF resume generation – ensuring full CSS compliance, no dual-page splits, and intact profile imagery.

---

## 🛠️ Tech Stack
- **Frontend Core:** HTML5, CSS3 Variables/Grid, Vanilla JavaScript (ES6+ modules).
- **Backend Infrastructure:** Firebase (v12 Web SDK)
  - Firebase Authentication
  - Cloud Firestore (NoSQL Database)
  - Firebase Cloud Storage (Images)
- **AI Implementations:** Groq API (LLaMA 3), Google Gemini API
- **Utilities:** `html2pdf.bundle.js` (jsPDF / html2canvas), FontAwesome (v6), Google Fonts.

---

## 🚨 Security & Important Warning
Before deploying this project to any public repository, PLEASE NOTE:
- Currently, **API Keys** (such as `GROQ_API_KEY` in `preview.js` and your `firebaseConfig` keys in `app.js`) are hardcoded directly into the frontend Javascript.
- While Firebase config keys are generally safe exposed on the frontend, **Groq API Keys or Gemini API Keys are highly sensitive and should NOT be uploaded to a public GitHub repository!**
- **To fix this before making the repository public**, consider migrating these calls to a Firebase Cloud Function, a secure Backend proxy, or strictly keeping this repository **Private**.

---

## 💻 Local Setup & Running
Because this is a Vanilla Serverless architecture, you don't even need Node.js or `npm`.

1. Clone this repository locally.
2. Since modules are used (`type="module"`), you must serve the files through a local web server (opening the `.html` file directly in the browser will block the JS modules).
3. If you use VS Code, simply install the extension **Live Server**.
4. Right-click on `index.html` > **Open with Live Server**.
5. Boom! The app is live and automatically connects to your managed Firebase services.

---

## 📸 Overview
- Provides instantaneous multi-page switching (Resume Form <-> Dashboard <-> Portfolio)
- Light/Dark mode themes implemented on the portfolio rendering module.
- Generates precise, scaled A4 PDFs securely handling tainted canvas/CORS errors natively.
