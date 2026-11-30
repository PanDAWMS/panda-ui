import { PageLayoutConfig } from '../../layout/page-layout.model';

export type AppConfig = {
  apiUrl: string;
  logLevel: string;
  production: boolean;
  installedApps?: string[];
  layouts?: Record<string, PageLayoutConfig>;
  [key: string]: unknown; // allows future extension without TS errors
};
