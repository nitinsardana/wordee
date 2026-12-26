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

// The game in progress survives a reload.
function saveGame() {
  const { word, clues, free, guess, lines, asked, hint, tapped, looks } = g;
  try {
    if (g.over) localStorage.removeItem('wordee:game');
    else localStorage.setItem('wordee:game', JSON.stringify({ word, clues, free, guess, lines, asked: [...asked], hint, tapped, looks: looks.map(l => LOOKS.indexOf(l)), color }));
  } catch {}
}
function loadGame() { try { return readGame(localStorage.getItem('wordee:game'), ANSWERS, LETTER_RIDDLES); } catch { return null; } }

let g = null; // the current game
let quitArmed = false;
let color = Math.floor(Math.random() * PAGE_COLORS.length);

function say(text) { $('message').textContent = text; }

/* ---------- the show: faces, jokes, confetti, backdrop ---------- */
const any = list => list[Math.floor(Math.random() * list.length)];
const shuffled = list => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// Each column gets its own character for the whole game. Drawn on a 100 x 100 tile.
const eye = (x, y = 9) => `<g class="eye"><circle class="white" cx="${x}" cy="${y}" r="13"/><circle class="pupil" cx="${x}" cy="${y}" r="6.5"/><path class="cross" d="M${x - 6} ${y - 6}l12 12m0-12l-12 12"/></g>`;
const SMILE = '<path class="line" d="M34 82q16 13 32 0"/>';
const LOOKS = [
  { eyes: eye(32) + eye(60), extra: '<path class="ink" d="M32 79h36q-2 17-18 17t-18-17z"/><path class="tongue" d="M44 88h15v11q-7.5 9-15 0z"/>' },
  { eyes: '', extra: '<path class="ink shades" d="M12 0h70v5l-5 1q-1 17-14 17T49 8h-4Q44 23 31 23T17 6l-5-1z"/><path class="glint" d="M23 7l5 9M56 7l5 9"/>' + SMILE },
  { eyes: eye(32) + eye(60), extra: '<path class="ink" d="M50 80q-9-7-18 1-7 6-14 0 3 14 16 13 11-1 16-8 5 7 16 8 13 1 16-13-7 6-14 0-9-8-18-1z"/>' },
  { eyes: eye(32) + eye(60), extra: '<circle class="gold" cx="60" cy="9" r="17"/><path class="gold" d="M76 14q8 20 2 42"/>' + SMILE },
  { eyes: eye(32) + eye(60), extra: '<path class="line" d="M32 80h36"/><path class="white" d="M41 80h9v13h-9zM50 80h9v13h-9z"/>' },
  { eyes: eye(28, 11) + eye(60, 5), extra: '<ellipse class="ink" cx="50" cy="87" rx="8" ry="7"/><path class="line" d="M18-10l18 4M54-15l17-3"/>' },
];
const LIMBS = '<g class="limbs"><path class="line" d="M32 98v20h-10M68 98v20h10"/><path class="line arm-l" d="M3 55q-16-4-15-24"/><path class="line arm-r" d="M97 55q16-4 15-24"/></g>';
function makeFace(look) {
  const box = el('span', 'guy'); box.setAttribute('aria-hidden', 'true');
  box.style.setProperty('--blink', -Math.random() * 5 + 's');
  box.innerHTML = `<svg viewBox="0 0 100 100">${LIMBS}${look.eyes}${look.extra}</svg>`;
  return box;
}

const DANCES = ['hop', 'twist', 'shimmy'];
function party(cell, n) {
  cell.classList.remove('party');
  void cell.offsetWidth;
  cell.style.setProperty('--wait', n * 90 + 'ms');
  cell.style.setProperty('--dance', DANCES[n % DANCES.length]);
  cell.classList.add('party');
  setTimeout(() => cell.classList.remove('party'), 1550 + n * 90); // or the limbs would replay on every redraw
}

let bubble = null, bubbleTimer = 0;
function hush() { clearTimeout(bubbleTimer); bubble?.remove(); bubble = null; $('joke').textContent = ''; }
// Letters take turns. The bubble hangs below its tile, over the empty next row, and typing dismisses it.
function joke(turns) {
  hush();
  const [[cell, letter], ...rest] = turns;
  const text = any(JOKES[letter]), tray = $('tray').getBoundingClientRect();
  bubble = el('div', 'bubble', text); bubble.setAttribute('aria-hidden', 'true');
  $('tray').append(bubble);
  const middle = cell.offsetLeft + cell.offsetWidth / 2, half = bubble.offsetWidth / 2;
  const x = Math.min(Math.max(middle, half + 6), tray.width - half - 6);
  bubble.style.left = x + 'px';
  bubble.style.top = cell.offsetTop + cell.offsetHeight * 1.24 + 'px';
  bubble.style.setProperty('--tail', middle - x + half + 'px');
  $('joke').textContent = text;
  bubbleTimer = setTimeout(rest.length ? () => joke(rest) : hush, rest.length ? 2200 : 3200);
}

function confetti() {
  if (calm.matches) return;
  const layer = el('div', 'confetti'); layer.setAttribute('aria-hidden', 'true');
  document.body.append(layer);
  const from = $('tray').getBoundingClientRect(), runs = [];
  for (let i = 0; i < 54; i++) {
    const bit = el('i', ['', 'round', 'green', 'amber'][i % 4]); layer.append(bit);
    const x = from.left + from.width * Math.random(), y = from.top + from.height * .35;
    const side = (Math.random() - .5) * 420, up = 160 + Math.random() * 260, turn = (Math.random() - .5) * 1400;
    runs.push(bit.animate([
      { transform: `translate(${x}px, ${y}px) scale(0)`, easing: 'cubic-bezier(.1,.7,.4,1)' },
      { transform: `translate(${x + side * .6}px, ${y - up}px) rotate(${turn * .4}deg) scale(1)`, offset: .35, easing: 'cubic-bezier(.5,0,.9,.6)' },
      { transform: `translate(${x + side}px, ${innerHeight + 40}px) rotate(${turn}deg) scale(1)` },
    ], { duration: 1700 + Math.random() * 1200, delay: Math.random() * 250, fill: 'both' }).finished);
  }
  Promise.allSettled(runs).then(() => layer.remove());
}

// Every eye on the page follows the pointer, or the tile being typed.
function lookAt(x, y) {
  if (calm.matches) return;
  document.documentElement.style.setProperty('--ex', x.toFixed(2));
  document.documentElement.style.setProperty('--ey', y.toFixed(2));
}
addEventListener('pointermove', e => lookAt(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1), { passive: true });

[...'Wordee'].forEach((ch, i) => {
  const s = el('span', '', ch); s.setAttribute('aria-hidden', 'true'); s.style.setProperty('--n', i);
  if (ch === 'o') s.append(el('i', 'peep'));
  $('title').append(s);
});
for (let n = 1; n <= 5; n++) {
  const d = el('div', 'big-die b' + n);
  ['front', 'back', 'under', 'top', 'left', 'right'].forEach((side, i) => { const f = el('span', side); f.append(pips(i + 1)); d.append(f); });
  $('backdrop').append(d);
}

/* ---------- game ---------- */
function start(saved = null) {
  let word = saved?.word;
  if (!saved) { const next = pickWord(Object.keys(ANSWERS), loadSeen()); word = next.word; saveSeen(next.seen); }
  hush();
  $('board').classList.remove('faint');
  $('title').classList.remove('wave');
  g = { word, guess: '', row: 0, lines: [], clues: saved?.clues ?? letterClues(word, LETTER_RIDDLES), asked: new Set(), hint: -1, tapped: 0, free: -1, found: new Set(), looks: saved ? saved.looks.map(i => LOOKS[i]) : shuffled(LOOKS), busy: false, over: false };
  color = saved ? saved.color : (color + 1) % PAGE_COLORS.length;
  document.body.style.setProperty('--page', PAGE_COLORS[color]);
  $('clue').textContent = ANSWERS[word][0];
  $('letter-clues').replaceChildren();
  $('tip').classList.add('flash');
  $('tip').textContent = 'Pick a place, 1 to 6, for a free right letter!';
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
  if (saved) resume(saved);
  saveGame();
  if (!g.over) $('title').focus({ preventScroll: true });
}

// Put a saved game back as it was, without replaying the show.
function resume(saved) {
  if (saved.free < 0) return;
  placeFree(saved.free);
  g.tapped = saved.tapped;
  for (const guess of saved.lines) {
    const marks = scoreGuess(guess, g.word), row = $('board').children[g.row];
    row.querySelectorAll('.cell').forEach((cell, i) => {
      const d = makeDie(guess[i]);
      d.classList.add('rolled'); d.querySelector('.top').classList.add(marks[i]);
      cell.replaceChildren(d);
      if (marks[i] === 'correct') { g.found.add(i); cell.append(makeFace(g.looks[i])); }
    });
    row.setAttribute('aria-label', spokenLine(g.row, guess, marks));
    markKeys(guess, marks);
    g.lines.push(guess);
    if (guess === g.word || g.row === TRIES - 1) return finish(guess === g.word); // it was closed while the last dice rolled
    g.row++;
  }
  saved.asked.forEach(i => ask(i, true));
  if (saved.hint >= 0) ask(saved.hint, true);
  if (saved.asked.length - saved.tapped < saved.lines.length) { // closed before the last line's hint arrived
    const due = g.clues.findIndex((_, i) => !g.found.has(i) && !g.asked.has(i));
    if (due >= 0) ask(due, true);
  }
  g.guess = saved.guess;
  drawRow();
  say('Welcome back. Your game is just as you left it.');
}

function makeDie(letter) {
  const d = el('div', 'die');
  for (const side of ['front', 'top', 'back', 'under', 'left', 'right']) {
    const face = el('span', side, side === 'front' || side === 'top' ? letter : '');
    const blank = { back: 6, under: 5, left: 3, right: 4 }[side];
    if (blank) face.append(pips(blank));
    d.append(face);
  }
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
    if (i === g.free) cell.append(makeFace(g.looks[i]));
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
  lookAt(Math.min(last + 1, 5) / 2.5 - 1, .7);
  hush(); say(''); drawRow(k === 'back' ? -1 : last < g.free ? last : last + 1);
  saveGame();
}

function spokenLine(n, guess, marks) {
  const spoken = { correct: 'right spot', present: 'wrong spot', absent: 'not in the word' };
  return `Try ${n + 1}: ${marks.map((m, i) => `${guess[i].toUpperCase()} ${spoken[m]}`).join(', ')}`;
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
    cell.querySelector('.guy')?.remove(); // it hides while the die rolls
    d.classList.remove('pop');
    d.querySelector('.top').classList.add(marks[i]);
    d.style.setProperty('--d', i * STAGGER_MS + 'ms');
    void d.offsetWidth; d.classList.add('rolled');
  });
  row.setAttribute('aria-label', spokenLine(g.row, guess, marks));
  g.busy = true;
  g.lines.push(guess); g.guess = '';
  saveGame(); // before the dice land, so a reload cannot take the line back
  setTimeout(() => { if (g === game) settle(guess, marks); }, calm.matches ? 0 : ROLL_MS + STAGGER_MS * (SIZE - 1));
}

function markKeys(guess, marks) {
  const rank = { absent: 1, present: 2, correct: 3 }, spoken = { correct: 'right spot', present: 'in the word', absent: 'not in the word' };
  marks.forEach((m, i) => {
    const b = document.querySelector(`#keys [data-k="${guess[i]}"]`);
    const old = ['correct', 'present', 'absent'].find(c => b.classList.contains(c));
    if (old && rank[old] >= rank[m]) return;
    b.classList.remove('correct', 'present', 'absent'); b.classList.add(m);
    b.setAttribute('aria-label', `${guess[i]}, ${spoken[m]}`);
  });
}

function settle(guess, marks) {
  markKeys(guess, marks);
  g.busy = false;
  const cells = [...$('board').children[g.row].querySelectorAll('.cell')];
  const fresh = marks.flatMap((m, i) => m === 'correct' && !g.found.has(i) ? [i] : []);
  marks.forEach((m, i) => {
    if (m === 'correct') cells[i].append(makeFace(g.looks[i]));
    else cells[i].classList.add(m === 'present' ? 'fidget' : 'slump');
  });
  fresh.forEach((i, n) => { g.found.add(i); party(cells[i], n); });
  const won = guess === g.word;
  if (won || g.row === TRIES - 1) return finish(won);
  if (fresh.length) joke(fresh.map(i => [cells[i], guess[i]]));
  const missing = g.clues.flatMap((_, i) => g.found.has(i) ? [] : [i]);
  const next = missing.find(i => !g.asked.has(i)) ?? missing[0] ?? -1; // nothing new left: repeat one
  g.row++; g.guess = '';
  drawRow();
  if (next >= 0) { // every missed line earns a hint about a letter still to find
    ask(next, true);
    say(matchMedia('(max-width: 860px), (max-height: 480px)').matches ? `Hint for letter ${next + 1} is by the riddle` : `Hint for letter ${next + 1}: ${g.clues[next]}`);
  } else say('You have found every place. Now put them together!');
  saveGame();
}

function finish(won, gaveUp = false) {
  g.over = true;
  saveGame();
  $('asks').classList.remove('choosing'); $('board').classList.remove('choosing');
  const tries = g.row + 1, asked = g.tapped;
  const how = won ? `You got it in ${tries} ${tries === 1 ? 'try' : 'tries'}${asked ? ` with ${asked} extra ${asked === 1 ? 'hint' : 'hints'}` : ''}.` : gaveUp ? 'That was the word.' : 'That was the word. Out of tries this time.';
  $('result-text').replaceChildren(el('b', '', g.word), `${ANSWERS[g.word][1]}. ${how}`);
  $('clues').hidden = $('quit').hidden = true; $('result').hidden = false;
  document.querySelectorAll('#asks button').forEach(b => { b.disabled = true; });
  hush();
  if (won) {
    $('board').children[g.row].querySelectorAll('.cell').forEach(party);
    $('title').classList.add('wave');
    confetti();
  } else {
    document.querySelectorAll('.party').forEach(c => c.classList.remove('party'));
    $('board').classList.add('faint');
  }
  say(won ? any(WIN_LINES) : `The word was ${g.word.toUpperCase()}. ${any(LOSS_LINES)}`);
  drawRow();
  $('again').focus({ preventScroll: true });
}

/* ---------- the free first letter: the player picks where ---------- */
function placeFree(i) {
  g.free = i; g.found.add(i);
  const letter = g.word[i];
  $('asks').classList.remove('choosing'); $('board').classList.remove('choosing');
  [...$('asks').children].forEach((b, n) => {
    b.textContent = n === i ? letter.toUpperCase() : '?';
    b.classList.toggle('free', n === i); b.disabled = n === i;
    b.setAttribute('aria-label', n === i ? `Letter ${n + 1} is ${letter}` : `Riddle for letter ${n + 1}`);
  });
  const key = document.querySelector(`#keys [data-k="${letter}"]`);
  key.classList.add('correct'); key.setAttribute('aria-label', `${letter}, right spot`);
  $('tip').classList.remove('flash');
  $('tip').textContent = 'Now type the other five letters. You get a hint after each line, or tap a ? to get one early.';
}
function chooseStart(i) {
  if (g.over || g.free >= 0) return;
  disarmQuit();
  placeFree(i);
  const letter = g.word[i];
  say(`Letter ${i + 1} is ${letter.toUpperCase()}.`);
  drawRow();
  saveGame();
  const cell = $('board').children[g.row].querySelectorAll('.cell')[i];
  party(cell, 0); joke([[cell, letter]]);
  $('title').focus({ preventScroll: true });
}
$('board').onclick = e => {
  const cell = e.target.closest('.cell');
  if (cell && g.free < 0) chooseStart([...cell.parentNode.querySelectorAll('.cell')].indexOf(cell));
};

/* ---------- hints: one riddle per letter. One arrives after each missed line; tapping ? gets one early ---------- */
function ask(i, earned = false) {
  if (g.over) return;
  disarmQuit();
  const list = $('letter-clues');
  $('tip').hidden = true;
  if (!g.asked.has(i)) {
    g.asked.add(i);
    if (!earned) g.tapped++;
    const li = el('li'); li.dataset.i = i;
    li.append(el('b', '', String(i + 1)), g.clues[i]);
    list.insertBefore(li, [...list.children].find(n => Number(n.dataset.i) > i) || null);
    const b = $('asks').children[i]; b.classList.add('asked'); b.textContent = i + 1;
  }
  g.hint = i;
  saveGame();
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
$('again').onclick = () => start();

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

start(loadGame());
