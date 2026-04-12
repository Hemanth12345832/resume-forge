import { CONFIG } from './config.js';
const key = CONFIG.GEMINI_API_KEY;
const modelsToTest = [
    "gemini-2.5-flash",
    "gemini-1.5-flash-latest",
    "gemini-flash-latest",
    "gemma-2-9b-it", // let's try something else if gemini fails
];

async function testModels() {
    for (const model of modelsToTest) {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`;
        console.log(`Testing ${model}...`);
        try {
            const res = await fetch(url, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ contents: [{ parts: [{ text: "Hi" }] }] })
            });
            const data = await res.json();
            if (res.ok) {
                console.log(`SUCCESS: ${model}`);
                console.log(data.candidates[0].content.parts[0].text);
                return; // Stop if we found a working one
            } else {
                console.error(`FAILED: ${model} - ${data.error ? data.error.message : 'Unknown'}`);
            }
        } catch (e) {
            console.error(`ERROR: ${model}`, e);
        }
    }
}
testModels();
