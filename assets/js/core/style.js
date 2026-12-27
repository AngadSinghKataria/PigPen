// Pig Pen — Case, Reverser, Mirror, Upside-Down, Strikethrough, Bold/Italic Unicode, Zalgo, Slug, Smart Quotes, Anagram Solver

import { getDictionarySignatureMap, getDictionaryWords, getSignature } from './dictionary.js';
import { extractWords } from './stats.js';

const SMALL_TITLE_WORDS = new Set([
  'a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'in', 'nor', 'of', 'on', 'or', 'per', 'the', 'to', 'up', 'via'
]);

function splitIdentifierWords(text) {
  return (text || '')
    .replace(/([a-z\d])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/[_\-]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

export function convertCase(text, mode = 'upper') {
  const input = text || '';
  switch (mode) {
    case 'upper':
      return input.toUpperCase();
    case 'lower':
      return input.toLowerCase();
    case 'title': {
      return input.replace(/[^\s]+/g, (token, offset) => {
        const lower = token.toLowerCase();
        const isFirst = offset === 0 || /[.!?\n]\s*$/.test(input.slice(0, offset));
        if (!isFirst && SMALL_TITLE_WORDS.has(lower)) return lower;
        return lower.replace(/^([^\p{L}]*)(\p{L})/u, (_, pre, ch) => pre + ch.toUpperCase());
      });
    }
    case 'sentence': {
      const lower = input.toLowerCase();
      return lower.replace(/(^\s*|[.!?…]\s+|\n+\s*)([^\p{L}]*)(\p{L})/gu, (_, lead, punct, ch) => lead + punct + ch.toUpperCase());
    }
    case 'alternating': {
      let toggle = false;
      return Array.from(input)
        .map(ch => {
          if (/\p{L}/u.test(ch)) {
            toggle = !toggle;
            return toggle ? ch.toLowerCase() : ch.toUpperCase();
          }
          return ch;
        })
        .join('');
    }
    case 'camel':
      return input
        .split('\n')
        .map(line => {
          const words = splitIdentifierWords(line).map(w => w.replace(/[^\p{L}\p{N}]/gu, '').toLowerCase()).filter(Boolean);
          return words.map((w, i) => (i === 0 ? w : w[0].toUpperCase() + w.slice(1))).join('');
        })
        .join('\n');
    case 'snake':
      return input
        .split('\n')
        .map(line =>
          splitIdentifierWords(line)
            .map(w => w.replace(/[^\p{L}\p{N}]/gu, '').toLowerCase())
            .filter(Boolean)
            .join('_')
        )
        .join('\n');
    case 'kebab':
      return input
        .split('\n')
        .map(line =>
          splitIdentifierWords(line)
            .map(w => w.replace(/[^\p{L}\p{N}]/gu, '').toLowerCase())
            .filter(Boolean)
            .join('-')
        )
        .join('\n');
    default:
      return input;
  }
}

export function reverseText(text, mode = 'chars') {
  const input = text || '';
  if (mode === 'words') {
    return input
      .split('\n')
      .map(line => line.trim().split(/\s+/).reverse().join(' '))
      .join('\n');
  }
  if (mode === 'each-word') {
    return input.replace(/[^\s]+/g, token => Array.from(token).reverse().join(''));
  }
  if (mode === 'lines') {
    return input.replace(/\r\n?/g, '\n').split('\n').reverse().join('\n');
  }
  return Array.from(input).reverse().join('');
}

const MIRROR_MAP = {
  a: 'ɒ', b: 'd', c: 'ɔ', d: 'b', e: 'ɘ', f: 'ꟻ', g: 'ǫ', h: 'ʜ', i: 'i', j: 'ꞁ',
  k: 'ʞ', l: 'l', m: 'm', n: 'ᴎ', o: 'o', p: 'q', q: 'p', r: 'ɿ', s: 'ꙅ', t: 'ƚ',
  u: 'u', v: 'v', w: 'w', x: 'x', y: 'ʏ', z: 'z',
  A: 'A', B: 'ꓭ', C: 'Ɔ', D: 'ꓷ', E: 'Ǝ', F: 'ꓞ', G: 'ꓜ', H: 'H', I: 'I', J: 'ꓩ',
  K: 'ꓘ', L: 'ꓶ', M: 'M', N: 'И', O: 'O', P: 'ꓑ', Q: 'Ọ', R: 'Я', S: 'Ꙅ', T: 'T',
  U: 'U', V: 'V', W: 'W', X: 'X', Y: 'Y', Z: 'Z',
  '(': ')', ')': '(', '[': ']', ']': '[', '{': '}', '}': '{', '<': '>', '>': '<',
  '/': '\\', '\\': '/', '?': '⸮'
};

export function mirrorText(text, reverseOrder = true) {
  return (text || '')
    .split('\n')
    .map(line => {
      const mapped = Array.from(line).map(ch => MIRROR_MAP[ch] || ch);
      return (reverseOrder ? mapped.reverse() : mapped).join('');
    })
    .join('\n');
}

const UPSIDE_DOWN_MAP = {
  a: 'ɐ', b: 'q', c: 'ɔ', d: 'p', e: 'ǝ', f: 'ɟ', g: 'ƃ', h: 'ɥ', i: 'ᴉ', j: 'ɾ',
  k: 'ʞ', l: 'l', m: 'ɯ', n: 'u', o: 'o', p: 'd', q: 'b', r: 'ɹ', s: 's', t: 'ʇ',
  u: 'n', v: 'ʌ', w: 'ʍ', x: 'x', y: 'ʎ', z: 'z',
  A: '∀', B: '𐐒', C: 'Ɔ', D: 'ᗡ', E: 'Ǝ', F: 'Ⅎ', G: 'פ', H: 'H', I: 'I', J: 'ſ',
  K: 'ʞ', L: '˥', M: 'W', N: 'N', O: 'O', P: 'Ԁ', Q: 'Ό', R: 'ᴚ', S: 'S', T: '⊥',
  U: '∩', V: 'Λ', W: 'M', X: 'X', Y: '⅄', Z: 'Z',
  '0': '0', '1': 'Ɩ', '2': 'ᄅ', '3': 'Ɛ', '4': 'ㄣ', '5': 'ϛ', '6': '9', '7': 'ㄥ', '8': '8', '9': '6',
  '.': '˙', ',': '\'', '\'': ',', '"': '„', '!': '¡', '?': '¿', '(': ')', ')': '(',
  '[': ']', ']': '[', '{': '}', '}': '{', '<': '>', '>': '<', '&': '⅋', '_': '‾'
};

export function upsideDownText(text, reverseOrder = true) {
  return (text || '')
    .split('\n')
    .map(line => {
      const mapped = Array.from(line).map(ch => UPSIDE_DOWN_MAP[ch] || ch);
      return (reverseOrder ? mapped.reverse() : mapped).join('');
    })
    .join('\n');
}

export function strikethroughText(text, style = 'single') {
  const combiner = style === 'slash' ? '\u0337' : style === 'tilde' ? '\u0334' : style === 'underline' ? '\u0332' : '\u0336';
  return Array.from(text || '')
    .map(ch => (ch === '\n' || ch === '\r' ? ch : ch + combiner))
    .join('');
}

function mapUnicodeRange(text, upperStart, lowerStart, digitStart = null, exceptions = {}) {
  return Array.from(text || '')
    .map(ch => {
      if (exceptions[ch]) return exceptions[ch];
      const code = ch.codePointAt(0);
      if (code >= 65 && code <= 90) return String.fromCodePoint(upperStart + (code - 65));
      if (code >= 97 && code <= 122) return String.fromCodePoint(lowerStart + (code - 97));
      if (digitStart !== null && code >= 48 && code <= 57) return String.fromCodePoint(digitStart + (code - 48));
      return ch;
    })
    .join('');
}

export function boldItalicUnicode(text, style = 'bold') {
  switch (style) {
    case 'bold':
      return mapUnicodeRange(text, 0x1D400, 0x1D41A, 0x1D7CE);
    case 'italic':
      return mapUnicodeRange(text, 0x1D434, 0x1D44E, null, { h: 'ℎ' });
    case 'bold-italic':
      return mapUnicodeRange(text, 0x1D468, 0x1D482, 0x1D7CE);
    case 'sans-bold':
      return mapUnicodeRange(text, 0x1D5D4, 0x1D5EE, 0x1D7EC);
    case 'sans-italic':
      return mapUnicodeRange(text, 0x1D608, 0x1D622);
    case 'sans-bold-italic':
      return mapUnicodeRange(text, 0x1D63C, 0x1D656, 0x1D7EC);
    case 'script':
      return mapUnicodeRange(text, 0x1D4D0, 0x1D4EA);
    case 'monospace':
      return mapUnicodeRange(text, 0x1D670, 0x1D68A, 0x1D7F6);
    case 'all':
      return {
        bold: boldItalicUnicode(text, 'bold'),
        italic: boldItalicUnicode(text, 'italic'),
        boldItalic: boldItalicUnicode(text, 'bold-italic'),
        sansBold: boldItalicUnicode(text, 'sans-bold'),
        sansItalic: boldItalicUnicode(text, 'sans-italic'),
        script: boldItalicUnicode(text, 'script'),
        monospace: boldItalicUnicode(text, 'monospace')
      };
    default:
      return text || '';
  }
}

const ZALGO_UP = ['\u030d', '\u030e', '\u0304', '\u0305', '\u033f', '\u0311', '\u0306', '\u0310', '\u0352', '\u0357', '\u0351', '\u0307', '\u0308', '\u030a', '\u0342', '\u0343', '\u0344', '\u034a', '\u034b', '\u034c', '\u0303', '\u0302', '\u030c', '\u0350', '\u0300', '\u0301', '\u030b', '\u030f', '\u0312', '\u0313', '\u0314', '\u033d', '\u0309', '\u0363', '\u0364', '\u0365', '\u0366', '\u0367'];
const ZALGO_MID = ['\u0315', '\u031b', '\u0340', '\u0341', '\u0358', '\u0321', '\u0322', '\u0327', '\u0328', '\u0334', '\u0335', '\u0336', '\u034f', '\u035c', '\u035d', '\u035e', '\u035f', '\u0360', '\u0362', '\u0338', '\u0337'];
const ZALGO_DOWN = ['\u0316', '\u0317', '\u0318', '\u0319', '\u031c', '\u031d', '\u031e', '\u031f', '\u0320', '\u0324', '\u0325', '\u0326', '\u0329', '\u032a', '\u032b', '\u032c', '\u032d', '\u032e', '\u032f', '\u0330', '\u0331', '\u0332', '\u0333', '\u0339', '\u033a', '\u033b', '\u033c', '\u0345', '\u0347', '\u0348', '\u0349', '\u034d', '\u034e', '\u0353', '\u0354', '\u0355', '\u0356', '\u0359', '\u035a'];

export function zalgoText(text, { intensity = 2, up = true, mid = true, down = true, seed = null } = {}) {
  let state = seed === null ? Math.floor(Math.random() * 2147483647) : Number(seed) || 1;
  const rand = () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
  const pick = arr => arr[Math.floor(rand() * arr.length)];
  const level = Math.max(1, Math.min(8, Number(intensity) || 2));

  return Array.from(text || '')
    .map(ch => {
      if (/\s/.test(ch)) return ch;
      let out = ch;
      if (up) {
        const n = Math.max(1, Math.floor(rand() * level) + 1);
        for (let i = 0; i < n; i++) out += pick(ZALGO_UP);
      }
      if (mid) {
        const n = Math.max(1, Math.floor(rand() * Math.max(1, Math.ceil(level / 2))));
        for (let i = 0; i < n; i++) out += pick(ZALGO_MID);
      }
      if (down) {
        const n = Math.max(1, Math.floor(rand() * level) + 1);
        for (let i = 0; i < n; i++) out += pick(ZALGO_DOWN);
      }
      return out;
    })
    .join('');
}

export function generateSlug(text, { separator = '-', lowercase = true, maxLength = 0 } = {}) {
  const sep = separator === '_' ? '_' : '-';
  let slug = (text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[øØ]/g, 'o')
    .replace(/[æÆ]/g, 'ae')
    .replace(/[œŒ]/g, 'oe')
    .replace(/[ß]/g, 'ss')
    .replace(/[łŁ]/g, 'l')
    .replace(/[đĐ]/g, 'd')
    .replace(/['’]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, sep)
    .replace(new RegExp(`^${sep}+|${sep}+$`, 'g'), '');
  if (lowercase) slug = slug.toLowerCase();
  if (maxLength > 0 && slug.length > maxLength) {
    slug = slug.slice(0, maxLength).replace(new RegExp(`${sep}+$`), '');
  }
  return slug;
}

export function smartQuotesToStraight(text, { convertDashes = false, convertEllipsis = false } = {}) {
  let out = (text || '')
    .replace(/[\u2018\u2019\u201A\u201B\u2032\u2035]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F\u2033\u2036\u00AB\u00BB]/g, '"');
  if (convertDashes) {
    out = out.replace(/\u2014/g, '--').replace(/\u2013/g, '-');
  }
  if (convertEllipsis) {
    out = out.replace(/\u2026/g, '...');
  }
  return out;
}

export function areAnagrams(phraseA, phraseB) {
  const a = getSignature(phraseA);
  const b = getSignature(phraseB);
  return {
    isAnagram: a.length > 0 && a === b,
    signatureA: a,
    signatureB: b,
    letterCountA: a.length,
    letterCountB: b.length
  };
}

export function findAnagramGroupsInText(text, minWordLength = 2) {
  const words = extractWords(text)
    .map(w => w.toLowerCase().replace(/[^a-z]/g, ''))
    .filter(w => w.length >= minWordLength);
  const unique = Array.from(new Set(words));
  const groups = new Map();
  for (const w of unique) {
    const sig = getSignature(w);
    if (!groups.has(sig)) groups.set(sig, []);
    groups.get(sig).push(w);
  }
  return Array.from(groups.values())
    .filter(list => list.length > 1)
    .map(list => list.sort())
    .sort((a, b) => b.length - a.length || a[0].localeCompare(b[0]));
}

export function unscrambleWord(word, { includeSubAnagrams = false, maxResults = 60 } = {}) {
  const clean = (word || '').toLowerCase().replace(/[^a-z]/g, '');
  if (!clean) return { exact: [], subAnagrams: [], dictionarySize: getDictionaryWords().length };

  const sigMap = getDictionarySignatureMap();
  const sig = getSignature(clean);
  const exact = (sigMap.get(sig) || []).slice().sort();

  let subAnagrams = [];
  if (includeSubAnagrams) {
    const targetCounts = {};
    for (const ch of clean) targetCounts[ch] = (targetCounts[ch] || 0) + 1;
    for (const dictWord of getDictionaryWords()) {
      if (dictWord.length >= clean.length || dictWord.length < 3) continue;
      const counts = {};
      let ok = true;
      for (const ch of dictWord) {
        counts[ch] = (counts[ch] || 0) + 1;
        if (!targetCounts[ch] || counts[ch] > targetCounts[ch]) {
          ok = false;
          break;
        }
      }
      if (ok) subAnagrams.push(dictWord);
    }
    subAnagrams.sort((a, b) => b.length - a.length || a.localeCompare(b));
    subAnagrams = subAnagrams.slice(0, maxResults);
  }

  return { exact, subAnagrams, dictionarySize: getDictionaryWords().length };
}
