# Wordee

Play it: https://nitinsardana.github.io/wordee/

A six-letter word game with six tries and a riddle to start from. Open `index.html` in a browser; there is nothing to install and it works offline.

Each game picks a random word and opens with a tough riddle. You then pick a place from 1 to 6 and get the right letter there for free; it stays locked in while you type the other five. Every other letter has its own riddle; one arrives after each missed line, and tapping a ? gets one early without using a try.

Add words in `answers.js` (six letters, a tough riddle, and the plain meaning shown at the end). Run the tests with `node --test`.

Guess list: `an-array-of-english-words` (MIT). Fonts: Bowlby One and Familjen Grotesk (SIL OFL).
