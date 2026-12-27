// Pig Pen — Whitespace, Trimmer, Empty/Duplicate Lines, Sorter, Prefix/Suffix, Line Numbers,
// Find & Replace, Regex Tester, Splitter, Joiner, Column-to-Comma, Diacritics, Emoji Remover

export function removeWhitespace(text, mode = 'all') {
  const input = text || '';
  if (mode === 'spaces-only') return input.replace(/[ \t]+/g, '');
  if (mode === 'tabs-only') return input.replace(/\t+/g, '');
  if (mode === 'newlines-only') return input.replace(/[\r\n]+/g, '');
  return input.replace(/\s+/g, '');
}

export function trimExtraSpaces(text, { preserveParagraphs = true } = {}) {
  const normalized = (text || '').replace(/\r\n?/g, '\n');
  if (!preserveParagraphs) {
    return normalized.replace(/\s+/g, ' ').trim();
  }
  return normalized
    .split('\n')
    .map(line => line.replace(/[ \t]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function removeEmptyLines(text, { trimWhitespaceOnly = true } = {}) {
  const lines = (text || '').replace(/\r\n?/g, '\n').split('\n');
  return lines
    .filter(line => (trimWhitespaceOnly ? line.trim().length > 0 : line.length > 0))
    .join('\n');
}

export function removeDuplicateLines(text, { caseSensitive = true, trimBeforeCompare = false, keepOrder = true } = {}) {
  const lines = (text || '').replace(/\r\n?/g, '\n').split('\n');
  const seen = new Set();
  const kept = [];
  let removedCount = 0;

  for (const line of lines) {
    let key = trimBeforeCompare ? line.trim() : line;
    if (!caseSensitive) key = key.toLowerCase();
    if (seen.has(key)) {
      removedCount++;
    } else {
      seen.add(key);
      kept.push(line);
    }
  }
  if (!keepOrder) kept.sort((a, b) => a.localeCompare(b));
  return { output: kept.join('\n'), keptCount: kept.length, removedCount };
}

export function sortLines(text, mode = 'alpha', { caseInsensitive = true, removeEmpty = false } = {}) {
  let lines = (text || '').replace(/\r\n?/g, '\n').split('\n');
  if (removeEmpty) lines = lines.filter(l => l.trim().length > 0);
  const cmpStr = (a, b) =>
    caseInsensitive
      ? a.localeCompare(b, undefined, { sensitivity: 'base' })
      : a.localeCompare(b);

  const out = [...lines];
  switch (mode) {
    case 'alpha':
      out.sort(cmpStr);
      break;
    case 'reverse-alpha':
      out.sort((a, b) => cmpStr(b, a));
      break;
    case 'length-asc':
      out.sort((a, b) => a.length - b.length || cmpStr(a, b));
      break;
    case 'length-desc':
      out.sort((a, b) => b.length - a.length || cmpStr(a, b));
      break;
    case 'numeric-asc':
      out.sort((a, b) => {
        const na = parseFloat(a.replace(/[^0-9.\-+]/g, ''));
        const nb = parseFloat(b.replace(/[^0-9.\-+]/g, ''));
        const aNan = Number.isNaN(na);
        const bNan = Number.isNaN(nb);
        if (aNan && bNan) return cmpStr(a, b);
        if (aNan) return 1;
        if (bNan) return -1;
        return na - nb || cmpStr(a, b);
      });
      break;
    case 'numeric-desc':
      out.sort((a, b) => {
        const na = parseFloat(a.replace(/[^0-9.\-+]/g, ''));
        const nb = parseFloat(b.replace(/[^0-9.\-+]/g, ''));
        const aNan = Number.isNaN(na);
        const bNan = Number.isNaN(nb);
        if (aNan && bNan) return cmpStr(b, a);
        if (aNan) return 1;
        if (bNan) return -1;
        return nb - na || cmpStr(b, a);
      });
      break;
    case 'shuffle':
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      break;
    default:
      break;
  }
  return out.join('\n');
}

export function addPrefixSuffix(text, { prefix = '', suffix = '', skipEmpty = false } = {}) {
  return (text || '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map(line => (skipEmpty && line.trim() === '' ? line : `${prefix}${line}${suffix}`))
    .join('\n');
}

export function addLineNumbers(text, { startAt = 1, separator = '. ', padZeros = false, skipEmpty = false } = {}) {
  const lines = (text || '').replace(/\r\n?/g, '\n').split('\n');
  const start = Number.isFinite(Number(startAt)) ? Math.floor(Number(startAt)) : 1;
  const totalCount = skipEmpty ? lines.filter(l => l.trim().length > 0).length : lines.length;
  const maxNum = start + Math.max(0, totalCount - 1);
  const width = padZeros ? String(maxNum).length : 0;

  let current = start;
  return lines
    .map(line => {
      if (skipEmpty && line.trim() === '') return line;
      const numStr = padZeros ? String(current).padStart(width, '0') : String(current);
      current++;
      return `${numStr}${separator}${line}`;
    })
    .join('\n');
}

export function findAndReplace(text, find, replace, { useRegex = false, caseSensitive = false, wholeWord = false, replaceAll = true } = {}) {
  const input = text || '';
  if (!find) return { output: input, replacements: 0, error: null };

  try {
    let pattern = useRegex ? find : find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (wholeWord) pattern = `\\b(?:${pattern})\\b`;
    const flags = `${replaceAll ? 'g' : ''}${caseSensitive ? '' : 'i'}m`;
    const rx = new RegExp(pattern, flags);
    let count = 0;
    const output = input.replace(rx, (...args) => {
      count++;
      if (!useRegex) return replace;
      const match = args[0];
      const groups = args.slice(1, args.length - 2);
      return replace
        .replace(/\\n/g, '\n')
        .replace(/\\t/g, '\t')
        .replace(/\$(\$|&|\d+)/g, (_, token) => {
          if (token === '$') return '$';
          if (token === '&') return match;
          const idx = Number(token) - 1;
          return idx >= 0 && idx < groups.length && groups[idx] !== undefined ? groups[idx] : '';
        });
    });
    return { output, replacements: count, error: null };
  } catch (err) {
    return { output: input, replacements: 0, error: err.message };
  }
}

export function testRegex(pattern, flags, text) {
  if (!pattern) {
    return { valid: true, matches: [], error: null };
  }
  try {
    const cleanFlags = Array.from(new Set((flags || '').replace(/[^gimsuyd]/g, ''))).join('');
    const rx = new RegExp(pattern, cleanFlags);
    const input = text || '';
    const matches = [];

    if (cleanFlags.includes('g')) {
      let m;
      let guard = 0;
      while ((m = rx.exec(input)) !== null && guard < 2000) {
        guard++;
        matches.push({
          match: m[0],
          index: m.index,
          end: m.index + m[0].length,
          groups: m.slice(1),
          namedGroups: m.groups ? { ...m.groups } : null
        });
        if (m[0].length === 0) rx.lastIndex++;
      }
    } else {
      const m = rx.exec(input);
      if (m) {
        matches.push({
          match: m[0],
          index: m.index,
          end: m.index + m[0].length,
          groups: m.slice(1),
          namedGroups: m.groups ? { ...m.groups } : null
        });
      }
    }
    return { valid: true, matches, error: null };
  } catch (err) {
    return { valid: false, matches: [], error: err.message };
  }
}

export function splitText(text, { mode = 'delimiter', delimiter = ',', chunkSize = 20, outputJoiner = '\n' } = {}) {
  const input = text || '';
  if (!input) return { parts: [], output: '' };

  let parts = [];
  if (mode === 'chars') {
    const size = Math.max(1, Number(chunkSize) || 20);
    const chars = Array.from(input);
    for (let i = 0; i < chars.length; i += size) {
      parts.push(chars.slice(i, i + size).join(''));
    }
  } else if (mode === 'lines') {
    const size = Math.max(1, Number(chunkSize) || 5);
    const lines = input.replace(/\r\n?/g, '\n').split('\n');
    for (let i = 0; i < lines.length; i += size) {
      parts.push(lines.slice(i, i + size).join('\n'));
    }
  } else {
    const unescaped = (delimiter || ',')
      .replace(/\\n/g, '\n')
      .replace(/\\t/g, '\t');
    parts = unescaped === '' ? Array.from(input) : input.split(unescaped);
  }

  return {
    parts,
    output: parts.join(mode === 'lines' ? '\n---\n' : outputJoiner)
  };
}

export function joinText(text, { separator = ', ', trimLines = true, ignoreEmpty = true, wrapEach = '' } = {}) {
  const unescapedSep = (separator ?? ', ')
    .replace(/\\n/g, '\n')
    .replace(/\\t/g, '\t');
  let lines = (text || '').replace(/\r\n?/g, '\n').split('\n');
  if (trimLines) lines = lines.map(l => l.trim());
  if (ignoreEmpty) lines = lines.filter(l => l.length > 0);
  if (wrapEach) lines = lines.map(l => `${wrapEach}${l}${wrapEach}`);
  return lines.join(unescapedSep);
}

export function columnToComma(text, { delimiter = ', ', quoteStyle = 'none', deduplicate = false } = {}) {
  let items = (text || '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map(l => l.trim())
    .filter(Boolean);

  if (deduplicate) items = Array.from(new Set(items));
  if (quoteStyle === 'single') items = items.map(v => `'${v.replace(/'/g, "\\'")}'`);
  if (quoteStyle === 'double') items = items.map(v => `"${v.replace(/"/g, '\\"')}"`);
  return items.join(delimiter);
}

const SPECIAL_LATIN_MAP = {
  'ß': 'ss', 'ẞ': 'SS', 'æ': 'ae', 'Æ': 'AE', 'œ': 'oe', 'Œ': 'OE',
  'ø': 'o', 'Ø': 'O', 'ł': 'l', 'Ł': 'L', 'đ': 'd', 'Đ': 'D',
  'ð': 'd', 'Ð': 'D', 'þ': 'th', 'Þ': 'TH', 'ı': 'i', 'İ': 'I',
  'ħ': 'h', 'Ħ': 'H', 'ŋ': 'n', 'Ŋ': 'N', 'ŧ': 't', 'Ŧ': 'T'
};

export function removeAccentsDiacritics(text) {
  return (text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[ßẞæÆœŒøØłŁđĐðÐþÞıİħĦŋŊŧŦ]/g, ch => SPECIAL_LATIN_MAP[ch] || ch);
}

// Comprehensive Emoji regex (supports ZWJ sequences, skin tones, flags, keycaps, variation selectors)
export const EMOJI_REGEX = /(?:\p{RI}\p{RI}|[\p{Emoji_Presentation}\p{Extended_Pictographic}](?:\uFE0F|\uFE0E)?(?:\p{Emoji_Modifier})?(?:\u200D[\p{Emoji_Presentation}\p{Extended_Pictographic}](?:\uFE0F|\uFE0E)?(?:\p{Emoji_Modifier})?)*|[#*0-9]\uFE0F?\u20E3)/gu;

export function removeEmojis(text, { collapseSpaces = false } = {}) {
  let out = (text || '').replace(EMOJI_REGEX, '');
  if (collapseSpaces) {
    out = out.replace(/[ \t]{2,}/g, ' ').replace(/ +\n/g, '\n').trim();
  }
  return out;
}
