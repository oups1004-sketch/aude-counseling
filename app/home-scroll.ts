const smoothstep = (value: number, start: number, end: number) => {
  const part = Math.min(1, Math.max(0, (value - start) / (end - start)));
  return part * part * (3 - 2 * part);
};

export function revealHomeSections(root: HTMLElement) {
  const track = root.querySelector<HTMLElement>(".hero-scroll-track");
  const hero = track?.querySelector<HTMLElement>(".hero");
  if (!track || !hero || !CSS.supports("position", "sticky")) return;

  const scene = track;
  const opening = hero;
  const siteHeader = document.querySelector<HTMLElement>(".siteHeader");
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let frame = 0;

  function render() {
    frame = 0;
    const travel = scene.offsetHeight - opening.offsetHeight;
    if (!travel) return;

    const headerHeight = siteHeader?.offsetHeight ?? 0;
    const progress = Math.min(1, Math.max(0, (headerHeight - scene.getBoundingClientRect().top) / travel));
    const zoomIn = smoothstep(progress, 0, 0.52);
    const zoomOut = smoothstep(progress, 0.52, 1);
    const cut = smoothstep(progress, 0.05, 0.41);
    const chapter = smoothstep(progress, 0.37, 0.68);

    scene.style.setProperty("--scene-inset", `${headerHeight}px`);
    scene.style.setProperty("--scene-scale", (1 + 0.48 * zoomIn - 0.29 * zoomOut).toFixed(3));
    scene.style.setProperty("--scene-image-y", `${Math.round(38 * zoomIn - 24 * zoomOut)}px`);
    scene.style.setProperty("--scene-darkness", (0.64 * smoothstep(progress, 0.16, 0.6)).toFixed(3));
    scene.style.setProperty("--scene-opening-opacity", (1 - cut).toFixed(3));
    scene.style.setProperty("--scene-opening-y", `${Math.round(-54 * cut)}px`);
    scene.style.setProperty("--scene-chapter-opacity", chapter.toFixed(3));
    scene.style.setProperty("--scene-chapter-y", `${Math.round(36 * (1 - chapter))}px`);
    scene.toggleAttribute("data-past-opening", cut > 0.96);
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(render);
  }

  function disable() {
    cancelAnimationFrame(frame);
    frame = 0;
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("resize", schedule);
    scene.removeAttribute("data-scene-active");
    scene.removeAttribute("data-past-opening");
  }

  function syncPreference() {
    if (motion.matches) {
      disable();
      return;
    }
    scene.setAttribute("data-scene-active", "");
    render();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
  }

  syncPreference();
  motion.addEventListener("change", syncPreference);
  return () => {
    disable();
    motion.removeEventListener("change", syncPreference);
  };
}
