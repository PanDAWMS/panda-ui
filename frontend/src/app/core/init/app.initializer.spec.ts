import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { appInitializer } from './app.initializer';
import { AppConfigService } from '../services/app-config.service';
import { AuthService } from '../services/auth.service';
import { VersionService } from '../services/version.service';
import { environment } from '../../../environments/environment';

// URLs as the initializer requests them (relative, resolved against <base href>)
const CONFIG_URL = 'assets/app-config.json';
const VERSION_URL = 'assets/version.json';

describe('appInitializer', () => {
  const originalProduction = environment.production;
  let authService: { init: ReturnType<typeof vi.fn> };
  let configService: AppConfigService;
  let versionService: VersionService;
  let httpMock: HttpTestingController;

  const run = (): Promise<void> => TestBed.runInInjectionContext(() => appInitializer());

  beforeEach(() => {
    authService = { init: vi.fn().mockResolvedValue(null) };

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: authService },
        // the initializer builds its own HttpClient on HttpBackend, which the testing backend replaces
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    configService = TestBed.inject(AppConfigService);
    versionService = TestBed.inject(VersionService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    environment.production = originalProduction;
  });

  it('production: loads runtime config and version, then initializes auth', async () => {
    environment.production = true;

    const done = run();
    // both asset requests are fired before the first await
    httpMock.expectOne(CONFIG_URL).flush({ apiUrl: 'https://mock-api.local/api/v1', vo: 'ATLAS' });
    httpMock.expectOne(VERSION_URL).flush({ version: '1.2.3' });

    await expect(done).resolves.toBeUndefined();
    expect(configService.apiUrl).toBe('https://mock-api.local/api/v1');
    expect(configService.get('vo')).toBe('ATLAS');
    expect(versionService.version()).toBe('1.2.3');
    expect(authService.init).toHaveBeenCalledTimes(1);
  });

  it('development: skips runtime config and keeps environment defaults', async () => {
    environment.production = false;

    const done = run();
    httpMock.expectNone(CONFIG_URL);
    httpMock.expectOne(VERSION_URL).flush({ version: '1.2.3' });

    await done;
    expect(configService.apiUrl).toBe(environment.apiUrl);
    expect(authService.init).toHaveBeenCalledTimes(1);
  });

  it('keeps defaults when config and version cannot be loaded or are malformed', async () => {
    environment.production = true;

    const done = run();
    httpMock.expectOne(CONFIG_URL).flush('not found', { status: 404, statusText: 'Not Found' });
    httpMock.expectOne(VERSION_URL).flush({ version: 42 });

    await expect(done).resolves.toBeUndefined();
    expect(configService.apiUrl).toBe(environment.apiUrl);
    expect(versionService.version()).toBe('dev');
    expect(authService.init).toHaveBeenCalledTimes(1);
  });

  it('never rejects when the session check fails, so bootstrap still completes', async () => {
    environment.production = false;
    authService.init.mockRejectedValue(new Error('network down'));

    const done = run();
    httpMock.expectOne(VERSION_URL).flush({ version: '1.2.3' });

    await expect(done).resolves.toBeUndefined();
    expect(authService.init).toHaveBeenCalledTimes(1);
  });
});
