// Pure rules, no page access, so they can be tested on their own.
function scoreGuess(guess, answer) {
  const result = Array(guess.length).fill('absent');
  const left = {};
  for (let i = 0; i < answer.length; i++) {
    if (guess[i] === answer[i]) result[i] = 'correct';
    else left[answer[i]] = (left[answer[i]] || 0) + 1;
  }
  for (let i = 0; i < guess.length; i++) {
    if (result[i] !== 'correct' && left[guess[i]] > 0) { result[i] = 'present'; left[guess[i]]--; }
  }
  return result;
}
// Words not yet played come first; once all are used, start over without an immediate repeat.
function pickWord(words, seen, random = Math.random) {
  let pool = words.filter(w => !seen.includes(w));
  const fresh = pool.length > 0;
  if (!fresh) pool = words.filter(w => w !== seen[seen.length - 1]);
  const word = pool[Math.floor(random() * pool.length)];
  return { word, seen: fresh ? [...seen, word] : [word] };
}
// One riddle per position, starting at a random riddle and never repeating within a word.
function letterClues(word, riddles, random = Math.random) {
  const start = {}, used = {};
  return [...word].map(ch => {
    const list = riddles[ch];
    start[ch] ??= Math.floor(random() * list.length);
    used[ch] = (used[ch] ?? -1) + 1;
    return list[(start[ch] + used[ch]) % list.length];
  });
}
// The player types five letters; the free one sits locked at its place.
function withFree(typed, free, letter) { return typed.slice(0, free) + letter + typed.slice(free); }
if (typeof module !== 'undefined') module.exports = { scoreGuess, pickWord, letterClues, withFree };
