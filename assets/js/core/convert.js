// Pig Pen — CSV/JSON/XML converters, JSON/SQL/XML formatters, CSS/JS minify & beautify

export function parseCsv(text, { delimiter = ',', trim = false } = {}) {
  const input = (text || '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let i = 0;
  let inQuotes = false;
  const delim = delimiter || ',';

  const pushField = () => {
    row.push(trim ? field.trim() : field);
    field = '';
  };
  const pushRow = () => {
    pushField();
    rows.push(row);
    row = [];
  };

  while (i < input.length) {
    const ch = input[i];
    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i++;
        continue;
      }
      field += ch;
      i++;
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
      i++;
      continue;
    }
    if (ch === delim) {
      pushField();
      i++;
      continue;
    }
    if (ch === '\r') {
      if (input[i + 1] === '\n') i++;
      pushRow();
      i++;
      continue;
    }
    if (ch === '\n') {
      pushRow();
      i++;
      continue;
    }
    field += ch;
    i++;
  }
  if (inQuotes) {
    // unterminated quote: still keep the field
  }
  if (field.length || row.length) pushRow();
  if (rows.length && rows[rows.length - 1].length === 1 && rows[rows.length - 1][0] === '' && input.endsWith('\n') === false) {
    // keep last empty? no
  }
  return rows.filter((r, idx) => !(idx === rows.length - 1 && r.length === 1 && r[0] === '' && /[\r\n]$/.test(input)));
}

export function csvToJson(text, { delimiter = ',', header = true, trim = true } = {}) {
  try {
    const rows = parseCsv(text, { delimiter, trim });
    if (!rows.length) return { output: '[]', data: [], error: null };
    if (!header) {
      return { output: JSON.stringify(rows, null, 2), data: rows, error: null };
    }
    const headers = rows[0].map((h, i) => h || `column_${i + 1}`);
    const data = rows.slice(1).map(r => {
      const obj = {};
      headers.forEach((h, i) => {
        obj[h] = r[i] !== undefined ? r[i] : '';
      });
      return obj;
    });
    return { output: JSON.stringify(data, null, 2), data, error: null };
  } catch (err) {
    return { output: '', data: [], error: err.message };
  }
}

function csvEscape(value, delimiter = ',') {
  const s = value === null || value === undefined ? '' : String(value);
  if (/["\r\n]/.test(s) || s.includes(delimiter)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function jsonToCsv(text, { delimiter = ',', includeHeader = true } = {}) {
  try {
    const data = JSON.parse(text || 'null');
    if (!Array.isArray(data)) {
      return { output: '', error: 'Paste a JSON array of objects or arrays.' };
    }
    if (!data.length) return { output: '', error: null };
    if (Array.isArray(data[0])) {
      const lines = data.map(row => row.map(v => csvEscape(v, delimiter)).join(delimiter));
      return { output: lines.join('\n'), error: null };
    }
    const headers = [];
    for (const row of data) {
      if (row && typeof row === 'object' && !Array.isArray(row)) {
        for (const k of Object.keys(row)) if (!headers.includes(k)) headers.push(k);
      }
    }
    const lines = [];
    if (includeHeader) lines.push(headers.map(h => csvEscape(h, delimiter)).join(delimiter));
    for (const row of data) {
      if (row && typeof row === 'object' && !Array.isArray(row)) {
        lines.push(headers.map(h => csvEscape(row[h], delimiter)).join(delimiter));
      } else {
        lines.push(csvEscape(row, delimiter));
      }
    }
    return { output: lines.join('\n'), error: null };
  } catch (err) {
    return { output: '', error: 'That JSON could not be read: ' + err.message };
  }
}

function xmlNodeToValue(node) {
  if (!node) return null;
  if (node.nodeType === 3 || node.nodeType === 4) {
    const t = node.nodeValue;
    return t;
  }
  if (node.nodeType !== 1) return null;
  const obj = {};
  if (node.attributes) {
    for (const attr of Array.from(node.attributes)) {
      obj['@' + attr.name] = attr.value;
    }
  }
  const children = Array.from(node.childNodes || []);
  const elementChildren = children.filter(c => c.nodeType === 1);
  const text = children
    .filter(c => c.nodeType === 3 || c.nodeType === 4)
    .map(c => c.nodeValue)
    .join('')
    .trim();

  if (!elementChildren.length) {
    if (Object.keys(obj).length) {
      if (text) obj['#text'] = text;
      return obj;
    }
    return text;
  }
  for (const child of elementChildren) {
    const val = xmlNodeToValue(child);
    const name = child.nodeName;
    if (obj[name] === undefined) obj[name] = val;
    else if (Array.isArray(obj[name])) obj[name].push(val);
    else obj[name] = [obj[name], val];
  }
  if (text) obj['#text'] = text;
  return obj;
}

function parseXmlBrowser(xml) {
  if (typeof DOMParser === 'undefined') return null;
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const err = doc.querySelector('parsererror');
  if (err) throw new Error(err.textContent || 'XML parse error');
  return doc.documentElement;
}

function tokenizeXml(xml) {
  const tokens = [];
  const re = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\/?[^>]+>|[^<]+/g;
  let m;
  while ((m = re.exec(xml))) tokens.push(m[0]);
  return tokens;
}

function parseXmlFallback(xml) {
  const tokens = tokenizeXml(xml.replace(/^\uFEFF/, '').trim());
  const stack = [{ name: '#root', children: [], attrs: {}, text: '' }];
  for (const tok of tokens) {
    if (tok.startsWith('<!--') || tok.startsWith('<?') || tok.startsWith('<!DOCTYPE')) continue;
    if (tok.startsWith('<![CDATA[')) {
      stack[stack.length - 1].text += tok.slice(9, -3);
      continue;
    }
    if (tok.startsWith('</')) {
      const name = tok.slice(2, -1).trim();
      if (stack.length < 2) throw new Error('Unexpected closing tag </' + name + '>');
      const node = stack.pop();
      if (node.name !== name) throw new Error(`Mismatched tag: expected </${node.name}> but found </${name}>`);
      stack[stack.length - 1].children.push(node);
      continue;
    }
    if (tok.startsWith('<')) {
      const selfClose = /\/>$/.test(tok);
      const inner = tok.slice(1, selfClose ? -2 : -1).trim();
      const nameMatch = inner.match(/^([^\s/>]+)/);
      if (!nameMatch) throw new Error('Invalid tag: ' + tok);
      const name = nameMatch[1];
      const attrs = {};
      const attrRe = /([^\s=]+)\s*=\s*("([^"]*)"|'([^']*)')/g;
      let am;
      while ((am = attrRe.exec(inner))) attrs[am[1]] = am[3] !== undefined ? am[3] : am[4];
      const node = { name, children: [], attrs, text: '' };
      if (selfClose) stack[stack.length - 1].children.push(node);
      else stack.push(node);
      continue;
    }
    stack[stack.length - 1].text += tok;
  }
  if (stack.length !== 1) throw new Error('Unclosed tag <' + stack[stack.length - 1].name + '>');
  if (stack[0].children.length !== 1) throw new Error('XML needs one root element.');
  return stack[0].children[0];
}

function fallbackNodeToValue(node) {
  const obj = {};
  for (const [k, v] of Object.entries(node.attrs || {})) obj['@' + k] = v;
  const text = (node.text || '').trim();
  if (!node.children.length) {
    if (Object.keys(obj).length) {
      if (text) obj['#text'] = text;
      return obj;
    }
    return text;
  }
  for (const child of node.children) {
    const val = fallbackNodeToValue(child);
    if (obj[child.name] === undefined) obj[child.name] = val;
    else if (Array.isArray(obj[child.name])) obj[child.name].push(val);
    else obj[child.name] = [obj[child.name], val];
  }
  if (text) obj['#text'] = text;
  return obj;
}

export function xmlToJson(text) {
  const xml = (text || '').trim();
  if (!xml) return { output: '', data: null, error: null };
  try {
    let data;
    const browserRoot = parseXmlBrowser(xml);
    if (browserRoot) {
      data = { [browserRoot.nodeName]: xmlNodeToValue(browserRoot) };
    } else {
      const root = parseXmlFallback(xml);
      data = { [root.name]: fallbackNodeToValue(root) };
    }
    return { output: JSON.stringify(data, null, 2), data, error: null };
  } catch (err) {
    return { output: '', data: null, error: err.message };
  }
}

export function formatJson(text, { indent = 2, sortKeys = false } = {}) {
  try {
    const parsed = JSON.parse(text || '');
    const sorter = sortKeys
      ? (k, v) => {
          if (v && typeof v === 'object' && !Array.isArray(v)) {
            return Object.keys(v).sort().reduce((acc, key) => {
              acc[key] = v[key];
              return acc;
            }, {});
          }
          return v;
        }
      : undefined;
    const pretty = JSON.stringify(parsed, sorter, Math.max(0, Math.min(8, Number(indent) || 2)));
    return { output: pretty, valid: true, error: null, type: Array.isArray(parsed) ? 'array' : typeof parsed };
  } catch (err) {
    return { output: '', valid: false, error: err.message, type: null };
  }
}

export function minifyJson(text) {
  try {
    return { output: JSON.stringify(JSON.parse(text || '')), valid: true, error: null };
  } catch (err) {
    return { output: '', valid: false, error: err.message };
  }
}

const SQL_KEYWORDS = new Set([
  'SELECT', 'FROM', 'WHERE', 'AND', 'OR', 'NOT', 'IN', 'IS', 'NULL', 'LIKE', 'BETWEEN',
  'JOIN', 'LEFT', 'RIGHT', 'INNER', 'OUTER', 'FULL', 'CROSS', 'ON', 'AS', 'GROUP', 'BY',
  'ORDER', 'HAVING', 'LIMIT', 'OFFSET', 'INSERT', 'INTO', 'VALUES', 'UPDATE', 'SET',
  'DELETE', 'CREATE', 'TABLE', 'ALTER', 'DROP', 'INDEX', 'VIEW', 'UNION', 'ALL',
  'DISTINCT', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'EXISTS', 'WITH', 'PRIMARY',
  'KEY', 'FOREIGN', 'REFERENCES', 'DEFAULT', 'CHECK', 'UNIQUE', 'ASC', 'DESC'
]);

function tokenizeSql(sql) {
  const tokens = [];
  const s = sql || '';
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (ch === '-' && s[i + 1] === '-') {
      let j = i + 2;
      while (j < s.length && s[j] !== '\n') j++;
      tokens.push({ type: 'comment', value: s.slice(i, j) });
      i = j;
      continue;
    }
    if (ch === '/' && s[i + 1] === '*') {
      let j = i + 2;
      while (j < s.length && !(s[j] === '*' && s[j + 1] === '/')) j++;
      j = Math.min(s.length, j + 2);
      tokens.push({ type: 'comment', value: s.slice(i, j) });
      i = j;
      continue;
    }
    if (ch === "'" || ch === '"') {
      const q = ch;
      let j = i + 1;
      let val = q;
      while (j < s.length) {
        val += s[j];
        if (s[j] === q) {
          if (s[j + 1] === q) { val += s[j + 1]; j += 2; continue; }
          j++;
          break;
        }
        j++;
      }
      tokens.push({ type: 'string', value: val });
      i = j;
      continue;
    }
    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(s[i + 1] || ''))) {
      let j = i + 1;
      while (j < s.length && /[0-9.]/.test(s[j])) j++;
      tokens.push({ type: 'number', value: s.slice(i, j) });
      i = j;
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i + 1;
      while (j < s.length && /[A-Za-z0-9_$]/.test(s[j])) j++;
      const word = s.slice(i, j);
      tokens.push({ type: SQL_KEYWORDS.has(word.toUpperCase()) ? 'keyword' : 'ident', value: word });
      i = j;
      continue;
    }
    tokens.push({ type: 'punct', value: ch });
    i++;
  }
  return tokens;
}

export function formatSql(sql, { uppercaseKeywords = true, indent = 2 } = {}) {
  const tokens = tokenizeSql(sql);
  if (!tokens.length) return { output: '', error: null };
  const pad = ' '.repeat(Math.max(0, Number(indent) || 2));
  const breakBefore = new Set(['SELECT', 'FROM', 'WHERE', 'GROUP', 'ORDER', 'HAVING', 'LIMIT', 'OFFSET', 'JOIN', 'LEFT', 'RIGHT', 'INNER', 'OUTER', 'FULL', 'CROSS', 'UNION', 'INSERT', 'UPDATE', 'DELETE', 'SET', 'VALUES', 'WITH']);
  let out = '';
  let depth = 0;
  let last = null;
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    const word = t.type === 'keyword' ? t.value.toUpperCase() : t.value;
    if (t.type === 'punct' && t.value === ')') depth = Math.max(0, depth - 1);
    const needBreak = t.type === 'keyword' && breakBefore.has(word) && out.length > 0;
    if (needBreak) out += '\n' + pad.repeat(depth);
    else if (out && last && !(t.type === 'punct' && ',);'.includes(t.value)) && last.value !== '(' && last.value !== '.') {
      if (!(t.type === 'punct' && t.value === '(') && last.value !== '.') out += ' ';
    }
    if (t.type === 'keyword') out += uppercaseKeywords ? word : t.value;
    else out += t.value;
    if (t.type === 'punct' && t.value === '(') depth++;
    if (t.type === 'punct' && t.value === ',') out += '\n' + pad.repeat(depth);
    if (t.type === 'punct' && t.value === ';') out += '\n';
    last = t;
  }
  return { output: out.trim(), error: null };
}

export function minifySql(sql) {
  const tokens = tokenizeSql(sql);
  let out = '';
  let last = null;
  for (const t of tokens) {
    if (t.type === 'comment') continue;
    if (out && last && t.type !== 'punct' && last.type !== 'punct') out += ' ';
    else if (out && last && t.type !== 'punct' && last.value !== '(' && last.value !== '.') out += ' ';
    else if (out && last && last.type !== 'punct' && t.value !== ')' && t.value !== ',' && t.value !== ';' && t.value !== '.' && t.value !== '(') out += ' ';
    out += t.value;
    last = t;
  }
  return { output: out.trim(), error: null };
}

export function formatXml(xml, { indent = 2 } = {}) {
  const raw = (xml || '').trim();
  if (!raw) return { output: '', valid: true, error: null };
  try {
    if (typeof DOMParser !== 'undefined') {
      const doc = new DOMParser().parseFromString(raw, 'application/xml');
      if (doc.querySelector('parsererror')) throw new Error('That XML is not well-formed.');
    } else {
      parseXmlFallback(raw);
    }
    const pad = ' '.repeat(Math.max(0, Number(indent) || 2));
    const tokens = tokenizeXml(raw);
    let depth = 0;
    const lines = [];
    for (const tok of tokens) {
      const t = tok.trim();
      if (!t) continue;
      if (t.startsWith('</')) {
        depth = Math.max(0, depth - 1);
        lines.push(pad.repeat(depth) + t);
      } else if (t.startsWith('<') && !t.startsWith('<?') && !t.startsWith('<!') && !t.endsWith('/>') && !t.startsWith('</')) {
        lines.push(pad.repeat(depth) + t);
        depth++;
      } else if (t.startsWith('<')) {
        lines.push(pad.repeat(depth) + t);
      } else {
        if (lines.length) lines[lines.length - 1] += t;
        else lines.push(t);
      }
    }
    return { output: lines.join('\n'), valid: true, error: null };
  } catch (err) {
    return { output: '', valid: false, error: err.message };
  }
}

export function minifyXml(xml) {
  const formatted = formatXml(xml);
  if (!formatted.valid) return formatted;
  return { output: (xml || '').replace(/>\s+</g, '><').replace(/\s{2,}/g, ' ').trim(), valid: true, error: null };
}

export function validateXml(xml) {
  return formatXml(xml);
}

function protectStringsAndComments(code, lang) {
  const slots = [];
  const stash = (m) => {
    const key = `\u0000SLOT${slots.length}\u0000`;
    slots.push(m);
    return key;
  };
  let s = code || '';
  if (lang === 'js') {
    s = s.replace(/\/\*[\s\S]*?\*\//g, stash);
    s = s.replace(/(^|[^:])\/\/.*$/gm, (m, p) => p + stash(m.slice(p.length)));
    s = s.replace(/`(?:\\.|[^`\\])*`/g, stash);
    s = s.replace(/'(?:\\.|[^'\\])*'/g, stash);
    s = s.replace(/"(?:\\.|[^"\\])*"/g, stash);
    s = s.replace(/\/(?![*\/])(?:\\.|\[(?:\\.|[^\]])*\]|[^\/\n])+\/[gimsuy]*/g, stash);
  } else {
    s = s.replace(/\/\*[\s\S]*?\*\//g, stash);
    s = s.replace(/'(?:\\.|[^'\\])*'/g, stash);
    s = s.replace(/"(?:\\.|[^"\\])*"/g, stash);
  }
  return { text: s, slots };
}

function restoreSlots(text, slots) {
  return text.replace(/\u0000SLOT(\d+)\u0000/g, (_, n) => slots[Number(n)]);
}

export function minifyCss(css) {
  const { text, slots } = protectStringsAndComments(css || '', 'css');
  const out = text
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*([{}:;,>~+])\s*/g, '$1')
    .replace(/;}/g, '}')
    .trim();
  return restoreSlots(out, slots);
}

export function beautifyCss(css, indent = 2) {
  const min = minifyCss(css);
  const pad = ' '.repeat(Math.max(0, Number(indent) || 2));
  let depth = 0;
  let out = '';
  for (let i = 0; i < min.length; i++) {
    const ch = min[i];
    if (ch === '{') {
      out += ' {\n';
      depth++;
      out += pad.repeat(depth);
    } else if (ch === '}') {
      depth = Math.max(0, depth - 1);
      out = out.replace(/\s+$/, '');
      out += '\n' + pad.repeat(depth) + '}\n' + pad.repeat(depth);
    } else if (ch === ';') {
      out += ';\n' + pad.repeat(depth);
    } else {
      out += ch;
    }
  }
  return out.replace(/\n\s*\n/g, '\n').trim() + '\n';
}

export function minifyJs(js) {
  const { text, slots } = protectStringsAndComments(js || '', 'js');
  const out = text
    .replace(/[ \t]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .replace(/\n+/g, '\n')
    .replace(/\s*([=+\-*/%<>!&|?:,;{}()\[\]])\s*/g, '$1')
    .replace(/\n/g, '')
    .trim();
  return restoreSlots(out, slots);
}

export function beautifyJs(js, indent = 2) {
  const { text, slots } = protectStringsAndComments(js || '', 'js');
  const pad = ' '.repeat(Math.max(0, Number(indent) || 2));
  let depth = 0;
  let out = '';
  const src = text.replace(/\s+/g, ' ').trim();
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (ch === '{') {
      out = out.replace(/\s+$/, '') + ' {\n';
      depth++;
      out += pad.repeat(depth);
    } else if (ch === '}') {
      depth = Math.max(0, depth - 1);
      out = out.replace(/\s+$/, '') + '\n' + pad.repeat(depth) + '}';
      if (src[i + 1] && src[i + 1] !== ';' && src[i + 1] !== ',' && src[i + 1] !== ')') out += '\n' + pad.repeat(depth);
    } else if (ch === ';') {
      out += ';\n' + pad.repeat(depth);
    } else {
      out += ch;
    }
  }
  return restoreSlots(out.replace(/\n\s*\n/g, '\n').trim() + '\n', slots);
}
