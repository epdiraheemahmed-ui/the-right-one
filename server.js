// server.js
const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// ─── Mock Database ────────────────────────────────────────────────
// This allows deployment without a local database folder
let chatbotAnswers = [
    ["hello", "Hello! Sidee tahay?"],
    ["how are you", "Waan fiicanahay, mahadsanid!"]
];

let contactMessages = [];

const initDB = async () => {
    console.log("Mock DB initialized");
};
const getDB = () => ({
    exec: () => [[chatbotAnswers]], // simulate SQL exec
    run: (query, params) => {
        if (query.includes("INSERT INTO contact_messages")) {
            contactMessages.push(params);
        }
    }
});
const saveDB = () => {
    console.log("Mock DB saved");
};

// ─── Chatbot Endpoint ────────────────────────────────────────────
app.post('/api/get-answer', (req, res) => {
    try {
        const db = getDB();
        const { question } = req.body;
        if (!question || typeof question !== 'string') {
            return res.json({ answer: "Fadlan su'aal qor." });
        }

        const normalized = question.toLowerCase().trim().replace(/[?!.,؟]/g, '');
        const rows = db.exec('SELECT question, answer FROM chatbot_answers')[0].values || [];

        let bestMatch = null;
        let bestScore = 0;

        for (const [dbQuestion, dbAnswer] of rows) {
            const dbQ = dbQuestion.toLowerCase().trim();

            if (normalized === dbQ) {
                return res.json({ answer: dbAnswer });
            }

            if (normalized.includes(dbQ) || dbQ.includes(normalized)) {
                const score = dbQ.length;
                if (score > bestScore) {
                    bestScore = score;
                    bestMatch = dbAnswer;
                }
            }

            const userWords = normalized.split(/\s+/);
            const dbWords = dbQ.split(/\s+/);
            let overlap = 0;
            for (const w of userWords) {
                if (w.length > 2 && dbWords.some(dw => dw.includes(w) || w.includes(dw))) {
                    overlap++;
                }
            }
            const score = overlap / Math.max(userWords.length, dbWords.length);
            if (score > bestScore && score >= 0.4) {
                bestScore = score;
                bestMatch = dbAnswer;
            }
        }

        if (bestMatch) return res.json({ answer: bestMatch });

        return res.json({ answer: "Waan ka xumahay, su'aashaas ma aqaano. Fadlan su'aal kale weydii." });

    } catch (err) {
        console.error('Chatbot error:', err);
        return res.status(500).json({ answer: 'Khalad ayaa dhacay. Fadlan isku day mar kale.' });
    }
});

// ─── Contact Form Endpoint ───────────────────────────────────────
app.post('/api/submit-contact', (req, res) => {
    try {
        const db = getDB();
        const { name, email, message } = req.body;

        if (!name || !email || !message) {
            return res.status(400).json({ success: false, error: 'All fields are required.' });
        }

        db.run('INSERT INTO contact_messages (name, email, message) VALUES (?, ?, ?)', [name, email, message]);
        saveDB();

        return res.json({ success: true, message: 'Fariintaada waa la diiwaan geliyay. Mahadsanid!' });
    } catch (err) {
        console.error('Contact form error:', err);
        return res.status(500).json({ success: false, error: 'Server error.' });
    }
});

// ─── Start Server ────────────────────────────────────────────────
async function start() {
    await initDB();
    app.listen(PORT, () => {
        console.log(`🚀 Backend server running on port ${PORT}`);
    });
}

start();