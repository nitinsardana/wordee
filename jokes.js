// What a letter says when it turns up in the right spot.
const JOKES = {
a: ["Eh? Eh! I was right here.", "Grade A guess. I marked it myself."],
b: ["Bee-have! I was napping.", "Plan B worked. It usually does."],
c: ["Long time no C.", "C? Told you so."],
d: ["D-lighted to meet you.", "Finally, a D to be proud of."],
e: ["I'm in everything. It's exhausting.", "E-ureka! Mind the bathwater."],
f: ["F for fantastic. Tell my teacher.", "Press F to pay respects."],
g: ["Gee, thanks.", "G whizz, that tickled."],
h: ["H-ello! Wipe your feet.", "Aitch you glad you tried me?"],
i: ["Eye see you too.", "I, for one, am impressed."],
j: ["You jay-walked right into me.", "Worth 8 in Scrabble. Just saying."],
k: ["K. (That's me being thrilled.)", "Special K, at your service."],
l: ["L yeah!", "Took the L. Loved it."],
m: ["Mmm. Correct.", "I'm a W doing a handstand."],
n: ["N-credible!", "I'm just a Z lying down."],
o: ["Oh! Knock first, please.", "O wow. I'm all round impressed."],
p: ["P-erfect. No giggling.", "You found a P. Wash your hands."],
q: ["Thanks for queueing.", "Have you seen U? We travel together."],
r: ["Arrr! Ye found me.", "R you serious? Nice."],
s: ["Sss-sensational.", "S-cuse me, this seat is taken."],
t: ["Tea's ready. Milk?", "T-riffic. Put the kettle on."],
u: ["U did it!", "It's not me, it's U."],
v: ["V good. V, v good.", "Vee are very pleased."],
w: ["Double you? One of you is plenty.", "That's a W for you."],
x: ["X marks the spot. Dig here.", "Your X is back. Awkward."],
y: ["Y not? Exactly.", "Y so clever?"],
z: ["Zzz... huh? Correct!", "You woke me up for this?"],
};
const WIN_LINES = ["Solved! The dice are taking a bow.", "Solved! Drinks are on the vowels.", "Solved! Somebody call the dictionary."];
const LOSS_LINES = ["The dice have fainted.", "The dice need a moment.", "Even the vowels are upset."];
if (typeof module !== 'undefined') module.exports = { JOKES };
