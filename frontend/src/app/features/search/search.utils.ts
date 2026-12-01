import { FilterParams, TimeFilterConfig } from './search.model';

/** Drops null, undefined and empty-string values so they are not sent as query params. */
export function cleanParams(params: FilterParams | null | undefined): Record<string, string | number> {
  const cleaned: Record<string, string | number> = {};
  Object.entries(params ?? {}).forEach(([key, value]) => {
    if (value !== null && value !== undefined && value !== '') {
      cleaned[key] = value;
    }
  });
  return cleaned;
}

/**
 * Adds the toolbar's default time preset (e.g. '24h' → hours=24) when the params carry no time range,
 * so the first request is bounded the same way the filter toolbar displays it.
 * Mirrors FilterToolbarComponent.initForm (defaultPreset falls back to '24h').
 */
export function withDefaultTimeRange(params: FilterParams, time?: TimeFilterConfig): FilterParams {
  if (!time || time.enabled === false) return params;
  if (params.hours || params.days || params.date_from || params.date_to) return params;
  const preset = time.defaultPreset || '24h';
  if (preset === 'custom') return params;
  const n = parseInt(preset, 10);
  return preset.endsWith('h') ? { ...params, hours: n } : { ...params, days: n };
}
