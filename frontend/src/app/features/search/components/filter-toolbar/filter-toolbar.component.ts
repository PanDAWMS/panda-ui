import {
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  OnDestroy,
  OnInit,
  output,
  signal,
  viewChildren,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatInputModule } from '@angular/material/input';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatMenuModule, MatMenuTrigger } from '@angular/material/menu';
import { MatDividerModule } from '@angular/material/divider';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Subject } from 'rxjs';
import {
  COMPARISON_OPERATOR_LABELS,
  ComparisonOperator,
  FilterFieldConfig,
  FilterParams,
  FilterToolbarConfig,
  QUICK_TIME_PRESETS,
  QuickTimePreset,
} from '../../search.model';
import { ActivatedRoute, Router } from '@angular/router';
import { LoggingService } from '../../../../core/services/logging.service';
import { formatIsoDayShort, fromIsoDay, toIsoDay } from '../../../../shared/utils/format-date';

/** Operators that can appear as `field[op]` query params; all are cleared before re-emitting. */
const SUPPORTED_OPS: ComparisonOperator[] = ['eq', 'gt', 'gte', 'lt', 'lte', 'in', 'nin', 'wc'];
const NUMBER_OPS = ['eq', 'gt', 'gte', 'lt', 'lte'] as const;
const TEXT_OPS = ['in', 'nin', 'eq', 'wc'] as const;

@Component({
  selector: 'app-filter-toolbar',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatFormFieldModule,
    MatSelectModule,
    MatInputModule,
    MatDatepickerModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatMenuModule,
    MatDividerModule,
    MatTooltipModule,
  ],
  templateUrl: './filter-toolbar.component.html',
  styleUrls: ['./filter-toolbar.component.scss'],
})
export class FilterToolbarComponent implements OnInit, OnDestroy {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private log = inject(LoggingService).forContext('FilterToolbarComponent');

  readonly config = input<FilterToolbarConfig>({ fields: [], time: { defaultPreset: '24h' } });
  readonly initialParams = input<FilterParams>({});
  readonly applyFilters = output<FilterParams>();

  readonly chipMenuTriggers = viewChildren<MatMenuTrigger>('chipMenuTrigger');
  readonly filterInputs = viewChildren<ElementRef<HTMLInputElement>>('filterInput');

  protected readonly quickPresets = QUICK_TIME_PRESETS.filter((p) => p.value !== 'custom');
  protected filterForm!: FormGroup;
  protected customHoursControl!: FormControl<number | null>;
  protected customDaysControl!: FormControl<number | null>;

  protected readonly timeLabel = signal<string>('');
  protected readonly activeFieldKeys = signal<string[]>([]);
  protected readonly appliedFieldKeys = signal<string[]>([]);

  // Computes unselected dynamic fields for the '+' menu
  protected readonly availableFieldConfigs = computed(() => {
    const active = new Set(this.activeFieldKeys());
    return (this.config().fields || []).filter((f) => !active.has(f.key));
  });

  private destroy$ = new Subject<void>();

  constructor() {
    effect(() => {
      this.initialParams();
      if (this.filterForm) {
        this.initForm();
      }
    });
  }

  ngOnInit(): void {
    this.initForm();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private initForm(): void {
    // Clean up existing subscriptions before rebuilding
    this.destroy$.next();
    const timeConfig = this.config().time;
    const init = this.initialParams();
    const urlParams = this.route.snapshot.queryParams;

    // URL wins over initialParams; undefined / null / '' all mean "not present"
    const read = (key: string): unknown => urlParams[key] ?? init[key];
    const has = (key: string): boolean => {
      const v = read(key);
      return v !== undefined && v !== null && v !== '';
    };
    const readList = (key: string): string[] => {
      const v = read(key);
      return Array.isArray(v) ? v.map(String) : String(v).split(',').filter(Boolean);
    };
    const readNumber = (key: string): number | null => {
      if (!has(key)) {
        return null;
      }
      const n = Number(read(key));
      return Number.isFinite(n) ? n : null;
    };

    // limits -> validators
    const hourValidators = [Validators.min(1)];
    if (timeConfig?.maxHoursAllowed) {
      hourValidators.push(Validators.max(timeConfig.maxHoursAllowed));
    }
    const dayValidators = [Validators.min(1)];
    if (timeConfig?.maxDaysAllowed) {
      dayValidators.push(Validators.max(timeConfig.maxDaysAllowed));
    }
    this.customHoursControl = this.fb.control<number | null>(null, hourValidators);
    this.customDaysControl = this.fb.control<number | null>(null, dayValidators);

    // load and parse time params
    const hours = readNumber('hours');
    const days = readNumber('days');
    // datepicker works with UTC-midnight Dates (UtcDateAdapter)
    const dateFrom = fromIsoDay(urlParams['date_from'] || init.date_from);
    const dateTo = fromIsoDay(urlParams['date_to'] || init.date_to);

    // Determine preset string representation
    let preset: QuickTimePreset = timeConfig?.defaultPreset || '24h';
    if (hours) {
      preset = `${hours}h` as QuickTimePreset;
    } else if (days) {
      preset = `${days}d` as QuickTimePreset;
    } else if (dateFrom || dateTo) {
      preset = 'custom';
    }

    // Sync inputs if explicit hours/days were given
    if (hours) {
      this.customHoursControl.setValue(hours, { emitEvent: false });
    }
    if (days) {
      this.customDaysControl.setValue(days, { emitEvent: false });
    }

    const formGroupControls: Record<string, any> = {
      timePreset: [preset],
      customHours: [hours],
      customDays: [days],
      dateFrom: [dateFrom],
      dateTo: [dateTo],
    };

    // Form setup for dynamic fields
    const initialActiveKeys: string[] = [];
    const markActive = (key: string): void => {
      initialActiveKeys.push(key);
    };

    (this.config().fields || []).forEach((field) => {
      if (field.type === 'select') {
        const isMulti = field.multiple ?? true;
        let detectedOp: ComparisonOperator = isMulti ? 'in' : 'eq';
        let val: unknown = field.defaultValue ?? (isMulti ? [] : null);

        if (has(`${field.key}[in]`)) {
          detectedOp = 'in';
          val = readList(`${field.key}[in]`);
        } else if (has(`${field.key}[nin]`)) {
          detectedOp = 'nin';
          val = readList(`${field.key}[nin]`);
        } else if (has(`${field.key}[eq]`)) {
          detectedOp = 'eq';
          val = read(`${field.key}[eq]`);
        }

        formGroupControls[`${field.key}_op`] = [detectedOp];
        formGroupControls[`${field.key}_val`] = [val];

        if (Array.isArray(val) ? val.length > 0 : val !== undefined && val !== null && val !== '') {
          markActive(field.key);
        }
      } else if (field.type === 'number') {
        let detectedOp: ComparisonOperator = 'eq';
        let singleVal: number | null = field.defaultValue ?? null;
        let minVal: number | null = null;
        let maxVal: number | null = null;

        if (has(`${field.key}[gte]`) && has(`${field.key}[lte]`)) {
          detectedOp = 'between';
          minVal = readNumber(`${field.key}[gte]`);
          maxVal = readNumber(`${field.key}[lte]`);
        } else {
          const op = NUMBER_OPS.find((o) => has(`${field.key}[${o}]`));
          if (op) {
            detectedOp = op;
            singleVal = readNumber(`${field.key}[${op}]`);
          }
        }

        formGroupControls[`${field.key}_op`] = [detectedOp];
        formGroupControls[`${field.key}_val`] = [singleVal];
        formGroupControls[`${field.key}_min`] = [minVal];
        formGroupControls[`${field.key}_max`] = [maxVal];

        if (singleVal !== null || minVal !== null || maxVal !== null) {
          markActive(field.key);
        }
      } else if (field.type === 'text') {
        let detectedOp: ComparisonOperator = 'eq';
        let val: string | null = field.defaultValue ?? null;

        const op = TEXT_OPS.find((o) => has(`${field.key}[${o}]`));
        if (op) {
          detectedOp = op;
          const raw = read(`${field.key}[${op}]`);
          val = Array.isArray(raw) ? raw.join(',') : String(raw);
        }

        formGroupControls[`${field.key}_op`] = [detectedOp];
        formGroupControls[`${field.key}_val`] = [val];

        if (val) {
          markActive(field.key);
        }
      }
    });

    this.filterForm = this.fb.group(formGroupControls);
    this.activeFieldKeys.set(initialActiveKeys);
    this.appliedFieldKeys.set([...initialActiveKeys]);

    this.updateTimeLabel();
  }

  get activePreset(): string {
    return this.filterForm.get('timePreset')?.value || '';
  }

  selectPreset(preset: QuickTimePreset, trigger?: MatMenuTrigger): void {
    this.filterForm.patchValue({
      timePreset: preset,
      customHours: null,
      customDays: null,
      dateFrom: null,
      dateTo: null,
    });
    this.customHoursControl.reset(null, { emitEvent: false });
    this.customDaysControl.reset(null, { emitEvent: false });
    trigger?.closeMenu();
    this.emitFilters();
  }

  applyCustomHours(trigger?: MatMenuTrigger): void {
    const hrs = this.customHoursControl.value;
    if (this.customHoursControl.invalid || !hrs || hrs <= 0) {
      return;
    }
    this.filterForm.patchValue({
      timePreset: `${hrs}h` as QuickTimePreset,
      customHours: hrs,
      customDays: null,
      dateFrom: null,
      dateTo: null,
    });
    trigger?.closeMenu();
    this.emitFilters();
  }

  applyCustomDays(trigger?: MatMenuTrigger): void {
    const days = this.customDaysControl.value;
    if (this.customDaysControl.invalid || !days || days <= 0) {
      return;
    }
    this.filterForm.patchValue({
      timePreset: `${days}d` as QuickTimePreset,
      customHours: null,
      customDays: days,
      dateFrom: null,
      dateTo: null,
    });
    trigger?.closeMenu();
    this.emitFilters();
  }

  applyCustomRange(trigger?: MatMenuTrigger): void {
    const { dateFrom, dateTo } = this.filterForm.value;
    if (dateFrom || dateTo) {
      this.filterForm.patchValue({
        timePreset: 'custom',
        customHours: null,
        customDays: null,
      });
      this.customHoursControl.reset(null, { emitEvent: false });
      this.customDaysControl.reset(null, { emitEvent: false });
    }
    trigger?.closeMenu();
    this.emitFilters();
  }

  private updateTimeLabel(): void {
    if (!this.filterForm) {
      return;
    }

    const val = this.filterForm.value;
    const preset = val.timePreset;

    if (preset === 'custom') {
      const formatDate = (d: Date | string | null): string => {
        const day = toIsoDay(d);
        return day ? formatIsoDayShort(day) : '...';
      };
      this.timeLabel.set(`${formatDate(val.dateFrom)} – ${formatDate(val.dateTo)}`);
      return;
    }

    const matchedPreset = QUICK_TIME_PRESETS.find((p) => p.value === preset);
    if (matchedPreset) {
      this.timeLabel.set(matchedPreset.label);
      return;
    }

    if (val.customHours) {
      this.timeLabel.set(`Last ${val.customHours} Hours`);
      return;
    }

    if (val.customDays) {
      this.timeLabel.set(`Last ${val.customDays} Days`);
      return;
    }

    this.timeLabel.set('Time Range');
  }

  getFieldConfig(key: string): FilterFieldConfig | undefined {
    return (this.config().fields || []).find((f) => f.key === key);
  }

  addFilter(key: string): void {
    if (this.activeFieldKeys().includes(key)) {
      return;
    }

    this.activeFieldKeys.update((keys) => [...keys, key]);

    setTimeout(() => {
      const triggers = this.chipMenuTriggers();
      const lastTrigger = triggers[triggers.length - 1];

      if (lastTrigger) {
        lastTrigger.openMenu();

        const field = this.getFieldConfig(key);
        if (field?.type === 'text' || field?.type === 'number') {
          setTimeout(() => {
            const inputs = this.filterInputs();
            const lastInput = inputs[inputs.length - 1];
            lastInput?.nativeElement?.focus();
          }, 50);
        }
      }
    }, 50);
  }

  removeFilter(key: string, event: Event): void {
    event.stopPropagation();
    event.preventDefault();
    this.activeFieldKeys.update((keys) => keys.filter((k) => k !== key));
    this.appliedFieldKeys.update((keys) => keys.filter((k) => k !== key));

    const field = this.getFieldConfig(key);
    if (field?.type === 'select') {
      this.clearSelectFilter(key);
    } else if (field?.type === 'number') {
      this.clearNumericField(key);
    } else if (field?.type === 'text') {
      this.clearTextField(key);
    }

    setTimeout(() => {
      this.emitFilters();
    });
  }

  applyFieldFilter(trigger?: MatMenuTrigger): void {
    trigger?.closeMenu();
    this.emitFilters();
  }

  clearSelectFilter(key: string): void {
    const field = this.getFieldConfig(key);
    const isMulti = field?.multiple ?? true;
    this.filterForm.patchValue({
      [`${key}_op`]: isMulti ? 'in' : 'eq',
      [`${key}_val`]: isMulti ? [] : null,
    });
  }

  clearNumericField(key: string): void {
    this.filterForm.patchValue({
      [`${key}_op`]: 'eq',
      [`${key}_val`]: null,
      [`${key}_min`]: null,
      [`${key}_max`]: null,
    });
  }

  clearTextField(key: string): void {
    this.filterForm.patchValue({
      [`${key}_op`]: 'eq',
      [`${key}_val`]: null,
    });
  }

  getSelectChipLabel(field: FilterFieldConfig): string {
    const op = this.filterForm.get(`${field.key}_op`)?.value || 'in';
    const val = this.filterForm.get(`${field.key}_val`)?.value;
    const options = field.options || [];

    const prefix = op === 'nin' ? 'Not In' : field.label;

    if (val === undefined || val === null || val === '' || (Array.isArray(val) && val.length === 0)) {
      return field.label;
    }

    if (Array.isArray(val)) {
      if (val.length === 1) {
        const match = options.find((o) => o.value === val[0]);
        return match ? `${prefix}: ${match.label}` : `${prefix}: ${val[0]}`;
      }
      return `${prefix}: ${val.length} selected`;
    }

    const match = options.find((o) => o.value === val);
    return match ? `${prefix}: ${match.label}` : `${prefix}: ${val}`;
  }

  onNumericOpChange(key: string): void {
    this.filterForm.patchValue({
      [`${key}_val`]: null,
      [`${key}_min`]: null,
      [`${key}_max`]: null,
    });
  }

  getNumericChipLabel(field: FilterFieldConfig): string {
    const op = this.filterForm.get(`${field.key}_op`)?.value;
    const val = this.filterForm.get(`${field.key}_val`)?.value;
    const min = this.filterForm.get(`${field.key}_min`)?.value;
    const max = this.filterForm.get(`${field.key}_max`)?.value;

    if (op === 'between' && (min !== null || max !== null)) {
      return `${field.label}: ${min ?? '-∞'} to ${max ?? '∞'}`;
    }

    if (val !== null && val !== undefined) {
      return `${field.label} ${COMPARISON_OPERATOR_LABELS[op as ComparisonOperator] || ''} ${val}`;
    }

    return field.label;
  }

  getTextChipLabel(field: FilterFieldConfig): string {
    const op = this.filterForm.get(`${field.key}_op`)?.value || 'eq';
    const val = this.filterForm.get(`${field.key}_val`)?.value;

    if (!val) {
      return field.label;
    }
    if (op === 'in') {
      return `${field.label} in (${val})`;
    }
    if (op === 'nin') {
      return `${field.label} not in (${val})`;
    }
    return `${field.label}: "${val}"`;
  }

  isFilterApplied(key: string): boolean {
    return this.appliedFieldKeys().includes(key);
  }

  resetFilters(): void {
    const defaultPreset: QuickTimePreset = this.config()?.time?.defaultPreset || '24h';
    const resetValues: Record<string, any> = {
      timePreset: defaultPreset,
      customHours: null,
      customDays: null,
      dateFrom: null,
      dateTo: null,
    };

    (this.config().fields || []).forEach((field) => {
      if (field.type === 'select') {
        const isMulti = field.multiple ?? true;
        resetValues[`${field.key}_op`] = isMulti ? 'in' : 'eq';
        resetValues[`${field.key}_val`] = isMulti ? [] : null;
      } else if (field.type === 'number') {
        resetValues[`${field.key}_op`] = 'eq';
        resetValues[`${field.key}_val`] = null;
        resetValues[`${field.key}_min`] = null;
        resetValues[`${field.key}_max`] = null;
      } else if (field.type === 'text') {
        resetValues[`${field.key}_op`] = 'eq';
        resetValues[`${field.key}_val`] = null;
      }
    });

    this.activeFieldKeys.set([]);
    this.appliedFieldKeys.set([]);
    this.customHoursControl.reset(null, { emitEvent: false });
    this.customDaysControl.reset(null, { emitEvent: false });
    this.filterForm.reset(resetValues);
    this.updateTimeLabel();
    this.emitFilters();
  }

  emitFilters(): void {
    // build clean query params
    const formVal = this.filterForm.value;
    const queryParams: FilterParams = {
      hours: formVal.customHours || (formVal.timePreset?.endsWith('h') ? parseInt(formVal.timePreset, 10) : null),
      days: formVal.customDays || (formVal.timePreset?.endsWith('d') ? parseInt(formVal.timePreset, 10) : null),
      date_from: toIsoDay(formVal.dateFrom),
      date_to: toIsoDay(formVal.dateTo),
    };

    const activeKeys = new Set(this.activeFieldKeys());
    const newAppliedKeys: string[] = [];

    (this.config().fields || []).forEach((field) => {
      // Always clear every operator variant first, so a changed operator doesn't leave the old one in the URL
      SUPPORTED_OPS.forEach((op) => (queryParams[`${field.key}[${op}]`] = null));

      if (!activeKeys.has(field.key)) {
        return;
      }

      if (field.type === 'select') {
        const op: ComparisonOperator = formVal[`${field.key}_op`] || 'in';
        const val = formVal[`${field.key}_val`];

        if (Array.isArray(val) && val.length > 0) {
          queryParams[`${field.key}[${op}]`] = val.join(',');
          newAppliedKeys.push(field.key);
        } else if (!Array.isArray(val) && val !== undefined && val !== null && val !== '') {
          queryParams[`${field.key}[${op}]`] = val;
          newAppliedKeys.push(field.key);
        }
      } else if (field.type === 'number') {
        const op: ComparisonOperator = formVal[`${field.key}_op`];
        const val = formVal[`${field.key}_val`];
        const min = formVal[`${field.key}_min`];
        const max = formVal[`${field.key}_max`];

        if (op === 'between') {
          if (min !== null) {
            queryParams[`${field.key}[gte]`] = min;
          }
          if (max !== null) {
            queryParams[`${field.key}[lte]`] = max;
          }
          if (min !== null || max !== null) {
            newAppliedKeys.push(field.key);
          }
        } else if (val !== null && val !== undefined) {
          queryParams[`${field.key}[${op}]`] = val;
          newAppliedKeys.push(field.key);
        }
      } else if (field.type === 'text') {
        const op: ComparisonOperator = formVal[`${field.key}_op`] || 'eq';
        const val = formVal[`${field.key}_val`];

        if (val) {
          queryParams[`${field.key}[${op}]`] = val;
          newAppliedKeys.push(field.key);
        }
      }
    });

    this.appliedFieldKeys.set(newAppliedKeys);

    // update URL and chip label
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      replaceUrl: true,
    });
    this.updateTimeLabel();

    // emit params to parent
    this.applyFilters.emit(queryParams);
  }
}
