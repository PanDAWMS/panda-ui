import { computed, Injectable, signal } from '@angular/core';
import { AppConfig } from '../../shared/models/app-config.model';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class AppConfigService {
  private readonly _config = signal<AppConfig>({ ...environment });
  readonly config = this._config.asReadonly();

  readonly installedApps = computed<ReadonlySet<string>>(() => {
    const raw = this._config().installedApps;
    const list = Array.isArray(raw) ? raw : typeof raw === 'string' ? [raw] : [];
    return new Set(list.map((a) => a.trim().toLowerCase()));
  });

  setConfig(config: Partial<AppConfig>): void {
    this._config.update((current) => ({
      ...current,
      ...config,
      layouts: { ...current.layouts, ...config.layouts },
    }));
  }

  getConfig(): AppConfig {
    return this._config();
  }

  get apiUrl(): string {
    return this._config().apiUrl;
  }

  /** Reactive when called inside a template, computed() or effect(). */
  hasApp(appName: string): boolean {
    const apps = this.installedApps();
    return apps.has('all') || apps.has(appName.toLowerCase());
  }

  get<K extends keyof AppConfig>(key: K): AppConfig[K] {
    return this._config()[key];
  }
}
