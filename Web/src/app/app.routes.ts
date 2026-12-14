import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/stickboy/stickboy').then((m) => m.StickboyPage),
  },
];
