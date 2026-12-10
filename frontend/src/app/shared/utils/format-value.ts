import { FieldType } from '../../layout/page-layout.model';
import { formatUtcDate } from './format-date';

const compactFmt = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
const num = (n: unknown) => (typeof n === 'number' ? n.toLocaleString('en-US') : String(n ?? '—'));

export function formatFieldValue(
  type: FieldType | undefined,
  v: unknown,
  total?: unknown,
  options?: Record<string, string>,
  previous?: unknown,
): string | null {
  if (v == null || (typeof v === 'string' && v.trim() === '')) return null;

  let text: string | null;
  switch (type) {
    case 'date':
      text = formatUtcDate(v as string);
      break;
    case 'number':
      text = num(v);
      break;
    case 'compact':
      text = typeof v === 'number' ? compactFmt.format(v) : String(v);
      break;
    case 'ratio':
      text = `${num(v)} / ${num(total)}`;
      break;
    default:
      text = options?.[String(v)] ?? String(v);
  }

  if (text != null && previous != null && previous !== '' && previous !== v) {
    text += ` (was ${num(previous)})`;
  }
  return text;
}
