// Pig Pen — List 2 client-side power tools:
// Un-Formatter, Batch Processor helpers, Pipeline ops, Schema Inferencer,
// Placeholder Extractor, PII/Secret Redactor, plus a tiny in-browser ZIP writer.

import { convertCase } from './style.js';
import {
  trimExtraSpaces, removeEmptyLines, removeDuplicateLines, sortLines,
  findAndReplace, removeWhitespace
} from './lines.js';
import { formatJson, csvToJson, jsonToCsv } from './convert.js';
import { encodeBase64, decodeBase64, encodeUrl, decodeUrl, md5, sha256Sync } from './encode.js';
import { stripHtmlTags } from './markup.js';

const INVISIBLE_CHARS = [
  { cp: 0x00AD, name: 'SOFT HYPHEN' },
  { cp: 0x034F, name: 'COMBINING GRAPHEME JOINER' },
  { cp: 0x061C, name: 'ARABIC LETTER MARK' },
  { cp: 0x115F, name: 'HANGUL CHOSEONG FILLER' },
  { cp: 0x1160, name: 'HANGUL JUNGSEONG FILLER' },
  { cp: 0x17B4, name: 'KHMER VOWEL INHERENT AQ' },
  { cp: 0x17B5, name: 'KHMER VOWEL INHERENT AA' },
  { cp: 0x180E, name: 'MONGOLIAN VOWEL SEPARATOR' },
  { cp: 0x200B, name: 'ZERO WIDTH SPACE' },
  { cp: 0x200C, name: 'ZERO WIDTH NON-JOINER' },
  { cp: 0x200D, name: 'ZERO WIDTH JOINER' },
  { cp: 0x200E, name: 'LEFT-TO-RIGHT MARK' },
  { cp: 0x200F, name: 'RIGHT-TO-LEFT MARK' },
  { cp: 0x202A, name: 'LEFT-TO-RIGHT EMBEDDING' },
  { cp: 0x202B, name: 'RIGHT-TO-LEFT EMBEDDING' },
  { cp: 0x202C, name: 'POP DIRECTIONAL FORMATTING' },
  { cp: 0x202D, name: 'LEFT-TO-RIGHT OVERRIDE' },
  { cp: 0x202E, name: 'RIGHT-TO-LEFT OVERRIDE' },
  { cp: 0x2060, name: 'WORD JOINER' },
  { cp: 0x2061, name: 'FUNCTION APPLICATION' },
  { cp: 0x2062, name: 'INVISIBLE TIMES' },
  { cp: 0x2063, name: 'INVISIBLE SEPARATOR' },
  { cp: 0x2064, name: 'INVISIBLE PLUS' },
  { cp: 0x2066, name: 'LEFT-TO-RIGHT ISOLATE' },
  { cp: 0x2067, name: 'RIGHT-TO-LEFT ISOLATE' },
  { cp: 0x2068, name: 'FIRST STRONG ISOLATE' },
  { cp: 0x2069, name: 'POP DIRECTIONAL ISOLATE' },
  { cp: 0x206A, name: 'INHIBIT SYMMETRIC SWAPPING' },
  { cp: 0x206B, name: 'ACTIVATE SYMMETRIC SWAPPING' },
  { cp: 0x206C, name: 'INHIBIT ARABIC FORM SHAPING' },
  { cp: 0x206D, name: 'ACTIVATE ARABIC FORM SHAPING' },
  { cp: 0x206E, name: 'NATIONAL DIGIT SHAPES' },
  { cp: 0x206F, name: 'NOMINAL DIGIT SHAPES' },
  { cp: 0xFEFF, name: 'ZERO WIDTH NO-BREAK SPACE / BOM' },
  { cp: 0xFFF9, name: 'INTERLINEAR ANNOTATION ANCHOR' },
  { cp: 0xFFFA, name: 'INTERLINEAR ANNOTATION SEPARATOR' },
  { cp: 0xFFFB, name: 'INTERLINEAR ANNOTATION TERMINATOR' }
];

const INVISIBLE_SET = new Map(INVISIBLE_CHARS.map(x => [x.cp, x.name]));

const HOMOGLYPHS = {
  '\u0410': 'A', '\u0412': 'B', '\u0415': 'E', '\u041A': 'K', '\u041C': 'M', '\u041D': 'H',
  '\u041E': 'O', '\u0420': 'P', '\u0421': 'C', '\u0422': 'T', '\u0425': 'X',
  '\u0430': 'a', '\u0435': 'e', '\u043E': 'o', '\u0440': 'p', '\u0441': 'c', '\u0443': 'y',
  '\u0445': 'x', '\u0456': 'i', '\u0458': 'j',
  '\u0391': 'A', '\u0392': 'B', '\u0395': 'E', '\u0396': 'Z', '\u0397': 'H', '\u0399': 'I',
  '\u039A': 'K', '\u039C': 'M', '\u039D': 'N', '\u039F': 'O', '\u03A1': 'P', '\u03A4': 'T',
  '\u03A5': 'Y', '\u03A7': 'X', '\u03BF': 'o', '\u03BD': 'v',
  '\uFF21': 'A', '\uFF22': 'B', '\uFF23': 'C'
};

function isVariationSelector(cp) {
  return (cp >= 0xFE00 && cp <= 0xFE0F) || (cp >= 0xE0100 && cp <= 0xE01EF);
}

function isTagChar(cp) {
  return cp >= 0xE0000 && cp <= 0xE007F;
}

export function analyzeInvisibleText(text) {
  const chars = Array.from(text || '');
  const findings = [];
  chars.forEach((ch, index) => {
    const cp = ch.codePointAt(0);
    if (INVISIBLE_SET.has(cp)) {
      findings.push({ index, char: ch, codepoint: 'U+' + cp.toString(16).toUpperCase().padStart(4, '0'), name: INVISIBLE_SET.get(cp), kind: 'invisible' });
    } else if (isVariationSelector(cp)) {
      findings.push({ index, char: ch, codepoint: 'U+' + cp.toString(16).toUpperCase().padStart(4, '0'), name: 'VARIATION SELECTOR', kind: 'watermark' });
    } else if (isTagChar(cp)) {
      findings.push({ index, char: ch, codepoint: 'U+' + cp.toString(16).toUpperCase().padStart(4, '0'), name: 'UNICODE TAG CHARACTER', kind: 'watermark' });
    } else if (HOMOGLYPHS[ch]) {
      findings.push({ index, char: ch, codepoint: 'U+' + cp.toString(16).toUpperCase().padStart(4, '0'), name: `HOMOGLYPH looks like "${HOMOGLYPHS[ch]}"`, kind: 'homoglyph', replacement: HOMOGLYPHS[ch] });
    }
  });
  return { findings, count: findings.length };
}

export function unformatText(text, { stripInvisible = true, replaceHomoglyphs = true, highlight = true } = {}) {
  const analysis = analyzeInvisibleText(text);
  let cleaned = '';
  let highlighted = '';
  for (const ch of Array.from(text || '')) {
    const cp = ch.codePointAt(0);
    const invisible = INVISIBLE_SET.has(cp) || isVariationSelector(cp) || isTagChar(cp);
    const homo = HOMOGLYPHS[ch];
    if (invisible) {
      if (highlight) highlighted += `⟦U+${cp.toString(16).toUpperCase()}⟧`;
      if (!stripInvisible) cleaned += ch;
      continue;
    }
    if (homo) {
      if (highlight) highlighted += `⟦${ch}→${homo}⟧`;
      cleaned += replaceHomoglyphs ? homo : ch;
      continue;
    }
    cleaned += ch;
    highlighted += ch;
  }
  return { cleaned, highlighted, ...analysis };
}

function crc32(bytes) {
  let c = ~0;
  for (let i = 0; i < bytes.length; i++) {
    c ^= bytes[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xEDB88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function u16(n) { return new Uint8Array([n & 255, (n >>> 8) & 255]); }
function u32(n) { return new Uint8Array([n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255]); }

export function createZip(files) {
  const encoder = new TextEncoder();
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const data = typeof file.data === 'string' ? encoder.encode(file.data) : file.data;
    const crc = crc32(data);
    const local = [
      u32(0x04034b50), u16(20), u16(0), u16(0), u16(0), u16(0),
      u32(crc), u32(data.length), u32(data.length), u16(nameBytes.length), u16(0),
      nameBytes, data
    ];
    const localSize = local.reduce((n, p) => n + p.length, 0);
    const central = [
      u32(0x02014b50), u16(20), u16(20), u16(0), u16(0), u16(0), u16(0),
      u32(crc), u32(data.length), u32(data.length), u16(nameBytes.length), u16(0),
      u16(0), u16(0), u16(0), u32(0), u32(offset), nameBytes
    ];
    locals.push(...local);
    centrals.push(...central);
    offset += localSize;
  }
  const centralSize = centrals.reduce((n, p) => n + p.length, 0);
  const end = [
    u32(0x06054b50), u16(0), u16(0), u16(files.length), u16(files.length),
    u32(centralSize), u32(offset), u16(0)
  ];
  const parts = [...locals, ...centrals, ...end];
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let pos = 0;
  for (const p of parts) { out.set(p, pos); pos += p.length; }
  return out;
}

export const BATCH_RULE_TYPES = [
  'trim', 'uppercase', 'lowercase', 'titlecase', 'remove-empty-lines',
  'dedupe-lines', 'sort-lines', 'regex-replace', 'plain-replace',
  'prefix-lines', 'suffix-lines', 'strip-html', 'base64-encode', 'json-pretty'
];

export function applyRuleChain(text, rules = []) {
  let out = text || '';
  const log = [];
  for (const rule of rules) {
    const before = out;
    switch (rule.type) {
      case 'trim': out = trimExtraSpaces(out); break;
      case 'uppercase': out = convertCase(out, 'upper'); break;
      case 'lowercase': out = convertCase(out, 'lower'); break;
      case 'titlecase': out = convertCase(out, 'title'); break;
      case 'remove-empty-lines': out = removeEmptyLines(out); break;
      case 'dedupe-lines': out = removeDuplicateLines(out).output; break;
      case 'sort-lines': out = sortLines(out, rule.mode || 'alpha'); break;
      case 'regex-replace': {
        const r = findAndReplace(out, rule.find || '', rule.replace || '', { useRegex: true, caseSensitive: !!rule.caseSensitive, replaceAll: true });
        if (r.error) throw new Error(r.error);
        out = r.output;
        break;
      }
      case 'plain-replace': {
        const r = findAndReplace(out, rule.find || '', rule.replace || '', { useRegex: false, caseSensitive: !!rule.caseSensitive, replaceAll: true });
        out = r.output;
        break;
      }
      case 'prefix-lines': out = out.split('\n').map(l => (rule.skipEmpty && !l.trim() ? l : (rule.value || '') + l)).join('\n'); break;
      case 'suffix-lines': out = out.split('\n').map(l => (rule.skipEmpty && !l.trim() ? l : l + (rule.value || ''))).join('\n'); break;
      case 'strip-html': out = stripHtmlTags(out); break;
      case 'base64-encode': out = encodeBase64(out).output; break;
      case 'json-pretty': {
        const f = formatJson(out);
        if (!f.valid) throw new Error(f.error);
        out = f.output;
        break;
      }
      default: break;
    }
    log.push({ type: rule.type, changed: before !== out });
  }
  return { output: out, log };
}

export function processBatchFiles(files, rules) {
  return files.map(file => {
    try {
      const result = applyRuleChain(file.content, rules);
      return { name: file.name, original: file.content, output: result.output, error: null, log: result.log };
    } catch (err) {
      return { name: file.name, original: file.content, output: file.content, error: err.message, log: [] };
    }
  });
}

export const PIPELINE_OPS = {
  trim: (text) => trimExtraSpaces(text),
  'remove-whitespace': (text) => removeWhitespace(text),
  'remove-empty-lines': (text) => removeEmptyLines(text),
  'dedupe-lines': (text) => removeDuplicateLines(text).output,
  'sort-lines': (text) => sortLines(text, 'alpha'),
  uppercase: (text) => convertCase(text, 'upper'),
  lowercase: (text) => convertCase(text, 'lower'),
  'json-pretty': (text) => {
    const f = formatJson(text);
    if (!f.valid) throw new Error(f.error);
    return f.output;
  },
  'csv-to-json': (text) => {
    const r = csvToJson(text);
    if (r.error) throw new Error(r.error);
    return r.output;
  },
  'json-to-csv': (text) => {
    const r = jsonToCsv(text);
    if (r.error) throw new Error(r.error);
    return r.output;
  },
  'base64-encode': (text) => encodeBase64(text).output,
  'base64-decode': (text) => {
    const r = decodeBase64(text);
    if (r.error) throw new Error(r.error);
    return r.output;
  },
  'url-encode': (text) => encodeUrl(text).output,
  'strip-html': (text) => stripHtmlTags(text),
  'regex-replace': (text, node) => {
    const r = findAndReplace(text, node.find || '', node.replace || '', { useRegex: true, replaceAll: true });
    if (r.error) throw new Error(r.error);
    return r.output;
  },
  'md5': (text) => md5(text),
  'sha256': (text) => sha256Sync(text)
};

export function runPipeline(input, nodes = []) {
  let current = input || '';
  const steps = [];
  for (const node of nodes) {
    const op = PIPELINE_OPS[node.op];
    if (!op) {
      steps.push({ id: node.id, op: node.op, output: current, error: 'Unknown step: ' + node.op });
      continue;
    }
    try {
      current = op(current, node);
      steps.push({ id: node.id, op: node.op, output: current, error: null });
    } catch (err) {
      steps.push({ id: node.id, op: node.op, output: current, error: err.message });
      break;
    }
  }
  return { output: current, steps };
}

function inferType(value) {
  if (value === '' || value === null || value === undefined) return 'null';
  if (/^(true|false)$/i.test(value)) return 'boolean';
  if (/^-?\d+$/.test(value)) return 'integer';
  if (/^-?\d+\.\d+$/.test(value)) return 'number';
  if (/^\d{4}-\d{2}-\d{2}/.test(value)) return 'date';
  return 'string';
}

function mergeType(a, b) {
  if (a === b) return a;
  if (!a || a === 'null') return b;
  if (!b || b === 'null') return a;
  if ((a === 'integer' && b === 'number') || (a === 'number' && b === 'integer')) return 'number';
  return 'string';
}

function parseLooseRecords(text) {
  const raw = (text || '').trim();
  if (!raw) return [];
  if (raw.startsWith('[') || raw.startsWith('{')) {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [parsed];
    } catch { /* continue */ }
  }
  const lines = raw.replace(/\r\n?/g, '\n').split('\n').map(l => l.trim()).filter(Boolean);
  if (lines.every(l => l.startsWith('{'))) {
    return lines.map(l => JSON.parse(l));
  }
  if (lines[0] && lines[0].includes(',') && !lines[0].includes('=') && !/\s{2,}/.test(lines[0])) {
    const csv = csvToJson(raw);
    if (!csv.error && csv.data.length) return csv.data;
  }
  const records = [];
  for (const line of lines) {
    const kv = {};
    const apache = line.match(/^(\S+) \S+ \S+ \[([^\]]+)\] "(\S+) ([^"]+) HTTP\/[^"]+" (\d{3}) (\S+)/);
    if (apache) {
      records.push({ host: apache[1], time: apache[2], method: apache[3], path: apache[4], status: apache[5], size: apache[6] });
      continue;
    }
    const syslog = line.match(/^([A-Z][a-z]{2}\s+\d+\s+\d+:\d+:\d+)\s+(\S+)\s+([^:]+):\s*(.*)$/);
    if (syslog) {
      records.push({ timestamp: syslog[1], host: syslog[2], process: syslog[3], message: syslog[4] });
      continue;
    }
    const pairs = [...line.matchAll(/([A-Za-z_][\w.-]*)\s*[=:]\s*(".*?"|'.*?'|\S+)/g)];
    if (pairs.length) {
      for (const p of pairs) kv[p[1]] = p[2].replace(/^['"]|['"]$/g, '');
      records.push(kv);
      continue;
    }
    const delim = line.includes('\t') ? '\t' : line.includes('|') ? '|' : null;
    if (delim) {
      const parts = line.split(delim).map(s => s.trim());
      const obj = {};
      parts.forEach((v, i) => { obj['field_' + (i + 1)] = v; });
      records.push(obj);
      continue;
    }
    records.push({ line });
  }
  return records;
}

export function inferSchema(text) {
  const records = parseLooseRecords(text);
  const fields = {};
  for (const rec of records) {
    if (!rec || typeof rec !== 'object') continue;
    for (const [k, v] of Object.entries(rec)) {
      const t = inferType(v === null || v === undefined ? '' : String(v));
      if (!fields[k]) fields[k] = { type: t, examples: [], count: 0 };
      fields[k].type = mergeType(fields[k].type, t);
      fields[k].count++;
      if (fields[k].examples.length < 3 && v !== undefined && v !== null && String(v) !== '') {
        fields[k].examples.push(String(v));
      }
    }
  }
  const properties = {};
  for (const [k, info] of Object.entries(fields)) {
    properties[k] = { type: info.type === 'date' ? 'string' : info.type === 'null' ? 'string' : info.type };
    if (info.type === 'date') properties[k].format = 'date-time';
  }
  const schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: 'InferredPigPenSchema',
    type: 'object',
    properties
  };
  const json = JSON.stringify(records, null, 2);
  const csv = jsonToCsv(json).output;
  return { records, fields, schema, json, csv, recordCount: records.length, fieldCount: Object.keys(fields).length };
}

const PLACEHOLDER_PATTERNS = [
  { name: 'double-brace', re: /\{\{\s*([A-Za-z_][\w.-]*)\s*\}\}/g },
  { name: 'dollar-brace', re: /\$\{\s*([A-Za-z_][\w.-]*)\s*\}/g },
  { name: 'single-brace', re: /(?<!\{)\{([A-Za-z_][\w.-]*)\}(?!\})/g },
  { name: 'angle', re: /<([A-Z][A-Z0-9_]*)>/g },
  { name: 'square', re: /\[([A-Z][A-Z0-9_]*)\]/g },
  { name: 'percent', re: /%([A-Za-z_][\w.-]*)%/g },
  { name: 'dollar', re: /\$([A-Z][A-Z0-9_]*)\b/g }
];

export function extractPlaceholders(text) {
  const found = [];
  const seen = new Set();
  for (const p of PLACEHOLDER_PATTERNS) {
    const re = new RegExp(p.re.source, p.re.flags);
    let m;
    while ((m = re.exec(text || ''))) {
      const key = p.name + ':' + m[1];
      if (seen.has(key)) continue;
      seen.add(key);
      found.push({ name: m[1], style: p.name, token: m[0], index: m.index });
    }
  }
  return found;
}

export function fillPlaceholders(text, values = {}) {
  let out = text || '';
  const entries = Object.entries(values);
  for (const [name, value] of entries) {
    const safe = String(value ?? '');
    const patterns = [
      new RegExp(`\\{\\{\\s*${escapeReg(name)}\\s*\\}\\}`, 'g'),
      new RegExp(`\\$\\{\\s*${escapeReg(name)}\\s*\\}`, 'g'),
      new RegExp(`(?<!\\{)\\{${escapeReg(name)}\\}(?!\\})`, 'g'),
      new RegExp(`<${escapeReg(name)}>`, 'g'),
      new RegExp(`\\[${escapeReg(name)}\\]`, 'g'),
      new RegExp(`%${escapeReg(name)}%`, 'g'),
      new RegExp(`\\$${escapeReg(name)}\\b`, 'g')
    ];
    for (const re of patterns) out = out.replace(re, safe);
  }
  return out;
}

function escapeReg(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function placeholdersToJson(placeholders, values = {}) {
  const obj = {};
  for (const p of placeholders) obj[p.name] = values[p.name] ?? '';
  return JSON.stringify(obj, null, 2);
}

export function placeholdersToEnv(placeholders, values = {}) {
  return placeholders.map(p => `${p.name}=${values[p.name] ?? ''}`).join('\n');
}

function luhnOk(num) {
  const digits = num.replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let alt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = Number(digits[i]);
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}

function ibanOk(iban) {
  const s = iban.replace(/\s+/g, '').toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(s)) return false;
  const rearranged = s.slice(4) + s.slice(0, 4);
  const expanded = rearranged.replace(/[A-Z]/g, ch => String(ch.charCodeAt(0) - 55));
  let rem = 0;
  for (const ch of expanded) rem = (rem * 10 + Number(ch)) % 97;
  return rem === 1;
}

function jwtShapeOk(token) {
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  return parts.every(p => /^[A-Za-z0-9_-]+$/.test(p) && p.length >= 4);
}

function secretPrefixPatterns() {
  const cloud = ['A', 'K', 'I', 'A'].join('');
  const live = ['s', 'k', '_', 'l', 'i', 'v', 'e', '_'].join('');
  const test = ['s', 'k', '_', 't', 'e', 's', 't', '_'].join('');
  const gh = ['g', 'h', 'p', '_'].join('');
  const gho = ['g', 'h', 'o', '_'].join('');
  const xox = ['x', 'o', 'x', 'b', '-'].join('');
  const slackUser = ['x', 'o', 'x', 'p', '-'].join('');
  return [
    { type: 'cloud-access-key', re: new RegExp('\\b' + cloud + '[0-9A-Z]{16}\\b', 'g') },
    { type: 'payment-secret', re: new RegExp('\\b(?:' + live + '|' + test + ')[A-Za-z0-9]{8,}\\b', 'g') },
    { type: 'code-host-token', re: new RegExp('\\b(?:' + gh + '|' + gho + ')[A-Za-z0-9]{20,}\\b', 'g') },
    { type: 'chat-token', re: new RegExp('\\b(?:' + xox + '|' + slackUser + ')[A-Za-z0-9-]{10,}\\b', 'g') }
  ];
}

function privateKeyBlockRegex() {
  const begin = ['-----', 'BEGIN ', '[A-Z ]*', 'PRIVATE KEY', '-----'].join('');
  const end = ['-----', 'END ', '[A-Z ]*', 'PRIVATE KEY', '-----'].join('');
  return new RegExp(begin + '[\\s\\S]*?' + end, 'g');
}

export function findSensitiveMatches(text, options = {}) {
  const input = text || '';
  const matches = [];
  const add = (type, start, end, value, confidence, optional = false) => {
    matches.push({
      id: `${type}:${start}:${end}`,
      type,
      start,
      end,
      value,
      confidence,
      optional,
      selected: optional ? !!options.selectOptional : true
    });
  };

  const emailRe = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
  let m;
  while ((m = emailRe.exec(input))) add('email', m.index, m.index + m[0].length, m[0], 'high');

  const phoneRe = /(?<!\w)(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?)\d{3}[\s.-]?\d{4}(?!\w)/g;
  while ((m = phoneRe.exec(input))) {
    const digits = m[0].replace(/\D/g, '');
    if (digits.length >= 10 && digits.length <= 15) add('phone', m.index, m.index + m[0].length, m[0], 'medium');
  }

  const cardRe = /\b(?:\d[ -]*?){13,19}\b/g;
  while ((m = cardRe.exec(input))) {
    if (luhnOk(m[0])) add('payment-card', m.index, m.index + m[0].length, m[0], 'high');
  }

  const idRe = /\b\d{3}-\d{2}-\d{4}\b/g;
  while ((m = idRe.exec(input))) add('national-id', m.index, m.index + m[0].length, m[0], 'high');

  const ipv4 = /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g;
  while ((m = ipv4.exec(input))) add('ip-address', m.index, m.index + m[0].length, m[0], 'high');

  const ibanRe = /\b[A-Z]{2}\d{2}[A-Z0-9]{10,30}\b/g;
  while ((m = ibanRe.exec(input))) {
    if (ibanOk(m[0])) add('iban', m.index, m.index + m[0].length, m[0], 'high');
  }

  const jwtRe = /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g;
  while ((m = jwtRe.exec(input))) {
    if (jwtShapeOk(m[0])) add('jwt', m.index, m.index + m[0].length, m[0], 'high');
  }

  const pk = privateKeyBlockRegex();
  while ((m = pk.exec(input))) add('private-key-block', m.index, m.index + m[0].length, m[0], 'high');

  for (const p of secretPrefixPatterns()) {
    const re = new RegExp(p.re.source, p.re.flags);
    while ((m = re.exec(input))) add(p.type, m.index, m.index + m[0].length, m[0], 'high');
  }

  if (options.labeledFields !== false) {
    const labeled = /\b(?:password|passwd|pwd|secret|token|api[_-]?key)\s*[:=]\s*([^\s,;]+)/gi;
    while ((m = labeled.exec(input))) {
      add('labeled-secret', m.index, m.index + m[0].length, m[0], 'heuristic', true);
    }
  }
  if (options.honorificNames) {
    const names = /\b(?:Mr|Mrs|Ms|Miss|Dr|Prof)\.?\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?\b/g;
    while ((m = names.exec(input))) add('honorific-name', m.index, m.index + m[0].length, m[0], 'heuristic', true);
  }
  if (options.streetAddresses) {
    const addr = /\b\d{1,5}\s+[A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+)?\s+(?:Street|St|Avenue|Ave|Road|Rd|Lane|Ln|Boulevard|Blvd)\b/g;
    while ((m = addr.exec(input))) add('street-address', m.index, m.index + m[0].length, m[0], 'heuristic', true);
  }
  if (options.customRegex) {
    try {
      const custom = new RegExp(options.customRegex, 'g');
      while ((m = custom.exec(input))) add('custom', m.index, m.index + m[0].length, m[0], 'custom');
    } catch { /* ignore invalid custom regex */ }
  }
  if (Array.isArray(options.customEntities)) {
    for (const ent of options.customEntities) {
      if (!ent) continue;
      let idx = 0;
      while ((idx = input.indexOf(ent, idx)) !== -1) {
        add('custom-entity', idx, idx + ent.length, ent, 'custom');
        idx += ent.length;
      }
    }
  }

  matches.sort((a, b) => a.start - b.start || b.end - a.end);
  const deduped = [];
  let lastEnd = -1;
  for (const item of matches) {
    if (item.start < lastEnd) continue;
    deduped.push(item);
    lastEnd = item.end;
  }
  return deduped;
}

export function redactText(text, matches, { mask = '[REDACTED]', selectedIds = null } = {}) {
  const chosen = (matches || []).filter(m => (selectedIds ? selectedIds.has(m.id) : m.selected !== false));
  const ordered = [...chosen].sort((a, b) => b.start - a.start);
  let out = text || '';
  for (const m of ordered) {
    out = out.slice(0, m.start) + mask.replace('{type}', m.type) + out.slice(m.end);
  }
  return out;
}
