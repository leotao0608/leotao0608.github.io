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
