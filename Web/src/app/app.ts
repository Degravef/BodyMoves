import { Component, effect, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { I18n } from './i18n/i18n';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: '<router-outlet />',
})
export class App {
  private readonly i18n = inject(I18n);

  constructor() {
    // The page title and <html lang> follow the chosen language.
    effect(() => {
      document.documentElement.lang = this.i18n.lang();
      document.title = this.i18n.t('app_title');
    });
  }
}
