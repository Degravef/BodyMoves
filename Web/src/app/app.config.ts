import { provideHttpClient, withFetch } from '@angular/common/http';
import {
  ApplicationConfig,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
  inject,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { JointsApi } from './services/joints-api';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideHttpClient(withFetch()),
    // The joint limits are configured on the API side, so they have to be in before anything
    // builds a Stickboy — the rig seeds its channel values from the table it is handed.
    provideAppInitializer(() => inject(JointsApi).load()),
  ],
};
