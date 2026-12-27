import { app } from './app.js';
import { CONFIG } from './config.js';
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-auth.js";
import { getFirestore, collection, addDoc, serverTimestamp, doc, getDoc, updateDoc } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-firestore.js";

const auth = getAuth(app);
const db = getFirestore(app);

// Authentication handling for Navbar
const userEmailSpan = document.getElementById('user-email');
const logoutBtn = document.getElementById('logout-btn');

onAuthStateChanged(auth, (user) => {
    if (user) {
        if(userEmailSpan) userEmailSpan.textContent = user.email;
    } else {
        // Enforce Authentication
        window.location.replace('auth.html');
    }
});

if(logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
        try {
            await signOut(auth);
        } catch (error) {
            console.error("Logout Error:", error);
            alert("Failed to log out. Please try again.");
        }
    });
}

// Form Data Validation Logic
const form = document.getElementById('resume-input-form');
const generateBtn = document.getElementById('generate-btn');

let editModeId = null;
const urlParams = new URLSearchParams(window.location.search);
if (urlParams.has('id')) {
    editModeId = urlParams.get('id');
    document.querySelector('.form-header h2').textContent = 'Edit Your AI Resume';
    generateBtn.innerHTML = '<i class="fas fa-save"></i> Update Resume';
    
    // Load existing data
    onAuthStateChanged(auth, async (user) => {
        if(user) {
            try {
                const docRef = doc(db, "resumes", editModeId);
                const docSnap = await getDoc(docRef);
                if(docSnap.exists() && docSnap.data().userId === user.uid) {
                    const data = docSnap.data();
                    document.getElementById('fullName').value = data.fullName || '';
                    document.getElementById('email').value = data.email || '';
                    document.getElementById('phone').value = data.phone || '';
                    if(document.getElementById('githubLink')) document.getElementById('githubLink').value = data.githubLink || '';
                    if(document.getElementById('linkedinLink')) document.getElementById('linkedinLink').value = data.linkedinLink || '';
                    if(document.getElementById('websiteLink')) document.getElementById('websiteLink').value = data.websiteLink || '';
                    document.getElementById('summary').value = data.summary || '';
                    
                    let skillsList = data.skills;
                    if(Array.isArray(skillsList)) skillsList = skillsList.join(', ');
                    document.getElementById('skills').value = skillsList || '';
                    
                    document.getElementById('education').value = data.education || '';
                    document.getElementById('experience').value = data.experience || '';
                    document.getElementById('projects').value = data.projects || '';
                    if(document.getElementById('certifications')) document.getElementById('certifications').value = data.certifications || '';
                }
            } catch(e) {
                console.error("Error loading for edit:", e);
            }
        }
    });
}

const showError = (fieldId, isVisible) => {
    const errorEl = document.getElementById(`error-${fieldId}`);
    const inputEl = document.getElementById(fieldId);
    
    if (errorEl) {
        errorEl.style.display = isVisible ? 'block' : 'none';
        
        // Highlight input field with visual error if requested
        if (inputEl) {
            inputEl.style.borderColor = isVisible ? '#ff4d4f' : '#e1e4e8';
            if(isVisible) {
                inputEl.style.boxShadow = '0 0 0 3px rgba(255, 77, 79, 0.1)';
            } else {
                inputEl.style.boxShadow = 'none';
            }
        }
    }
};

const validateEmail = (email) => {
    return email.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/);
};

form.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    let isValid = true;

    // String field references
    const fieldsToValidate = [
        { id: 'fullName', type: 'text' },
        { id: 'email', type: 'email' },
        { id: 'phone', type: 'phone' },
        { id: 'githubLink', type: 'url' },
        { id: 'summary', type: 'textarea' },
        { id: 'skills', type: 'text' },
        { id: 'education', type: 'textarea' },
        { id: 'experience', type: 'textarea' },
        { id: 'projects', type: 'textarea' }
    ];

    fieldsToValidate.forEach(field => {
        const value = document.getElementById(field.id).value.trim();
        let invalid = false;

        if (!value) {
            invalid = true;
        } else if (field.type === 'email' && !validateEmail(value)) {
            invalid = true;
        } else if (field.type === 'phone' && !/^[0-9]+$/.test(value)) {
            invalid = true;
        }

        showError(field.id, invalid);
        if (invalid) isValid = false;
    });

    if (isValid) {
        // Check if user is logged in
        if (!auth.currentUser) {
            alert("You must be logged in to save a resume.");
            return;
        }

        // Structure payload including userId and timestamp
        const resumeData = {
            userId: auth.currentUser.uid,
            fullName: document.getElementById('fullName').value.trim(),
            email: document.getElementById('email').value.trim(),
            phone: document.getElementById('phone').value.trim(),
            githubLink: document.getElementById('githubLink').value.trim(),
            linkedinLink: document.getElementById('linkedinLink') ? document.getElementById('linkedinLink').value.trim() : "",
            websiteLink: document.getElementById('websiteLink') ? document.getElementById('websiteLink').value.trim() : "",
            summary: document.getElementById('summary').value.trim(),
            skills: document.getElementById('skills').value.trim().split(',').map(s => s.trim()),
            education: document.getElementById('education').value.trim(),
            experience: document.getElementById('experience').value.trim(),
            projects: document.getElementById('projects').value.trim(),
            certifications: document.getElementById('certifications') ? document.getElementById('certifications').value.trim() : "",
            createdAt: serverTimestamp() // Add creation timestamp
        };

        // UI Feedback: Show saving state
        const originalBtnHtml = generateBtn.innerHTML;
        generateBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Analyzing with AI...';
        generateBtn.disabled = true;

        try {
            const prompt = `Act as an expert technical recruiter and resume analyzer.
Based on the following resume data:
Summary: ${resumeData.summary}
Skills: ${resumeData.skills.join(', ')}
Experience: ${resumeData.experience}
Education: ${resumeData.education}

Analyze the resume and return ONLY a valid JSON object (no markdown, no code blocks) with this exact structure:
{
  "jobTitle": "A concise professional job title extracted from the summary or experience (e.g., Software Developer, Product Manager)",
  "atsScore": 85,
  "skills": [
    { "name": "skill name from the list", "percentage": 80 }
  ]
}
Make sure all skills listed in the input skills list are present in the output array with a realistic proficiency percentage (0-100) estimated from the experience.`;
            
            let jsonText = await callGroqAPI(prompt, true);
            // strip markdown formatting if any
            jsonText = jsonText.replace(/```json/g, '').replace(/```/g, '').trim();
            const analysis = JSON.parse(jsonText);
            
            if (analysis.jobTitle) resumeData.jobTitle = analysis.jobTitle;
            if (analysis.atsScore) resumeData.atsScore = analysis.atsScore;
            if (analysis.skills && Array.isArray(analysis.skills)) resumeData.skillsPercentages = analysis.skills;
        } catch (e) {
            console.error("AI Analysis failed, proceeding with standard save:", e);
        }

        generateBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving to Database...';

        try {
            // Save or Update data
            if (editModeId) {
                await updateDoc(doc(db, "resumes", editModeId), resumeData);
                alert('Success: Resume updated successfully!');
            } else {
                await addDoc(collection(db, "resumes"), resumeData);
                alert('Success: Resume saved successfully!');
            }
            
            // Update button to show success visually
            generateBtn.innerHTML = '<i class="fas fa-check"></i> Saved Successfully!';
            generateBtn.style.background = 'linear-gradient(135deg, #52c41a 0%, #73d13d 100%)';
            generateBtn.style.boxShadow = '0 8px 20px rgba(82, 196, 26, 0.3)';
            
            // Clear the form after successful submission
            form.reset();
            
            // Revert button back to normal after 3 seconds
            setTimeout(() => {
                generateBtn.innerHTML = originalBtnHtml;
                generateBtn.disabled = false;
                generateBtn.style.background = '';
                generateBtn.style.boxShadow = '';
            }, 3000);

        } catch (error) {
            console.error("Error adding document: ", error);
            alert("Error saving resume: " + error.message);
            
            // Revert button on error
            generateBtn.innerHTML = originalBtnHtml;
            generateBtn.disabled = false;
        }
    } else {
        // Form layout error jump visually
        form.animate([
            { transform: 'translateX(0)' },
            { transform: 'translateX(-10px)' },
            { transform: 'translateX(10px)' },
            { transform: 'translateX(-10px)' },
            { transform: 'translateX(10px)' },
            { transform: 'translateX(0)' }
        ], { duration: 400, easing: 'ease-in-out' });
    }
});

// ============================================
// AI Integration logic (Groq)
// ============================================

async function callGroqAPI(prompt, jsonMode = false) {
    const payload = {
        model: "llama-3.3-70b-versatile",
        messages: [{ role: "user", content: prompt }],
        temperature: jsonMode ? 0.1 : 0.4
    };
    if (jsonMode) {
        payload.response_format = { type: "json_object" };
    }

    let response = await fetch("/.netlify/functions/groq", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
    });

    // Fallback for local static servers if a local key is configured
    if (response.status === 404 && CONFIG.GROQ_API_KEY) {
        response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${CONFIG.GROQ_API_KEY}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify(payload)
        });
    }

    if (!response.ok) {
        let errorMsg = "Failed to communicate with AI service.";
        try {
            const errData = await response.json();
            if (errData.error && errData.error.message) {
                errorMsg = errData.error.message;
            }
        } catch (e) {
            // fallback
        }
        throw new Error(errorMsg);
    }

    const data = await response.json();

    if (data.error) {
        throw new Error(data.error.message || "Unknown API Error");
    }

    if (!data.choices || data.choices.length === 0 || !data.choices[0].message?.content) {
        throw new Error("No response generated by the AI service.");
    }

    return data.choices[0].message.content;
}

// AI Summary Generate
const aiSummaryBtn = document.getElementById('ai-summary-btn');
if(aiSummaryBtn) {
    aiSummaryBtn.addEventListener('click', async () => {
        const skills = document.getElementById('skills').value.trim();
        const experience = document.getElementById('experience').value.trim();
        
        if(!skills && !experience) {
            alert("Please fill your skills or experience first for a better summary.");
            return;
        }

        const originalText = aiSummaryBtn.innerHTML;
        aiSummaryBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Generating...';
        aiSummaryBtn.disabled = true;

        try {
            const prompt = `Act as an expert career coach. Given the following skills: ${skills} and work experience: ${experience}, write a concise, professional 3-sentence resume summary tailored to a recruiter without using bullet points. Do not include introductory text just the summary itself.`;
            const result = await callGroqAPI(prompt);
            document.getElementById('summary').value = result.replace(/\*/g, '').trim();
        } catch (err) {
            console.error(err);
            alert("AI Error: " + err.message);
        } finally {
            aiSummaryBtn.innerHTML = originalText;
            aiSummaryBtn.disabled = false;
        }
    });
}

// AI Skills Suggestion
const aiSkillsBtn = document.getElementById('ai-skills-btn');
if(aiSkillsBtn) {
    aiSkillsBtn.addEventListener('click', async () => {
        const experience = document.getElementById('experience').value.trim();
        
        if(!experience) {
            alert("Please fill your work experience first so the AI can suggest relevant skills.");
            return;
        }

        const originalText = aiSkillsBtn.innerHTML;
        aiSkillsBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Suggesting...';
        aiSkillsBtn.disabled = true;

        try {
            const prompt = `Act as an expert technical recruiter. Based strictly on the following work experience: ${experience}, identify and list exactly 10 highly marketable technical capabilities and soft skills. Return ONLY a comma-separated list of these 10 skills. No introduction, no formatting.`;
            const result = await callGroqAPI(prompt);
            document.getElementById('skills').value = result.replace(/\*/g, '').trim();
        } catch (err) {
            console.error(err);
            alert("AI Error: " + err.message);
        } finally {
            aiSkillsBtn.innerHTML = originalText;
            aiSkillsBtn.disabled = false;
        }
    });
}

// AI Projects Enhance
const aiProjectsBtn = document.getElementById('ai-projects-btn');
if(aiProjectsBtn) {
    aiProjectsBtn.addEventListener('click', async () => {
        const projects = document.getElementById('projects').value.trim();
        
        if(!projects) {
            alert("Please enter a basic project description first.");
            return;
        }

        const originalText = aiProjectsBtn.innerHTML;
        aiProjectsBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Improving...';
        aiProjectsBtn.disabled = true;

        try {
            const prompt = `Act as an expert resume writer. Rewrite the following project description to sound highly professional, action-oriented, and highlight key impact metrics for a resume. Do not include introductory text, just the final description: ${projects}`;
            const result = await callGroqAPI(prompt);
            
            // Strip bold asterisks but convert starting asterisk groups to proper text bullets
            let cleanText = result.replace(/\*\*(.*?)\*\*/g, '$1'); 
            cleanText = cleanText.replace(/(^|\n)\*\s/g, '$1• ');
            
            document.getElementById('projects').value = cleanText.trim();
        } catch (err) {
            console.error(err);
            alert("AI Error: " + err.message);
        } finally {
            aiProjectsBtn.innerHTML = originalText;
            aiProjectsBtn.disabled = false;
        }
    });
}
