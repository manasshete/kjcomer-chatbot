/**
 * nlp.js — NLP utility using TF-IDF + Cosine Similarity
 * Uses the 'natural' library to match user queries to FAQ entries.
 *
 * Enhanced with:
 *  - Spell correction (Peter Norvig-style edit-distance candidate ranking)
 *  - Synonym normalization (domain-aware synonym map)
 *  - Category detection + filtering (narrows TF-IDF search to relevant FAQ subset)
 */

const natural = require('natural');
const path = require('path');
const fs = require('fs');

// ---------------------------------------------------------------------------
// Data loading
// ---------------------------------------------------------------------------

const faqPath = path.join(__dirname, '../data/faq.json');
const faqs = JSON.parse(fs.readFileSync(faqPath, 'utf-8'));

// ---------------------------------------------------------------------------
// NLP primitives
// ---------------------------------------------------------------------------

const TfIdf = natural.TfIdf;
const tokenizer = new natural.WordTokenizer();
const stemmer = natural.PorterStemmer;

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

// ---------------------------------------------------------------------------
// ① SYNONYM NORMALIZATION
// ---------------------------------------------------------------------------
// Maps surface forms → canonical domain terms so that "tuition", "fees",
// "cost", etc. all resolve to the same token before TF-IDF scoring.

const SYNONYM_MAP = {
  // Admissions
  'apply': 'admission',
  'application': 'admission',
  'enrol': 'admission',
  'enroll': 'admission',
  'enrollment': 'admission',
  'enrolment': 'admission',
  'register': 'admission',
  'registration': 'admission',
  'signup': 'admission',
  'sign up': 'admission',
  'join': 'admission',

  // Fees / finances
  'tuition': 'fees',
  'cost': 'fees',
  'costs': 'fees',
  'price': 'fees',
  'pricing': 'fees',
  'payment': 'fees',
  'pay': 'fees',
  'charge': 'fees',
  'charges': 'fees',
  'expense': 'fees',
  'expenses': 'fees',

  // Financial aid
  'scholarship': 'financial aid',
  'scholarships': 'financial aid',
  'grant': 'financial aid',
  'grants': 'financial aid',
  'bursary': 'financial aid',
  'bursaries': 'financial aid',
  'loan': 'financial aid',
  'loans': 'financial aid',
  'funding': 'financial aid',

  // Calendar / schedule
  'semester': 'schedule',
  'term': 'schedule',
  'quarter': 'schedule',
  'calendar': 'schedule',
  'timetable': 'schedule',
  'session': 'schedule',
  'deadline': 'schedule',
  'deadlines': 'schedule',
  'date': 'schedule',
  'dates': 'schedule',

  // Courses / programmes
  'course': 'program',
  'courses': 'program',
  'programme': 'program',
  'programmes': 'program',
  'programs': 'program',
  'major': 'program',
  'majors': 'program',
  'degree': 'program',
  'degrees': 'program',
  'subject': 'program',
  'subjects': 'program',
  'class': 'program',
  'classes': 'program',
  'curriculum': 'program',

  // Campus / facilities
  'campus': 'facilities',
  'facility': 'facilities',
  'building': 'facilities',
  'buildings': 'facilities',
  'lab': 'facilities',
  'labs': 'facilities',
  'library': 'facilities',
  'canteen': 'facilities',
  'cafeteria': 'facilities',
  'gym': 'facilities',

  // Housing
  'dorm': 'housing',
  'dorms': 'housing',
  'dormitory': 'housing',
  'dormitories': 'housing',
  'hostel': 'housing',
  'hostels': 'housing',
  'accommodation': 'housing',
  'residence': 'housing',
  'residences': 'housing',

  // Contact / support
  'phone': 'contact',
  'email': 'contact',
  'office': 'contact',
  'helpdesk': 'contact',
  'help desk': 'contact',
  'support': 'contact',
  'reach': 'contact',
};

/**
 * Normalizes synonyms in a lowercased token list.
 * Multi-word synonyms are checked as bigrams first, then unigrams.
 * @param {string[]} tokens
 * @returns {string[]}
 */
function normalizeSynonyms(tokens) {
  const result = [];
  let i = 0;
  while (i < tokens.length) {
    // Try bigram first
    if (i + 1 < tokens.length) {
      const bigram = `${tokens[i]} ${tokens[i + 1]}`;
      if (SYNONYM_MAP[bigram]) {
        result.push(...SYNONYM_MAP[bigram].split(' '));
        i += 2;
        continue;
      }
    }
    // Unigram fallback
    const canon = SYNONYM_MAP[tokens[i]];
    result.push(canon ? canon : tokens[i]);
    i++;
  }
  return result;
}

// ---------------------------------------------------------------------------
// ② SPELL CORRECTION  (Norvig-style, vocabulary built from FAQ corpus)
// ---------------------------------------------------------------------------

/**
 * Builds a frequency map from all words that appear in the FAQ questions.
 * This is used as the spell-correction vocabulary so only domain-relevant
 * words are suggested as corrections.
 */
function buildVocabulary(faqList) {
  const freq = {};
  faqList.forEach(faq => {
    const words = faq.question.toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/);
    words.forEach(w => {
      if (w.length > 1) freq[w] = (freq[w] || 0) + 1;
    });
  });
  return freq;
}

const VOCABULARY = buildVocabulary(faqs);
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz';

/** All single-edit variants of a word */
function edits1(word) {
  const splits = [];
  for (let i = 0; i <= word.length; i++) {
    splits.push([word.slice(0, i), word.slice(i)]);
  }
  const deletes    = splits.filter(([, r]) => r).map(([l, r]) => l + r.slice(1));
  const transposes = splits.filter(([, r]) => r.length > 1)
                           .map(([l, r]) => l + r[1] + r[0] + r.slice(2));
  const replaces   = splits.filter(([, r]) => r)
                           .flatMap(([l, r]) => [...ALPHABET].map(c => l + c + r.slice(1)));
  const inserts    = splits.flatMap(([l, r]) => [...ALPHABET].map(c => l + c + r));
  return new Set([...deletes, ...transposes, ...replaces, ...inserts]);
}

/** Candidates that exist in the vocabulary (edit distance 1 or 2) */
function knownCandidates(word) {
  const e1 = [...edits1(word)].filter(w => VOCABULARY[w]);
  if (e1.length) return e1;
  // edit distance 2 — more expensive, only when nothing found at distance 1
  const e2 = [...new Set([...edits1(word)].flatMap(w => [...edits1(w)]))]
               .filter(w => VOCABULARY[w]);
  return e2;
}

/**
 * Attempts to correct a single misspelled word.
 * Returns the best candidate by corpus frequency, or the original word if
 * it is already in-vocabulary or no good candidate exists.
 * @param {string} word
 * @returns {string}
 */
function correctWord(word) {
  if (VOCABULARY[word]) return word;           // already correct
  if (word.length <= 2) return word;           // too short to correct reliably
  const candidates = knownCandidates(word);
  if (!candidates.length) return word;         // no suggestion found
  // Pick the candidate with the highest corpus frequency
  return candidates.reduce((best, c) =>
    (VOCABULARY[c] || 0) > (VOCABULARY[best] || 0) ? c : best
  );
}

/**
 * Applies spell correction to every token in an array.
 * @param {string[]} tokens
 * @returns {string[]}
 */
function spellCorrectTokens(tokens) {
  return tokens.map(correctWord);
}

// ---------------------------------------------------------------------------
// ③ CATEGORY DETECTION + FILTERING
// ---------------------------------------------------------------------------
// Each FAQ entry should carry an optional `category` field (string).
// If it is absent we fall back to searching all FAQs.
//
// Category detection works by scoring keyword hits against a category
// keyword map.  The winning category is used to pre-filter the FAQ list
// before TF-IDF comparison, which both speeds up search and prevents
// cross-category false positives.

const CATEGORY_KEYWORDS = {
  admission: [
    'admiss', 'applic', 'enrol', 'register', 'registr', 'requir',
    'eligibl', 'qualif', 'accept', 'criterio', 'appl'
  ],
  fees: [
    'fee', 'tuition', 'cost', 'payment', 'pay', 'charg', 'pric', 'expens', 'afford'
  ],
  financial_aid: [
    'scholarship', 'grant', 'bursari', 'loan', 'aid', 'fund', 'financ'
  ],
  schedule: [
    'schedul', 'semest', 'term', 'quarter', 'calendar', 'timetabl',
    'deadline', 'date', 'start', 'end', 'session', 'academ'
  ],
  program: [
    'cours', 'program', 'programm', 'major', 'degre', 'subject',
    'class', 'curriculum', 'studi', 'field', 'disciplin', 'bachelor',
    'master', 'phd', 'diploma'
  ],
  facilities: [
    'facilit', 'campus', 'build', 'lab', 'librari', 'canteen',
    'cafeteria', 'gym', 'sport', 'pool', 'clinic', 'park'
  ],
  housing: [
    'hous', 'dorm', 'dormitori', 'hostel', 'accommod', 'resid', 'room', 'board'
  ],
  contact: [
    'contact', 'phone', 'email', 'offic', 'reach', 'support', 'helpdesk', 'address'
  ],
};

/**
 * Detects the most likely category from a list of stemmed tokens.
 * @param {string[]} stemmedTokens
 * @returns {string|null}  Category key, or null if confidence is too low.
 */
function detectCategory(stemmedTokens) {
  const scores = {};
  for (const [cat, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    scores[cat] = stemmedTokens.reduce((sum, token) => {
      const hit = keywords.some(kw => token.startsWith(kw) || kw.startsWith(token));
      return sum + (hit ? 1 : 0);
    }, 0);
  }

  const best = Object.entries(scores).sort((a, b) => b[1] - a[1])[0];
  // Only declare a category if at least one keyword matched
  return (best && best[1] >= 1) ? best[0] : null;
}

/**
 * Returns the subset of FAQs that match a given category.
 * Falls back to the full list if the category is not represented.
 * @param {string|null} category
 * @returns {{ subset: object[], indexMap: number[] }}
 *   subset    — the filtered FAQ entries
 *   indexMap  — maps subset index → original faqs[] index (for scoring)
 */
function filterByCategory(category) {
  if (!category) return { subset: faqs, indexMap: faqs.map((_, i) => i) };

  const subset = [];
  const indexMap = [];
  faqs.forEach((faq, i) => {
    if (faq.category && faq.category === category) {
      subset.push(faq);
      indexMap.push(i);
    }
  });

  // If no FAQ has this category tag, search everything
  if (subset.length === 0) return { subset: faqs, indexMap: faqs.map((_, i) => i) };
  return { subset, indexMap };
}

// ---------------------------------------------------------------------------
// Text cleaning pipeline  (now includes synonym normalization + spell fix)
// ---------------------------------------------------------------------------

/**
 * Full text-cleaning pipeline:
 * 1. Lowercase
 * 2. Strip punctuation
 * 3. Tokenize
 * 4. Remove stop words
 * 5. Synonym normalization
 * 6. Spell correction
 * 7. Stem
 *
 * @param {string} text
 * @returns {string} Space-joined stemmed tokens
 */
function cleanText(text) {
  const lower = text.toLowerCase();
  const noPunct = lower.replace(/[^a-z0-9\s]/g, '');
  const tokens = tokenizer.tokenize(noPunct);
  const filtered = tokens.filter(t => !stopWords.has(t) && t.length > 1);
  const synonymized = normalizeSynonyms(filtered);
  const corrected = spellCorrectTokens(synonymized);
  const stemmed = corrected.map(t => stemmer.stem(t));
  return stemmed.join(' ');
}

// ---------------------------------------------------------------------------
// TF-IDF corpus (built once at startup over all FAQs)
// ---------------------------------------------------------------------------

const tfidf = new TfIdf();
faqs.forEach(faq => tfidf.addDocument(cleanText(faq.question)));

// ---------------------------------------------------------------------------
// Cosine similarity helpers  (unchanged from original)
// ---------------------------------------------------------------------------

function cosineSimilarity(vecA, vecB) {
  const allTerms = new Set([...Object.keys(vecA), ...Object.keys(vecB)]);
  let dotProduct = 0, magA = 0, magB = 0;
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

function getDocVector(tfidfInstance, docIndex) {
  const vec = {};
  tfidfInstance.listTerms(docIndex).forEach(item => {
    vec[item.term] = item.tfidf;
  });
  return vec;
}

// ---------------------------------------------------------------------------
// Main exported function
// ---------------------------------------------------------------------------

/**
 * Finds the best matching FAQ answer for a user query.
 *
 * Pipeline:
 *  1. Clean + normalize query (spell-correct → synonym-normalize → stem)
 *  2. Detect category from stemmed tokens
 *  3. Filter FAQ candidates by category
 *  4. Score candidates via TF-IDF cosine similarity
 *  5. Return best match above threshold, or a fallback message
 *
 * @param {string} userQuery
 * @returns {{ reply: string, score: number, category: string|null, correctedQuery: string }}
 */
function findBestMatch(userQuery) {
  const SIMILARITY_THRESHOLD = 0.10;

  // ── Step 1: lightweight token list for category detection (pre-stem, post-synonym)
  const rawLower = userQuery.toLowerCase().replace(/[^a-z0-9\s]/g, '');
  const rawTokens = tokenizer.tokenize(rawLower).filter(t => !stopWords.has(t) && t.length > 1);
  const synonymized = normalizeSynonyms(rawTokens);
  const corrected = spellCorrectTokens(synonymized);
  const stemmedTokens = corrected.map(t => stemmer.stem(t));

  const correctedQuery = corrected.join(' ');         // human-readable corrected form
  const cleanedQuery = stemmedTokens.join(' ');       // what goes into TF-IDF

  if (!cleanedQuery.trim()) {
    return {
      reply: 'Please ask a valid question about the college.',
      score: 0,
      category: null,
      correctedQuery: userQuery,
    };
  }

  // ── Step 2: category detection
  const detectedCategory = detectCategory(stemmedTokens);

  // ── Step 3: filter candidates
  const { subset, indexMap } = filterByCategory(detectedCategory);

  // ── Step 4: TF-IDF scoring against the (possibly filtered) corpus
  // We temporarily add the query to the global tfidf instance so term weights
  // are computed against the full IDF distribution, then compare against the
  // subset vectors only.
  tfidf.addDocument(cleanedQuery);
  const queryDocIndex = faqs.length;   // last added index
  const queryVec = getDocVector(tfidf, queryDocIndex);

  let bestScore = -1;
  let bestFaq = null;

  subset.forEach((faq, subIdx) => {
    const originalIdx = indexMap[subIdx];
    const faqVec = getDocVector(tfidf, originalIdx);
    const score = cosineSimilarity(queryVec, faqVec);
    if (score > bestScore) {
      bestScore = score;
      bestFaq = faq;
    }
  });

  // Clean up the temporarily added query document
  tfidf.documents.splice(queryDocIndex, 1);

  // ── Step 5: threshold check & return
  if (bestScore < SIMILARITY_THRESHOLD || !bestFaq) {
    return {
      reply: "Sorry, I couldn't find information about that. Please try rephrasing or contact the college office directly.",
      score: bestScore,
      category: detectedCategory,
      correctedQuery,
    };
  }

  return {
    reply: bestFaq.answer,
    score: bestScore,
    category: detectedCategory,
    correctedQuery,
  };
}

module.exports = { findBestMatch };