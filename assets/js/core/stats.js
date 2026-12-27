// Pig Pen — Counting, Reading Time, Frequency, Syllable, Readability & Palindrome engines

const STOP_WORDS = new Set([
  'a', 'about', 'above', 'after', 'again', 'against', 'all', 'am', 'an', 'and', 'any', 'are',
  'as', 'at', 'be', 'because', 'been', 'before', 'being', 'below', 'between', 'both', 'but',
  'by', 'can', 'could', 'did', 'do', 'does', 'doing', 'down', 'during', 'each', 'few', 'for',
  'from', 'further', 'had', 'has', 'have', 'having', 'he', 'her', 'here', 'hers', 'herself',
  'him', 'himself', 'his', 'how', 'i', 'if', 'in', 'into', 'is', 'it', 'its', 'itself', 'just',
  'me', 'more', 'most', 'my', 'myself', 'no', 'nor', 'not', 'now', 'of', 'off', 'on', 'once',
  'only', 'or', 'other', 'our', 'ours', 'ourselves', 'out', 'over', 'own', 'same', 'she',
  'should', 'so', 'some', 'such', 'than', 'that', 'the', 'their', 'theirs', 'them',
  'themselves', 'then', 'there', 'these', 'they', 'this', 'those', 'through', 'to', 'too',
  'under', 'until', 'up', 'very', 'was', 'we', 'were', 'what', 'when', 'where', 'which',
  'while', 'who', 'whom', 'why', 'will', 'with', 'would', 'you', 'your', 'yours', 'yourself'
]);

const SYLLABLE_EXCEPTIONS = {
  area: 3, business: 2, chocolate: 3, comfortable: 4, different: 3, every: 2,
  evening: 2, family: 3, favorite: 3, fire: 2, hour: 1, idea: 3, interesting: 4,
  layered: 2, maybe: 2, memory: 3, people: 2, poem: 2, quiet: 2, real: 1,
  science: 2, separate: 3, several: 3, smile: 1, smiled: 1, somewhere: 2,
  subtle: 2, through: 1, tired: 2, vegetable: 4, wednesday: 2, world: 1,
  create: 2, created: 3, giant: 2, lion: 2, piano: 3, radio: 3, video: 3,
  usually: 4, actually: 4, beautiful: 3, recipe: 3, queue: 1, rhythm: 2
};

export function extractWords(text) {
  if (!text) return [];
  const matches = text.match(/[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu);
  return matches || [];
}

export function countWords(text) {
  const words = extractWords(text);
  const unique = new Set(words.map(w => w.toLowerCase()));
  const totalLen = words.reduce((acc, w) => acc + w.length, 0);
  return {
    words: words.length,
    uniqueWords: unique.size,
    avgWordLength: words.length ? Number((totalLen / words.length).toFixed(2)) : 0,
    longestWord: words.reduce((best, w) => (w.length > best.length ? w : best), ''),
    characters: text.length,
    charactersNoSpaces: text.replace(/\s/g, '').length
  };
}

export function countCharacters(text) {
  const chars = Array.from(text || '');
  const noSpaces = chars.filter(c => !/\s/.test(c));
  const letters = chars.filter(c => /\p{L}/u.test(c));
  const digits = chars.filter(c => /\p{N}/u.test(c));
  const spaces = chars.filter(c => /\s/.test(c));
  const punctuation = chars.filter(c => /\p{P}/u.test(c));
  const bytes = new TextEncoder().encode(text || '').length;
  return {
    total: chars.length,
    withoutSpaces: noSpaces.length,
    letters: letters.length,
    digits: digits.length,
    spaces: spaces.length,
    punctuation: punctuation.length,
    utf8Bytes: bytes,
    words: extractWords(text).length
  };
}

export function countSentences(text) {
  if (!text || !text.trim()) {
    return { sentences: 0, avgWordsPerSentence: 0, list: [] };
  }
  const normalized = text
    .replace(/\b(Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|vs|etc|e\.g|i\.e)\./gi, '$1<DOT>')
    .replace(/(\d)\.(\d)/g, '$1<DOT>$2');
  const parts = normalized
    .split(/(?:[.!?…]+(?:\s+|$)|\n{2,})/)
    .map(s => s.replace(/<DOT>/g, '.').trim())
    .filter(s => /[\p{L}\p{N}]/u.test(s));
  const totalWords = parts.reduce((acc, s) => acc + extractWords(s).length, 0);
  return {
    sentences: parts.length,
    avgWordsPerSentence: parts.length ? Number((totalWords / parts.length).toFixed(1)) : 0,
    list: parts
  };
}

export function countParagraphs(text) {
  if (!text || !text.trim()) {
    return { paragraphs: 0, nonEmptyLines: 0, avgWordsPerParagraph: 0, list: [] };
  }
  const paragraphs = text
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n+/)
    .map(p => p.trim())
    .filter(Boolean);
  const nonEmptyLines = text
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .filter(l => l.trim().length > 0).length;
  const totalWords = paragraphs.reduce((acc, p) => acc + extractWords(p).length, 0);
  return {
    paragraphs: paragraphs.length,
    nonEmptyLines,
    avgWordsPerParagraph: paragraphs.length ? Number((totalWords / paragraphs.length).toFixed(1)) : 0,
    list: paragraphs
  };
}

export function countLines(text) {
  if (!text) {
    return { totalLines: 0, nonEmptyLines: 0, emptyLines: 0, longestLineChars: 0 };
  }
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const nonEmpty = lines.filter(l => l.trim().length > 0);
  const longest = lines.reduce((m, l) => Math.max(m, l.length), 0);
  return {
    totalLines: lines.length,
    nonEmptyLines: nonEmpty.length,
    emptyLines: lines.length - nonEmpty.length,
    longestLineChars: longest
  };
}

export function formatDuration(seconds) {
  const rounded = Math.max(0, Math.round(seconds));
  if (rounded === 0) return '0 sec';
  const hrs = Math.floor(rounded / 3600);
  const mins = Math.floor((rounded % 3600) / 60);
  const secs = rounded % 60;
  const parts = [];
  if (hrs) parts.push(`${hrs} hr`);
  if (mins) parts.push(`${mins} min`);
  if (secs || !parts.length) parts.push(`${secs} sec`);
  return parts.join(' ');
}

export function estimateReadingTime(text, wpm = 225) {
  const safeWpm = Math.max(50, Number(wpm) || 225);
  const words = extractWords(text).length;
  const seconds = (words / safeWpm) * 60;
  return {
    words,
    wpm: safeWpm,
    seconds: Math.round(seconds),
    formatted: formatDuration(seconds),
    slow: formatDuration((words / 150) * 60),
    average: formatDuration((words / 225) * 60),
    fast: formatDuration((words / 300) * 60)
  };
}

export function estimateSpeakingTime(text, wpm = 135) {
  const safeWpm = Math.max(50, Number(wpm) || 135);
  const words = extractWords(text).length;
  const seconds = (words / safeWpm) * 60;
  return {
    words,
    wpm: safeWpm,
    seconds: Math.round(seconds),
    formatted: formatDuration(seconds),
    slow: formatDuration((words / 110) * 60),
    average: formatDuration((words / 135) * 60),
    fast: formatDuration((words / 165) * 60)
  };
}

export function analyzeKeywordDensity(text, { ngram = 1, excludeStopWords = true, minLength = 2, topN = 25 } = {}) {
  const rawWords = extractWords(text).map(w => w.toLowerCase());
  if (!rawWords.length) return { totalWords: 0, entries: [] };

  const size = Math.max(1, Math.min(3, Number(ngram) || 1));
  const counts = new Map();
  let totalTerms = 0;

  if (size === 1) {
    for (const w of rawWords) {
      if (w.length < minLength) continue;
      if (excludeStopWords && STOP_WORDS.has(w)) continue;
      counts.set(w, (counts.get(w) || 0) + 1);
      totalTerms++;
    }
  } else {
    for (let i = 0; i <= rawWords.length - size; i++) {
      const slice = rawWords.slice(i, i + size);
      if (excludeStopWords && slice.every(w => STOP_WORDS.has(w))) continue;
      const phrase = slice.join(' ');
      counts.set(phrase, (counts.get(phrase) || 0) + 1);
      totalTerms++;
    }
  }

  const denominator = size === 1 ? rawWords.length : Math.max(1, totalTerms);
  const entries = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, topN)
    .map(([term, count]) => ({
      term,
      count,
      density: Number(((count / denominator) * 100).toFixed(2))
    }));

  return { totalWords: rawWords.length, totalTerms, entries };
}

export function countWordFrequency(text, { caseSensitive = false, ignoreStopWords = false, sortBy = 'count' } = {}) {
  const words = extractWords(text);
  const counts = new Map();
  for (const raw of words) {
    const key = caseSensitive ? raw : raw.toLowerCase();
    if (ignoreStopWords && STOP_WORDS.has(raw.toLowerCase())) continue;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const total = words.length;
  const entries = Array.from(counts.entries()).map(([word, count]) => ({
    word,
    count,
    percent: total ? Number(((count / total) * 100).toFixed(2)) : 0
  }));

  if (sortBy === 'alpha') {
    entries.sort((a, b) => a.word.localeCompare(b.word));
  } else if (sortBy === 'alpha-desc') {
    entries.sort((a, b) => b.word.localeCompare(a.word));
  } else {
    entries.sort((a, b) => b.count - a.count || a.word.localeCompare(b.word));
  }

  return { totalWords: total, uniqueWords: entries.length, entries };
}

export function countWordSyllables(word) {
  const clean = (word || '').toLowerCase().replace(/[^a-z]/g, '');
  if (!clean) return 0;
  if (SYLLABLE_EXCEPTIONS[clean]) return SYLLABLE_EXCEPTIONS[clean];
  if (clean.length <= 3) return 1;

  let w = clean
    .replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '')
    .replace(/^y/, '');
  const vowelGroups = w.match(/[aeiouy]{1,2}/g);
  let count = vowelGroups ? vowelGroups.length : 1;

  if (/[^aeiouy]le$/.test(clean)) count += 1;
  if (/ia|io|eo|ua|uo/.test(clean) && !/tion|sion|cious|tious/.test(clean)) count += 1;

  return Math.max(1, count);
}

export function countSyllablesInText(text) {
  const words = extractWords(text).filter(w => /[a-zA-Z]/.test(w));
  const breakdown = words.map(word => ({ word, syllables: countWordSyllables(word) }));
  const totalSyllables = breakdown.reduce((sum, item) => sum + item.syllables, 0);
  const complexWords = breakdown.filter(item => item.syllables >= 3).length;
  const lineBreakdown = (text || '').replace(/\r\n?/g, '\n').split('\n').map(line => {
    const lw = extractWords(line).filter(w => /[a-zA-Z]/.test(w));
    return {
      line,
      syllables: lw.reduce((sum, w) => sum + countWordSyllables(w), 0)
    };
  });
  return {
    totalWords: words.length,
    totalSyllables,
    complexWords,
    avgSyllablesPerWord: words.length ? Number((totalSyllables / words.length).toFixed(2)) : 0,
    breakdown,
    lineBreakdown
  };
}

export function calculateReadability(text) {
  const words = extractWords(text).filter(w => /[a-zA-Z]/.test(w));
  const { sentences } = countSentences(text);
  const { totalSyllables, complexWords } = countSyllablesInText(text);

  if (!words.length || !sentences) {
    return {
      words: words.length,
      sentences,
      syllables: totalSyllables,
      complexWords,
      fleschReadingEase: 0,
      fleschKincaidGrade: 0,
      gunningFog: 0,
      label: 'Add a full sentence to measure readability.'
    };
  }

  const wps = words.length / sentences;
  const spw = totalSyllables / words.length;
  const fleschReadingEase = Number((206.835 - 1.015 * wps - 84.6 * spw).toFixed(1));
  const fleschKincaidGrade = Number(Math.max(0, 0.39 * wps + 11.8 * spw - 15.59).toFixed(1));
  const gunningFog = Number((0.4 * (wps + 100 * (complexWords / words.length))).toFixed(1));

  let label = 'College / Academic';
  if (fleschReadingEase >= 90) label = 'Very Easy (5th grade & younger)';
  else if (fleschReadingEase >= 80) label = 'Easy (6th grade)';
  else if (fleschReadingEase >= 70) label = 'Fairly Easy (7th grade)';
  else if (fleschReadingEase >= 60) label = 'Plain English (8th–9th grade)';
  else if (fleschReadingEase >= 50) label = 'Fairly Difficult (High school)';
  else if (fleschReadingEase >= 30) label = 'Difficult (College)';

  return {
    words: words.length,
    sentences,
    syllables: totalSyllables,
    complexWords,
    fleschReadingEase,
    fleschKincaidGrade,
    gunningFog,
    label
  };
}

export function checkPalindrome(text, { ignoreSpacesAndPunct = true, ignoreCase = true } = {}) {
  const raw = text || '';
  let normalized = raw;
  if (ignoreCase) normalized = normalized.toLowerCase();
  if (ignoreSpacesAndPunct) {
    normalized = normalized.replace(/[^\p{L}\p{N}]/gu, '');
  }
  const chars = Array.from(normalized);
  const reversed = [...chars].reverse().join('');
  const isPalindrome = chars.length > 0 && normalized === reversed;

  const words = extractWords(raw);
  const wordPalindromes = words.filter(w => {
    const clean = w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
    return clean.length >= 2 && clean === Array.from(clean).reverse().join('');
  });

  return {
    isPalindrome,
    normalized,
    reversed,
    length: chars.length,
    wordPalindromes: Array.from(new Set(wordPalindromes))
  };
}
