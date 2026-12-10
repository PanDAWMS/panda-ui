import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { orderByJobState, TaskJobSummaryComponent } from './task-job-summary.component';
import { TaskJobSummary } from '../../task-job-summary.model';

const SUMMARY: TaskJobSummary = {
  jeditaskid: 1,
  mode: 'drop',
  generated_at: '2026-11-17T10:00:00',
  njobs: { total: 6, dropped: 2, duplicates: 0 },
  states: [
    { category: 'build', counts: { finished: 1 } },
    { category: 'run', counts: { failed: 2, finished: 2, running: 1 } },
  ],
  resources: { totals: [], plots: [] },
  errors: [
    {
      id: 2,
      name: 'Execution and Payload Failures',
      description: 'The payload failed during execution.',
      count: 2,
      pct: 50,
      sites: [{ name: 'CERN', count: 2 }],
      codes: [
        {
          code: 'executor:65',
          count: 2,
          examples: [11, 12],
          details: [{ code: 'executor:65', diagnostics: 'Non-zero return code', description: '' }],
        },
      ],
    },
  ],
  scouts: {},
};

describe('TaskJobSummaryComponent', () => {
  let component: TaskJobSummaryComponent;
  let fixture: ComponentFixture<TaskJobSummaryComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TaskJobSummaryComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(TaskJobSummaryComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should build one status row per category with its total', () => {
    fixture.componentRef.setInput('summary', SUMMARY);
    expect(component.stateRows().map((r) => [r.category, r.total])).toEqual([
      ['build', 1],
      ['run', 5],
    ]);
    expect(component.nFailedJobs()).toBe(2);
  });

  it('should emit nodrop when all attempts are shown', () => {
    const emitted: string[] = [];
    component.modeChange.subscribe((mode) => emitted.push(mode));
    component.onAllAttemptsToggle({ checked: true } as never);
    component.onAllAttemptsToggle({ checked: false } as never);
    expect(emitted).toEqual(['nodrop', 'drop']);
  });

  it('should order statuses by job lifecycle with unknown ones last', () => {
    const ordered = orderByJobState({ failed: 1, zeta: 1, running: 2, finished: 3, alpha: 1 });
    expect(ordered.map((c) => c.status)).toEqual(['running', 'finished', 'failed', 'alpha', 'zeta']);
  });
});
