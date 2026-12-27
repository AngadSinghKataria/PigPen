import * as stats from './core/stats.js';
import * as style from './core/style.js';
import * as lines from './core/lines.js';
import * as extract from './core/extract.js';
import * as encode from './core/encode.js';
import * as convert from './core/convert.js';
import * as markup from './core/markup.js';
import * as generate from './core/generate.js';
import * as diff from './core/diff.js';
import * as power from './core/power.js';
import { barChart, hBarChart, donutChart, stackedBar, gaugeChart, sparkline, renderChartPanel } from './charts.js';

const $ = (id) => document.getElementById(id);
const inputEl = $('input');
const inputB = $('input-b');
const inputC = $('input-c');
const outputEl = $('output');
const feedback = $('live-feedback');
const statsEl = $('stats');
const extraEl = $('extra');
const chartsEl = $('charts');
const slug = document.body.dataset.tool;

function opt(name, fallback = '') {
  const el = document.querySelector(`[name="${name}"]`);
  if (!el) return fallback;
  if (el.type === 'checkbox') return el.checked;
  return el.value;
}

function flashButton(id) {
  const btn = $(id);
  if (!btn) return;
  btn.classList.remove('ink-confirm');
  void btn.offsetWidth;
  btn.classList.add('ink-confirm');
}

function setFeedback(msg) {
  if (!feedback) return;
  feedback.textContent = msg;
  feedback.classList.remove('status-pulse');
  void feedback.offsetWidth;
  feedback.classList.add('status-pulse');
}

function setStats(pairs) {
  if (!statsEl) return;
  statsEl.replaceChildren();
  pairs.forEach(([k, v], i) => {
    const tile = document.createElement('div');
    tile.className = i === 0 ? 'stat stat-primary' : 'stat';
    const label = document.createElement('span');
    label.textContent = String(k);
    const value = document.createElement('strong');
    value.className = 'stat-pop';
    value.textContent = String(v);
    tile.append(label, value);
    statsEl.append(tile);
  });
}

function updatePaneBadges() {
  const text = inputEl ? inputEl.value : '';
  const lines = text ? text.replace(/\r\n?/g, '\n').split('\n').length : 0;
  const inBadge = $('input-badge');
  const outBadge = $('output-badge');
  if (inBadge) inBadge.textContent = `${text.length} chars · ${lines} lines`;
  if (outBadge) outBadge.textContent = `${(outputEl?.value || '').length} chars`;
  const inTicker = $('input-ticker');
  const outTicker = $('output-ticker');
  if (inTicker) inTicker.textContent = `Archival sheet · ${text.length} chars · ${lines} lines`;
  if (outTicker) outTicker.textContent = `Ink proof · ${(outputEl?.value || '').length} chars`;
}

function topCounts(map, n = 5) {
  return Array.from(map.entries()).sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0]))).slice(0, n);
}

function wordLengthBuckets(words) {
  const buckets = [
    { label: '1–2', value: 0 },
    { label: '3–4', value: 0 },
    { label: '5–6', value: 0 },
    { label: '7–8', value: 0 },
    { label: '9+', value: 0 }
  ];
  for (const w of words) {
    const n = w.length;
    if (n <= 2) buckets[0].value++;
    else if (n <= 4) buckets[1].value++;
    else if (n <= 6) buckets[2].value++;
    else if (n <= 8) buckets[3].value++;
    else buckets[4].value++;
  }
  return buckets;
}

function median(nums) {
  if (!nums.length) return 0;
  const s = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function buildCharts(text, textB, textC) {
  const charts = [];
  try {
    if (slug === 'word-counter') {
      const words = stats.extractWords(text);
      const freq = new Map();
      words.forEach(w => freq.set(w.toLowerCase(), (freq.get(w.toLowerCase()) || 0) + 1));
      const unique = [...freq.values()].filter(n => n === 1).length;
      const repeated = [...freq.values()].filter(n => n > 1).length;
      charts.push(barChart('Word length', wordLengthBuckets(words), { caption: 'How long the words are, in letters.' }));
      charts.push(donutChart('Unique vs repeated', [
        { label: 'Unique', value: unique },
        { label: 'Repeated', value: repeated }
      ], { caption: 'Words that appear once, versus words that come back.', center: String(words.length) }));
      charts.push(hBarChart('Top words', topCounts(freq).map(([label, value]) => ({ label, value })), { caption: 'The five most common words.' }));
    } else if (slug === 'character-counter') {
      const chars = Array.from(text || '');
      const letters = chars.filter(c => /\p{L}/u.test(c)).length;
      const spaces = chars.filter(c => /\s/.test(c)).length;
      const digits = chars.filter(c => /\p{N}/u.test(c)).length;
      const punct = chars.filter(c => /\p{P}/u.test(c)).length;
      const other = Math.max(0, chars.length - letters - spaces - digits - punct);
      const parts = [
        { label: 'Letters', value: letters },
        { label: 'Spaces', value: spaces },
        { label: 'Digits', value: digits },
        { label: 'Punctuation', value: punct },
        { label: 'Other', value: other }
      ];
      charts.push(stackedBar('Character mix', parts, { caption: 'What the text is made of.' }));
      charts.push(donutChart('Composition', parts, { center: String(chars.length) }));
      const freq = new Map();
      chars.filter(c => !/\s/.test(c)).forEach(c => freq.set(c, (freq.get(c) || 0) + 1));
      charts.push(hBarChart('Top characters', topCounts(freq, 8).map(([label, value]) => ({ label, value }))));
    } else if (slug === 'sentence-counter') {
      const r = stats.countSentences(text);
      charts.push(barChart('Sentence rhythm', r.list.map((s, i) => ({ label: String(i + 1), value: stats.extractWords(s).length })), { caption: 'Words in each sentence, in order.' }));
    } else if (slug === 'paragraph-counter') {
      const r = stats.countParagraphs(text);
      charts.push(hBarChart('Paragraph size', r.list.map((p, i) => ({ label: `P${i + 1}`, value: stats.extractWords(p).length })), { caption: 'Words in each paragraph.' }));
    } else if (slug === 'line-counter') {
      const lines = (text || '').replace(/\r\n?/g, '\n').split('\n');
      const filled = lines.filter(l => l.trim()).length;
      const blank = lines.length - filled;
      charts.push(stackedBar('Filled vs blank lines', [
        { label: 'Filled', value: filled },
        { label: 'Blank', value: text ? blank : 0 }
      ]));
      const buckets = [
        { label: '1–20', value: 0 },
        { label: '21–40', value: 0 },
        { label: '41–80', value: 0 },
        { label: '81+', value: 0 }
      ];
      lines.filter(l => l.length).forEach(l => {
        if (l.length <= 20) buckets[0].value++;
        else if (l.length <= 40) buckets[1].value++;
        else if (l.length <= 80) buckets[2].value++;
        else buckets[3].value++;
      });
      charts.push(barChart('Line length', buckets, { caption: 'How long the lines are, in characters.' }));
    } else if (slug === 'reading-time' || slug === 'speaking-time') {
      const reading = slug === 'reading-time';
      const r = reading ? stats.estimateReadingTime(text, opt('wpm', 225)) : stats.estimateSpeakingTime(text, opt('wpm', 135));
      const slow = reading ? 150 : 110;
      const avg = reading ? 225 : 135;
      const fast = reading ? 300 : 165;
      const words = r.words;
      charts.push(gaugeChart(reading ? 'Reading pace' : 'Speaking pace', r.wpm, { min: 50, max: reading ? 400 : 220, caption: `${r.formatted} at the chosen pace.`, suffix: ' wpm' }));
      charts.push(barChart('Slow / average / fast', [
        { label: 'Slow', value: words ? Math.round((words / slow) * 60) : 0 },
        { label: 'Average', value: words ? Math.round((words / avg) * 60) : 0 },
        { label: 'Fast', value: words ? Math.round((words / fast) * 60) : 0 }
      ], { caption: 'Seconds needed at each pace.', unit: 's' }));
    } else if (slug === 'keyword-density') {
      const r = stats.analyzeKeywordDensity(text, { ngram: Number(opt('ngram', 1)), excludeStopWords: opt('stopwords', true) });
      charts.push(hBarChart('Keyword rank', r.entries.slice(0, 10).map(e => ({ label: e.term, value: e.count, display: `${e.count} · ${e.density}%` })), { caption: 'Top terms with counts and density.' }));
    } else if (slug === 'word-frequency') {
      const r = stats.countWordFrequency(text, { ignoreStopWords: opt('stopwords', false), sortBy: opt('sort', 'count') });
      charts.push(hBarChart('Word frequency', r.entries.slice(0, 10).map(e => ({ label: e.word, value: e.count, display: `${e.count} · ${e.percent}%` }))));
    } else if (slug === 'syllable-counter') {
      const r = stats.countSyllablesInText(text);
      const buckets = [
        { label: '1', value: 0 },
        { label: '2', value: 0 },
        { label: '3', value: 0 },
        { label: '4+', value: 0 }
      ];
      r.breakdown.forEach(b => {
        if (b.syllables <= 1) buckets[0].value++;
        else if (b.syllables === 2) buckets[1].value++;
        else if (b.syllables === 3) buckets[2].value++;
        else buckets[3].value++;
      });
      charts.push(barChart('Syllable complexity', buckets, { caption: 'How many beats each word has.' }));
    } else if (slug === 'readability-score') {
      const r = stats.calculateReadability(text);
      charts.push(gaugeChart('Flesch Reading Ease', Math.max(0, Math.min(100, r.fleschReadingEase)), { caption: r.label, suffix: '' }));
      charts.push(barChart('Grade comparison', [
        { label: 'Kincaid', value: r.fleschKincaidGrade },
        { label: 'Fog', value: r.gunningFog }
      ], { caption: 'Higher grades mean harder reading.' }));
    } else if (slug === 'number-extractor') {
      const r = extract.extractNumbers(text);
      const nums = r.items.map(n => Number(String(n).replace(/,/g, ''))).filter(n => Number.isFinite(n));
      charts.push(barChart('Number range', [
        { label: 'Min', value: nums.length ? Math.min(...nums) : 0 },
        { label: 'Median', value: median(nums) },
        { label: 'Mean', value: r.stats.avg },
        { label: 'Max', value: nums.length ? Math.max(...nums) : 0 }
      ]));
      charts.push(sparkline('Extracted numbers', nums, { caption: 'Values in the order they appear.' }));
    } else if (slug === 'emoji-extractor') {
      const r = extract.extractEmojis(text);
      charts.push(hBarChart('Top emoji', (r.frequency || []).slice(0, 8).map(e => ({ label: e.emoji, value: e.count }))));
    } else if (slug === 'diff-checker') {
      const r = diff.diffTexts(text, textB, opt('mode', 'line'));
      charts.push(stackedBar('Change breakdown', [
        { label: 'Unchanged', value: r.unchanged },
        { label: 'Added', value: r.added },
        { label: 'Removed', value: r.removed },
        { label: 'Moved', value: 0 }
      ]));
    } else if (slug === 'three-way-diff') {
      if (!textC) {
        const r = diff.diffWithMoves(text, textB);
        const added = r.rows.filter(row => row.type === 'insert').length;
        const removed = r.rows.filter(row => row.type === 'delete').length;
        const moved = r.rows.filter(row => row.type === 'move').length;
        const unchanged = r.rows.filter(row => row.type === 'equal').length;
        charts.push(stackedBar('Change breakdown', [
          { label: 'Unchanged', value: unchanged },
          { label: 'Added', value: added },
          { label: 'Removed', value: removed },
          { label: 'Moved', value: moved }
        ]));
      } else {
        const r = diff.threeWayDiff(text, textB, textC);
        const same = r.hunks.filter(h => h.status === 'same').length;
        const moved = r.leftMoves.length + r.rightMoves.length;
        const changed = r.hunks.length - same;
        charts.push(stackedBar('Change breakdown', [
          { label: 'Unchanged', value: same },
          { label: 'Added', value: 0 },
          { label: 'Removed', value: 0 },
          { label: 'Moved', value: moved },
          { label: 'Changed', value: changed }
        ]));
      }
    }
  } catch {
    charts.length = 0;
  }
  renderChartPanel(chartsEl, charts);
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const PIPE_OPS = new Set(['trim', 'dedupe-lines', 'sort-lines', 'uppercase', 'lowercase', 'json-pretty', 'csv-to-json', 'base64-encode', 'strip-html', 'regex-replace']);

function readPipeline() {
  try {
    const parsed = JSON.parse(localStorage.getItem('pigpen-pipeline') || '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(n => n && PIPE_OPS.has(n.op))
      .map((n, i) => ({ id: String(n.id || i), op: n.op }));
  } catch {
    return [];
  }
}

function download(filename, content, type = 'text/plain') {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    setFeedback('Copied to the clipboard.');
  } catch {
    setFeedback('Copy did not work in this browser. Select the result and copy it yourself.');
  }
}

function listText(items) {
  return (items || []).join('\n');
}

async function run() {
  const text = inputEl ? inputEl.value : '';
  const textB = inputB ? inputB.value : '';
  const textC = inputC ? inputC.value : '';
  let output = '';
  let note = 'Updated just now.';
  let pairs = [];

  try {
    switch (slug) {
      case 'case-converter':
        output = style.convertCase(text, opt('mode', 'upper'));
        break;
      case 'word-counter': {
        const r = stats.countWords(text);
        pairs = [['Words', r.words], ['Unique', r.uniqueWords], ['Avg length', r.avgWordLength], ['Longest', r.longestWord || '—']];
        output = `Words: ${r.words}\nUnique words: ${r.uniqueWords}\nAverage word length: ${r.avgWordLength}\nLongest word: ${r.longestWord}`;
        break;
      }
      case 'character-counter': {
        const r = stats.countCharacters(text);
        pairs = [['Characters', r.total], ['No spaces', r.withoutSpaces], ['Letters', r.letters], ['UTF-8 bytes', r.utf8Bytes]];
        output = JSON.stringify(r, null, 2);
        break;
      }
      case 'sentence-counter': {
        const r = stats.countSentences(text);
        pairs = [['Sentences', r.sentences], ['Avg words', r.avgWordsPerSentence]];
        output = r.list.join('\n');
        break;
      }
      case 'paragraph-counter': {
        const r = stats.countParagraphs(text);
        pairs = [['Paragraphs', r.paragraphs], ['Non-empty lines', r.nonEmptyLines]];
        output = r.list.join('\n\n');
        break;
      }
      case 'line-counter': {
        const r = stats.countLines(text);
        pairs = [['Lines', r.totalLines], ['Non-empty', r.nonEmptyLines], ['Empty', r.emptyLines], ['Longest', r.longestLineChars]];
        output = JSON.stringify(r, null, 2);
        break;
      }
      case 'reading-time': {
        const r = stats.estimateReadingTime(text, opt('wpm', 225));
        pairs = [['Words', r.words], ['Time', r.formatted]];
        output = `Average: ${r.average}\nSlow: ${r.slow}\nFast: ${r.fast}`;
        break;
      }
      case 'speaking-time': {
        const r = stats.estimateSpeakingTime(text, opt('wpm', 135));
        pairs = [['Words', r.words], ['Time', r.formatted]];
        output = `Average: ${r.average}\nSlow: ${r.slow}\nFast: ${r.fast}`;
        break;
      }
      case 'keyword-density': {
        const r = stats.analyzeKeywordDensity(text, { ngram: Number(opt('ngram', 1)), excludeStopWords: opt('stopwords', true) });
        output = r.entries.map(e => `${e.term}\t${e.count}\t${e.density}%`).join('\n');
        pairs = [['Words', r.totalWords], ['Shown', r.entries.length]];
        break;
      }
      case 'text-reverser':
        output = style.reverseText(text, opt('mode', 'chars'));
        break;
      case 'mirror-text':
        output = style.mirrorText(text, true);
        break;
      case 'upside-down-text':
        output = style.upsideDownText(text, true);
        break;
      case 'strikethrough-text':
        output = style.strikethroughText(text, opt('mode', 'single'));
        break;
      case 'bold-italic-unicode': {
        const all = style.boldItalicUnicode(text, 'all');
        output = Object.entries(all).map(([k, v]) => `${k}: ${v}`).join('\n');
        break;
      }
      case 'zalgo-text':
        output = style.zalgoText(text, { intensity: Number(opt('intensity', 2)), seed: 7 });
        break;
      case 'whitespace-remover':
        output = lines.removeWhitespace(text, opt('mode', 'all'));
        break;
      case 'extra-space-trimmer':
        output = lines.trimExtraSpaces(text, { preserveParagraphs: opt('paragraphs', true) });
        break;
      case 'empty-line-remover':
        output = lines.removeEmptyLines(text);
        break;
      case 'duplicate-line-remover': {
        const r = lines.removeDuplicateLines(text, { caseSensitive: opt('caseSensitive', true), trimBeforeCompare: opt('trim', false) });
        output = r.output;
        pairs = [['Kept', r.keptCount], ['Removed', r.removedCount]];
        break;
      }
      case 'line-sorter':
        output = lines.sortLines(text, opt('mode', 'alpha'), { caseInsensitive: opt('ignoreCase', true), removeEmpty: opt('removeEmpty', false) });
        break;
      case 'prefix-suffix':
        output = lines.addPrefixSuffix(text, { prefix: opt('prefix', ''), suffix: opt('suffix', ''), skipEmpty: opt('skipEmpty', false) });
        break;
      case 'add-line-numbers':
        output = lines.addLineNumbers(text, { startAt: Number(opt('start', 1)), padZeros: opt('pad', false), skipEmpty: opt('skipEmpty', false) });
        break;
      case 'find-and-replace': {
        const r = lines.findAndReplace(text, opt('find', ''), opt('replace', ''), { useRegex: opt('regex', false), caseSensitive: opt('caseSensitive', false), wholeWord: opt('whole', false) });
        if (r.error) throw new Error(r.error);
        output = r.output;
        pairs = [['Replacements', r.replacements]];
        break;
      }
      case 'regex-tester': {
        const r = lines.testRegex(opt('pattern', ''), opt('flags', 'g'), text);
        if (!r.valid) throw new Error(r.error);
        output = r.matches.map((m, i) => `#${i + 1} @${m.index}: ${m.match}${m.groups.length ? ' | groups: ' + m.groups.join(', ') : ''}`).join('\n');
        pairs = [['Matches', r.matches.length]];
        break;
      }
      case 'text-splitter': {
        const r = lines.splitText(text, { mode: opt('mode', 'delimiter'), delimiter: opt('delimiter', ','), chunkSize: Number(opt('chunk', 20)) });
        output = r.output;
        pairs = [['Parts', r.parts.length]];
        break;
      }
      case 'text-joiner':
        output = lines.joinText(text, { separator: opt('separator', ', '), wrapEach: opt('wrap', '') });
        break;
      case 'column-to-comma':
        output = lines.columnToComma(text, { delimiter: opt('delimiter', ', '), quoteStyle: opt('quotes', 'none'), deduplicate: opt('dedupe', false) });
        break;
      case 'csv-to-json': {
        const r = convert.csvToJson(text, { delimiter: opt('delimiter', ','), header: opt('header', true) });
        if (r.error) throw new Error(r.error);
        output = r.output;
        break;
      }
      case 'json-to-csv': {
        const r = convert.jsonToCsv(text);
        if (r.error) throw new Error(r.error);
        output = r.output;
        break;
      }
      case 'xml-to-json': {
        const r = convert.xmlToJson(text);
        if (r.error) throw new Error(r.error);
        output = r.output;
        break;
      }
      case 'html-entities':
        output = opt('mode', 'encode') === 'decode' ? encode.decodeHtmlEntities(text) : encode.encodeHtmlEntities(text, { encodeAllNonAscii: opt('nonascii', false) });
        break;
      case 'url-encoder': {
        const r = opt('mode', 'encode') === 'decode' ? encode.decodeUrl(text) : encode.encodeUrl(text);
        if (r.error) throw new Error(r.error);
        output = r.output;
        break;
      }
      case 'base64': {
        const r = opt('mode', 'encode') === 'decode' ? encode.decodeBase64(text) : encode.encodeBase64(text);
        if (r.error) throw new Error(r.error);
        output = r.output;
        break;
      }
      case 'ascii-converter': {
        const r = encode.convertAsciiBinaryHexOctal(text, { from: opt('from', 'text'), to: opt('to', 'hex') });
        if (r.error) throw new Error(r.error);
        output = r.output;
        break;
      }
      case 'morse-code':
        output = opt('mode', 'encode') === 'decode' ? encode.decodeMorse(text) : encode.encodeMorse(text);
        break;
      case 'rot13-caesar':
        output = encode.caesarCipher(text, Number(opt('shift', 13)), { decrypt: opt('decrypt', false) });
        break;
      case 'hash-generator': {
        const all = await encode.hashAll(text);
        output = `MD5: ${all.md5.hex}\nSHA-1: ${all.sha1.hex} (${all.sha1.source})\nSHA-256: ${all.sha256.hex} (${all.sha256.source})`;
        break;
      }
      case 'lorem-ipsum':
        output = generate.generateLoremIpsum({ paragraphs: Number(opt('paragraphs', 3)), barnMode: opt('barn', false), seed: 11 });
        break;
      case 'password-generator':
        output = Array.from({ length: Number(opt('count', 5)) }, () => encode.generateRandomString({ length: Number(opt('length', 16)), symbols: opt('symbols', true) })).join('\n');
        break;
      case 'uuid-generator':
        output = encode.generateUuidBatch(Number(opt('count', 5)), { uppercase: opt('upper', false), hyphens: opt('hyphens', true) }).join('\n');
        break;
      case 'diff-checker': {
        const r = diff.diffTexts(text, textB, opt('mode', 'line'));
        output = r.rows.map(row => `${row.type.padEnd(7)} | ${row.left} || ${row.right}`).join('\n');
        note = r.summary;
        if (extraEl) {
          extraEl.innerHTML = r.rows.map(row => `<div class="diff-row"><div class="${row.type === 'delete' ? 'del' : ''}">${escapeHtml(row.left)}</div><div class="${row.type === 'insert' ? 'ins' : ''}">${escapeHtml(row.right)}</div></div>`).join('');
        }
        break;
      }
      case 'slug-generator':
        output = style.generateSlug(text, { separator: opt('separator', '-'), maxLength: Number(opt('max', 0)) });
        break;
      case 'html-tag-stripper':
        output = markup.stripHtmlTags(text);
        break;
      case 'markdown-to-html': {
        const r = markup.markdownToHtml(text);
        output = r.html;
        if (extraEl) extraEl.innerHTML = `<iframe class="preview-frame" title="Safe HTML preview" sandbox="" srcdoc="${escapeHtml(r.safeHtml)}"></iframe>`;
        break;
      }
      case 'html-to-markdown':
        output = markup.htmlToMarkdown(text);
        break;
      case 'json-formatter': {
        const r = opt('mode', 'pretty') === 'minify' ? convert.minifyJson(text) : convert.formatJson(text, { indent: Number(opt('indent', 2)), sortKeys: opt('sort', false) });
        if (!r.valid && r.error) throw new Error(r.error);
        output = r.output;
        note = 'JSON looks valid.';
        break;
      }
      case 'sql-formatter':
        output = opt('mode', 'pretty') === 'minify' ? convert.minifySql(text).output : convert.formatSql(text).output;
        break;
      case 'xml-formatter': {
        const r = opt('mode', 'pretty') === 'minify' ? convert.minifyXml(text) : convert.formatXml(text);
        if (!r.valid) throw new Error(r.error);
        output = r.output;
        break;
      }
      case 'css-js-minifier': {
        const lang = opt('lang', 'css');
        const mode = opt('mode', 'minify');
        if (lang === 'js') output = mode === 'beautify' ? convert.beautifyJs(text) : convert.minifyJs(text);
        else output = mode === 'beautify' ? convert.beautifyCss(text) : convert.minifyCss(text);
        break;
      }
      case 'smart-quotes':
        output = style.smartQuotesToStraight(text, { convertDashes: opt('dashes', false), convertEllipsis: opt('ellipsis', false) });
        break;
      case 'accent-remover':
        output = lines.removeAccentsDiacritics(text);
        break;
      case 'emoji-remover':
        output = lines.removeEmojis(text, { collapseSpaces: opt('collapse', true) });
        break;
      case 'emoji-extractor': {
        const r = extract.extractEmojis(text);
        output = r.items.join(' ');
        pairs = [['Unique emoji', r.count], ['Total found', r.totalFound]];
        break;
      }
      case 'email-extractor':
        output = listText(extract.extractEmails(text, { unique: true }).items);
        break;
      case 'url-extractor':
        output = listText(extract.extractUrls(text, { unique: true }).items);
        break;
      case 'phone-extractor':
        output = listText(extract.extractPhoneNumbers(text, { unique: true }).items);
        break;
      case 'ip-extractor': {
        const r = extract.extractIpAddresses(text, { version: opt('version', 'both') });
        output = listText(r.items);
        pairs = [['IPv4', r.ipv4Count], ['IPv6', r.ipv6Count]];
        break;
      }
      case 'number-extractor': {
        const r = extract.extractNumbers(text);
        output = listText(r.items);
        pairs = [['Count', r.count], ['Sum', r.stats.sum], ['Avg', r.stats.avg]];
        break;
      }
      case 'word-frequency': {
        const r = stats.countWordFrequency(text, { ignoreStopWords: opt('stopwords', false), sortBy: opt('sort', 'count') });
        output = r.entries.map(e => `${e.word}\t${e.count}\t${e.percent}%`).join('\n');
        break;
      }
      case 'anagram-solver': {
        const mode = opt('mode', 'unscramble');
        if (mode === 'check') {
          const r = style.areAnagrams(text, textB);
          output = r.isAnagram ? 'Yes, those phrases are anagrams.' : 'No, those phrases are not anagrams.';
        } else if (mode === 'groups') {
          output = style.findAnagramGroupsInText(text).map(g => g.join(', ')).join('\n') || 'No anagram groups found.';
        } else {
          const r = style.unscrambleWord(text, { includeSubAnagrams: opt('subs', false) });
          output = `Exact: ${r.exact.join(', ') || 'none'}\nShorter: ${r.subAnagrams.join(', ') || 'none'}\nDictionary words: ${r.dictionarySize}`;
        }
        break;
      }
      case 'palindrome-checker': {
        const r = stats.checkPalindrome(text);
        output = `${r.isPalindrome ? 'Yes, this is a palindrome.' : 'No, this is not a palindrome.'}\nNormalized: ${r.normalized}\nWord palindromes: ${r.wordPalindromes.join(', ') || 'none'}`;
        break;
      }
      case 'syllable-counter': {
        const r = stats.countSyllablesInText(text);
        output = r.breakdown.map(b => `${b.word}: ${b.syllables}`).join('\n');
        pairs = [['Syllables', r.totalSyllables], ['Words', r.totalWords]];
        break;
      }
      case 'readability-score': {
        const r = stats.calculateReadability(text);
        output = `Flesch Reading Ease: ${r.fleschReadingEase}\nFlesch-Kincaid Grade: ${r.fleschKincaidGrade}\nGunning Fog: ${r.gunningFog}\n${r.label}`;
        pairs = [['Ease', r.fleschReadingEase], ['Grade', r.fleschKincaidGrade], ['Fog', r.gunningFog]];
        break;
      }
      case 'text-to-speech':
        output = text;
        note = window.speechSynthesis ? 'Press Speak to hear the text.' : 'This browser cannot speak text aloud.';
        break;
      case 'speech-to-text':
        output = text;
        note = (window.SpeechRecognition || window.webkitSpeechRecognition) ? 'Press Listen, then speak.' : 'This browser does not support speech dictation.';
        break;
      case 'unformatter': {
        const r = power.unformatText(text);
        output = r.cleaned;
        if (extraEl) extraEl.innerHTML = `<pre>${escapeHtml(r.highlighted)}</pre><p>${escapeHtml(String(r.count))} hidden or look-alike marks found.</p>`;
        pairs = [['Findings', r.count]];
        break;
      }
      case 'schema-inferencer': {
        const r = power.inferSchema(text);
        output = JSON.stringify(r.schema, null, 2);
        if (extraEl) extraEl.innerHTML = `<h3>JSON</h3><pre>${escapeHtml(r.json)}</pre><h3>CSV</h3><pre>${escapeHtml(r.csv)}</pre>`;
        pairs = [['Records', r.recordCount], ['Fields', r.fieldCount]];
        break;
      }
      case 'placeholder-extractor': {
        const found = power.extractPlaceholders(text);
        const values = {};
        found.forEach(p => { values[p.name] = document.querySelector(`[data-ph="${p.name}"]`)?.value || ''; });
        output = power.fillPlaceholders(text, values);
        if (extraEl && !extraEl.dataset.built) {
          extraEl.innerHTML = found.map(p => `<label>${escapeHtml(p.token)} <input data-ph="${escapeHtml(p.name)}" type="text"></label>`).join('') +
            `<pre>${escapeHtml(power.placeholdersToJson(found))}</pre>`;
          extraEl.dataset.built = '1';
          extraEl.querySelectorAll('input').forEach(inp => inp.addEventListener('input', run));
        }
        pairs = [['Placeholders', found.length]];
        break;
      }
      case 'three-way-diff': {
        const two = !textC;
        if (two) {
          const r = diff.diffWithMoves(text, textB);
          output = r.rows.map(row => `${row.type}: ${row.note || ''} ${row.left} => ${row.right}`).join('\n');
          note = `${r.movedCount} moved paragraph(s) detected.`;
        } else {
          const r = diff.threeWayDiff(text, textB, textC);
          output = r.hunks.map(h => `#${h.index + 1} ${h.status}\nBASE: ${h.base}\nLEFT: ${h.left}\nRIGHT: ${h.right}`).join('\n\n');
          note = `${r.conflicts} conflict(s).`;
          window.__pigHunks = r.hunks;
        }
        break;
      }
      case 'pii-redactor': {
        const matches = power.findSensitiveMatches(text, {
          honorificNames: opt('names', false),
          streetAddresses: opt('address', false),
          customRegex: opt('custom', ''),
          selectOptional: false
        });
        window.__pigMatches = matches;
        if (extraEl) {
          extraEl.innerHTML = matches.map(m => `<label><input type="checkbox" data-mid="${escapeHtml(m.id)}" ${m.selected ? 'checked' : ''}> ${escapeHtml(m.type)}: ${escapeHtml(m.value)} <small>${escapeHtml(m.confidence)}</small></label>`).join('') || '<p>No matches yet.</p>';
          extraEl.querySelectorAll('input').forEach(inp => inp.addEventListener('change', run));
        }
        const selected = new Set(Array.from(document.querySelectorAll('[data-mid]:checked')).map(el => el.dataset.mid));
        output = power.redactText(text, matches, { selectedIds: selected.size ? selected : null });
        pairs = [['Matches', matches.length]];
        break;
      }
      case 'pipeline-builder': {
        const nodes = readPipeline();
        const r = power.runPipeline(text, nodes);
        output = r.output;
        if (extraEl) extraEl.innerHTML = r.steps.map(s => `<div class="stat"><strong>${escapeHtml(s.op)}</strong><pre>${escapeHtml(s.error || s.output)}</pre></div>`).join('');
        break;
      }
      case 'batch-processor':
        output = 'Drop files above, then run the saved rule chain.';
        break;
      default:
        output = text;
    }
  } catch (err) {
    output = '';
    note = err.message || 'Something went wrong.';
  }

  if (outputEl) outputEl.value = output;
  setStats(pairs);
  setFeedback(note);
  updatePaneBadges();
  buildCharts(text, textB, textC);
}

function bindCommon() {
  ['input', 'change'].forEach(evt => {
    document.querySelectorAll('#input, #input-b, #input-c, .tool-options input, .tool-options select, .tool-options textarea').forEach(el => {
      el.addEventListener(evt, () => {
        if (slug === 'placeholder-extractor' && extraEl) extraEl.dataset.built = '';
        run();
      });
    });
  });
  $('btn-sample')?.addEventListener('click', () => {
    if (inputEl) inputEl.value = document.body.dataset.sample || '';
    if (slug === 'diff-checker' && inputB) inputB.value = 'The pig sat in the ink.\nInk dried on the page.';
    if (slug === 'three-way-diff') {
      if (inputEl) inputEl.value = 'Alpha paragraph.\n\nBeta paragraph.\n\nGamma paragraph.';
      if (inputB) inputB.value = 'Gamma paragraph.\n\nAlpha paragraph.\n\nBeta paragraph.';
      if (inputC) inputC.value = 'Alpha paragraph.\n\nBeta changed.\n\nGamma paragraph.';
    }
    if (slug === 'anagram-solver' && inputB) inputB.value = 'silent';
    flashButton('btn-sample');
    run();
  });
  $('btn-clear')?.addEventListener('click', () => {
    if (inputEl) inputEl.value = '';
    if (inputB) inputB.value = '';
    if (inputC) inputC.value = '';
    if (outputEl) outputEl.value = '';
    if (extraEl) { extraEl.innerHTML = ''; extraEl.dataset.built = ''; }
    flashButton('btn-clear');
    setStats([]);
    updatePaneBadges();
    renderChartPanel(chartsEl, []);
    setFeedback('Cleared.');
  });
  $('btn-copy')?.addEventListener('click', () => {
    flashButton('btn-copy');
    copyText(outputEl?.value || '');
  });
  $('btn-copy-mini')?.addEventListener('click', () => {
    flashButton('btn-copy-mini');
    copyText(outputEl?.value || '');
  });
  $('btn-download')?.addEventListener('click', () => {
    flashButton('btn-download');
    download(`${slug || 'pig-pen'}.txt`, outputEl?.value || '');
    setFeedback('Downloaded.');
  });
  $('btn-speak')?.addEventListener('click', () => {
    if (!window.speechSynthesis) return setFeedback('This browser cannot speak text aloud.');
    const u = new SpeechSynthesisUtterance(inputEl.value);
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
    setFeedback('Speaking…');
  });
  $('btn-listen')?.addEventListener('click', () => {
    const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Rec) return setFeedback('This browser does not support speech dictation.');
    const rec = new Rec();
    rec.onresult = (e) => {
      inputEl.value = Array.from(e.results).map(r => r[0].transcript).join(' ');
      run();
    };
    rec.onerror = () => setFeedback('Dictation stopped.');
    rec.start();
    setFeedback('Listening…');
  });
  $('btn-morse')?.addEventListener('click', async () => {
    const morse = encode.encodeMorse(inputEl.value);
    const plan = encode.morseToAudioPlan(morse);
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    let t = ctx.currentTime;
    for (const step of plan) {
      if (step.on) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.frequency.value = 620;
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(t); osc.stop(t + step.ms / 1000);
      }
      t += step.ms / 1000;
    }
    setFeedback('Playing Morse beeps.');
  });
}

function bindPipeline() {
  const canvas = $('pipeline-canvas');
  if (!canvas) return;
  const palette = $('pipeline-palette');
  const render = () => {
    const nodes = readPipeline();
    const arrow = '<svg class="pipe-arrow" viewBox="0 0 48 24" aria-hidden="true"><path class="pipe-flow" d="M2 12c10-10 18 10 28 0" fill="none" stroke="#111" stroke-width="1.8" stroke-linecap="round"/><path d="M28 6l12 6-12 6" fill="none" stroke="#111" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    canvas.innerHTML = nodes.map((n, i) => `${i ? arrow : ''}<article class="pipe-node" draggable="true" data-i="${i}"><div class="pipe-node-head"><span class="pipe-handle" title="Drag to reorder" aria-hidden="true">⋮⋮</span><span class="pipe-step">${i + 1}</span><button class="pipe-remove" data-del="${i}" type="button">Remove</button></div><div class="pipe-node-body">${escapeHtml(n.op)}</div></article>`).join('') || '<p>Tap a step above to begin. Arrows show the order.</p>';
    canvas.querySelectorAll('[data-del]').forEach(btn => btn.addEventListener('click', () => {
      const next = nodes.filter((_, i) => i !== Number(btn.dataset.del));
      localStorage.setItem('pigpen-pipeline', JSON.stringify(next));
      render(); run();
    }));
    let dragFrom = null;
    canvas.querySelectorAll('.pipe-node').forEach(node => {
      node.addEventListener('dragstart', () => { dragFrom = Number(node.dataset.i); });
      node.addEventListener('dragover', (e) => e.preventDefault());
      node.addEventListener('drop', (e) => {
        e.preventDefault();
        const dragTo = Number(node.dataset.i);
        if (dragFrom === null || dragFrom === dragTo) return;
        const next = [...nodes];
        const [moved] = next.splice(dragFrom, 1);
        next.splice(dragTo, 0, moved);
        localStorage.setItem('pigpen-pipeline', JSON.stringify(next));
        render(); run();
      });
    });
  };
  palette?.querySelectorAll('[data-op]').forEach(btn => btn.addEventListener('click', () => {
    const nodes = readPipeline();
    if (!PIPE_OPS.has(btn.dataset.op)) return;
    nodes.push({ id: String(Date.now()), op: btn.dataset.op });
    localStorage.setItem('pigpen-pipeline', JSON.stringify(nodes));
    render(); run();
  }));
  $('btn-preset')?.addEventListener('click', () => {
    localStorage.setItem('pigpen-pipeline', JSON.stringify([{ id: '1', op: 'trim' }, { id: '2', op: 'json-pretty' }]));
    render(); run();
  });
  $('btn-export-pipe')?.addEventListener('click', () => download('pipeline.json', localStorage.getItem('pigpen-pipeline') || '[]', 'application/json'));
  $('btn-import-pipe')?.addEventListener('click', () => {
    const raw = prompt('Paste pipeline JSON');
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) throw new Error('not a list');
      const safe = parsed.filter(n => n && PIPE_OPS.has(n.op)).map((n, i) => ({ id: String(n.id || i), op: n.op }));
      localStorage.setItem('pigpen-pipeline', JSON.stringify(safe));
    } catch {
      setFeedback('That pipeline JSON could not be imported.');
      return;
    }
    render(); run();
  });
  render();
}

function bindBatch() {
  const zone = $('dropzone');
  const fileInput = $('file-input');
  if (!zone) return;
  let files = [];
  const readFiles = async (list) => {
    files = [];
    for (const file of list) {
      files.push({ name: file.name, content: await file.text() });
    }
    setFeedback(`${files.length} file(s) loaded.`);
  };
  zone.addEventListener('dragover', (e) => { e.preventDefault(); });
  zone.addEventListener('drop', (e) => { e.preventDefault(); readFiles(e.dataTransfer.files); });
  fileInput?.addEventListener('change', () => readFiles(fileInput.files));
  $('btn-run-batch')?.addEventListener('click', () => {
    const rules = JSON.parse(localStorage.getItem('pigpen-batch-rules') || '[{"type":"trim"},{"type":"remove-empty-lines"}]');
    const results = power.processBatchFiles(files, rules);
    if (outputEl) outputEl.value = results.map(r => `${r.name}: ${r.error || 'ok'}\n${r.output}`).join('\n\n----\n\n');
    window.__pigBatch = results;
    setFeedback(`Processed ${results.length} file(s).`);
  });
  $('btn-zip')?.addEventListener('click', () => {
    const results = window.__pigBatch || [];
    const zip = power.createZip(results.map(r => ({ name: r.name.replace(/[^\w.-]+/g, '_') + '.txt', data: r.output })));
    download('pig-pen-batch.zip', new Blob([zip], { type: 'application/zip' }));
  });
  $('btn-save-rules')?.addEventListener('click', () => {
    const type = opt('rule', 'trim');
    const rules = JSON.parse(localStorage.getItem('pigpen-batch-rules') || '[]');
    rules.push({ type, find: opt('find', ''), replace: opt('replace', '') });
    localStorage.setItem('pigpen-batch-rules', JSON.stringify(rules));
    setFeedback('Saved rule chain in this browser.');
  });
}

bindCommon();
bindPipeline();
bindBatch();
run();
