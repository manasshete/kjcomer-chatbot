/**
 * chat.js — Express router for POST /api/chat
 * Receives a user message and returns the chatbot reply.
 */

const express = require('express');
const router = express.Router();
const { findBestMatch } = require('../utils/nlp');

/**
 * POST /api/chat
 * Body: { message: string }
 * Response: { reply: string }
 */
router.post('/', async (req, res) => {
    try {
        const { message } = req.body;

        // Validate incoming message
        if (!message || typeof message !== 'string' || message.trim() === '') {
            return res.status(400).json({
                reply: 'Please provide a valid question.'
            });
        }

        // Run NLP matching
        const { reply, score } = findBestMatch(message.trim());

        // Optional: log the score for debugging
        console.log(`[CHAT] Query: "${message}" | Score: ${score.toFixed(4)}`);

        return res.json({ reply });
    } catch (error) {
        console.error('[CHAT ERROR]', error.message);
        return res.status(500).json({
            reply: 'An internal error occurred. Please try again later.'
        });
    }
});

module.exports = router;
