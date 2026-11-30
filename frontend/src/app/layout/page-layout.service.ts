import { inject, Service } from '@angular/core';
import { AppConfigService } from '../core/services/app-config.service';
import { FieldDef, Key, PageDefinition, PageLayout, PageLayoutConfig, Sections } from './page-layout.model';

@Service()
export class PageLayoutService {
  private readonly appConfig = inject(AppConfigService);
  private readonly cache = new Map<string, PageLayout>();

  for<T>(page: string, def: PageDefinition<T>, variant?: string | null): PageLayout<T> {
    const cacheKey = `${page}:${variant ?? ''}`;
    const hit = this.cache.get(cacheKey) as PageLayout<T> | undefined;
    if (hit) return hit;

    const cfg: PageLayoutConfig = this.appConfig.get('layouts')?.[page] ?? {};
    // code defaults → code variant → config → config variant (later wins, per section)
    const sections: Sections = {
      ...def.defaults,
      ...(variant ? def.variants?.[variant] : undefined),
      ...cfg.sections,
      ...(variant ? cfg.variants?.[variant] : undefined),
    };
    const fieldDefs = def.fields as Record<string, FieldDef<T> | undefined>;

    const layout: PageLayout<T> = {
      ids: (s) => sections[s] ?? [],
      has: (s, id) => sections[s]?.includes(id) ?? false,
      fields: (s) =>
        (sections[s] ?? []).flatMap((key) => {
          const f = fieldDefs[key];
          if (!f) {
            console.warn(`[layout:${page}] unknown field "${key}" in "${s}"`);
            return [];
          }
          return [{ ...f, link: cfg.links?.[key] ?? f.link, key: key as Key<T> }];
        }),
    };
    this.cache.set(cacheKey, layout as PageLayout);
    return layout;
  }
}
