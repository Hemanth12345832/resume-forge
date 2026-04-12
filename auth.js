import { app } from './app.js';
import { 
    getAuth, 
    createUserWithEmailAndPassword, 
    signInWithEmailAndPassword,
    onAuthStateChanged 
} from "https://www.gstatic.com/firebasejs/12.11.0/firebase-auth.js";

const auth = getAuth(app);

// DOM Elements
const loginForm = document.getElementById('login-form');
const signupForm = document.getElementById('signup-form');
const showSignupBtn = document.getElementById('show-signup');
const showLoginBtn = document.getElementById('show-login');
const authTitle = document.getElementById('auth-title');
const authSubtitle = document.getElementById('auth-subtitle');
const spinner = document.getElementById('spinner');
const globalError = document.getElementById('global-error');

// Toggle between Login and Signup
showSignupBtn.addEventListener('click', (e) => {
    e.preventDefault();
    loginForm.classList.add('hidden');
    signupForm.classList.remove('hidden');
    authTitle.textContent = "Create an Account";
    authSubtitle.textContent = "Sign up to get started";
    clearErrors();
});

showLoginBtn.addEventListener('click', (e) => {
    e.preventDefault();
    signupForm.classList.add('hidden');
    loginForm.classList.remove('hidden');
    authTitle.textContent = "Welcome Back";
    authSubtitle.textContent = "Login to access your resumes";
    clearErrors();
});

// Helper functions
const showSpinner = () => spinner.style.display = 'flex';
const hideSpinner = () => spinner.style.display = 'none';

const showError = (message) => {
    globalError.textContent = message;
    globalError.style.display = 'block';
};

const clearErrors = () => {
    globalError.style.display = 'none';
    globalError.textContent = '';
};

// Listen to Auth State logic
onAuthStateChanged(auth, (user) => {
    if (user) {
        // User is signed in, redirect to dashboard
        window.location.href = "dashboard.html";
    } else {
        // User is signed out. Hide spinner if it was showing
        hideSpinner();
    }
});

// Handle Login
loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearErrors();
    
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;
    
    if (!email || !password) {
        showError("Please fill in all fields.");
        return;
    }

    try {
        showSpinner();
        await signInWithEmailAndPassword(auth, email, password);
        // Successful login will trigger onAuthStateChanged -> redirect
    } catch (error) {
        hideSpinner();
        // Map common Firebase auth errors to user-friendly messages
        switch (error.code) {
            case 'auth/user-not-found':
            case 'auth/wrong-password':
            case 'auth/invalid-credential':
                showError("Invalid email or password.");
                break;
            case 'auth/too-many-requests':
                showError("Too many failed attempts. Try again later.");
                break;
            default:
                showError("Failed to sign in: " + error.message);
        }
    }
});

// Handle Signup
signupForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearErrors();
    
    const email = document.getElementById('signup-email').value;
    const password = document.getElementById('signup-password').value;
    const confirmPassword = document.getElementById('signup-confirm-password').value;
    
    if (!email || !password || !confirmPassword) {
        showError("Please fill in all fields.");
        return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        showError("Please enter a valid email address.");
        return;
    }
    
    if (password !== confirmPassword) {
        showError("Passwords do not match.");
        return;
    }
    
    const specialCharRegex = /[!@#$%^&*(),.?":{}|<>]/;
    if (password.length < 8 || !specialCharRegex.test(password)) {
        showError("Password must be at least 8 characters long and contain at least 1 special character.");
        return;
    }

    try {
        showSpinner();
        await createUserWithEmailAndPassword(auth, email, password);
        // Successful signup will trigger onAuthStateChanged -> auto login -> redirect
    } catch (error) {
        hideSpinner();
        
        switch (error.code) {
            case 'auth/email-already-in-use':
                showError("Email is already registered.");
                break;
            case 'auth/invalid-email':
                showError("Invalid email address.");
                break;
            default:
                showError("Failed to sign up: " + error.message);
        }
    }
});
