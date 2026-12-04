const THEME_KEY = "theme";
const STYLE_KEY = "style";

/**
 * Runs `apply` as a circular wipe from `btn` via the View Transitions API.
 * Browsers without it, or visitors who prefer reduced motion, just flip.
 */
function wipeFrom(btn: HTMLElement, apply: () => void) {
  const root = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!document.startViewTransition || reduced) return apply();

  const r = btn.getBoundingClientRect();
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));

  root.classList.add("theme-vt");
  const vt = document.startViewTransition(apply);
  vt.ready.then(() => {
    root.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
      { duration: 900, easing: "cubic-bezier(0.32, 0.72, 0, 1)", pseudoElement: "::view-transition-new(root)" },
    );
  });
  vt.finished.finally(() => root.classList.remove("theme-vt"));
}

function save(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* storage blocked: the choice still applies for this visit */
  }
}

/** Every Vanilla button (top bar, rail, mobile menu) reports whether the mode is on. */
function syncStyleButtons() {
  const on = document.documentElement.dataset.style === "vanilla";
  document.querySelectorAll("[data-style-toggle]").forEach((b) => b.setAttribute("aria-pressed", String(on)));
}

/**
 * Click handlers for [data-theme-toggle] (light / dark) and [data-style-toggle]
 * (Vanilla: plain black and white). Delegated, so they survive page swaps.
 */
export function initThemeToggle() {
  document.addEventListener("click", (e) => {
    const target = e.target as Element;
    const root = document.documentElement;

    const themeBtn = target.closest<HTMLElement>("[data-theme-toggle]");
    if (themeBtn) {
      const next = root.dataset.theme === "light" ? "dark" : "light";
      return wipeFrom(themeBtn, () => {
        root.dataset.theme = next;
        save(THEME_KEY, next);
      });
    }

    const styleBtn = target.closest<HTMLElement>("[data-style-toggle]");
    if (styleBtn) {
      const on = root.dataset.style !== "vanilla";
      return wipeFrom(styleBtn, () => {
        if (on) root.dataset.style = "vanilla";
        else delete root.dataset.style;
        save(STYLE_KEY, on ? "vanilla" : null);
        syncStyleButtons();
      });
    }
  });

  syncStyleButtons();
  document.addEventListener("astro:page-load", syncStyleButtons);
}
