// Pig Pen — HTML entities, URL, Base64, ASCII/bin/hex/oct, Morse, ROT13/Caesar,
// MD5 (RFC 1321), SHA-1/SHA-256 (Web Crypto + sync fallback), random strings, UUIDs

const HTML_ENTITIES = {
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  '\u00A0': '&nbsp;', '©': '&copy;', '®': '&reg;', '™': '&trade;',
  '€': '&euro;', '£': '&pound;', '¥': '&yen;', '¢': '&cent;',
  '—': '&mdash;', '–': '&ndash;', '…': '&hellip;', '•': '&bull;',
  '°': '&deg;', '±': '&plusmn;', '×': '&times;', '÷': '&divide;'
};

const HTML_DECODE_MAP = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00A0',
  copy: '©', reg: '®', trade: '™', euro: '€', pound: '£', yen: '¥',
  cent: '¢', mdash: '—', ndash: '–', hellip: '…', bull: '•',
  deg: '°', plusmn: '±', times: '×', divide: '÷'
};

export function encodeHtmlEntities(text, { encodeAllNonAscii = false } = {}) {
  return Array.from(text || '')
    .map(ch => {
      if (HTML_ENTITIES[ch]) return HTML_ENTITIES[ch];
      const code = ch.codePointAt(0);
      if (encodeAllNonAscii && code > 127) return `&#${code};`;
      return ch;
    })
    .join('');
}

export function decodeHtmlEntities(text) {
  return (text || '').replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]+);/g, (full, body) => {
    if (body[0] === '#') {
      const hex = body[1] === 'x' || body[1] === 'X';
      const num = parseInt(body.slice(hex ? 2 : 1), hex ? 16 : 10);
      if (!Number.isFinite(num) || num < 0) return full;
      try { return String.fromCodePoint(num); } catch { return full; }
    }
    return HTML_DECODE_MAP[body] ?? HTML_DECODE_MAP[body.toLowerCase()] ?? full;
  });
}

export function encodeUrl(text, { component = true } = {}) {
  try {
    return { output: component ? encodeURIComponent(text || '') : encodeURI(text || ''), error: null };
  } catch (err) {
    return { output: '', error: err.message };
  }
}

export function decodeUrl(text, { component = true } = {}) {
  try {
    const raw = (text || '').replace(/\+/g, ' ');
    return { output: component ? decodeURIComponent(raw) : decodeURI(raw), error: null };
  } catch (err) {
    return { output: '', error: 'That text is not valid percent-encoded URL text.' };
  }
}

function bytesToBase64(bytes) {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function base64ToBytes(b64) {
  const clean = (b64 || '').replace(/\s+/g, '');
  const bin = atob(clean);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function encodeBase64(text) {
  try {
    const bytes = new TextEncoder().encode(text || '');
    return { output: bytesToBase64(bytes), error: null };
  } catch (err) {
    return { output: '', error: err.message };
  }
}

export function decodeBase64(text) {
  try {
    const bytes = base64ToBytes(text || '');
    return { output: new TextDecoder('utf-8', { fatal: false }).decode(bytes), error: null };
  } catch (err) {
    return { output: '', error: 'That does not look like valid Base64 text.' };
  }
}

export function convertAsciiBinaryHexOctal(text, { from = 'text', to = 'hex', separator = ' ' } = {}) {
  const input = text || '';
  let codes = [];
  try {
    if (from === 'text') {
      codes = Array.from(input).map(ch => ch.codePointAt(0));
    } else {
      const tokens = input.trim() ? input.trim().split(/[\s,;]+/).filter(Boolean) : [];
      const radix = from === 'binary' ? 2 : from === 'hex' ? 16 : from === 'octal' ? 8 : 10;
      codes = tokens.map(tok => {
        const n = parseInt(tok.replace(/^0x/i, ''), radix);
        if (!Number.isFinite(n) || n < 0) throw new Error(`Could not read "${tok}" as ${from}.`);
        return n;
      });
    }
  } catch (err) {
    return { output: '', codes: [], error: err.message };
  }

  if (to === 'text') {
    try {
      return { output: codes.map(n => String.fromCodePoint(n)).join(''), codes, error: null };
    } catch {
      return { output: '', codes, error: 'One of those numbers is not a valid character code.' };
    }
  }

  const formatted = codes.map(n => {
    if (to === 'binary') return n.toString(2).padStart(n > 255 ? 16 : 8, '0');
    if (to === 'octal') return n.toString(8);
    if (to === 'decimal') return String(n);
    return n.toString(16).toUpperCase().padStart(2, '0');
  });
  return { output: formatted.join(separator), codes, error: null };
}

const MORSE_MAP = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....',
  I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.',
  Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-',
  Y: '-.--', Z: '--..',
  '0': '-----', '1': '.----', '2': '..---', '3': '...--', '4': '....-',
  '5': '.....', '6': '-....', '7': '--...', '8': '---..', '9': '----.',
  '.': '.-.-.-', ',': '--..--', '?': '..--..', "'": '.----.', '!': '-.-.--',
  '/': '-..-.', '(': '-.--.', ')': '-.--.-', '&': '.-...', ':': '---...',
  ';': '-.-.-.', '=': '-...-', '+': '.-.-.', '-': '-....-', '_': '..--.-',
  '"': '.-..-.', '$': '...-..-', '@': '.--.-.'
};

const MORSE_REVERSE = Object.fromEntries(Object.entries(MORSE_MAP).map(([k, v]) => [v, k]));

export function encodeMorse(text) {
  return (text || '')
    .toUpperCase()
    .split('')
    .map(ch => {
      if (ch === ' ') return '/';
      if (ch === '\n') return '\n';
      return MORSE_MAP[ch] || '';
    })
    .filter((tok, i, arr) => tok !== '' || arr[i] === '')
    .join(' ')
    .replace(/ +/g, ' ')
    .trim();
}

export function decodeMorse(text) {
  return (text || '')
    .trim()
    .split(/\s*\/\s*|\n/)
    .map(word =>
      word
        .trim()
        .split(/\s+/)
        .map(sym => MORSE_REVERSE[sym] || (sym ? '?' : ''))
        .join('')
    )
    .join(' ');
}

export function rot13(text) {
  return caesarCipher(text, 13);
}

export function caesarCipher(text, shift = 13, { decrypt = false } = {}) {
  const s = ((decrypt ? -Number(shift) : Number(shift)) % 26 + 26) % 26;
  return Array.from(text || '')
    .map(ch => {
      const code = ch.charCodeAt(0);
      if (code >= 65 && code <= 90) return String.fromCharCode(((code - 65 + s) % 26) + 65);
      if (code >= 97 && code <= 122) return String.fromCharCode(((code - 97 + s) % 26) + 97);
      return ch;
    })
    .join('');
}

function md5cycle(x, k) {
  let [a, b, c, d] = x;
  const ff = (a, b, c, d, x, s, t) => {
    a = (a + ((b & c) | (~b & d)) + x + t) | 0;
    return (((a << s) | (a >>> (32 - s))) + b) | 0;
  };
  const gg = (a, b, c, d, x, s, t) => {
    a = (a + ((b & d) | (c & ~d)) + x + t) | 0;
    return (((a << s) | (a >>> (32 - s))) + b) | 0;
  };
  const hh = (a, b, c, d, x, s, t) => {
    a = (a + (b ^ c ^ d) + x + t) | 0;
    return (((a << s) | (a >>> (32 - s))) + b) | 0;
  };
  const ii = (a, b, c, d, x, s, t) => {
    a = (a + (c ^ (b | ~d)) + x + t) | 0;
    return (((a << s) | (a >>> (32 - s))) + b) | 0;
  };

  a = ff(a, b, c, d, k[0], 7, -680876936); d = ff(d, a, b, c, k[1], 12, -389564586);
  c = ff(c, d, a, b, k[2], 17, 606105819); b = ff(b, c, d, a, k[3], 22, -1044525330);
  a = ff(a, b, c, d, k[4], 7, -176418897); d = ff(d, a, b, c, k[5], 12, 1200080426);
  c = ff(c, d, a, b, k[6], 17, -1473231341); b = ff(b, c, d, a, k[7], 22, -45705983);
  a = ff(a, b, c, d, k[8], 7, 1770035416); d = ff(d, a, b, c, k[9], 12, -1958414417);
  c = ff(c, d, a, b, k[10], 17, -42063); b = ff(b, c, d, a, k[11], 22, -1990404162);
  a = ff(a, b, c, d, k[12], 7, 1804603682); d = ff(d, a, b, c, k[13], 12, -40341101);
  c = ff(c, d, a, b, k[14], 17, -1502002290); b = ff(b, c, d, a, k[15], 22, 1236535329);

  a = gg(a, b, c, d, k[1], 5, -165796510); d = gg(d, a, b, c, k[6], 9, -1069501632);
  c = gg(c, d, a, b, k[11], 14, 643717713); b = gg(b, c, d, a, k[0], 20, -373897302);
  a = gg(a, b, c, d, k[5], 5, -701558691); d = gg(d, a, b, c, k[10], 9, 38016083);
  c = gg(c, d, a, b, k[15], 14, -660478335); b = gg(b, c, d, a, k[4], 20, -405537848);
  a = gg(a, b, c, d, k[9], 5, 568446438); d = gg(d, a, b, c, k[14], 9, -1019803690);
  c = gg(c, d, a, b, k[3], 14, -187363961); b = gg(b, c, d, a, k[8], 20, 1163531501);
  a = gg(a, b, c, d, k[13], 5, -1444681467); d = gg(d, a, b, c, k[2], 9, -51403784);
  c = gg(c, d, a, b, k[7], 14, 1735328473); b = gg(b, c, d, a, k[12], 20, -1926607734);

  a = hh(a, b, c, d, k[5], 4, -378558); d = hh(d, a, b, c, k[8], 11, -2022574463);
  c = hh(c, d, a, b, k[11], 16, 1839030562); b = hh(b, c, d, a, k[14], 23, -35309556);
  a = hh(a, b, c, d, k[1], 4, -1530992060); d = hh(d, a, b, c, k[4], 11, 1272893353);
  c = hh(c, d, a, b, k[7], 16, -155497632); b = hh(b, c, d, a, k[10], 23, -1094730640);
  a = hh(a, b, c, d, k[13], 4, 681279174); d = hh(d, a, b, c, k[0], 11, -358537222);
  c = hh(c, d, a, b, k[3], 16, -722521979); b = hh(b, c, d, a, k[6], 23, 76029189);
  a = hh(a, b, c, d, k[9], 4, -640364487); d = hh(d, a, b, c, k[12], 11, -421815835);
  c = hh(c, d, a, b, k[15], 16, 530742520); b = hh(b, c, d, a, k[2], 23, -995338651);

  a = ii(a, b, c, d, k[0], 6, -198630844); d = ii(d, a, b, c, k[7], 10, 1126891415);
  c = ii(c, d, a, b, k[14], 15, -1416354905); b = ii(b, c, d, a, k[5], 21, -57434055);
  a = ii(a, b, c, d, k[12], 6, 1700485571); d = ii(d, a, b, c, k[3], 10, -1894986606);
  c = ii(c, d, a, b, k[10], 15, -1051523); b = ii(b, c, d, a, k[1], 21, -2054922799);
  a = ii(a, b, c, d, k[8], 6, 1873313359); d = ii(d, a, b, c, k[15], 10, -30611744);
  c = ii(c, d, a, b, k[6], 15, -1560198380); b = ii(b, c, d, a, k[13], 21, 1309151649);
  a = ii(a, b, c, d, k[4], 6, -145523070); d = ii(d, a, b, c, k[11], 10, -1120210379);
  c = ii(c, d, a, b, k[2], 15, 718787259); b = ii(b, c, d, a, k[9], 21, -343485551);

  x[0] = (x[0] + a) | 0; x[1] = (x[1] + b) | 0; x[2] = (x[2] + c) | 0; x[3] = (x[3] + d) | 0;
}

function md5blk(bytes) {
  const blks = [];
  for (let i = 0; i < 64; i += 4) {
    blks[i >> 2] = bytes[i] + (bytes[i + 1] << 8) + (bytes[i + 2] << 16) + (bytes[i + 3] << 24);
  }
  return blks;
}

function rhex(n) {
  let s = '';
  for (let j = 0; j < 4; j++) s += ((n >> (j * 8 + 4)) & 0x0f).toString(16) + ((n >> (j * 8)) & 0x0f).toString(16);
  return s;
}

export function md5(text) {
  const bytes = new TextEncoder().encode(text || '');
  const n = bytes.length;
  const state = [1732584193, -271733879, -1732584194, 271733878];
  let i;
  for (i = 64; i <= n; i += 64) md5cycle(state, md5blk(bytes.subarray(i - 64, i)));
  const tail = new Uint8Array(64);
  const rest = bytes.subarray(i - 64);
  tail.set(rest);
  tail[rest.length] = 0x80;
  if (rest.length > 55) {
    md5cycle(state, md5blk(tail));
    tail.fill(0);
  }
  const bitLen = n * 8;
  tail[56] = bitLen & 0xff;
  tail[57] = (bitLen >>> 8) & 0xff;
  tail[58] = (bitLen >>> 16) & 0xff;
  tail[59] = (bitLen >>> 24) & 0xff;
  md5cycle(state, md5blk(tail));
  return rhex(state[0]) + rhex(state[1]) + rhex(state[2]) + rhex(state[3]);
}

function rotr(n, x) { return (x >>> n) | (x << (32 - n)); }

export function sha1Sync(text) {
  const bytes = new TextEncoder().encode(text || '');
  const bitLen = bytes.length * 8;
  const withPad = new Uint8Array(((bytes.length + 9 + 63) >> 6) << 6);
  withPad.set(bytes);
  withPad[bytes.length] = 0x80;
  const view = new DataView(withPad.buffer);
  view.setUint32(withPad.length - 4, bitLen >>> 0);
  view.setUint32(withPad.length - 8, Math.floor(bitLen / 0x100000000));

  let h0 = 0x67452301, h1 = 0xEFCDAB89, h2 = 0x98BADCFE, h3 = 0x10325476, h4 = 0xC3D2E1F0;
  const w = new Uint32Array(80);
  for (let i = 0; i < withPad.length; i += 64) {
    for (let t = 0; t < 16; t++) w[t] = view.getUint32(i + t * 4);
    for (let t = 16; t < 80; t++) w[t] = ((w[t - 3] ^ w[t - 8] ^ w[t - 14] ^ w[t - 16]) << 1) | ((w[t - 3] ^ w[t - 8] ^ w[t - 14] ^ w[t - 16]) >>> 31);
    let a = h0, b = h1, c = h2, d = h3, e = h4;
    for (let t = 0; t < 80; t++) {
      let f, k;
      if (t < 20) { f = (b & c) | (~b & d); k = 0x5A827999; }
      else if (t < 40) { f = b ^ c ^ d; k = 0x6ED9EBA1; }
      else if (t < 60) { f = (b & c) | (b & d) | (c & d); k = 0x8F1BBCDC; }
      else { f = b ^ c ^ d; k = 0xCA62C1D6; }
      const temp = (((a << 5) | (a >>> 27)) + f + e + k + w[t]) | 0;
      e = d; d = c; c = ((b << 30) | (b >>> 2)) | 0; b = a; a = temp;
    }
    h0 = (h0 + a) | 0; h1 = (h1 + b) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0; h4 = (h4 + e) | 0;
  }
  return [h0, h1, h2, h3, h4].map(n => (n >>> 0).toString(16).padStart(8, '0')).join('');
}

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
]);

export function sha256Sync(text) {
  const bytes = new TextEncoder().encode(text || '');
  const bitLen = bytes.length * 8;
  const withPad = new Uint8Array(((bytes.length + 9 + 63) >> 6) << 6);
  withPad.set(bytes);
  withPad[bytes.length] = 0x80;
  const view = new DataView(withPad.buffer);
  view.setUint32(withPad.length - 4, bitLen >>> 0);
  view.setUint32(withPad.length - 8, Math.floor(bitLen / 0x100000000));

  let h = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
  ]);
  const w = new Uint32Array(64);
  for (let i = 0; i < withPad.length; i += 64) {
    for (let t = 0; t < 16; t++) w[t] = view.getUint32(i + t * 4);
    for (let t = 16; t < 64; t++) {
      const s0 = rotr(7, w[t - 15]) ^ rotr(18, w[t - 15]) ^ (w[t - 15] >>> 3);
      const s1 = rotr(17, w[t - 2]) ^ rotr(19, w[t - 2]) ^ (w[t - 2] >>> 10);
      w[t] = (w[t - 16] + s0 + w[t - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let t = 0; t < 64; t++) {
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (hh + S1 + ch + SHA256_K[t] + w[t]) >>> 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      hh = g; g = f; f = e; e = (d + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }
    h = new Uint32Array([
      (h[0] + a) >>> 0, (h[1] + b) >>> 0, (h[2] + c) >>> 0, (h[3] + d) >>> 0,
      (h[4] + e) >>> 0, (h[5] + f) >>> 0, (h[6] + g) >>> 0, (h[7] + hh) >>> 0
    ]);
  }
  return Array.from(h).map(n => n.toString(16).padStart(8, '0')).join('');
}

async function digestWebCrypto(algo, text) {
  if (typeof crypto === 'undefined' || !crypto.subtle || typeof crypto.subtle.digest !== 'function') {
    return null;
  }
  try {
    const buf = await crypto.subtle.digest(algo, new TextEncoder().encode(text || ''));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  } catch {
    return null;
  }
}

export async function hashText(text, algorithm = 'SHA-256') {
  const algo = String(algorithm || 'SHA-256').toUpperCase().replace('_', '-');
  if (algo === 'MD5') return { algorithm: 'MD5', hex: md5(text), source: 'pure-js' };
  if (algo === 'SHA-1' || algo === 'SHA1') {
    const web = await digestWebCrypto('SHA-1', text);
    return { algorithm: 'SHA-1', hex: web || sha1Sync(text), source: web ? 'web-crypto' : 'pure-js-fallback' };
  }
  const web = await digestWebCrypto('SHA-256', text);
  return { algorithm: 'SHA-256', hex: web || sha256Sync(text), source: web ? 'web-crypto' : 'pure-js-fallback' };
}

export async function hashAll(text) {
  const [md5r, sha1r, sha256r] = await Promise.all([
    hashText(text, 'MD5'),
    hashText(text, 'SHA-1'),
    hashText(text, 'SHA-256')
  ]);
  return { md5: md5r, sha1: sha1r, sha256: sha256r };
}

function getRandomBytes(n) {
  const bytes = new Uint8Array(n);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
    return bytes;
  }
  for (let i = 0; i < n; i++) bytes[i] = Math.floor(Math.random() * 256);
  return bytes;
}

export function generateRandomString({
  length = 16,
  lowercase = true,
  uppercase = true,
  digits = true,
  symbols = true,
  excludeAmbiguous = false,
  customAlphabet = ''
} = {}) {
  let alphabet = customAlphabet || '';
  if (!alphabet) {
    if (lowercase) alphabet += 'abcdefghijklmnopqrstuvwxyz';
    if (uppercase) alphabet += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    if (digits) alphabet += '0123456789';
    if (symbols) alphabet += '!@#$%^&*()-_=+[]{};:,.?';
  }
  if (excludeAmbiguous) alphabet = alphabet.replace(/[O0Il1]/g, '');
  if (!alphabet) alphabet = 'abcdefghijklmnopqrstuvwxyz';
  const len = Math.max(1, Math.min(4096, Number(length) || 16));
  const bytes = getRandomBytes(len * 2);
  let out = '';
  let i = 0;
  while (out.length < len && i < bytes.length) {
    const idx = bytes[i++] % alphabet.length;
    // rejection sampling-ish: skip high bias by using extra bytes when needed
    if (bytes[i - 1] >= 256 - (256 % alphabet.length) && i < bytes.length) continue;
    out += alphabet[idx];
  }
  while (out.length < len) out += alphabet[getRandomBytes(1)[0] % alphabet.length];
  return out;
}

export function generateUuidV4() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const b = getRandomBytes(16);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const hex = Array.from(b).map(x => x.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function generateUuidBatch(count = 5, { uppercase = false, hyphens = true } = {}) {
  const n = Math.max(1, Math.min(1000, Number(count) || 5));
  return Array.from({ length: n }, () => {
    let id = generateUuidV4();
    if (!hyphens) id = id.replace(/-/g, '');
    return uppercase ? id.toUpperCase() : id;
  });
}

export function morseToAudioPlan(morse, { unitMs = 80 } = {}) {
  const plan = [];
  for (const ch of morse || '') {
    if (ch === '.') plan.push({ on: true, ms: unitMs });
    else if (ch === '-') plan.push({ on: true, ms: unitMs * 3 });
    else if (ch === ' ') plan.push({ on: false, ms: unitMs * 3 });
    else if (ch === '/') plan.push({ on: false, ms: unitMs * 7 });
    else if (ch === '\n') plan.push({ on: false, ms: unitMs * 7 });
    if (ch === '.' || ch === '-') plan.push({ on: false, ms: unitMs });
  }
  return plan;
}
