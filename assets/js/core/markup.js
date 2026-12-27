// Pig Pen — HTML tag stripper, Markdown to HTML (sanitized), HTML to Markdown

const ALLOWED_TAGS = new Set([
  'a', 'p', 'br', 'hr', 'strong', 'em', 'b', 'i', 'u', 'code', 'pre', 'blockquote',
  'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'table', 'thead', 'tbody',
  'tr', 'th', 'td', 'span', 'div', 'img'
]);

const ALLOWED_ATTRS = {
  a: new Set(['href', 'title', 'rel']),
  img: new Set(['src', 'alt', 'title']),
  code: new Set(['class']),
  span: new Set(['class']),
  div: new Set(['class'])
};

export function stripHtmlTags(html, { keepLineBreaks = true } = {}) {
  let s = html || '';
  s = s.replace(/<script[\s\S]*?<\/script>/gi, '');
  s = s.replace(/<style[\s\S]*?<\/style>/gi, '');
  if (keepLineBreaks) {
    s = s.replace(/<\s*br\s*\/?\s*>/gi, '\n');
    s = s.replace(/<\/\s*(p|div|h[1-6]|li|tr|blockquote|pre)\s*>/gi, '\n');
  }
  s = s.replace(/<[^>]+>/g, '');
  s = s
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
  return s.replace(/\n{3,}/g, '\n\n').trim();
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function sanitizeUrl(url) {
  const u = String(url || '').trim();
  if (/[\u0000-\u001F\s]/.test(u)) return '#';
  if (/^(javascript|data|vbscript|file):/i.test(u)) return '#';
  if (/^(https?:|mailto:|\/|#|\.\/|\.\.\/)/i.test(u)) return u;
  return '#';
}

export function sanitizeHtml(html) {
  if (typeof DOMParser === 'undefined') {
    return escapeHtml(stripHtmlTags(html, { keepLineBreaks: true })).replace(/\n/g, '<br>');
  }
  const doc = new DOMParser().parseFromString(`<div id="root">${html}</div>`, 'text/html');
  const root = doc.getElementById('root');
  const walk = (node) => {
    const children = Array.from(node.childNodes);
    for (const child of children) {
      if (child.nodeType === 8) {
        child.remove();
        continue;
      }
      if (child.nodeType !== 1) continue;
      const tag = child.tagName.toLowerCase();
      if (!ALLOWED_TAGS.has(tag)) {
        const text = doc.createTextNode(child.textContent || '');
        child.replaceWith(text);
        continue;
      }
      for (const attr of Array.from(child.attributes)) {
        const allowed = ALLOWED_ATTRS[tag];
        if (!allowed || !allowed.has(attr.name.toLowerCase())) {
          child.removeAttribute(attr.name);
          continue;
        }
        if ((attr.name === 'href' || attr.name === 'src') ) {
          child.setAttribute(attr.name, sanitizeUrl(attr.value));
        }
      }
      if (tag === 'a') child.setAttribute('rel', 'noopener noreferrer');
      walk(child);
    }
  };
  walk(root);
  return root.innerHTML;
}

function inlineMarkdown(text) {
  let s = escapeHtml(text);
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/__([^_]+)__/g, '<strong>$1</strong>');
  s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  s = s.replace(/_([^_]+)_/g, '<em>$1</em>');
  s = s.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_, alt, src) => `<img src="${escapeHtml(sanitizeUrl(src))}" alt="${alt}">`);
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, href) => `<a href="${escapeHtml(sanitizeUrl(href))}">${label}</a>`);
  return s;
}

export function markdownToHtml(md) {
  const lines = (md || '').replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  let i = 0;
  let inCode = false;
  let codeLang = '';
  let codeBuf = [];
  let listType = null;

  const closeList = () => {
    if (listType) {
      out.push(listType === 'ol' ? '</ol>' : '</ul>');
      listType = null;
    }
  };

  while (i < lines.length) {
    const line = lines[i];
    if (line.startsWith('```')) {
      if (inCode) {
        out.push(`<pre><code${codeLang ? ` class="language-${escapeHtml(codeLang)}"` : ''}>${escapeHtml(codeBuf.join('\n'))}</code></pre>`);
        inCode = false;
        codeBuf = [];
        codeLang = '';
      } else {
        closeList();
        inCode = true;
        codeLang = line.slice(3).trim();
      }
      i++;
      continue;
    }
    if (inCode) {
      codeBuf.push(line);
      i++;
      continue;
    }
    if (/^\s*$/.test(line)) {
      closeList();
      i++;
      continue;
    }
    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      closeList();
      const n = heading[1].length;
      out.push(`<h${n}>${inlineMarkdown(heading[2])}</h${n}>`);
      i++;
      continue;
    }
    if (/^---+$/.test(line.trim()) || /^\*\*\*+$/.test(line.trim())) {
      closeList();
      out.push('<hr>');
      i++;
      continue;
    }
    if (/^>\s?/.test(line)) {
      closeList();
      const quote = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        quote.push(lines[i].replace(/^>\s?/, ''));
        i++;
      }
      out.push(`<blockquote><p>${inlineMarkdown(quote.join(' '))}</p></blockquote>`);
      continue;
    }
    const ul = line.match(/^\s*[-*+]\s+(.*)$/);
    const ol = line.match(/^\s*\d+\.\s+(.*)$/);
    if (ul || ol) {
      const type = ul ? 'ul' : 'ol';
      if (listType !== type) {
        closeList();
        out.push(type === 'ol' ? '<ol>' : '<ul>');
        listType = type;
      }
      out.push(`<li>${inlineMarkdown((ul || ol)[1])}</li>`);
      i++;
      continue;
    }
    closeList();
    const para = [line];
    i++;
    while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|```|>|\s*[-*+]\s|\s*\d+\.\s)/.test(lines[i])) {
      para.push(lines[i]);
      i++;
    }
    out.push(`<p>${inlineMarkdown(para.join(' '))}</p>`);
  }
  if (inCode) {
    out.push(`<pre><code>${escapeHtml(codeBuf.join('\n'))}</code></pre>`);
  }
  closeList();
  const html = out.join('\n');
  return { html, safeHtml: sanitizeHtml(html) };
}

function nodeToMarkdown(node, ctx = { listIndex: 1 }) {
  if (!node) return '';
  if (node.nodeType === 3) return node.nodeValue.replace(/\s+/g, ' ');
  if (node.nodeType !== 1) return '';
  const tag = node.tagName.toLowerCase();
  const kids = () => Array.from(node.childNodes).map(n => nodeToMarkdown(n, ctx)).join('');
  switch (tag) {
    case 'h1': return `# ${kids().trim()}\n\n`;
    case 'h2': return `## ${kids().trim()}\n\n`;
    case 'h3': return `### ${kids().trim()}\n\n`;
    case 'h4': return `#### ${kids().trim()}\n\n`;
    case 'h5': return `##### ${kids().trim()}\n\n`;
    case 'h6': return `###### ${kids().trim()}\n\n`;
    case 'p': return `${kids().trim()}\n\n`;
    case 'br': return '\n';
    case 'hr': return '---\n\n';
    case 'strong':
    case 'b': return `**${kids()}**`;
    case 'em':
    case 'i': return `*${kids()}*`;
    case 'code':
      if (node.parentNode && node.parentNode.tagName && node.parentNode.tagName.toLowerCase() === 'pre') return node.textContent;
      return `\`${node.textContent}\``;
    case 'pre': return '```\n' + (node.textContent || '').replace(/\n$/, '') + '\n```\n\n';
    case 'blockquote': return kids().trim().split('\n').map(l => `> ${l}`).join('\n') + '\n\n';
    case 'a': return `[${kids()}](${node.getAttribute('href') || '#'})`;
    case 'img': return `![${node.getAttribute('alt') || ''}](${node.getAttribute('src') || ''})`;
    case 'ul':
      return Array.from(node.children).map(li => `- ${nodeToMarkdown(li, ctx).trim()}`).join('\n') + '\n\n';
    case 'ol':
      return Array.from(node.children).map((li, i) => `${i + 1}. ${nodeToMarkdown(li, ctx).trim()}`).join('\n') + '\n\n';
    case 'li': return kids();
    case 'table': {
      const rows = Array.from(node.querySelectorAll('tr')).map(tr =>
        Array.from(tr.children).map(td => td.textContent.trim())
      );
      if (!rows.length) return '';
      const header = rows[0];
      const sep = header.map(() => '---');
      const body = rows.slice(1);
      return [header, sep, ...body].map(r => `| ${r.join(' | ')} |`).join('\n') + '\n\n';
    }
    case 'script':
    case 'style':
      return '';
    default:
      return kids();
  }
}

export function htmlToMarkdown(html) {
  const input = html || '';
  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(input, 'text/html');
    const md = nodeToMarkdown(doc.body).replace(/\n{3,}/g, '\n\n').trim() + '\n';
    return md;
  }
  // Node fallback: lightweight tag rewrite
  let s = input;
  s = s.replace(/<script[\s\S]*?<\/script>/gi, '');
  s = s.replace(/<style[\s\S]*?<\/style>/gi, '');
  s = s.replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, '# $1\n\n');
  s = s.replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, '## $1\n\n');
  s = s.replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, '### $1\n\n');
  s = s.replace(/<(strong|b)[^>]*>([\s\S]*?)<\/\1>/gi, '**$2**');
  s = s.replace(/<(em|i)[^>]*>([\s\S]*?)<\/\1>/gi, '*$2*');
  s = s.replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, '`$1`');
  s = s.replace(/<a [^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, '[$2]($1)');
  s = s.replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, '- $1\n');
  s = s.replace(/<br\s*\/?>/gi, '\n');
  s = s.replace(/<\/p>/gi, '\n\n');
  s = s.replace(/<[^>]+>/g, '');
  return s.replace(/\n{3,}/g, '\n\n').trim() + '\n';
}
