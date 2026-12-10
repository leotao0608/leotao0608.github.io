// Top-right navigation.
//
// At the top of the page: all links and icons, no box.
// After scrolling down: the nav becomes a pill ("scrolled") and collapses
// to a single menu button ("collapsed"). It opens back up when:
//   - the mouse comes near the round menu button,
//   - a link inside it gets keyboard focus, or
//   - the menu button is tapped or pressed (phones, keyboard).

const nav = document.querySelector(".site-nav");
const items = document.getElementById("nav-items");
const toggle = nav.querySelector(".nav-toggle");

// Two mouse "hot zones", both measured once and NOT changed while the nav
// animates, so the nav cannot flicker open and closed on its own:
//   - to OPEN, the mouse must come within OPEN_MARGIN of the round
//     collapsed button (moving towards where the long bar would be is
//     not enough);
//   - once open, it stays open while the mouse is within CLOSE_MARGIN of
//     the area the fully open bar covers.
const OPEN_MARGIN = 24;
const CLOSE_MARGIN = 60;

// Wait this long after the mouse leaves before closing, so a small slip
// outside the zone does not close the nav right away.
const CLOSE_DELAY_MS = 300;

let scrolled = false; // page scrolled past the very top
let mouseNear = false; // mouse is close to the nav
let focusInside = false; // keyboard focus is on a link inside the nav
let openedByButton = false; // the menu button was tapped or pressed

function render() {
  const collapsed = scrolled && !mouseNear && !focusInside && !openedByButton;

  nav.classList.toggle("scrolled", scrolled);
  nav.classList.toggle("collapsed", collapsed);

  // Hidden parts should not be reachable with Tab or a screen reader:
  // the links while collapsed, the menu button while open.
  items.inert = collapsed;
  toggle.inert = !collapsed;
  toggle.setAttribute("aria-expanded", String(!collapsed));
}

// ---------- Scrolling ----------

window.addEventListener(
  "scroll",
  () => {
    scrolled = window.scrollY > 8;
    render();
  },
  { passive: true } // this listener never blocks scrolling
);

// ---------- Mouse coming near ----------

// Sizes measured by measureSizes(): the fully open bar, and the round
// collapsed button.
let openWidth = 0;
let openHeight = 0;
let ballWidth = 0;
let ballHeight = 0;

// Measure how big the nav is when fully open and when collapsed, whatever
// state it is in right now. The "measuring" class turns animations off for
// a moment, so nothing visibly moves.
function measureSizes() {
  const wasCollapsed = nav.classList.contains("collapsed");
  const wasScrolled = nav.classList.contains("scrolled");
  nav.classList.add("measuring");

  // Fully open (as a pill, the way it looks after scrolling)
  nav.classList.add("scrolled");
  nav.classList.remove("collapsed");
  nav.style.removeProperty("--items-width");
  let box = nav.getBoundingClientRect();
  openWidth = box.width;
  openHeight = box.height;
  // CSS animates the links area to exactly this width, so the animation
  // takes the full time instead of finishing early.
  nav.style.setProperty("--items-width", items.getBoundingClientRect().width + "px");

  // Collapsed into the round button
  nav.classList.add("collapsed");
  box = nav.getBoundingClientRect();
  ballWidth = box.width;
  ballHeight = box.height;

  // Put everything back
  nav.classList.toggle("collapsed", wasCollapsed);
  nav.classList.toggle("scrolled", wasScrolled);
  void nav.offsetWidth; // apply the style now, still without animation
  nav.classList.remove("measuring");
}

// Is the point (x, y) within `margin` pixels of a box of this width and
// height placed in the nav's corner? The nav's right edge and top edge
// never move (it opens to the left), so the box is built from those edges.
function isNear(x, y, width, height, margin) {
  const box = nav.getBoundingClientRect();
  const right = box.right;
  const top = box.top;
  return (
    x >= right - width - margin &&
    x <= right + margin &&
    y >= top - margin &&
    y <= top + height + margin
  );
}

// Remember the latest mouse position, and check it at most once per
// animation frame so moving the mouse stays cheap. The check always reads
// the latest position, so a quick last movement is never missed.
let mouseX = 0;
let mouseY = 0;
let checkScheduled = false;
let closeTimer = null;

function checkMouse() {
  checkScheduled = false;
  // Closed: only the round button opens it. Open: the whole bar keeps it open.
  const inside =
    scrolled &&
    (mouseNear
      ? isNear(mouseX, mouseY, openWidth, openHeight, CLOSE_MARGIN)
      : isNear(mouseX, mouseY, ballWidth, ballHeight, OPEN_MARGIN));

  if (inside) {
    // Back inside: cancel any planned close, and open if needed.
    clearTimeout(closeTimer);
    closeTimer = null;
    if (!mouseNear) {
      mouseNear = true;
      render();
    }
  } else if (mouseNear && closeTimer === null) {
    // Just left: close after a short delay, unless the mouse comes back.
    closeTimer = setTimeout(() => {
      closeTimer = null;
      mouseNear = false;
      render();
    }, CLOSE_DELAY_MS);
  }
}

document.addEventListener("pointermove", (event) => {
  if (event.pointerType !== "mouse") return;
  mouseX = event.clientX;
  mouseY = event.clientY;
  if (!checkScheduled) {
    checkScheduled = true;
    requestAnimationFrame(checkMouse);
  }
});

// The sizes change with the window width (phone vs desktop layout).
window.addEventListener("resize", measureSizes);

// Mouse left the browser window entirely
document.documentElement.addEventListener("mouseleave", () => {
  clearTimeout(closeTimer);
  closeTimer = null;
  mouseNear = false;
  render();
});

// ---------- Keyboard focus ----------

nav.addEventListener("focusin", (event) => {
  if (items.contains(event.target)) {
    focusInside = true;
    render();
  }
});

nav.addEventListener("focusout", (event) => {
  const next = event.relatedTarget; // where focus is going (or null)
  if (nav.contains(next)) return; // still inside the nav: nothing to do

  focusInside = false;
  // Close a button-opened nav only when focus really moved to something
  // else on the page (for example Tab past the last icon).
  // When "next" is null, focus was simply dropped. That happens right
  // after tapping the menu button: the button hides itself (inert) and
  // loses focus. Closing then would shut the nav the moment it opens.
  // Taps outside the nav are handled by the click listener below.
  if (next !== null) {
    openedByButton = false;
  }
  render();
});

// ---------- Menu button (phones and keyboard) ----------

toggle.addEventListener("click", (event) => {
  openedByButton = true;
  render();
  // Opened with the keyboard (Enter/Space): move focus to the first link.
  if (event.detail === 0) {
    items.querySelector("a").focus();
  }
});

// Tapping anywhere outside the open nav closes it.
document.addEventListener("click", (event) => {
  if (openedByButton && !nav.contains(event.target)) {
    openedByButton = false;
    render();
  }
});

// Choosing a link also closes a nav that was opened with the button.
items.addEventListener("click", () => {
  openedByButton = false;
  render();
});

// ---------- Start ----------

measureSizes();
scrolled = window.scrollY > 8;
render();
