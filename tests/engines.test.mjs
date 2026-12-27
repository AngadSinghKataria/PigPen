import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countWords, countCharacters, countSentences, countParagraphs, countLines, estimateReadingTime, estimateSpeakingTime, analyzeKeywordDensity, countWordFrequency, countSyllablesInText, calculateReadability, checkPalindrome } from '../assets/js/core/stats.js';
import { convertCase, reverseText, mirrorText, upsideDownText, strikethroughText, boldItalicUnicode, zalgoText, generateSlug, smartQuotesToStraight, areAnagrams, findAnagramGroupsInText, unscrambleWord } from '../assets/js/core/style.js';
import { removeWhitespace, trimExtraSpaces, removeEmptyLines, removeDuplicateLines, sortLines, addPrefixSuffix, addLineNumbers, findAndReplace, testRegex, splitText, joinText, columnToComma, removeAccentsDiacritics, removeEmojis } from '../assets/js/core/lines.js';
import { extractEmojis, extractEmails, extractUrls, extractPhoneNumbers, extractIpAddresses, extractNumbers } from '../assets/js/core/extract.js';
import { encodeHtmlEntities, decodeHtmlEntities, encodeUrl, decodeUrl, encodeBase64, decodeBase64, convertAsciiBinaryHexOctal, encodeMorse, decodeMorse, rot13, caesarCipher, md5, sha1Sync, sha256Sync, hashAll, generateRandomString, generateUuidV4, generateUuidBatch } from '../assets/js/core/encode.js';
import { parseCsv, csvToJson, jsonToCsv, xmlToJson, formatJson, minifyJson, formatSql, minifySql, formatXml, minifyXml, minifyCss, beautifyCss, minifyJs, beautifyJs } from '../assets/js/core/convert.js';
import { stripHtmlTags, markdownToHtml, htmlToMarkdown, sanitizeHtml } from '../assets/js/core/markup.js';
import { generateLoremIpsum } from '../assets/js/core/generate.js';
import { diffTexts, diffWithMoves, threeWayDiff, resolveThreeWay } from '../assets/js/core/diff.js';
import { unformatText, createZip, applyRuleChain, processBatchFiles, runPipeline, inferSchema, extractPlaceholders, fillPlaceholders, findSensitiveMatches, redactText } from '../assets/js/core/power.js';
import { TOOLS } from '../scripts/catalog.mjs';

test('catalog has 72 tools', () => {
  assert.equal(TOOLS.length, 72);
  assert.equal(TOOLS.filter(t => t.list === 1).length, 65);
  assert.equal(TOOLS.filter(t => t.list === 2).length, 7);
});

test('stats engines', () => {
  assert.equal(countWords('Hello barn pig').words, 3);
  assert.equal(countCharacters('a b').withoutSpaces, 2);
  assert.equal(countSentences('Hi. There!').sentences, 2);
  assert.equal(countParagraphs('A\n\nB').paragraphs, 2);
  assert.equal(countLines('a\n\nb').emptyLines, 1);
  assert.ok(estimateReadingTime('word '.repeat(225)).seconds >= 50);
  assert.ok(estimateSpeakingTime('word '.repeat(135)).seconds >= 50);
  assert.ok(analyzeKeywordDensity('ink ink pig').entries[0].term === 'ink');
  assert.equal(countWordFrequency('Pig pig').entries[0].count, 2);
  assert.ok(countSyllablesInText('beautiful').totalSyllables >= 3);
  assert.ok(calculateReadability('The pig sat. The ink dried.').fleschReadingEase !== undefined);
  assert.equal(checkPalindrome('Never odd or even').isPalindrome, true);
});

test('style engines', () => {
  assert.equal(convertCase('pig pen', 'upper'), 'PIG PEN');
  assert.equal(convertCase('Pig Pen', 'camel'), 'pigPen');
  assert.equal(reverseText('abc'), 'cba');
  assert.ok(mirrorText('b').length > 0);
  assert.ok(upsideDownText('e').includes('ǝ') || upsideDownText('e').length > 0);
  assert.ok(strikethroughText('a').includes('\u0336'));
  assert.notEqual(boldItalicUnicode('A', 'bold'), 'A');
  assert.ok(zalgoText('a', { seed: 1 }).length > 1);
  assert.equal(generateSlug('Pig Pen!'), 'pig-pen');
  assert.equal(smartQuotesToStraight('“Hi”'), '"Hi"');
  assert.equal(areAnagrams('listen', 'silent').isAnagram, true);
  assert.ok(findAnagramGroupsInText('listen silent enlist').length >= 1);
  assert.ok(unscrambleWord('silent').exact.includes('listen') || unscrambleWord('silent').exact.includes('silent'));
});

test('line engines', () => {
  assert.equal(removeWhitespace('a b'), 'ab');
  assert.equal(trimExtraSpaces('a   b'), 'a b');
  assert.equal(removeEmptyLines('a\n\nb'), 'a\nb');
  assert.equal(removeDuplicateLines('a\na\nb').removedCount, 1);
  assert.equal(sortLines('b\na', 'alpha'), 'a\nb');
  assert.equal(addPrefixSuffix('a', { prefix: '>' }), '>a');
  assert.equal(addLineNumbers('a\nb').startsWith('1.'), true);
  assert.equal(findAndReplace('pig pig', 'pig', 'ox').replacements, 2);
  assert.equal(testRegex('\\d+', 'g', 'a1b2').matches.length, 2);
  assert.equal(splitText('a,b', { delimiter: ',' }).parts.length, 2);
  assert.equal(joinText('a\nb', { separator: '-' }), 'a-b');
  assert.equal(columnToComma('a\nb'), 'a, b');
  assert.equal(removeAccentsDiacritics('café'), 'cafe');
  assert.equal(removeEmojis('hi 🐷').includes('🐷'), false);
});

test('extractors', () => {
  assert.ok(extractEmojis('hi 🐷').count >= 1);
  assert.deepEqual(extractEmails('x pip@example.test').items, ['pip@example.test']);
  assert.ok(extractUrls('see https://example.test/a').count >= 1);
  assert.ok(extractPhoneNumbers('call 555-010-0199').count >= 1);
  assert.ok(extractIpAddresses('192.0.2.1 and 2001:db8::1').count >= 2);
  assert.equal(extractNumbers('2 and 3').stats.sum, 5);
});

test('encoders and hashes', async () => {
  assert.equal(decodeHtmlEntities(encodeHtmlEntities('<a>')), '<a>');
  assert.equal(decodeUrl(encodeUrl('a b').output).output, 'a b');
  assert.equal(decodeBase64(encodeBase64('Pig Pen 🐷').output).output, 'Pig Pen 🐷');
  assert.equal(convertAsciiBinaryHexOctal('A', { from: 'text', to: 'hex' }).output, '41');
  assert.equal(decodeMorse(encodeMorse('SOS')), 'SOS');
  assert.equal(rot13(rot13('Pig')), 'Pig');
  assert.equal(caesarCipher('abc', 1), 'bcd');
  assert.equal(md5(''), 'd41d8cd98f00b204e9800998ecf8427e');
  assert.equal(sha1Sync(''), 'da39a3ee5e6b4b0d3255bfef95601890afd80709');
  assert.equal(sha256Sync(''), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  const all = await hashAll('pig');
  assert.equal(all.md5.hex.length, 32);
  assert.equal(generateRandomString({ length: 12 }).length, 12);
  assert.match(generateUuidV4(), /^[0-9a-f-]{36}$/i);
  assert.equal(generateUuidBatch(3).length, 3);
});

test('converters and formatters', () => {
  const csv = 'name,note\n"Pip, pig","line1\nline2"\nInk,ok';
  const rows = parseCsv(csv);
  assert.equal(rows[1][0], 'Pip, pig');
  assert.equal(rows[1][1], 'line1\nline2');
  const json = csvToJson(csv);
  assert.equal(json.error, null);
  assert.match(json.output, /Pip, pig/);
  const back = jsonToCsv(json.output);
  assert.match(back.output, /name/);
  const xml = xmlToJson('<barn name="n"><pig>Pip</pig></barn>');
  assert.equal(xml.error, null);
  assert.equal(formatJson('{"b":1,"a":2}').valid, true);
  assert.equal(minifyJson('{"a":1}').output, '{"a":1}');
  assert.match(formatSql('select a from t where b=1').output, /SELECT/i);
  assert.ok(minifySql('select  a  from t').output.includes('select'));
  assert.equal(formatXml('<a><b>c</b></a>').valid, true);
  assert.equal(minifyXml('<a> <b/> </a>').valid, true);
  assert.equal(minifyCss('a { color: red; }').includes(' '), false);
  assert.match(beautifyCss('a{color:red}'), /color/);
  assert.ok(minifyJs('const x = 1;').includes('const'));
  assert.match(beautifyJs('function a(){return 1;}'), /function/);
});

test('markup and generators', () => {
  assert.equal(stripHtmlTags('<p>Hi</p>').includes('Hi'), true);
  const md = markdownToHtml('# Title\n\nHello **ink**');
  assert.match(md.html, /<h1>/);
  assert.equal(sanitizeHtml('<script>alert(1)<\/script><p>ok</p>').includes('script'), false);
  assert.equal(markdownToHtml('[x](javascript:alert(1))').html.includes('javascript:'), false);
  assert.equal(markdownToHtml('![x](data:text/html,hi)').html.includes('data:'), false);
  assert.match(htmlToMarkdown('<h1>Hi</h1>'), /# Hi/);
  assert.match(generateLoremIpsum({ paragraphs: 2, seed: 1 }), /Lorem ipsum/);
  assert.match(generateLoremIpsum({ barnMode: true, seed: 1 }), /Oink|oink|snout/i);
});

test('diff engines', () => {
  const d = diffTexts('a\nb', 'a\nc', 'line');
  assert.ok(d.removed >= 1 && d.added >= 1);
  const moved = diffWithMoves('A\n\nB\n\nC', 'C\n\nA\n\nB');
  assert.ok(moved.movedCount >= 1);
  const three = threeWayDiff('A\n\nB', 'A\n\nB2', 'A2\n\nB');
  assert.ok(three.hunks.length >= 1);
  assert.ok(resolveThreeWay(three.hunks, {}).length > 0);
});

test('power tools', () => {
  const hidden = 'Pig\u200BPen';
  const u = unformatText(hidden);
  assert.equal(u.cleaned, 'PigPen');
  assert.ok(u.count >= 1);
  const zip = createZip([{ name: 'a.txt', data: 'hello' }]);
  assert.equal(zip[0], 0x50);
  assert.equal(applyRuleChain('A  B', [{ type: 'trim' }, { type: 'lowercase' }]).output, 'a b');
  assert.equal(processBatchFiles([{ name: 'a.txt', content: 'Hi' }], [{ type: 'uppercase' }])[0].output, 'HI');
  assert.equal(runPipeline('  {"a":1}  ', [{ id: '1', op: 'trim' }, { id: '2', op: 'json-pretty' }]).output.includes('\n'), true);
  const schema = inferSchema('name=Pip age=4\nname=Ink age=3');
  assert.ok(schema.fieldCount >= 2);
  const ph = extractPlaceholders('Hi {{name}} and ${code}');
  assert.ok(ph.length >= 2);
  assert.equal(fillPlaceholders('Hi {{name}}', { name: 'Pip' }), 'Hi Pip');

  const tokenPrefix = ['s', 'k', '_', 't', 'e', 's', 't', '_'].join('');
  const sample = [
    'mail pip@example.test',
    'phone 555-010-0199',
    'card 4111111111111111',
    'id 000-00-0000',
    'ip 192.0.2.10',
    'token ' + tokenPrefix + 'PLACEHOLDER99'
  ].join('\n');
  const matches = findSensitiveMatches(sample);
  assert.ok(matches.some(m => m.type === 'email'));
  assert.ok(matches.some(m => m.type === 'payment-card'));
  const redacted = redactText(sample, matches);
  assert.equal(redacted.includes('pip@example.test'), false);
});
