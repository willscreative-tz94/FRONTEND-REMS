import { bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/app';
import { appConfig } from './app/app.config';
import { loadAppConfig } from './app/core/config/app-config';
import { loadBrandThemeBeforeBootstrap } from './app/core/utils/brand-theme.util';
import { environment } from './environments/environment';

// Learn how this install runs (marketplace or enterprise), then paint the agency's colours before first render.
loadAppConfig(environment.apiUrl)
  .then(() => loadBrandThemeBeforeBootstrap(environment.apiUrl))
  .finally(() => {
  bootstrapApplication(App, appConfig).catch((err) => console.error(err));
});
