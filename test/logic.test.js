const test = require('node:test'), assert = require('node:assert');
const { scoreGuess, pickWord, letterClues, withFree } = require('../logic.js');
const { ANSWERS, LETTER_RIDDLES } = require('../answers.js');
const s = (g, a) => scoreGuess(g, a).map(x => x[0]).join('');
test('scoring, including repeated letters', () => {
  assert.equal(s('guitar', 'guitar'), 'cccccc');
  assert.equal(s('banana', 'cashew'), 'acaaaa');
  assert.equal(s('eleven', 'cheese'), 'pacapa');
  assert.equal(s('aabbbb', 'ccaacc'), 'ppaaaa');
  assert.equal(s('aaabbb', 'cacccc'), 'acaaaa');
});
test('answers are six letters, and no riddle leaks the word', () => {
  assert.ok(Object.keys(ANSWERS).length >= 198);
  for (const [w, texts] of Object.entries(ANSWERS)) {
    assert.match(w, /^[a-z]{6}$/);
    assert.equal(texts.length, 2);
    for (const t of texts) assert.ok(t.length > 5 && !t.toLowerCase().includes(w), w);
  }
});
test('every letter of every answer has its own riddle', () => {
  for (const w of Object.keys(ANSWERS)) for (const r of [0, .5, .99]) {
    const clues = letterClues(w, LETTER_RIDDLES, () => r);
    clues.forEach((c, i) => assert.ok(LETTER_RIDDLES[w[i]].includes(c)));
    assert.equal(new Set(clues).size, 6, w);
    for (const c of clues) assert.ok(!c.toLowerCase().includes(w), w);
  }
});
test('every letter has jokes to tell', () => {
  const { JOKES } = require('../jokes.js');
  for (const ch of 'abcdefghijklmnopqrstuvwxyz') assert.ok(JOKES[ch].length >= 2 && JOKES[ch].every(j => j.length < 44), ch);
});
test('the free letter stays at its place while the rest is typed around it', () => {
  for (let i = 0; i < 6; i++) assert.equal(withFree('salmon'.slice(0, i) + 'salmon'.slice(i + 1), i, 'salmon'[i]), 'salmon');
});
test('no word repeats until all have been played', () => {
  const words = ['a', 'b', 'c']; const got = []; let seen = [];
  for (let i = 0; i < 3; i++) { const r = pickWord(words, seen); got.push(r.word); seen = r.seen; }
  assert.deepEqual([...got].sort(), words);
  assert.notEqual(pickWord(words, seen).word, got[2]);
});
