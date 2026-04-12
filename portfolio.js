import { app } from './app.js';
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-auth.js";
import { getFirestore, collection, query, where, orderBy, limit, getDocs, doc, getDoc } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-firestore.js";

const auth = getAuth(app);
const db = getFirestore(app);

// DOM Elements
const loadingEl = document.getElementById('loading');
const errorEl = document.getElementById('error');
const contentEl = document.getElementById('portfolio-content');
const themeToggle = document.getElementById('theme-toggle');
const htmlEl = document.documentElement;

// Set Current Year
document.getElementById('current-year').textContent = new Date().getFullYear();

// Theme Toggle Logic
const savedTheme = localStorage.getItem('portfolioTheme') || 'dark';
htmlEl.setAttribute('data-theme', savedTheme);
themeToggle.innerHTML = savedTheme === 'dark' ? '<i class="fas fa-sun"></i>' : '<i class="fas fa-moon"></i>';

themeToggle.addEventListener('click', () => {
    const currentTheme = htmlEl.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    htmlEl.setAttribute('data-theme', newTheme);
    localStorage.setItem('portfolioTheme', newTheme);
    themeToggle.innerHTML = newTheme === 'dark' ? '<i class="fas fa-sun"></i>' : '<i class="fas fa-moon"></i>';
});

// Mobile Menu Toggle
const mobileMenuBtn = document.querySelector('.mobile-menu-btn');
const navLinks = document.querySelector('.nav-links');
if (mobileMenuBtn && navLinks) {
    mobileMenuBtn.addEventListener('click', () => {
        navLinks.classList.toggle('active');
    });
}

// Scroll Animations
const observerOptions = {
    threshold: 0.1
};

const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            entry.target.classList.add('visible');
        }
    });
}, observerOptions);

function initScrollAnimations() {
    document.querySelectorAll('.fade-up').forEach(el => observer.observe(el));
}

// Download Resume PDF (Redirects)
const downloadBtn = document.getElementById('download-resume-btn');
downloadBtn.addEventListener('click', () => {
    const originalText = downloadBtn.innerHTML;
    downloadBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Loading...';
    
    const urlParams = new URLSearchParams(window.location.search);
    const resumeId = urlParams.get('id');
    if(resumeId) {
        window.location.href = `preview.html?id=${resumeId}`;
    } else {
        window.location.href = `preview.html`;
    }
});

// Auth & Data Fetching
onAuthStateChanged(auth, async (user) => {
    const urlParams = new URLSearchParams(window.location.search);
    const resumeId = urlParams.get('id');

    if (resumeId) {
        // Public viewing allowed if resume ID is passed (e.g. from QR code)
        loadPortfolioData(user ? user.uid : null);
    } else if (user) {
        loadPortfolioData(user.uid);
    } else {
        showError("You must be logged in to view your latest portfolio, or provide a valid portfolio link.");
    }
});

async function loadPortfolioData(userId) {
    try {
        const urlParams = new URLSearchParams(window.location.search);
        let resumeId = urlParams.get('id');
        let data = null;

        if (resumeId) {
            const docRef = doc(db, "resumes", resumeId);
            const docSnap = await getDoc(docRef);
            
            if (docSnap.exists()) {
                data = docSnap.data();
            } else {
                showError("The requested portfolio could not be found.");
                return;
            }
        } else {
            // Find latest
            const resumesRef = collection(db, "resumes");
            let querySnapshot;
            try {
                const q = query(resumesRef, where("userId", "==", userId), orderBy("createdAt", "desc"), limit(1));
                querySnapshot = await getDocs(q);
            } catch (indexErr) {
                const qFallback = query(resumesRef, where("userId", "==", userId));
                querySnapshot = await getDocs(qFallback);
            }

            if (querySnapshot.empty) {
                showError("No portfolio data found. Please create a resume first.");
                return;
            }

            let docsData = [];
            querySnapshot.forEach(d => { docsData.push({ id: d.id, ...d.data() }); });
            docsData.sort((a, b) => {
                const timeA = a.createdAt && a.createdAt.toMillis ? a.createdAt.toMillis() : 0;
                const timeB = b.createdAt && b.createdAt.toMillis ? b.createdAt.toMillis() : 0;
                return timeB - timeA;
            });

            data = docsData[0];
            
            // Set URL without reloading
            window.history.replaceState({}, '', `?id=${data.id}`);
        }

        buildPortfolio(data);
        
        // Fetch user profile for profile image
        try {
            const userDocRef = doc(db, "users", data.userId);
            const userSnap = await getDoc(userDocRef);
            if (userSnap.exists() && userSnap.data().profileImage) {
                const imgUrl = userSnap.data().profileImage;
                const imgEl = document.getElementById('hero-profile-image');
                
                imgEl.src = imgUrl;
                
                imgEl.parentElement.style.display = 'block';
            }
        } catch (e) {
            console.error("Could not load user profile metadata", e);
        }
        
        // Generate QR Code
        if (window.QRCode) {
            const qrContainer = document.getElementById("portfolio-qrcode");
            if (qrContainer) {
                qrContainer.innerHTML = ""; // clear any existing
                new QRCode(qrContainer, {
                    text: window.location.href,
                    width: 100,
                    height: 100,
                    colorDark : "#000000",
                    colorLight : "#ffffff",
                    correctLevel : QRCode.CorrectLevel.H
                });
            }
        }
        
        loadingEl.style.opacity = '0';
        setTimeout(() => {
            loadingEl.style.display = 'none';
            contentEl.style.display = 'block';
            initScrollAnimations();
        }, 500);

    } catch (err) {
        console.error("Error loading portfolio:", err);
        showError("Failed to load portfolio: " + err.message);
    }
}

function showError(msg) {
    loadingEl.style.display = 'none';
    contentEl.style.display = 'none';
    errorEl.style.display = 'block';
    errorEl.textContent = msg;
}

function buildPortfolio(data) {
    // Basic Info
    const fullName = data.fullName || 'Awesome Developer';
    document.getElementById('hero-name').textContent = fullName;
    document.title = `${fullName} - Portfolio`;
    
    // Initials
    const initials = fullName.split(' ').map(n=>n[0]).join('').substring(0,2).toUpperCase();
    document.getElementById('nav-initials').textContent = initials;
    
    // Links
    if(data.email) {
        const eml = document.getElementById('social-email');
        eml.href = `mailto:${data.email}`;
        eml.style.display = 'flex';
    }
    if(data.githubLink) {
        const gh = document.getElementById('social-github');
        gh.href = data.githubLink;
        gh.style.display = 'flex';
    }
    if(data.linkedinLink) {
        const li = document.getElementById('social-linkedin');
        li.href = data.linkedinLink;
        li.style.display = 'flex';
    }
    if(data.websiteLink) {
        const web = document.getElementById('social-website');
        web.href = data.websiteLink;
        web.style.display = 'flex';
    }
    
    // Summary
    const formatMultilineText = (text) => {
        if(!text) return 'Detailed information not provided.';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML.replace(/\n/g, '<br/>');
    };
    
    document.getElementById('port-summary').innerHTML = formatMultilineText(data.summary);
    
    // Skills
    let skillsList = data.skills;
    if (typeof skillsList === 'string') {
        skillsList = skillsList.split(',').map(s => s.trim()).filter(s => s);
    }
    document.getElementById('stat-skills').textContent = skillsList ? skillsList.length : 0;
    
    // ATS Score
    document.getElementById('stat-ai-score').textContent = data.atsScore || 98;
    
    const skillsContainer = document.getElementById('port-skills');
    skillsContainer.innerHTML = '';
    
    if (skillsList && skillsList.length > 0) {
        skillsList.forEach((skill) => {
            if(!skill) return;
            
            let percent = Math.floor(Math.random() * (98 - 70 + 1)) + 70;
            if (data.skillsPercentages) {
                const foundSkill = data.skillsPercentages.find(s => s.name && s.name.toLowerCase() === skill.toLowerCase());
                if (foundSkill && foundSkill.percentage) {
                    percent = foundSkill.percentage;
                }
            }
            
            const skillHtml = `
                <div class="skill-item">
                    <div class="skill-info">
                        <span>${skill}</span>
                        <span>${percent}%</span>
                    </div>
                    <div class="skill-bar">
                        <div class="skill-progress" style="width: ${percent}%"></div>
                    </div>
                </div>
            `;
            skillsContainer.innerHTML += skillHtml;
        });
    } else {
        skillsContainer.innerHTML = '<p>No skills specified.</p>';
    }
    
    // Projects parsing (Mocking advanced parsing by splitting text lines)
    const projText = data.projects || '';
    const projLines = projText.split('\n').filter(l => l.trim().length > 0);
    document.getElementById('stat-projects').textContent = projLines.length > 0 ? projLines.length : 0;
    
    const projContainer = document.getElementById('port-projects');
    projContainer.innerHTML = '';
    
    if(projLines.length > 0) {
        projLines.forEach(line => {
            let title = "Project Experience";
            let desc = line;
            
            // basic parsing: if there's a hyphen or colon, assume left is title
            if(line.includes('-')) {
                const parts = line.split('-');
                title = parts.shift().trim();
                desc = parts.join('-').trim();
            } else if (line.includes(':')) {
                const parts = line.split(':');
                title = parts.shift().trim();
                desc = parts.join(':').trim();
            }
            
            const isBullet = title.startsWith('•') || title.startsWith('*');
            if(isBullet) title = title.substring(1).trim();

            const card = document.createElement('div');
            card.className = 'project-card';
            card.innerHTML = `
                <div class="project-header">
                    <div class="project-icon"><i class="fas fa-folder"></i></div>
                    <div class="project-links">
                        <a href="${data.githubLink || '#'}" target="_blank" title="GitHub"><i class="fab fa-github"></i></a>
                    </div>
                </div>
                <h3 class="project-title">${title || 'Project'}</h3>
                <p class="project-desc">${desc}</p>
            `;
            projContainer.appendChild(card);
        });
    } else {
        projContainer.innerHTML = '<p>No projects detailed.</p>';
    }

    // Experience parsing
    const expText = data.experience || '';
    const expLines = expText.split('\n').filter(l => l.trim().length > 0);
    const expContainer = document.getElementById('port-experience');
    expContainer.innerHTML = '';
    
    if(expLines.length > 0) {
        expLines.forEach(line => {
            const div = document.createElement('div');
            div.className = 'timeline-item';
            div.innerHTML = `
                <div class="timeline-title">${line.replace(/^[•*]/,'').trim()}</div>
            `;
            expContainer.appendChild(div);
        });
    } else {
        expContainer.innerHTML = '<p>No experience detailed.</p>';
        document.getElementById('hero-title').textContent = "Aspiring Professional";
    }

    if (data.jobTitle) {
        document.getElementById('hero-title').textContent = data.jobTitle;
    } else if(expLines.length > 0) {
        // try to guess title from first line, preferring the role part if separated by dash
        let possibleTitle = expLines[0].replace(/^[•*]/,'').trim();
        if (possibleTitle.includes('-')) {
            const parts = possibleTitle.split('-');
            possibleTitle = parts.length > 1 ? parts[1].trim() : parts[0].trim();
        } else {
            possibleTitle = possibleTitle.split('-')[0].trim();
        }
        if(possibleTitle.length > 30) possibleTitle = "Professional Developer";
        document.getElementById('hero-title').textContent = possibleTitle;
    }

    // Education
    document.getElementById('port-education').innerHTML = formatMultilineText(data.education);

    // Certifications
    const certSection = document.getElementById('certifications');
    const certContent = document.getElementById('port-certifications');
    if (data.certifications && data.certifications.trim() !== '') {
        certSection.style.display = 'block';
        certContent.innerHTML = formatMultilineText(data.certifications);
    } else {
        certSection.style.display = 'none';
        certContent.innerHTML = '';
    }
}
