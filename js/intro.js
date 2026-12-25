/**
 * Nelco Radio — Five-Scene Cinematic Introduction Controller
 *
 * Manages:
 * - First-visit automatic display (via synchronous `html.intro-pending` boot class)
 * - Returning-visit bypass via sessionStorage (`nr_intro_seen`)
 * - Skip Intro button & Escape key from frame 1
 * - Explicit Replay trigger (`#replay-intro-btn` or `?intro=1`)
 * - `prefers-reduced-motion: reduce` immediate static presentation
 * - Accessible focus management and focus trapping while open
 */

const SESSION_KEY = "nr_intro_seen";

function safeGetSeen() {
  try {
    return window.sessionStorage.getItem(SESSION_KEY) === "1";
  } catch {
    return false;
  }
}

function safeMarkSeen() {
  try {
    window.sessionStorage.setItem(SESSION_KEY, "1");
  } catch {
    // Ignore storage restriction errors (e.g. strict private browsing modes)
  }
}

function safeClearSeen() {
  try {
    window.sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore storage restriction errors
  }
}

function stripIntroQueryParam() {
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has("intro")) {
      url.searchParams.delete("intro");
      const next =
        url.pathname +
        (url.searchParams.toString() ? `?${url.searchParams.toString()}` : "") +
        url.hash;
      window.history.replaceState(null, "", next);
    }
  } catch {
    // Ignore URL mutation errors
  }
}

export function initCinematicIntro() {
  const overlay = document.getElementById("nr-intro-overlay");
  if (!overlay) return null;

  const skipBtn = document.getElementById("intro-skip-btn");
  const enterBtn = document.getElementById("intro-enter-btn");
  const browseLink = document.getElementById("intro-browse-link");
  const mainContent = document.getElementById("main-content");
  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  let activeTimers = [];
  let isOpen = false;
  let returnFocusEl = null;

  function clearTimers() {
    activeTimers.forEach((id) => window.clearTimeout(id));
    activeTimers = [];
  }

  function getFocusableControls() {
    return [skipBtn, enterBtn, browseLink].filter(
      (el) => el && !el.disabled && el.offsetParent !== null
    );
  }

  function startSequence(fromReplay = false) {
    clearTimers();
    isOpen = true;
    const isReduced = reducedMotionQuery.matches;

    overlay.hidden = false;
    overlay.setAttribute("aria-hidden", "false");
    overlay.classList.remove("is-exiting", "is-playing", "is-reduced");
    overlay.classList.add("is-active");
    document.documentElement.classList.add("intro-pending");

    if (fromReplay) {
      safeClearSeen();
      // Reset CSS animations cleanly before starting replay
      void overlay.offsetWidth;
    }

    if (isReduced) {
      overlay.classList.add("is-reduced");
      if (enterBtn) enterBtn.focus({ preventScroll: true });
      return;
    }

    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        if (isOpen) {
          overlay.classList.add("is-playing");
        }
      });
    });

    // Move initial focus cleanly for keyboard navigation when sequence settles
    if (skipBtn) {
      skipBtn.focus({ preventScroll: true });
    }
    const focusTimer = window.setTimeout(() => {
      if (isOpen && enterBtn && document.activeElement !== skipBtn) {
        enterBtn.focus({ preventScroll: true });
      }
    }, 3400);
    activeTimers.push(focusTimer);
  }

  function finishClose() {
    clearTimers();
    isOpen = false;
    overlay.classList.remove("is-active", "is-playing", "is-reduced", "is-exiting");
    overlay.setAttribute("aria-hidden", "true");
    overlay.hidden = true;
    document.documentElement.classList.remove("intro-pending");

    if (returnFocusEl && document.contains(returnFocusEl)) {
      returnFocusEl.focus({ preventScroll: true });
      returnFocusEl = null;
    } else if (mainContent) {
      mainContent.setAttribute("tabindex", "-1");
      mainContent.focus({ preventScroll: true });
    }
  }

  function dismissIntro() {
    if (!isOpen && !document.documentElement.classList.contains("intro-pending")) {
      return;
    }
    clearTimers();
    safeMarkSeen();
    stripIntroQueryParam();

    if (reducedMotionQuery.matches) {
      finishClose();
      return;
    }

    overlay.classList.add("is-exiting");
    const exitTimer = window.setTimeout(finishClose, 230);
    activeTimers.push(exitTimer);
  }

  function replayIntro(triggerEl = null) {
    returnFocusEl = triggerEl || document.getElementById("replay-intro-btn") || null;
    startSequence(true);
  }

  if (skipBtn) {
    skipBtn.addEventListener("click", dismissIntro);
  }
  if (enterBtn) {
    enterBtn.addEventListener("click", dismissIntro);
  }
  if (browseLink) {
    browseLink.addEventListener("click", () => {
      safeMarkSeen();
    });
  }

  document.addEventListener("keydown", (event) => {
    if (!isOpen) return;

    if (event.key === "Escape") {
      event.preventDefault();
      dismissIntro();
      return;
    }

    if (event.key === "Tab") {
      const focusables = getFocusableControls();
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  // Wire Replay Intro triggers anywhere in Header / Footer
  document.querySelectorAll("[data-replay-intro]").forEach((btn) => {
    btn.addEventListener("click", () => replayIntro(btn));
  });

  // Determine whether intro should activate automatically
  const params = new URLSearchParams(window.location.search);
  const forceIntroParam = params.get("intro") === "1";
  const hasBootClass = document.documentElement.classList.contains("intro-pending");
  const shouldPlayInitial = forceIntroParam || (!safeGetSeen() && hasBootClass);

  if (shouldPlayInitial) {
    startSequence(false);
  } else {
    document.documentElement.classList.remove("intro-pending");
    overlay.setAttribute("aria-hidden", "true");
    overlay.hidden = true;
  }

  window.NelcoIntro = Object.freeze({
    replay: () => replayIntro(document.activeElement),
    dismiss: dismissIntro,
  });

  return window.NelcoIntro;
}
