// Background dot grid.
//
// The dots are pinned to the screen (see .dot-grid in style.css).
// As you scroll down, they fade out, and they are fully gone after
// FADE_DISTANCE pixels. Scrolling back to the top brings them back.

const dotGrid = document.querySelector(".dot-grid");

// How far (in pixels) you scroll before the dots are fully gone
const FADE_DISTANCE = 500;

function updateDots() {
  // 0 at the top of the page, 1 after FADE_DISTANCE pixels
  const progress = Math.min(window.scrollY / FADE_DISTANCE, 1);
  dotGrid.style.opacity = String(1 - progress);
}

window.addEventListener("scroll", updateDots, { passive: true });
updateDots(); // the page may open already scrolled (e.g. a #projects link)
