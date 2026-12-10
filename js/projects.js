// Expandable project list.
// Each project opens and closes on its own, so several can be open at once.
// Nothing above the clicked row changes, so the page never jumps.
// The animation itself is done in CSS (see "Projects: expandable list").

const projects = document.querySelectorAll(".project");

function setOpen(project, open) {
  const toggle = project.querySelector(".project-toggle");
  const panel = project.querySelector(".project-panel");
  project.classList.toggle("open", open);
  toggle.setAttribute("aria-expanded", String(open));
  // "inert" stops keyboard focus and screen readers from reaching
  // links and buttons inside a closed panel.
  panel.inert = !open;
}

projects.forEach((project) => {
  // Match the starting state written in the HTML.
  setOpen(project, project.classList.contains("open"));

  project.querySelector(".project-toggle").addEventListener("click", () => {
    setOpen(project, !project.classList.contains("open"));
  });
});

// ---------- Earlier projects ----------
// The older projects are folded into one "Show 2 earlier projects" row.
// While open, that row is hidden and a "Hide earlier projects" row sits
// under the last project. The height animation is in CSS.

const earlier = document.querySelector(".earlier");
const showEarlier = earlier.querySelector(".earlier-show");
const hideEarlier = earlier.querySelector(".earlier-hide");
const earlierList = earlier.querySelector(".earlier-list");

function setEarlierOpen(open) {
  earlier.classList.toggle("open", open);
  showEarlier.setAttribute("aria-expanded", String(open));
  earlierList.inert = !open; // closed: not reachable with Tab or a screen reader
}

setEarlierOpen(false);

showEarlier.addEventListener("click", (event) => {
  setEarlierOpen(true);
  // Opened with the keyboard (Enter/Space, so event.detail is 0): the "Show"
  // button just disappeared, so move focus to the first earlier project
  // instead of losing it. Mouse clicks don't need this (and it would leave
  // that row highlighted).
  if (event.detail === 0) {
    earlierList.querySelector(".project-toggle").focus({ preventScroll: true });
  }
});

hideEarlier.addEventListener("click", (event) => {
  setEarlierOpen(false);
  if (event.detail === 0) {
    showEarlier.focus({ preventScroll: true });
  }
  // The list folds up, so the "Show" row may now be above the screen.
  showEarlier.scrollIntoView({ behavior: "smooth", block: "nearest" });
});
