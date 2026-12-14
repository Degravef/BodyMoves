import { Service, inject, signal } from '@angular/core';
import { ThemeName } from '../core/stickboy';
import { SkeletonStore } from './skeleton-store';

const STORAGE_KEY = 'theme';

/**
 * Dark / light theme: a `data-theme` attribute on <html> (the CSS variables follow),
 * plus the figure's own colours. Until the user picks a theme, the OS setting wins.
 */
@Service()
export class Theme {
  private readonly skel = inject(SkeletonStore);
  readonly theme = signal<ThemeName>('dark');

  constructor() {
    const saved = read();
    const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
    this.apply((saved as ThemeName) ?? (darkQuery.matches ? 'dark' : 'light'), false);
    // Until the user picks a theme themselves, follow the OS.
    darkQuery.addEventListener('change', (e) => {
      if (!read()) this.apply(e.matches ? 'dark' : 'light', false);
    });
  }

  toggle() {
    this.apply(this.theme() === 'dark' ? 'light' : 'dark');
  }

  private apply(theme: ThemeName, persist = true) {
    document.documentElement.dataset['theme'] = theme;
    this.skel.stickboy.setTheme(theme);
    this.theme.set(theme);
    if (persist) {
      try {
        localStorage.setItem(STORAGE_KEY, theme);
      } catch {
        /* private mode: just don't remember it */
      }
    }
  }
}

function read(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null; // storage blocked
  }
}
