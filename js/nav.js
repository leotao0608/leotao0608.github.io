// Top-right navigation.
//
// At the top of the page: all links and icons, no box.
// After scrolling down: the nav becomes a pill ("scrolled") and collapses
// to a single menu button ("collapsed"). It opens back up when:
//   - the mouse comes near it,
//   - a link inside it gets keyboard focus, or
//   - the menu button is tapped or pressed (phones, keyboard).

const nav = document.querySelector(".site-nav");
const items = document.getElementById("nav-items");
const toggle = nav.querySelector(".nav-toggle");

// The mouse "hot zone" is the area the fully open nav covers, plus a margin.
// It is measured once from the open nav and does NOT change while the nav
// animates, so the nav cannot flicker open and closed on its own.
// Opening needs the mouse inside the zone + OPEN_MARGIN; once open, the
// mouse can drift a bit further (CLOSE_MARGIN) before it starts to close.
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

// Size of the fully open nav, measured by measureOpenSize().
let openWidth = 0;
let openHeight = 0;

// Measure how big the nav is when fully open, even if it is collapsed
// right now. The "measuring" class turns animations off for a moment.
function measureOpenSize() {
  const wasCollapsed = nav.classList.contains("collapsed");
  nav.classList.add("measuring");
  nav.classList.remove("collapsed");
  nav.style.removeProperty("--items-width");
  const box = nav.getBoundingClientRect();
  openWidth = box.width;
  openHeight = box.height;
  // CSS animates the links area to exactly this width, so the animation
  // takes the full time instead of finishing early.
  nav.style.setProperty("--items-width", items.getBoundingClientRect().width + "px");
  nav.classList.toggle("collapsed", wasCollapsed);
  void nav.offsetWidth; // apply the style now, still without animation
  nav.classList.remove("measuring");
}

// Is the point (x, y) within `margin` pixels of where the open nav sits?
// The nav's right edge and top edge never move (it opens to the left),
// so the zone is built from those two edges and the open size.
function isInHotZone(x, y, margin) {
  const box = nav.getBoundingClientRect();
  const right = box.right;
  const top = box.top;
  return (
    x >= right - openWidth - margin &&
    x <= right + margin &&
    y >= top - margin &&
    y <= top + openHeight + margin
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
  const margin = mouseNear ? CLOSE_MARGIN : OPEN_MARGIN;
  const inside = scrolled && isInHotZone(mouseX, mouseY, margin);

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

// The open size changes with the window width (phone vs desktop layout).
window.addEventListener("resize", measureOpenSize);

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
  // Only close when focus moves somewhere outside the nav.
  if (!nav.contains(event.relatedTarget)) {
    focusInside = false;
    openedByButton = false;
    render();
  }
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

measureOpenSize();
scrolled = window.scrollY > 8;
render();
