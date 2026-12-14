import { Component, computed, inject } from '@angular/core';
import { I18n } from '../../i18n/i18n';
import { CameraBus, ViewKey } from '../../services/camera-bus';
import { Layout } from '../../services/layout';
import { SkeletonStore } from '../../services/skeleton-store';
import { Theme } from '../../services/theme';

const VIEWS: ViewKey[] = ['body', 'head', 'handL', 'handR', 'footL', 'footR', 'feet'];

/** Top bar of the 3D stage: language, theme, camera views, display toggles and the colour legend. */
@Component({
  selector: 'app-toolbar',
  imports: [],
  templateUrl: './toolbar.html',
})
export class Toolbar {
  protected readonly i18n = inject(I18n);
  protected readonly layout = inject(Layout);
  protected readonly skeleton = inject(SkeletonStore);
  protected readonly camera = inject(CameraBus);
  protected readonly theme = inject(Theme);

  protected readonly views = VIEWS;

  protected readonly themeText = computed(() =>
    this.i18n.t(this.theme.theme() === 'dark' ? 'theme_to_light' : 'theme_to_dark'),
  );
  protected readonly themeTitle = computed(() =>
    this.i18n.t(this.theme.theme() === 'dark' ? 'theme_title_light' : 'theme_title_dark'),
  );

  protected readonly foldTitle = computed(() =>
    this.i18n.t(this.layout.isFolded('toolbar') ? 'fold_show' : 'fold_hide', {
      name: this.i18n.t('fold_toolbar'),
    }),
  );

  protected onLang(event: Event) {
    this.i18n.setLang((event.target as HTMLSelectElement).value);
  }

  protected checked(event: Event) {
    return (event.target as HTMLInputElement).checked;
  }
}
