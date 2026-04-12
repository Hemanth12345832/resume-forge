import { app } from './app.js';
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-auth.js";
import { getFirestore, collection, query, where, getDocs, orderBy, deleteDoc, doc, getDoc } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-firestore.js";

const auth = getAuth(app);
const db = getFirestore(app);

const spinner = document.getElementById('resumes-spinner');
const dashboardContent = document.getElementById('dashboard-content');
const userEmailSpan = document.getElementById('user-email');
const logoutBtn = document.getElementById('logout-btn');
const resumesList = document.getElementById('resumes-list');
const emptyState = document.getElementById('empty-state');

onAuthStateChanged(auth, async (user) => {
    if (user) {
        if(userEmailSpan) userEmailSpan.textContent = user.email;
        dashboardContent.style.display = 'block';
        
        await loadUserResumes(user.uid);
        
        // Fetch Profile Pic for Avatar
        try {
            const userDocRef = doc(db, "users", user.uid);
            const userSnap = await getDoc(userDocRef);
            if (userSnap.exists() && userSnap.data().profileImage) {
                const imgUrl = userSnap.data().profileImage;
                const avatar = document.querySelector('.avatar');
                if (avatar) avatar.innerHTML = `<img src="${imgUrl}" alt="Profile" style="width:100%;height:100%;border-radius:50%;object-fit:cover;">`;
            }
        } catch(e) { console.error("Error fetching user profile", e); }
        
        spinner.style.display = 'none';
    } else {
        window.location.replace('auth.html');
    }
});

if(logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
        try {
            await signOut(auth);
        } catch (error) {
            console.error("Logout Error:", error);
        }
    });
}

async function loadUserResumes(userId) {
    try {
        const resumesRef = collection(db, "resumes");
        let querySnapshot;
        
        try {
            // Might fail if composite index is missing
            const q = query(resumesRef, where("userId", "==", userId), orderBy("createdAt", "desc"));
            querySnapshot = await getDocs(q);
        } catch (indexErr) {
            console.warn("Index might be missing, falling back to manual fetch and sort.");
            const qFallback = query(resumesRef, where("userId", "==", userId));
            querySnapshot = await getDocs(qFallback);
        }

        let docsData = [];
        querySnapshot.forEach(doc => {
            docsData.push({ ...doc.data(), docId: doc.id });
        });

        if (docsData.length === 0) {
            emptyState.style.display = 'block';
            return;
        }

        // Manual sort in case fallback was used
        docsData.sort((a, b) => {
            const timeA = a.createdAt && a.createdAt.toMillis ? a.createdAt.toMillis() : 0;
            const timeB = b.createdAt && b.createdAt.toMillis ? b.createdAt.toMillis() : 0;
            return timeB - timeA;
        });

        resumesList.innerHTML = '';
        docsData.forEach((data) => {
            const dateStr = data.createdAt && data.createdAt.toDate ? data.createdAt.toDate().toLocaleDateString() : 'Unknown Date';
            
            const card = document.createElement('div');
            card.className = 'stat-card';
            card.style.flexDirection = 'column';
            card.style.alignItems = 'flex-start';
            card.style.cursor = 'default';
            // Mimic dashboard cards
            card.style.background = 'white';
            card.style.padding = '20px';
            card.style.borderRadius = '8px';
            card.style.boxShadow = '0 2px 8px rgba(0,0,0,0.05)';
            card.style.border = '1px solid #e1e4e8';
            
            let expSnippet = data.experience ? data.experience : 'N/A';
            if (expSnippet.length > 40) expSnippet = expSnippet.substring(0, 40) + '...';

            card.innerHTML = `
                <div style="width: 100%; display: flex; justify-content: space-between; margin-bottom: 10px;">
                    <div class="stat-icon" style="background: rgba(79, 172, 254, 0.1); color: #4facfe; width: 40px; height: 40px; border-radius: 8px; display: flex; align-items: center; justify-content: center;">
                        <i class="fas fa-file-alt"></i>
                    </div>
                </div>
                <div class="stat-details" style="width: 100%;">
                    <h3 style="font-size: 1.1rem; margin-bottom: 5px; color: #1f2937;">${data.fullName || 'Unnamed Resume'}</h3>
                    <p style="color: #6b7280; font-size: 0.85rem; margin-top: 4px;"><i class="fas fa-calendar-alt"></i> Created: ${dateStr}</p>
                    <p style="color: #6b7280; font-size: 0.85rem; margin-top: 4px;"><i class="fas fa-briefcase"></i> ${expSnippet}</p>
                </div>
                <div style="width: 100%; margin-top: 15px; padding-top: 15px; border-top: 1px solid #f3f4f6; text-align: right; display: flex; justify-content: space-between;">
                    <a href="#" class="delete-resume" data-id="${data.docId}" style="color: #ef4444; text-decoration: none; font-weight: 500; font-size: 0.9rem;"><i class="fas fa-trash"></i> Delete</a>
                    <div>
                        <a href="resume-form.html?id=${data.docId}" style="color: #10b981; text-decoration: none; font-weight: 600; font-size: 0.85rem; margin-right: 12px;"><i class="fas fa-edit"></i> Edit</a>
                        <a href="portfolio.html?id=${data.docId}" style="color: #9013fe; text-decoration: none; font-weight: 600; font-size: 0.85rem; margin-right: 12px;"><i class="fas fa-globe"></i> Portfolio</a>
                        <a href="preview.html?id=${data.docId}" style="color: #4facfe; text-decoration: none; font-weight: 600; font-size: 0.85rem;">View / Save <i class="fas fa-arrow-right"></i></a>
                    </div>
                </div>
            `;
            resumesList.appendChild(card);
        });

        // Add event listeners for delete buttons
        document.querySelectorAll('.delete-resume').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                e.preventDefault();
                if (confirm('Are you sure you want to delete this resume?')) {
                    const docId = btn.getAttribute('data-id');
                    try {
                        const originalHtml = btn.innerHTML;
                        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
                        await deleteDoc(doc(db, "resumes", docId));
                        // Reload the list
                        await loadUserResumes(userId);
                    } catch (error) {
                        console.error("Error deleting document:", error);
                        alert("Failed to delete resume.");
                        btn.innerHTML = originalHtml;
                    }
                }
            });
        });

    } catch (err) {
        console.error("Error loading resumes:", err);
        emptyState.style.display = 'block';
        emptyState.innerHTML = `<p style="color: red;">Failed to load user data: ${err.message}</p>`;
    }
}
