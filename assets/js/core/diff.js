// Pig Pen — Myers diff (line/word/char) and move-aware 2-way / 3-way merge

function tokenize(text, mode) {
  const s = text || '';
  if (mode === 'char') return Array.from(s);
  if (mode === 'word') return s.split(/(\s+)/).filter(t => t.length);
  return s.replace(/\r\n?/g, '\n').split('\n');
}

function joinTokens(tokens, mode) {
  if (mode === 'line') return tokens.join('\n');
  return tokens.join('');
}

export function myersDiff(aTokens, bTokens) {
  const a = aTokens;
  const b = bTokens;
  const n = a.length;
  const m = b.length;
  const max = n + m;
  const v = new Map();
  v.set(1, 0);
  const trace = [];

  for (let d = 0; d <= max; d++) {
    const vCopy = new Map(v);
    trace.push(vCopy);
    for (let k = -d; k <= d; k += 2) {
      let x;
      if (k === -d || (k !== d && (v.get(k - 1) ?? -1) < (v.get(k + 1) ?? -1))) {
        x = v.get(k + 1) ?? 0;
      } else {
        x = (v.get(k - 1) ?? 0) + 1;
      }
      let y = x - k;
      while (x < n && y < m && a[x] === b[y]) {
        x++;
        y++;
      }
      v.set(k, x);
      if (x >= n && y >= m) {
        return buildMyersScript(trace, a, b);
      }
    }
  }
  return buildMyersScript(trace, a, b);
}

function buildMyersScript(trace, a, b) {
  let x = a.length;
  let y = b.length;
  const edits = [];
  for (let d = trace.length - 1; d >= 0; d--) {
    const v = trace[d];
    const k = x - y;
    let prevK;
    if (k === -d || (k !== d && (v.get(k - 1) ?? -1) < (v.get(k + 1) ?? -1))) prevK = k + 1;
    else prevK = k - 1;
    const prevX = v.get(prevK) ?? 0;
    const prevY = prevX - prevK;
    while (x > prevX && y > prevY) {
      edits.push({ type: 'equal', a: a[x - 1], b: b[y - 1] });
      x--;
      y--;
    }
    if (d === 0) break;
    if (x === prevX) {
      edits.push({ type: 'insert', b: b[y - 1] });
      y--;
    } else {
      edits.push({ type: 'delete', a: a[x - 1] });
      x--;
    }
  }
  return edits.reverse();
}

export function diffTexts(left, right, mode = 'line') {
  const a = tokenize(left, mode);
  const b = tokenize(right, mode);
  const script = myersDiff(a, b);
  const rows = [];
  let added = 0, removed = 0, unchanged = 0;
  for (const e of script) {
    if (e.type === 'equal') {
      rows.push({ type: 'equal', left: e.a, right: e.b });
      unchanged++;
    } else if (e.type === 'delete') {
      rows.push({ type: 'delete', left: e.a, right: '' });
      removed++;
    } else {
      rows.push({ type: 'insert', left: '', right: e.b });
      added++;
    }
  }
  return {
    mode,
    rows,
    added,
    removed,
    unchanged,
    summary: `${unchanged} unchanged, ${added} added, ${removed} removed`
  };
}

function splitParagraphs(text) {
  return (text || '').replace(/\r\n?/g, '\n').split(/\n{2,}/).map(p => p.trim()).filter((p, i, arr) => p.length || arr.length === 1);
}

function lcsMoves(base, other) {
  const n = base.length;
  const m = other.length;
  const dp = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = base[i] === other[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const keptBase = new Set();
  const keptOther = new Set();
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (base[i] === other[j]) {
      keptBase.add(i);
      keptOther.add(j);
      i++; j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  return { keptBase, keptOther };
}

export function diffWithMoves(left, right) {
  const a = splitParagraphs(left);
  const b = splitParagraphs(right);
  const { keptBase, keptOther } = lcsMoves(a, b);
  const unmatchedA = a.map((p, i) => ({ p, i })).filter(x => !keptBase.has(x.i));
  const unmatchedB = b.map((p, i) => ({ p, i })).filter(x => !keptOther.has(x.i));
  const usedB = new Set();
  const moves = [];
  for (const ua of unmatchedA) {
    const hit = unmatchedB.find(ub => !usedB.has(ub.i) && ub.p === ua.p);
    if (hit) {
      usedB.add(hit.i);
      moves.push({ text: ua.p, from: ua.i, to: hit.i });
    }
  }
  const movedTexts = new Set(moves.map(m => m.text + '@' + m.from));
  const lineDiff = diffTexts(left, right, 'line');
  const rows = [];
  const max = Math.max(a.length, b.length);
  for (let i = 0; i < max; i++) {
    const leftP = a[i];
    const rightP = b[i];
    if (leftP !== undefined && rightP !== undefined && leftP === rightP) {
      rows.push({ type: 'equal', left: leftP, right: rightP });
    } else if (leftP !== undefined && moves.some(m => m.from === i && m.text === leftP)) {
      const mv = moves.find(m => m.from === i && m.text === leftP);
      rows.push({ type: 'move', left: leftP, right: rightP || '', note: `Moved to paragraph ${mv.to + 1}` });
    } else if (rightP !== undefined && moves.some(m => m.to === i && m.text === rightP)) {
      const mv = moves.find(m => m.to === i && m.text === rightP);
      rows.push({ type: 'move', left: leftP || '', right: rightP, note: `Moved from paragraph ${mv.from + 1}` });
    } else if (leftP !== undefined && rightP !== undefined) {
      rows.push({ type: 'change', left: leftP, right: rightP });
    } else if (leftP !== undefined) {
      rows.push({ type: 'delete', left: leftP, right: '' });
    } else {
      rows.push({ type: 'insert', left: '', right: rightP });
    }
  }
  return { rows, moves, lineDiff, movedCount: moves.length };
}

export function threeWayDiff(base, left, right) {
  const b = splitParagraphs(base);
  const l = splitParagraphs(left);
  const r = splitParagraphs(right);
  const leftMoves = diffWithMoves(base, left);
  const rightMoves = diffWithMoves(base, right);
  const max = Math.max(b.length, l.length, r.length);
  const hunks = [];
  for (let i = 0; i < max; i++) {
    const bv = b[i] ?? '';
    const lv = l[i] ?? '';
    const rv = r[i] ?? '';
    let status = 'same';
    if (lv === rv && lv === bv) status = 'same';
    else if (lv === rv && lv !== bv) status = 'both-changed-same';
    else if (lv !== bv && rv === bv) status = 'left-changed';
    else if (rv !== bv && lv === bv) status = 'right-changed';
    else status = 'conflict';
    const leftMoved = leftMoves.moves.find(m => m.to === i || m.from === i);
    const rightMoved = rightMoves.moves.find(m => m.to === i || m.from === i);
    hunks.push({
      index: i,
      base: bv,
      left: lv,
      right: rv,
      status,
      leftMove: leftMoved || null,
      rightMove: rightMoved || null
    });
  }
  return {
    hunks,
    conflicts: hunks.filter(h => h.status === 'conflict').length,
    leftMoves: leftMoves.moves,
    rightMoves: rightMoves.moves
  };
}

export function resolveThreeWay(hunks, choices = {}) {
  return hunks
    .map(h => {
      const choice = choices[h.index] || (h.status === 'conflict' ? 'left' : h.status === 'right-changed' ? 'right' : h.status === 'both-changed-same' ? 'left' : 'left');
      if (h.status === 'same') return h.base;
      if (h.status === 'left-changed') return h.left;
      if (h.status === 'right-changed') return h.right;
      if (h.status === 'both-changed-same') return h.left;
      if (choice === 'right') return h.right;
      if (choice === 'base') return h.base;
      if (choice === 'both') return [h.left, h.right].filter(Boolean).join('\n\n');
      return h.left;
    })
    .filter(Boolean)
    .join('\n\n');
}
