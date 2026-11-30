import { Injectable } from '@angular/core';
import { AppConfig } from '../../shared/models/app-config.model';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class AppConfigService {
  private config: AppConfig;

  constructor() {
    // get defaults from local environment
    this.config = { ...environment };
  }

  // merge runtime config with defaults
  setConfig(config: Partial<AppConfig>): void {
    this.config = {
      ...this.config,
      ...config,
      layouts: { ...this.config.layouts, ...config.layouts },
    };
  }

  getConfig(): AppConfig | undefined {
    return this.config;
  }

  // read-only access to API URL
  get apiUrl(): string {
    return this.config.apiUrl;
  }

  hasApp(appName: string): boolean {
    const normalizedAppName = appName.toLowerCase();
    const installedApps = this.config?.installedApps;
    if (!installedApps) {
      return false;
    }
    const apps = Array.isArray(installedApps)
      ? installedApps
      : typeof installedApps === 'string'
      ? [installedApps]
      : [];

    return apps.some((app) => {
      const normalized = app.toLowerCase();
      return normalized === normalizedAppName || normalized === 'all';
    });
  }

  // general getter for other config
  get<K extends keyof AppConfig>(key: K): AppConfig[K] {
    return this.config[key];
  }
}
