import { app, storage } from './app.js';
import { 
    getAuth, 
    onAuthStateChanged,
    signOut 
} from "https://www.gstatic.com/firebasejs/12.11.0/firebase-auth.js";
import { getFirestore, collection, query, where, getDocs, doc, getDoc, setDoc } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-firestore.js";
import { ref, uploadBytes, getDownloadURL } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-storage.js";

const db = getFirestore(app);

const auth = getAuth(app);

// DOM Elements
const userEmailSpan = document.getElementById('user-email');
const logoutBtn = document.getElementById('logout-btn');
const spinner = document.getElementById('dashboard-spinner');
const content = document.getElementById('dashboard-content');

// Check authentication state
onAuthStateChanged(auth, (user) => {
    if (user) {
        // User is signed in
        if(userEmailSpan) userEmailSpan.textContent = user.email;
        loadDashboardStats(user.uid);
        spinner.style.display = 'none';
        content.style.display = 'block';
    } else {
        // User is signed out, redirect to auth page
        window.location.replace('auth.html');
    }
});

// Handle Logout
logoutBtn.addEventListener('click', async () => {
    try {
        // Show spinner while logging out
        spinner.style.display = 'flex';
        await signOut(auth);
        // Successful logout triggers onAuthStateChanged -> redirects to auth.html
    } catch (error) {
        console.error("Logout Error:", error);
        alert("Failed to log out. Please try again.");
        spinner.style.display = 'none';
    }
});

async function loadDashboardStats(userId) {
    try {
        const resumesRef = collection(db, "resumes");
        const q = query(resumesRef, where("userId", "==", userId));
        const querySnapshot = await getDocs(q);
        
        let totalDownloads = 0;
        let latestResumeId = null;

        querySnapshot.forEach(doc => {
            const data = doc.data();
            if(data.downloads) totalDownloads += data.downloads;
            latestResumeId = doc.id;
        });

        const totalResumes = querySnapshot.size; // Returns the exact number of documents correctly
        
        const resumesCountEl = document.getElementById('total-resumes-count');
        if (resumesCountEl) resumesCountEl.textContent = totalResumes;
        
        const downEl = document.getElementById('total-downloads-count');
        if (downEl) downEl.textContent = totalDownloads;

        const portEl = document.getElementById('portfolio-status');
        if (portEl) {
            if(totalResumes > 0) {
                portEl.innerHTML = `<span style="color: #52c41a; font-weight: bold;">Active</span>`;
            } else {
                portEl.textContent = 'Inactive';
            }
        }
        
        // Fetch User Profile Picture
        try {
            const userDocRef = doc(db, "users", userId);
            const userSnap = await getDoc(userDocRef);
            if (userSnap.exists() && userSnap.data().profileImage) {
                const imgUrl = userSnap.data().profileImage;
                const previewImg = document.getElementById('profile-preview-img');
                if (previewImg) previewImg.src = imgUrl;
                
                const avatar = document.querySelector('.avatar');
                if (avatar) {
                    avatar.innerHTML = `<img src="${imgUrl}" alt="Profile" style="width:100%;height:100%;border-radius:50%;object-fit:cover;">`;
                }
            }
        } catch (e) { console.error("Error fetching user profile", e); }
        
    } catch (error) {
        console.error("Error loading stats", error);
    }
}

// Profile Picture Upload Logic
const uploadInput = document.getElementById('profile-upload-input');
const uploadBtn = document.getElementById('upload-profile-btn');
const previewImg = document.getElementById('profile-preview-img');

if (uploadInput) {
    uploadInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            uploadBtn.disabled = false;
            uploadBtn.classList.remove('secondary-btn');
            uploadBtn.classList.add('primary-btn');
            uploadBtn.style.padding = '8px 16px';
            
            const reader = new FileReader();
            reader.onload = (e) => {
                previewImg.src = e.target.result;
            };
            reader.readAsDataURL(file);
        } else {
            uploadBtn.disabled = true;
        }
    });

    uploadBtn.addEventListener('click', async () => {
        const file = uploadInput.files[0];
        if (!file || !auth.currentUser) return;
        
        const originalText = uploadBtn.innerHTML;
        uploadBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Uploading...';
        uploadBtn.disabled = true;
        
        try {
            const fileRef = ref(storage, `users/${auth.currentUser.uid}/profile_${Date.now()}`);
            await uploadBytes(fileRef, file);
            const downloadURL = await getDownloadURL(fileRef);
            
            const userDocRef = doc(db, "users", auth.currentUser.uid);
            await setDoc(userDocRef, { profileImage: downloadURL }, { merge: true });
            
            uploadBtn.innerHTML = '<i class="fas fa-check"></i> Uploaded';
            uploadBtn.style.background = '#52c41a';
            uploadBtn.style.color = '#fff';
            uploadBtn.style.border = 'none';
            
            const avatar = document.querySelector('.avatar');
            if (avatar) {
                avatar.innerHTML = `<img src="${downloadURL}" alt="Profile" style="width:100%;height:100%;border-radius:50%;object-fit:cover;">`;
            }
            
            setTimeout(() => {
                uploadBtn.innerHTML = originalText;
                uploadBtn.disabled = true;
                uploadBtn.classList.add('secondary-btn');
                uploadBtn.classList.remove('primary-btn');
                uploadBtn.style.background = '';
                uploadBtn.style.color = '';
                uploadBtn.style.border = '';
            }, 3000);
            
        } catch (error) {
            console.error("Upload error", error);
            alert("Failed to upload image.");
            uploadBtn.innerHTML = originalText;
            uploadBtn.disabled = false;
        }
    });
}
