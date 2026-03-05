/**
 * server.js — Express server entry point
 * Smart College FAQ Chatbot Backend
 */

const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const chatRouter = require('./routes/chat');

const app = express();
const PORT = process.env.PORT || 5000;

// ─── Middleware ───────────────────────────────────────────────────────────────

// Enable CORS for all origins (required for iframe embedding and Vercel frontend)
app.use(cors({
    origin: '*',
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));

// Parse incoming JSON bodies
app.use(bodyParser.json());
app.use(express.json());

// ─── Routes ───────────────────────────────────────────────────────────────────

// Health check
app.get('/', (req, res) => {
    res.json({
        status: 'OK',
        message: 'Smart College FAQ Chatbot API is running.',
        version: '1.0.0'
    });
});

// Chat route
app.use('/api/chat', chatRouter);

// 404 handler
app.use((req, res) => {
    res.status(404).json({ error: 'Route not found.' });
});

// Global error handler
app.use((err, req, res, next) => {
    console.error('[SERVER ERROR]', err.stack);
    res.status(500).json({ error: 'Internal server error.' });
});

// ─── Start Server ─────────────────────────────────────────────────────────────
app.listen(PORT, () => {
    console.log(`✅ College Chatbot Server running on http://localhost:${PORT}`);
});

module.exports = app;
