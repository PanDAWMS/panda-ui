import { ApplicationConfig, ErrorHandler, provideAppInitializer, provideZoneChangeDetection } from '@angular/core';
import { provideRouter, TitleStrategy, withComponentInputBinding } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { MAT_CARD_CONFIG } from '@angular/material/card';
import { routes } from './app.routes';
import { httpErrorInterceptor } from './core/interceptors/http-error.interceptor';
import { tokenInterceptor } from './core/interceptors/token.interceptor';
import { appInitializer } from './core/init/app.initializer';
import { provideUtcDateAdapter } from './core/adapters/utc-date-adapter';
import { AppTitleStrategy } from './core/services/app-title.service';
import { ErrorHandlerService } from './core/services/error-handler.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes, withComponentInputBinding()),
    { provide: ErrorHandler, useClass: ErrorHandlerService },
    { provide: TitleStrategy, useClass: AppTitleStrategy },
    provideHttpClient(withInterceptors([tokenInterceptor, httpErrorInterceptor])),
    // all dates in the UI are UTC, whatever the browser's timezone
    provideUtcDateAdapter(),
    // init app configuration and authentication on app startup, must be last
    provideAppInitializer(appInitializer),
    { provide: MAT_CARD_CONFIG, useValue: { appearance: 'outlined' } },
  ],
};
