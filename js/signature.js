// The signature under the tagline.
//
// 1. Places the flourish right after the last letter when there is room
//    (otherwise it stays on its own line under the text).
// 2. On every page load, after the other hero lines have appeared, a quill
//    writes the signature letter by letter, then draws the flourish.
// Visitors who ask for less motion get the finished signature right away.

const signatureLine = document.querySelector(".signature-line");
const signatureText = signatureLine.querySelector(".signature-text");
const flourish = signatureLine.querySelector(".flourish");
const flourishPath = flourish.querySelector("path");
const quill = signatureLine.querySelector(".quill");

const START_DELAY = 900; // ms: wait for the name and tagline to rise in first
const LETTER_TIME = 65; // ms to write one letter
const SPACE_TIME = 90; // ms pause for a space between words
const FLOURISH_TIME = 1050; // ms to draw the flourish
// The quill speeds up along the flourish: it starts at a normal pace and
// ends 4 times faster, (1 + SPEED_UP) / (1 - SPEED_UP) (see drawnAt below).
const SPEED_UP = 0.6;
// Size of the flourish's viewBox, and the point (startX, startY) inside it that
// is placed just after the last letter. The line itself starts a bit further
// right (at x = 36 in index.html), which leaves a small gap after the text.
const FLOURISH_BOX = { width: 600, height: 170, startX: 6, startY: 150 };
const MIN_ROOM = 180; // px needed to the right of the text, else the flourish goes below

// ---------- Letters ----------

// Wrap every letter in its own <span> so each one can be revealed on its own.
const letters = [];
const text = signatureText.textContent;
signatureText.textContent = "";
for (const character of text) {
  if (character === " ") {
    signatureText.append(" ");
    letters.push(null); // a space: just a pause
  } else {
    const span = document.createElement("span");
    span.className = "letter";
    span.textContent = character;
    signatureText.append(span);
    letters.push(span);
  }
}
const firstLetter = letters.find((letter) => letter !== null);
const lastLetter = letters[letters.length - 1];

// ---------- Placing the flourish ----------

function placeFlourish() {
  const box = signatureLine.getBoundingClientRect();
  const end = lastLetter.getBoundingClientRect();
  const startX = end.right - box.left + 8; // a small gap after the last letter
  const room = box.width - startX;
  // If the text wraps onto a second line, a rising flourish would run into
  // the first line, so it goes on its own line instead.
  const wraps = end.top - firstLetter.getBoundingClientRect().top > end.height / 2;

  if (wraps || room < MIN_ROOM) {
    flourish.removeAttribute("style"); // back to its own line (see style.css)
    return;
  }
  // Scale the flourish to the free space, keeping its shape.
  const scale = room / FLOURISH_BOX.width;
  const height = FLOURISH_BOX.height * scale;
  // Its first point should meet the text a little below the middle of the letters.
  const meetY = end.top - box.top + end.height * 0.62;
  flourish.style.position = "absolute";
  flourish.style.margin = "0";
  flourish.style.maxWidth = "none";
  flourish.style.width = room + "px";
  flourish.style.left = startX - FLOURISH_BOX.startX * scale + "px";
  flourish.style.top = meetY - FLOURISH_BOX.startY * scale + "px";
  flourish.style.height = height + "px";
}

placeFlourish();
window.addEventListener("resize", placeFlourish);
document.fonts.ready.then(placeFlourish); // letter widths change once the font loads

// ---------- Writing animation ----------

// Position of a point inside the signature line, from a point on the screen.
function toLine(x, y) {
  const box = signatureLine.getBoundingClientRect();
  return { x: x - box.left, y: y - box.top };
}

// CSS transform that puts the quill's nib (bottom-left corner) on (x, y).
function quillAt(point) {
  const size = quill.getBoundingClientRect().width;
  return `translate(${point.x - size * 0.06}px, ${point.y - size * 0.94}px)`;
}

function write() {
  const frames = []; // keyframes for the quill: [time in ms, point]
  let time = 0;

  // The letters: each one is uncovered from left to right while the quill
  // moves across it, bobbing up and down a little like a real pen.
  letters.forEach((letter, index) => {
    if (letter === null) {
      time += SPACE_TIME;
      return;
    }
    const rect = letter.getBoundingClientRect();
    const bob = index % 2 === 0 ? 0.7 : 0.45;
    frames.push([time, toLine(rect.left, rect.top + rect.height * 0.55)]);
    frames.push([time + LETTER_TIME, toLine(rect.right, rect.top + rect.height * bob)]);
    const reveal = letter.animate(
      [
        { clipPath: "inset(-50% 100% -50% -50%)" },
        { clipPath: "inset(-50% -50% -50% -50%)" },
      ],
      { duration: LETTER_TIME, delay: START_DELAY + time, fill: "both" }
    );
    // Once written, remove the clip so curly strokes that reach into the
    // next letter are never cut off.
    reveal.finished.then(() => reveal.cancel());
    time += LETTER_TIME;
  });
  const textTime = time;

  // The flourish: the line is drawn while the quill follows it.
  // drawnAt(u) = how much of the line is drawn (0 to 1) when a fraction u of
  // the time has passed. Its speed grows from 1 - SPEED_UP to 1 + SPEED_UP,
  // so the quill starts at a normal pace and speeds up towards the end.
  const drawnAt = (u) => (1 - SPEED_UP) * u + SPEED_UP * u * u;
  // pathLength="1" in the HTML makes the line 1 unit long, so moving the
  // dash offset from 1 to 0 draws it from start to end.
  const total = flourishPath.getTotalLength();
  const matrix = flourishPath.getScreenCTM();
  const steps = 80;
  const lineFrames = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const drawn = drawnAt(u);
    lineFrames.push({ offset: u, strokeDashoffset: 1 - drawn });
    const p = flourishPath.getPointAtLength(total * drawn);
    const onScreen = new DOMPoint(p.x, p.y).matrixTransform(matrix);
    frames.push([textTime + FLOURISH_TIME * u, toLine(onScreen.x, onScreen.y)]);
  }
  flourishPath.style.strokeDasharray = "1";
  flourishPath.animate(lineFrames, {
    duration: FLOURISH_TIME,
    delay: START_DELAY + textTime,
    fill: "both",
  });

  // Move the quill through all those points, and fade it in and out.
  const duration = textTime + FLOURISH_TIME;
  quill.animate(
    frames.map(([t, point]) => ({ offset: t / duration, transform: quillAt(point) })),
    { duration, delay: START_DELAY, fill: "both" }
  );
  const fade = quill.animate(
    [
      { opacity: 0, offset: 0 },
      { opacity: 1, offset: 0.03 },
      { opacity: 1, offset: 0.92 },
      { opacity: 0, offset: 1 },
    ],
    { duration: duration + 300, delay: START_DELAY - 150, fill: "both" }
  );
  // Done writing: take the quill away completely.
  fade.finished.then(() => {
    quill.style.display = "none";
  });
}

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Wait for the handwritten font, so the letters are measured at their real size.
document.fonts.ready.then(() => {
  placeFlourish();
  if (!reduceMotion) write();
  signatureLine.classList.add("is-ready"); // stop hiding the text (see style.css)
});
