export type FieldType = 'text' | 'number' | 'compact' | 'date' | 'ratio';
export type Key<T> = keyof T & string;

export interface FieldDef<T> {
  label: string;
  type?: FieldType;
  totalKey?: Key<T>;
  previousKey?: Key<T>;
  hideWhenEqual?: Key<T>;
  link?: string;
  tooltip?: string;
  hideLabel?: boolean;
  options?: Record<string, string>;
}

export type Sections = Record<string, string[]>;

/** In code. */
export interface PageDefinition<T> {
  fields: Partial<Record<Key<T>, FieldDef<T>>>;
  defaults: Sections;
  variants?: Record<string, Sections>;
}

/** In config, per experiment. */
export interface PageLayoutConfig {
  sections?: Sections;
  variants?: Record<string, Sections>;
  links?: Record<string, string>; // field key → URL template (overrides code)
}

export type ResolvedField<T = unknown> = FieldDef<T> & { key: Key<T> };

export interface PageLayout<T = unknown> {
  fields(section: string): ResolvedField<T>[];
  ids(section: string): string[];
  has(section: string, id: string): boolean;
}
