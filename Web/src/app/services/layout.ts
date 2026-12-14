import { Service, computed, signal } from '@angular/core';

const STORAGE_KEY = 'kungfu.layout';
const NARROW = '(max-width: 899px)';
export const PANELS = ['left', 'right', 'toolbar', 'posebar'] as const;
export type PanelName = (typeof PANELS)[number];

type FoldState = Record<PanelName, boolean>;

/**
 * Layout behaviour: every panel / bar can be folded, the choice is remembered (separately for wide and
 * narrow screens), and the 3D view can go full screen.
 *
 * Folding is just a class on the app element (`fold-left`, `fold-right`, …) plus aria-expanded
 * on the buttons; the CSS does the rest.
 */
@Service()
export class Layout {
  private readonly mq = window.matchMedia(NARROW);
  private readonly folded = signal<FoldState>(defaults('wide'));

  /** Full-window fallback for browsers whose Fullscreen API never answers (iPhone, webviews). */
  private readonly pseudo = signal(false);
  private readonly real = signal(false);
  /** The user asked for fullscreen and hasn't left it. */
  private wanted = false;
  /** The element put into real fullscreen, handed over by the stage component. */
  private stage: HTMLElement | null = null;

  readonly isFullscreen = computed(() => this.real() || this.pseudo());
  readonly isPseudoFullscreen = this.pseudo.asReadonly();

  constructor() {
    this.folded.set({ ...defaults(this.mode()), ...(read()[this.mode()] ?? {}) });
    // Crossing the wide/narrow breakpoint (rotating a phone, resizing a window): use that mode's own state.
    this.mq.addEventListener('change', () => {
      this.folded.set({ ...defaults(this.mode()), ...(read()[this.mode()] ?? {}) });
    });
    document.addEventListener('fullscreenchange', () => this.onFullscreenChange());
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.pseudo()) void this.exitFullscreen(); // real fullscreen: the browser handles Esc itself
    });
  }

  private mode() {
    return this.mq.matches ? 'narrow' : 'wide';
  }

  isFolded(name: PanelName) {
    return this.folded()[name];
  }

  fold(name: PanelName, value = !this.folded()[name]) {
    const next = { ...this.folded(), [name]: !!value };
    this.folded.set(next);
    const all = read();
    all[this.mode()] = next;
    write(all);
  }

  /* --------------------------------------------------------------- fullscreen */

  /** The stage element that goes fullscreen; registered by the component that owns it. */
  setStage(el: HTMLElement) {
    this.stage = el;
  }

  toggleFullscreen() {
    return this.isFullscreen() ? this.exitFullscreen() : this.enterFullscreen();
  }

  // The full-window view (`pseudo`) is shown at once on click; the browser's real fullscreen is requested on
  // top and takes over if it succeeds. Some browsers never answer the request, so nothing may wait for it.
  async enterFullscreen() {
    if (this.isFullscreen()) return;
    this.wanted = true;
    this.pseudo.set(true); // immediate feedback, whatever the browser does next
    try {
      await this.stage?.requestFullscreen?.(); // may reject, or never settle: both are fine
    } catch {
      /* keep the full-window view */
    }
  }

  async exitFullscreen() {
    this.wanted = false;
    this.pseudo.set(false);
    if (this.isReal()) {
      try {
        await document.exitFullscreen();
      } catch {
        /* already leaving */
      }
    }
    this.real.set(this.isReal());
  }

  private isReal() {
    return !!this.stage && document.fullscreenElement === this.stage;
  }

  /** The browser entered or left real fullscreen (button, or the user pressing Esc). */
  private onFullscreenChange() {
    if (this.isReal()) {
      if (!this.wanted) {
        // it answered late, after the user had already left: don't resurrect fullscreen
        void document.exitFullscreen?.().catch(() => {});
        return;
      }
      this.pseudo.set(false); // the real thing replaces the full-window view
      this.real.set(true);
    } else {
      if (this.wanted && !this.pseudo()) this.wanted = false; // the browser left fullscreen on its own (Esc)
      this.real.set(false);
    }
  }
}

// First visit: wide screens start fully open; small screens start with the 3D view and the pose bar only.
function defaults(m: string): FoldState {
  return { left: m === 'narrow', right: m === 'narrow', toolbar: m === 'narrow', posebar: false };
}

function read(): Record<string, FoldState> {
  try {
    return (
      (JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Record<string, FoldState>) ?? {}
    );
  } catch {
    return {};
  }
}

function write(v: Record<string, FoldState>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(v));
  } catch {
    /* storage blocked: the layout just isn't remembered */
  }
}
