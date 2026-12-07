import { Injectable, Provider } from '@angular/core';
import {
  DateAdapter,
  MAT_DATE_FORMATS,
  MAT_DATE_LOCALE,
  MatDateFormats,
  NativeDateAdapter,
} from '@angular/material/core';

/** Datepicker formats: the input shows 'yyyy-MM-dd', the calendar labels are English. */
export const UTC_DATE_FORMATS: MatDateFormats = {
  parse: { dateInput: null },
  display: {
    dateInput: { year: 'numeric', month: '2-digit', day: '2-digit' },
    monthYearLabel: { year: 'numeric', month: 'short' },
    dateA11yLabel: { year: 'numeric', month: 'long', day: 'numeric' },
    monthYearA11yLabel: { year: 'numeric', month: 'long' },
  },
};

/**
 * NativeDateAdapter working in UTC: every date the datepicker creates is UTC midnight of the
 * picked calendar day, and "today", the calendar grid and the input text all follow the UTC day,
 * whatever the browser's timezone.
 */
@Injectable()
export class UtcDateAdapter extends NativeDateAdapter {
  override getYear(date: Date): number {
    return date.getUTCFullYear();
  }

  override getMonth(date: Date): number {
    return date.getUTCMonth();
  }

  override getDate(date: Date): number {
    return date.getUTCDate();
  }

  override getDayOfWeek(date: Date): number {
    return date.getUTCDay();
  }

  override getYearName(date: Date): string {
    return String(date.getUTCFullYear());
  }

  override getNumDaysInMonth(date: Date): number {
    return this.getDate(this.utc(this.getYear(date), this.getMonth(date) + 1, 0));
  }

  override createDate(year: number, month: number, date: number): Date {
    const result = this.utc(year, month, date);
    if (month < 0 || month > 11 || date < 1 || result.getUTCMonth() !== month) {
      throw Error(`Invalid date ${year}-${month + 1}-${date}`);
    }
    return result;
  }

  override today(): Date {
    const now = new Date();
    return this.utc(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  }

  /** Accepts typed 'yyyy-MM-dd' (also 'yyyy-M-d'). */
  override parse(value: unknown): Date | null {
    if (value == null || value === '') return null;
    if (typeof value === 'number') return new Date(value);
    if (value instanceof Date) return this.clone(value);
    const m = /^\s*(\d{4})-(\d{1,2})-(\d{1,2})\s*$/.exec(String(value));
    if (!m) return this.invalid();
    const date = this.utc(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return date.getUTCMonth() === Number(m[2]) - 1 ? date : this.invalid();
  }

  override format(date: Date, displayFormat: object): string {
    if (!this.isValid(date)) {
      throw Error('UtcDateAdapter: Cannot format invalid date.');
    }
    if (displayFormat === UTC_DATE_FORMATS.display.dateInput) {
      return this.toIso8601(date);
    }
    return new Intl.DateTimeFormat(this.locale, { ...displayFormat, timeZone: 'UTC' }).format(date);
  }

  override addCalendarMonths(date: Date, months: number): Date {
    let result = this.utc(this.getYear(date), this.getMonth(date) + months, this.getDate(date));
    // e.g. Jan 31 + 1 month overflows into March → clamp to the last day of February
    if (this.getMonth(result) !== (((this.getMonth(date) + months) % 12) + 12) % 12) {
      result = this.utc(this.getYear(result), this.getMonth(result), 0);
    }
    return result;
  }

  override addCalendarDays(date: Date, days: number): Date {
    return this.utc(this.getYear(date), this.getMonth(date), this.getDate(date) + days);
  }

  /** UTC midnight; setUTCFullYear keeps years < 100 literal and lets month/day overflow. */
  private utc(year: number, month: number, date: number): Date {
    const d = new Date(0);
    d.setUTCFullYear(year, month, date);
    d.setUTCHours(0, 0, 0, 0);
    return d;
  }
}

/** Datepicker providers: UTC adapter, its formats and the English locale. Used by app.config.ts and specs. */
export function provideUtcDateAdapter(): Provider[] {
  return [
    { provide: DateAdapter, useClass: UtcDateAdapter },
    { provide: MAT_DATE_FORMATS, useValue: UTC_DATE_FORMATS },
    { provide: MAT_DATE_LOCALE, useValue: 'en-US' },
  ];
}
