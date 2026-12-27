// Pig Pen — Lorem Ipsum, Barn Ipsum, random strings already live in encode.js

const LOREM_WORDS = [
  'lorem', 'ipsum', 'dolor', 'sit', 'amet', 'consectetur', 'adipiscing', 'elit', 'sed', 'do',
  'eiusmod', 'tempor', 'incididunt', 'ut', 'labore', 'et', 'dolore', 'magna', 'aliqua', 'enim',
  'ad', 'minim', 'veniam', 'quis', 'nostrud', 'exercitation', 'ullamco', 'laboris', 'nisi',
  'aliquip', 'ex', 'ea', 'commodo', 'consequat', 'duis', 'aute', 'irure', 'in', 'reprehenderit',
  'voluptate', 'velit', 'esse', 'cillum', 'eu', 'fugiat', 'nulla', 'pariatur', 'excepteur',
  'sint', 'occaecat', 'cupidatat', 'non', 'proident', 'sunt', 'culpa', 'qui', 'officia',
  'deserunt', 'mollit', 'anim', 'id', 'est', 'laborum'
];

const BARN_WORDS = [
  'oink', 'snout', 'trotter', 'piglet', 'barn', 'hay', 'trough', 'mud', 'puddle', 'squeal',
  'curly', 'tail', 'ink', 'quill', 'scroll', 'flourish', 'nib', 'parchment', 'lantern',
  'fence', 'pasture', 'acorn', 'apple', 'nap', 'sunny', 'cozy', 'giggle', 'wiggle',
  'snuffle', 'root', 'pen', 'gate', 'breeze', 'meadow', 'straw', 'bucket', 'whistle',
  'doodle', 'sketch', 'margin', 'story', 'rhyme', 'glee', 'nibble', 'crumb', 'blanket'
];

function pick(list, rng) {
  return list[Math.floor(rng() * list.length)];
}

function mulberry32(seed) {
  let t = seed >>> 0;
  return () => {
    t += 0x6D2B79F5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function sentenceFrom(words, rng, minW = 8, maxW = 16) {
  const n = minW + Math.floor(rng() * (maxW - minW + 1));
  const parts = [];
  for (let i = 0; i < n; i++) parts.push(pick(words, rng));
  const s = parts.join(' ');
  return s.charAt(0).toUpperCase() + s.slice(1) + '.';
}

export function generateLoremIpsum({
  paragraphs = 3,
  sentencesPerParagraph = 4,
  startWithClassic = true,
  barnMode = false,
  seed = null
} = {}) {
  const rng = seed === null ? Math.random : mulberry32(Number(seed) || 1);
  const words = barnMode ? BARN_WORDS : LOREM_WORDS;
  const pCount = Math.max(1, Math.min(50, Number(paragraphs) || 3));
  const sCount = Math.max(1, Math.min(20, Number(sentencesPerParagraph) || 4));
  const paras = [];
  for (let p = 0; p < pCount; p++) {
    const sentences = [];
    for (let s = 0; s < sCount; s++) {
      if (!barnMode && startWithClassic && p === 0 && s === 0) {
        sentences.push('Lorem ipsum dolor sit amet, consectetur adipiscing elit.');
      } else if (barnMode && startWithClassic && p === 0 && s === 0) {
        sentences.push('Oink ipsum snout amet, curly-tail calligraphy and cozy barn naps.');
      } else {
        sentences.push(sentenceFrom(words, rng));
      }
    }
    paras.push(sentences.join(' '));
  }
  return paras.join('\n\n');
}
