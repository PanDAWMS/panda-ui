import { ChangeDetectionStrategy, Component, LOCALE_ID, computed, inject, input } from '@angular/core';
import { formatDate, formatNumber } from '@angular/common';
import { MatTooltipModule } from '@angular/material/tooltip';
import { BreakAtPipe } from '../../pipes/breakAt.pipe';
import { FieldType } from '../../../layout/page-layout.model'; // adjust path

@Component({
  selector: 'app-detail-field',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BreakAtPipe, MatTooltipModule],
  templateUrl: './detail-field.component.html',
  styleUrl: './detail-field.component.scss',
})
export class DetailFieldComponent {
  readonly label = input.required<string>();
  readonly value = input<unknown>();
  readonly type = input<FieldType>('text');
  readonly total = input<unknown>();
  readonly link = input<string | null | undefined>();
  readonly tooltip = input<string | null | undefined>();
  readonly className = input<string | undefined>();

  private readonly locale = inject(LOCALE_ID);

  protected readonly display = computed<string | null>(() => {
    const v = this.value();
    if (v == null || (typeof v === 'string' && v.trim() === '')) return null;

    const num = (n: unknown) => (typeof n === 'number' ? formatNumber(n, this.locale) : String(n ?? '—'));

    switch (this.type()) {
      case 'date':
        return formatDate(v as string | number | Date, 'yyyy-MM-dd HH:mm', this.locale);
      case 'number':
        return num(v);
      case 'compact':
        return typeof v === 'number'
          ? new Intl.NumberFormat(this.locale, { notation: 'compact', maximumFractionDigits: 1 }).format(v)
          : String(v);
      case 'ratio':
        return `${num(v)} / ${num(this.total())}`;
      default:
        return String(v);
    }
  });

  protected readonly breakable = computed(() => this.type() === 'text');
}
