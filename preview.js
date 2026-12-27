import { app } from './app.js';
import { CONFIG } from './config.js';
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-auth.js";
import { getFirestore, collection, query, where, orderBy, limit, getDocs, doc, getDoc, updateDoc, increment } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-firestore.js";

const auth = getAuth(app);
const db = getFirestore(app);

const loadingEl = document.getElementById('loading');
const errorEl = document.getElementById('error');
const contentEl = document.getElementById('resume-content');
const downloadBtn = document.getElementById('download-btn');

let currentResumeId = null;
let currentResumeData = null;

downloadBtn.addEventListener('click', async () => {
    const wrapper = document.querySelector('.resume-wrapper');
    const originalShadow = wrapper.style.boxShadow;
    wrapper.style.boxShadow = 'none';

    const originalText = downloadBtn.innerHTML;
    downloadBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Generating PDF...';
    downloadBtn.disabled = true;

    // Wait for all images to completely load to ensure they are rendered in PDF
    const images = wrapper.querySelectorAll('img');
    const imagePromises = Array.from(images).map(img => {
        if (img.complete) return Promise.resolve();
        return new Promise((resolve) => {
            img.onload = resolve;
            img.onerror = resolve; // proceed even on error
        });
    });

    await Promise.all(imagePromises);

    const opt = {
        margin:       0.3,
        filename:     'resume.pdf',
        image:        { type: 'jpeg', quality: 0.98 },
        html2canvas:  { scale: 2, useCORS: true },
        jsPDF:        { unit: 'in', format: 'a4', orientation: 'portrait' }
    };

    html2pdf().set(opt).from(wrapper).save().then(async () => {
        wrapper.style.boxShadow = originalShadow;
        downloadBtn.innerHTML = originalText;
        downloadBtn.disabled = false;
        
        // Increment downloads in firestore
        if (currentResumeId) {
            try {
                const docRef = doc(db, "resumes", currentResumeId);
                await updateDoc(docRef, {
                    downloads: increment(1)
                });
            } catch (err) {
                console.error("Failed to update download count", err);
            }
        }
    }).catch(err => {
        console.error("PDF generation error:", err);
        wrapper.style.boxShadow = originalShadow;
        downloadBtn.innerHTML = originalText;
        downloadBtn.disabled = false;
        alert("Failed to generate PDF");
    });
});

onAuthStateChanged(auth, async (user) => {
    if (user) {
        loadResumeData(user.uid);
    } else {
        showError("You must be logged in to view your resume.");
    }
});

async function loadResumeData(userId) {
    try {
        const urlParams = new URLSearchParams(window.location.search);
        const resumeId = urlParams.get('id');

        if (resumeId) {
            const docRef = doc(db, "resumes", resumeId);
            const docSnap = await getDoc(docRef);
            
            if (docSnap.exists()) {
                currentResumeId = resumeId;
                const data = docSnap.data();
                currentResumeData = data;
                if (data.userId !== userId) {
                    showError("You do not have permission to view this resume.");
                    return;
                }
                populateResume(data);
                
                // Fetch user profile pic
                await fetchProfilePic(data.userId);
                
                loadingEl.style.display = 'none';
                contentEl.style.display = 'block';
                return;
            } else {
                showError("The requested resume could not be found.");
                return;
            }
        }

        const resumesRef = collection(db, "resumes");
        let querySnapshot;
        
        try {
            // Attempt configured query first
            const q = query(resumesRef, where("userId", "==", userId), orderBy("createdAt", "desc"), limit(1));
            querySnapshot = await getDocs(q);
        } catch (indexErr) {
            console.warn("Index might be missing, falling back to manual fetch and sort.");
            // Fallback for missing composite index
            const qFallback = query(resumesRef, where("userId", "==", userId));
            querySnapshot = await getDocs(qFallback);
        }

        if (querySnapshot.empty) {
            showError("No resume data found. Please create a resume first.");
            return;
        }

        // Sort manually for fallback scenario, taking the most recent one
        let docsData = [];
        querySnapshot.forEach(doc => docsData.push({ id: doc.id, ...doc.data() }));
        
        docsData.sort((a, b) => {
            // Handle Firestore timestamps
            const timeA = a.createdAt && a.createdAt.toMillis ? a.createdAt.toMillis() : 0;
            const timeB = b.createdAt && b.createdAt.toMillis ? b.createdAt.toMillis() : 0;
            return timeB - timeA;
        });

        const latestData = docsData[0];
        currentResumeId = latestData.id;
        currentResumeData = latestData;
        populateResume(latestData);
        
        // Fetch user profile pic
        await fetchProfilePic(latestData.userId);
        
        loadingEl.style.display = 'none';
        contentEl.style.display = 'block';

    } catch (err) {
        console.error("Error loading resume:", err);
        showError("Failed to load resume: " + err.message);
    }
}

function showError(msg) {
    loadingEl.style.display = 'none';
    contentEl.style.display = 'none';
    errorEl.style.display = 'block';
    errorEl.textContent = msg;
}

async function fetchProfilePic(userId) {
    try {
        const userDocRef = doc(db, "users", userId);
        const userSnap = await getDoc(userDocRef);
        if (userSnap.exists() && userSnap.data().profileImage) {
            const imgUrl = userSnap.data().profileImage;
            const toggleContainer = document.getElementById('profile-toggle-container');
            const profileImgContainer = document.getElementById('resume-profile-container');
            const profileImg = document.getElementById('resume-profile-pic');
            
            try {
                // Fetch image via proxy to bypass Firebase CORS restrictions completely
                // This ensures base64 conversion works so html2canvas can draw it safely.
                const proxyUrl = "https://api.allorigins.win/raw?url=" + encodeURIComponent(imgUrl);
                const response = await fetch(proxyUrl);
                if (!response.ok) throw new Error("Network response was not ok");
                const blob = await response.blob();
                const base64data = await new Promise((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onloadend = () => resolve(reader.result);
                    reader.onerror = reject;
                    reader.readAsDataURL(blob);
                });
                profileImg.src = base64data;
            } catch (err) {
                console.warn("Proxy base64 conversion failed, using direct URL", err);
                profileImg.removeAttribute("crossOrigin"); // Remove CORS requirement for displaying
                profileImg.crossOrigin = null;
                profileImg.src = imgUrl; // Fallback
            }
            
            toggleContainer.style.display = 'flex';
            
            const toggleInput = document.getElementById('toggle-profile-pic');
            toggleInput.addEventListener('change', (e) => {
                profileImgContainer.style.display = e.target.checked ? 'block' : 'none';
            });
        }
    } catch(e) { console.error("Error fetching photo", e); }
}

function populateResume(data) {
    document.getElementById('preview-name').textContent = data.fullName || 'Name Not Provided';
    
    const emailEl = document.querySelector('#preview-email a');
    if (emailEl) {
        emailEl.textContent = data.email || 'N/A';
        if (data.email) emailEl.href = 'mailto:' + data.email;
    }
    
    const phoneEl = document.querySelector('#preview-phone span');
    if (phoneEl) {
        phoneEl.textContent = data.phone || 'N/A';
    }
    
    // Process optional links
    const ghEl = document.getElementById('preview-github');
    const liEl = document.getElementById('preview-linkedin');
    const webEl = document.getElementById('preview-website');
    const sep1 = document.getElementById('sep-link-1');
    const sep2 = document.getElementById('sep-link-2');

    // Reset loop
    if(ghEl) ghEl.style.display = 'none';
    if(liEl) liEl.style.display = 'none';
    if(webEl) webEl.style.display = 'none';
    if(sep1) sep1.style.display = 'none';
    if(sep2) sep2.style.display = 'none';

    let activeLinks = 0;
    if (data.githubLink && ghEl) {
        ghEl.style.display = 'inline-block';
        ghEl.querySelector('a').href = data.githubLink;
        activeLinks++;
    }
    if (data.linkedinLink && liEl) {
        liEl.style.display = 'inline-block';
        liEl.querySelector('a').href = data.linkedinLink;
        if (activeLinks > 0 && sep1) sep1.style.display = 'inline-block';
        activeLinks++;
    }
    if (data.websiteLink && webEl) {
        webEl.style.display = 'inline-block';
        webEl.querySelector('a').href = data.websiteLink;
        if (activeLinks > 0 && sep2) sep2.style.display = 'inline-block';
    }
    
    // Process skills
    const skillsContainer = document.getElementById('preview-skills');
    skillsContainer.innerHTML = '';
    
    let skillsList = data.skills;
    if (typeof skillsList === 'string') {
        skillsList = skillsList.split(',').map(s => s.trim());
    }
    
    if (skillsList && skillsList.length > 0 && skillsList[0] !== '') {
        skillsList.forEach((skill, index) => {
            const span = document.createElement('span');
            span.className = 'skill-item';
            // Simple formatting where bullets separate skills
            span.textContent = skill + (index < skillsList.length - 1 ? ' • ' : '');
            skillsContainer.appendChild(span);
        });
    } else {
        skillsContainer.textContent = 'None listed';
    }

    // Safely format multi-line text maintaining bullets and spacing
    const formatMultilineText = (text) => {
        if(!text) return 'None detailed.';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML.replace(/\n/g, '<br/>');
    };

    // Process text fields
    document.getElementById('preview-summary').innerHTML = formatMultilineText(data.summary);
    document.getElementById('preview-experience').innerHTML = formatMultilineText(data.experience);
    document.getElementById('preview-education').innerHTML = formatMultilineText(data.education);
    document.getElementById('preview-projects').innerHTML = formatMultilineText(data.projects);

    const certSection = document.getElementById('section-certifications');
    const certContent = document.getElementById('preview-certifications');
    if (data.certifications && data.certifications.trim() !== '') {
        certSection.style.display = 'block';
        certContent.innerHTML = formatMultilineText(data.certifications);
    } else {
        certSection.style.display = 'none';
        certContent.innerHTML = '';
    }
}

// ==========================================
// ATS Modal & Groq API Integration
// ==========================================

const atsBtn = document.getElementById('ats-btn');
const atsModal = document.getElementById('ats-modal');
const closeAtsModal = document.getElementById('close-ats-modal');
const runAtsBtn = document.getElementById('run-ats-btn');
const atsLoading = document.getElementById('ats-loading');
const atsResultsSection = document.getElementById('ats-results-section');
const atsJobDesc = document.getElementById('ats-job-description');

if (atsBtn) {
    atsBtn.addEventListener('click', () => {
        atsModal.style.display = 'flex';
    });
}
if (closeAtsModal) {
    closeAtsModal.addEventListener('click', () => {
        atsModal.style.display = 'none';
    });
}

// Close modal if clicked outside content
window.addEventListener('click', (e) => {
    if (e.target === atsModal) {
        atsModal.style.display = 'none';
    }
});
const GROQ_API_KEY = CONFIG.GROQ_API_KEY;

if (runAtsBtn) {
    runAtsBtn.addEventListener('click', async () => {
        if (!currentResumeData) return;
        
        const jobDesc = atsJobDesc.value.trim();
        
        runAtsBtn.disabled = true;
        atsLoading.style.display = 'block';
        atsResultsSection.style.display = 'none';
        
        const prompt = `You are an ATS system and professional resume analyzer.

Task:
Analyze the resume and optionally compare it with a job description if provided.

Rules:
- Be concise and structured
- Use bullet points only
- Do not add unnecessary explanations
- Be realistic and strict

Output in JSON format ONLY. Do not write any markdown outside the JSON block. Return EXACTLY a valid JSON object matching this schema:
{
  "atsScore": 85,
  "matchScore": 75,
  "skillsIdentified": ["JavaScript", "React"],
  "matchingSkills": ["JavaScript"],
  "missingSkills": ["TypeScript"],
  "strengths": ["Strong frontend experience"],
  "weaknesses": ["No backend listed"],
  "improvements": ["Add TypeScript"],
  "keywordSuggestions": ["Agile"]
}

Resume Data:
Summary: ${currentResumeData.summary || "N/A"}
Skills: ${(currentResumeData.skills || []).join(', ')}
Experience: ${currentResumeData.experience || "N/A"}
Education: ${currentResumeData.education || "N/A"}

Job Description (optional):
${jobDesc || "None provided"}`;

        try {
            const payload = {
                model: "llama-3.3-70b-versatile",
                messages: [{ role: "system", content: prompt }],
                temperature: 0.1,
                response_format: { type: "json_object" }
            };

            let response = await fetch("/.netlify/functions/groq", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });

            if (response.status === 404 && GROQ_API_KEY) {
                response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
                    method: "POST",
                    headers: {
                        "Authorization": `Bearer ${GROQ_API_KEY}`,
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(payload)
                });
            }
            
            if (!response.ok) {
                const errTxt = await response.text();
                throw new Error("HTTP " + response.status + ": " + errTxt);
            }
            
            const data = await response.json();
            let jsonText = data.choices[0].message.content.trim();
            const jsonStart = jsonText.indexOf('{');
            const jsonEnd = jsonText.lastIndexOf('}');
            if (jsonStart !== -1 && jsonEnd !== -1) {
                jsonText = jsonText.substring(jsonStart, jsonEnd + 1);
            }
            const result = JSON.parse(jsonText);
            
            // Populate DOM
            document.getElementById('res-ats-score').textContent = result.atsScore || "--";
            document.getElementById('res-match-score').textContent = jobDesc ? (result.matchScore || "--") : "N/A";
            
            const fillList = (id, arr) => {
                const el = document.getElementById(id);
                el.innerHTML = "";
                if (!arr || arr.length === 0) {
                    el.innerHTML = "<li>None</li>";
                } else {
                    arr.forEach(item => {
                        const li = document.createElement('li');
                        li.textContent = item;
                        el.appendChild(li);
                    });
                }
            };
            
            fillList('res-matching-skills', jobDesc ? result.matchingSkills : result.skillsIdentified);
            fillList('res-missing-skills', result.missingSkills);
            fillList('res-strengths', result.strengths);
            fillList('res-weaknesses', result.weaknesses);
            fillList('res-improvements', result.improvements && result.improvements.length ? result.improvements : result.keywordSuggestions);
            
            atsResultsSection.style.display = 'block';
            
        } catch(e) {
            console.error("Groq ATS Analysis failed: ", e);
            alert("Analysis failed: " + e.message);
        } finally {
            runAtsBtn.disabled = false;
            atsLoading.style.display = 'none';
        }
    });
}
