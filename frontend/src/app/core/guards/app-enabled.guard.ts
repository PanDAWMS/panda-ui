import { inject } from '@angular/core';
import { CanMatchFn, Router } from '@angular/router';
import { AppConfigService } from '../services/app-config.service';
import { MessageBufferService } from '../services/message-buffer.service';

export const appEnabledGuard =
  (appName: string): CanMatchFn =>
  (_route, segments) => {
    if (inject(AppConfigService).hasApp(appName)) {
      return true;
    }
    const router = inject(Router);
    const nav = router.currentNavigation();
    const url = nav ? router.serializeUrl(nav.extractedUrl) : '/' + segments.map((s) => s.path).join('/');

    inject(MessageBufferService).add(`${url} is not enabled on this deployment.`, 'Close', {
      duration: 5000,
      panelClass: ['snack-warning'],
    });
    return router.parseUrl('/');
  };
