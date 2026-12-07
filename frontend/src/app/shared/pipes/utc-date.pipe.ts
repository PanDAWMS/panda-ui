import { Pipe, PipeTransform } from '@angular/core';
import { DateInput, formatUtc } from '../utils/format-date';

/**
 * Formats an API timestamp in UTC, whatever the browser's timezone.
 * Zone-less strings are read as UTC (Angular's DatePipe would read them as local time).
 * Supported tokens: yyyy, MMM, MM, dd, d, HH, mm, ss.
 * Usage: {{ row.creationdate | utcDate: 'yyyy MMM d, HH:mm' }}
 */
@Pipe({
  name: 'utcDate',
  standalone: true,
})
export class UtcDatePipe implements PipeTransform {
  transform(value: DateInput, pattern = 'yyyy-MM-dd HH:mm'): string | null {
    return formatUtc(value, pattern);
  }
}
