// Pig Pen — Extractors (Emoji, Email, URL, Phone, IPv4/IPv6, Number)

import { EMOJI_REGEX } from './lines.js';

function finalizeExtracted(items, { unique = true, sort = false } = {}) {
  let list = unique ? Array.from(new Set(items)) : [...items];
  if (sort) list.sort((a, b) => a.localeCompare(b));
  return { count: list.length, totalFound: items.length, items: list };
}

export function extractEmojis(text, opts = {}) {
  const matches = (text || '').match(EMOJI_REGEX) || [];
  const counts = new Map();
  for (const e of matches) counts.set(e, (counts.get(e) || 0) + 1);
  const res = finalizeExtracted(matches, opts);
  return {
    ...res,
    frequency: Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([emoji, count]) => ({ emoji, count }))
  };
}

export function extractEmails(text, opts = {}) {
  const rx = /\b[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}\b/g;
  const matches = ((text || '').match(rx) || []).map(e => (opts.lowercase ? e.toLowerCase() : e));
  return finalizeExtracted(matches, opts);
}

export function extractUrls(text, opts = {}) {
  const rx = /\b(?:https?:\/\/|www\.)[^\s<>"'`)\]}]+/gi;
  const raw = (text || '').match(rx) || [];
  const cleaned = raw.map(u => u.replace(/[.,;:!?]+$/, ''));
  return finalizeExtracted(cleaned, opts);
}

export function extractPhoneNumbers(text, opts = {}) {
  const rx = /(?<!\w)(?:\+?\d{1,3}[\s.\-]?)?(?:\(\d{2,4}\)|\d{2,4})[\s.\-]?\d{3,4}[\s.\-]?\d{3,4}(?:\s*(?:x|ext\.?)\s*\d{1,5})?(?!\w)/gi;
  const raw = (text || '').match(rx) || [];
  const filtered = raw
    .map(p => p.trim())
    .filter(p => {
      const digits = p.replace(/\D/g, '');
      // Avoid matching dates like 2026-12-27 or IPv4 addresses
      if (/^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}$/.test(p)) return false;
      if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(p)) return false;
      return digits.length >= 7 && digits.length <= 15;
    });
  return finalizeExtracted(filtered, opts);
}

function isValidIPv4(ip) {
  const parts = ip.split('.');
  if (parts.length !== 4) return false;
  return parts.every(p => /^\d{1,3}$/.test(p) && Number(p) >= 0 && Number(p) <= 255);
}

function isValidIPv6(ip) {
  if (!ip.includes(':')) return false;
  if ((ip.match(/::/g) || []).length > 1) return false;
  const stripped = ip.replace(/%.+$/, '');
  const halves = stripped.split('::');
  if (halves.length === 1) {
    const groups = halves[0].split(':');
    return groups.length === 8 && groups.every(g => /^[0-9a-fA-F]{1,4}$/.test(g));
  }
  const left = halves[0] ? halves[0].split(':') : [];
  const right = halves[1] ? halves[1].split(':') : [];
  const all = [...left, ...right];
  return all.length < 8 && all.every(g => /^[0-9a-fA-F]{1,4}$/.test(g));
}

export function extractIpAddresses(text, { version = 'both', unique = true, sort = false } = {}) {
  const input = text || '';
  const v4Raw = (input.match(/(?<![\d.])(?:\d{1,3}\.){3}\d{1,3}(?![\d.])/g) || []).filter(isValidIPv4);
  const v6Raw = (input.match(/(?<![0-9a-fA-F:])(?:[0-9a-fA-F]{0,4}:){2,7}[0-9a-fA-F]{0,4}(?![0-9a-fA-F:])/g) || [])
    .filter(s => s.length >= 2 && isValidIPv6(s));

  let combined = [];
  if (version === 'ipv4') combined = v4Raw;
  else if (version === 'ipv6') combined = v6Raw;
  else combined = [...v4Raw, ...v6Raw];

  const res = finalizeExtracted(combined, { unique, sort });
  return {
    ...res,
    ipv4Count: (unique ? new Set(v4Raw).size : v4Raw.length),
    ipv6Count: (unique ? new Set(v6Raw).size : v6Raw.length)
  };
}

export function extractNumbers(text, { includeDecimals = true, includeNegative = true, unique = false, sort = false } = {}) {
  const sign = includeNegative ? '[+-]?' : '';
  const pattern = includeDecimals
    ? new RegExp(`(?<![\\w.])${sign}\\d+(?:,\\d{3})*(?:\\.\\d+)?(?![\\w.])`, 'g')
    : new RegExp(`(?<![\\w.])${sign}\\d+(?![\\w.])`, 'g');
  const raw = (text || '').match(pattern) || [];
  let list = unique ? Array.from(new Set(raw)) : [...raw];
  const numericValues = list.map(n => Number(n.replace(/,/g, ''))).filter(n => !Number.isNaN(n));
  if (sort) {
    list.sort((a, b) => Number(a.replace(/,/g, '')) - Number(b.replace(/,/g, '')));
  }
  const sum = numericValues.reduce((a, b) => a + b, 0);
  const min = numericValues.length ? Math.min(...numericValues) : 0;
  const max = numericValues.length ? Math.max(...numericValues) : 0;
  const avg = numericValues.length ? Number((sum / numericValues.length).toFixed(4)) : 0;

  return {
    count: list.length,
    totalFound: raw.length,
    items: list,
    stats: { sum: Number(sum.toFixed(4)), min, max, avg }
  };
}
