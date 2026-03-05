/**
 * nlp.js — NLP utility using TF-IDF + Cosine Similarity
 * Uses the 'natural' library to match user queries to FAQ entries.
 */

const natural = require('natural');
const path = require('path');
const fs = require('fs');

// Load FAQ knowledge base
const faqPath = path.join(__dirname, '../data/faq.json');
const faqs = JSON.parse(fs.readFileSync(faqPath, 'utf-8'));

// Initialize TF-IDF
const TfIdf = natural.TfIdf;
const tfidf = new TfIdf();

// Tokenizer and stemmer for text cleaning
const tokenizer = new natural.WordTokenizer();
const stemmer = natural.PorterStemmer;

// Common English stop words to remove from queries
const stopWords = new Set([
  'a', 'an', 'the', 'is', 'it', 'in', 'on', 'at', 'to', 'for',
  'of', 'and', 'or', 'are', 'was', 'were', 'be', 'been', 'being',
  'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could',
  'should', 'may', 'might', 'must', 'shall', 'can', 'need', 'dare',
  'used', 'ought', 'i', 'me', 'my', 'we', 'our', 'you', 'your',
  'he', 'she', 'his', 'her', 'they', 'their', 'what', 'where',
  'when', 'how', 'who', 'which', 'that', 'this', 'these', 'those',
  'about', 'with', 'from', 'by', 'up', 'out', 'if', 'not', 'but',
  'so', 'as', 'into', 'through', 'during', 'before', 'after',
  'above', 'below', 'between', 'each', 'more', 'any', 'some', 'no'
]);

/**
 * Cleans and tokenizes text:
 * 1. Lowercase
 * 2. Remove punctuation
 * 3. Tokenize
 * 4. Remove stop words
 * 5. Stem each token
 */
function cleanText(text) {
  const lower = text.toLowerCase();
  const noPunct = lower.replace(/[^a-z0-9\s]/g, '');
  const tokens = tokenizer.tokenize(noPunct);
  const filtered = tokens.filter(t => !stopWords.has(t) && t.length > 1);
  const stemmed = filtered.map(t => stemmer.stem(t));
  return stemmed.join(' ');
}

// Add all FAQ questions to the TF-IDF corpus (cleaned)
faqs.forEach((faq, i) => {
  tfidf.addDocument(cleanText(faq.question));
});

/**
 * Computes cosine similarity between two TF-IDF term maps.
 * @param {Object} vecA - Map of { term: tfidfScore }
 * @param {Object} vecB - Map of { term: tfidfScore }
 * @returns {number} Cosine similarity score [0, 1]
 */
function cosineSimilarity(vecA, vecB) {
  const allTerms = new Set([...Object.keys(vecA), ...Object.keys(vecB)]);
  let dotProduct = 0;
  let magA = 0;
  let magB = 0;

  allTerms.forEach(term => {
    const a = vecA[term] || 0;
    const b = vecB[term] || 0;
    dotProduct += a * b;
    magA += a * a;
    magB += b * b;
  });

  if (magA === 0 || magB === 0) return 0;
  return dotProduct / (Math.sqrt(magA) * Math.sqrt(magB));
}

/**
 * Builds a TF-IDF vector (term -> score map) for a given document index.
 * @param {TfIdf} tfidfInstance
 * @param {number} docIndex
 * @returns {Object}
 */
function getDocVector(tfidfInstance, docIndex) {
  const vec = {};
  tfidfInstance.listTerms(docIndex).forEach(item => {
    vec[item.term] = item.tfidf;
  });
  return vec;
}

/**
 * Main function: finds the best matching FAQ answer for a user query.
 * @param {string} userQuery - Raw query text from the user
 * @returns {{ reply: string, score: number }}
 */
function findBestMatch(userQuery) {
  const SIMILARITY_THRESHOLD = 0.10; // Minimum score to return a match

  // Clean the incoming user query
  const cleanedQuery = cleanText(userQuery);

  if (!cleanedQuery || cleanedQuery.trim() === '') {
    return {
      reply: "Please ask a valid question about the college.",
      score: 0
    };
  }

  // Temporarily add the user query as the last document
  tfidf.addDocument(cleanedQuery);
  const queryDocIndex = faqs.length; // last added doc index
  const queryVec = getDocVector(tfidf, queryDocIndex);

  let bestScore = -1;
  let bestFaq = null;

  // Compare user query vector with each FAQ question vector
  faqs.forEach((faq, i) => {
    const faqVec = getDocVector(tfidf, i);
    const score = cosineSimilarity(queryVec, faqVec);
    if (score > bestScore) {
      bestScore = score;
      bestFaq = faq;
    }
  });

  // Remove the temporarily added query document to keep corpus clean
  tfidf.documents.splice(queryDocIndex, 1);

  // Return fallback if similarity is too low
  if (bestScore < SIMILARITY_THRESHOLD || !bestFaq) {
    return {
      reply: "Sorry, I couldn't find information about that. Please try rephrasing or contact the college office directly.",
      score: bestScore
    };
  }

  return {
    reply: bestFaq.answer,
    score: bestScore
  };
}

module.exports = { findBestMatch };
