const SIZE = 6, TRIES = 6, ROLL_MS = 750, STAGGER_MS = 110;
const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
const accepted = w => WORDS.has(w) || Object.hasOwn(ANSWERS, w);
const PAGE_COLORS = ['#b8a6f2', '#f58fb0', '#7cc3ea', '#ff9b62', '#b7cf57', '#74d2b4'];
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const PIPS = { 1:[5], 2:[3,7], 3:[3,5,7], 4:[1,3,7,9], 5:[1,3,5,7,9], 6:[1,3,4,6,7,9] };
function pips(n) {
  const box = el('span', 'pips'); box.setAttribute('aria-hidden', 'true');
  for (const p of PIPS[n]) { const i = el('i'); i.style.gridArea = `${Math.ceil(p / 3)}/${(p - 1) % 3 + 1}`; box.append(i); }
  return box;
}

// Remember played words so they don't repeat. The game still works if storage is unavailable.
let memory = [];
function loadSeen() { try { const v = JSON.parse(localStorage.getItem('wordee:seen')); if (Array.isArray(v)) return v; } catch {} return memory; }
function saveSeen(seen) { memory = seen; try { localStorage.setItem('wordee:seen', JSON.stringify(seen)); } catch {} }

let g = null; // the current game
let quitArmed = false;
let color = Math.floor(Math.random() * PAGE_COLORS.length);

function say(text) { $('message').textContent = text; }

/* ---------- game ---------- */
function start() {
  const { word, seen } = pickWord(Object.keys(ANSWERS), loadSeen());
  saveSeen(seen);
  g = { word, guess: '', row: 0, clues: letterClues(word, LETTER_RIDDLES), asked: new Set(), free: -1, busy: false, over: false };
  color = (color + 1) % PAGE_COLORS.length;
  document.body.style.setProperty('--page', PAGE_COLORS[color]);
  $('clue').textContent = ANSWERS[word][0];
  $('letter-clues').replaceChildren();
  $('tip').textContent = 'First, pick a place from 1 to 6. You get the right letter there for free.';
  $('asks').classList.add('choosing');
  $('board').classList.add('choosing');
  $('result').hidden = true;
  $('clues').hidden = $('tip').hidden = $('quit').hidden = false;
  disarmQuit();
  $('asks').replaceChildren(...Array.from({ length: SIZE }, (_, i) => {
    const b = el('button', '', String(i + 1));
    b.type = 'button'; b.style.gridColumn = i + 2;
    b.setAttribute('aria-label', `Show letter ${i + 1} for free`);
    b.onmousedown = e => e.preventDefault(); // keep focus where it is, so Enter still submits
    b.onclick = () => g.free < 0 ? chooseStart(i) : ask(i);
    return b;
  }));
  $('board').replaceChildren(...Array.from({ length: TRIES }, (_, r) => {
    const row = el('div', 'row'); row.setAttribute('role', 'img');
    row.append(pips(r + 1), ...Array.from({ length: SIZE }, () => el('div', 'cell')));
    return row;
  }));
  document.querySelectorAll('#keys button').forEach(b => { b.classList.remove('correct', 'present', 'absent'); if (b.dataset.k.length === 1) b.setAttribute('aria-label', b.dataset.k); });
  say(''); drawRow();
  $('title').focus({ preventScroll: true });
}

function makeDie(letter) {
  const d = el('div', 'die');
  for (const side of ['front', 'top', 'back', 'under', 'left', 'right']) d.append(el('span', side, side === 'front' || side === 'top' ? letter : ''));
  return d;
}

function drawRow(popAt = -1) {
  const rows = [...$('board').children];
  rows.forEach((r, i) => {
    r.classList.toggle('now', i === g.row && !g.over);
    if (i > g.row) r.setAttribute('aria-label', `Try ${i + 1}, empty`);
  });
  if (g.over) return;
  const letters = Array.from({ length: SIZE }, (_, i) => i === g.free ? g.word[i] : g.guess[g.free >= 0 && i > g.free ? i - 1 : i]);
  rows[g.row].setAttribute('aria-label', `Try ${g.row + 1}: ${letters.map(l => l ? l.toUpperCase() : 'blank').join(' ')}`);
  rows[g.row].querySelectorAll('.cell').forEach((cell, i) => {
    cell.replaceChildren();
    if (!letters[i]) return;
    const d = makeDie(letters[i]);
    if (i === g.free) d.classList.add('locked');
    if (i === popAt) d.classList.add('pop');
    cell.append(d);
  });
}

function press(k) {
  if (!g || g.over || g.busy) return;
  disarmQuit();
  if (g.free < 0) return say('Pick a place from 1 to 6 first.');
  if (k === 'enter') return submit();
  if (k === 'back') g.guess = g.guess.slice(0, -1);
  else if (g.guess.length < SIZE - 1) g.guess += k;
  else return;
  const last = g.guess.length - 1;
  say(''); drawRow(k === 'back' ? -1 : last < g.free ? last : last + 1);
}

function reject(text) {
  say(text);
  const row = $('board').children[g.row];
  row.classList.remove('shake'); void row.offsetWidth; row.classList.add('shake');
}

function submit() {
  if (g.guess.length < SIZE - 1) return reject(`Needs six letters. You have ${g.guess.length + 1}.`);
  const game = g, guess = withFree(g.guess, g.free, g.word[g.free]);
  if (!accepted(guess)) return reject(`${guess.toUpperCase()} isn't in the word list.`);
  const marks = scoreGuess(guess, g.word), row = $('board').children[g.row];
  row.querySelectorAll('.cell').forEach((cell, i) => {
    const d = cell.firstChild;
    d.classList.remove('pop');
    d.querySelector('.top').classList.add(marks[i]);
    d.style.setProperty('--d', i * STAGGER_MS + 'ms');
    void d.offsetWidth; d.classList.add('rolled');
  });
  const spoken = { correct: 'right spot', present: 'wrong spot', absent: 'not in the word' };
  const text = marks.map((m, i) => `${guess[i].toUpperCase()} ${spoken[m]}`).join(', ');
  row.setAttribute('aria-label', `Try ${g.row + 1}: ${text}`);
  g.busy = true;
  setTimeout(() => { if (g === game) settle(guess, marks); }, calm.matches ? 0 : ROLL_MS + STAGGER_MS * (SIZE - 1));
}

function settle(guess, marks) {
  const rank = { absent: 1, present: 2, correct: 3 }, spoken = { correct: 'right spot', present: 'in the word', absent: 'not in the word' };
  marks.forEach((m, i) => {
    const b = document.querySelector(`#keys [data-k="${guess[i]}"]`);
    const old = ['correct', 'present', 'absent'].find(c => b.classList.contains(c));
    if (old && rank[old] >= rank[m]) return;
    b.classList.remove('correct', 'present', 'absent'); b.classList.add(m);
    b.setAttribute('aria-label', `${guess[i]}, ${spoken[m]}`);
  });
  g.busy = false;
  const won = guess === g.word;
  if (won || g.row === TRIES - 1) return finish(won);
  g.row++; g.guess = '';
  drawRow();
}

function finish(won, gaveUp = false) {
  g.over = true;
  $('asks').classList.remove('choosing'); $('board').classList.remove('choosing');
  const tries = g.row + 1, asked = g.asked.size;
  const how = won ? `You got it in ${tries} ${tries === 1 ? 'try' : 'tries'}${asked ? ` with ${asked} letter ${asked === 1 ? 'riddle' : 'riddles'}` : ''}.` : gaveUp ? 'That was the word.' : 'That was the word. Out of tries this time.';
  $('result-text').replaceChildren(el('b', '', g.word), `${ANSWERS[g.word][1]}. ${how}`);
  $('clues').hidden = $('quit').hidden = true; $('result').hidden = false;
  document.querySelectorAll('#asks button').forEach(b => { b.disabled = true; });
  say(won ? 'Solved!' : `The word was ${g.word.toUpperCase()}.`);
  drawRow();
  $('again').focus({ preventScroll: true });
}

/* ---------- the free first letter: the player picks where ---------- */
function chooseStart(i) {
  if (g.over || g.free >= 0) return;
  disarmQuit();
  g.free = i;
  const letter = g.word[i];
  $('asks').classList.remove('choosing'); $('board').classList.remove('choosing');
  [...$('asks').children].forEach((b, n) => {
    b.textContent = n === i ? letter.toUpperCase() : '?';
    b.classList.toggle('free', n === i); b.disabled = n === i;
    b.setAttribute('aria-label', n === i ? `Letter ${n + 1} is ${letter}` : `Riddle for letter ${n + 1}`);
  });
  const key = document.querySelector(`#keys [data-k="${letter}"]`);
  key.classList.add('correct'); key.setAttribute('aria-label', `${letter}, right spot`);
  $('tip').textContent = 'Now type the other five letters. Stuck? Tap a question mark for a riddle about that letter.';
  say(`Letter ${i + 1} is ${letter.toUpperCase()}.`);
  drawRow();
  $('title').focus({ preventScroll: true });
}
$('board').onclick = e => {
  const cell = e.target.closest('.cell');
  if (cell && g.free < 0) chooseStart([...cell.parentNode.querySelectorAll('.cell')].indexOf(cell));
};

/* ---------- letter riddles: one per letter, none uses a try ---------- */
function ask(i) {
  if (g.over) return;
  disarmQuit();
  const list = $('letter-clues');
  $('tip').hidden = true;
  if (!g.asked.has(i)) {
    g.asked.add(i);
    const li = el('li'); li.dataset.i = i;
    li.append(el('b', '', String(i + 1)), g.clues[i]);
    list.insertBefore(li, [...list.children].find(n => Number(n.dataset.i) > i) || null);
    const b = $('asks').children[i]; b.classList.add('asked'); b.textContent = i + 1;
  }
  // Small screens show only the riddle asked for last; tapping a number brings it back.
  [...list.children].forEach(n => n.classList.toggle('current', Number(n.dataset.i) === i));
}

/* ---------- giving up: ask once ---------- */
function disarmQuit() { quitArmed = false; $('quit').textContent = 'Give up'; }
$('quit').onmousedown = e => e.preventDefault(); // keep focus where it is, so Enter still submits
$('quit').onclick = e => {
  if (g.over || g.busy || e.detail > 1) return; // a double-click must not skip the question
  if (quitArmed) return finish(false, true);
  quitArmed = true; $('quit').textContent = 'Show the answer?';
};
$('again').onclick = start;

/* ---------- keyboards ---------- */
['qwertyuiop', 'asdfghjkl', '>zxcvbnm<'].forEach(line => {
  const row = el('div', 'krow');
  for (const ch of line) {
    const special = { '>': ['enter', 'Enter'], '<': ['back', 'Delete'] }[ch];
    const b = el('button', special ? 'wide' : '', special ? special[1] : ch);
    b.type = 'button'; b.dataset.k = special ? special[0] : ch;
    b.onmousedown = e => e.preventDefault(); // keep focus where it is, so Enter still submits
    b.onclick = () => press(b.dataset.k);
    row.append(b);
  }
  $('keys').append(row);
});
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Enter' && e.repeat) return e.preventDefault(); // a held Enter must not click the next button
  if (g.free < 0 && /^[1-6]$/.test(e.key)) chooseStart(Number(e.key) - 1);
  else if (e.key === 'Enter') { if (e.target.tagName !== 'BUTTON') { e.preventDefault(); press('enter'); } }
  else if (e.key === 'Backspace' || /^[a-z]$/i.test(e.key)) {
    // Typing takes focus off any button, so the next Enter submits the guess instead of clicking it.
    if (!g.over && e.target.tagName === 'BUTTON') $('title').focus({ preventScroll: true });
    press(e.key === 'Backspace' ? 'back' : e.key.toLowerCase());
  }
});

start();
