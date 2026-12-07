import { Component, computed, inject, input, InputSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TASK_PAGE, TaskItemDetail } from '../../task.model';
import { NotificationSubscribeToggleComponent } from '../../../notification/components/notification-subscribe-toggle/notification-subscribe-toggle.component';
import { PageLayoutService } from '../../../../layout/page-layout.service';
import { ClipboardModule } from '@angular/cdk/clipboard';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { TimelinePoint } from '../../../../shared/components/timeline/timeline.model';
import { TimelineComponent } from '../../../../shared/components/timeline/timeline.component';
import { formatFieldValue } from '../../../../shared/utils/format-value';
import { BadgeComponent } from '../../../../shared/components/badge/badge.component';
import { AppConfigService } from '../../../../core/services/app-config.service';
import { IfInstalledDirective } from '../../../../core/directives/app-config.directive';

function fillTemplate(tpl: string, item: Record<string, unknown>): string | null {
  let missing = false;
  const url = tpl.replace(/\{(\w+)\}/g, (_, k) => {
    const v = item[k];
    if (v === null || v === '') {
      missing = true;
    }
    return encodeURIComponent(String(v ?? ''));
  });
  return missing ? null : url;
}

@Component({
  selector: 'app-task-overview',
  imports: [
    RouterLink,
    ClipboardModule,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
    BadgeComponent,
    NotificationSubscribeToggleComponent,
    TimelineComponent,
    IfInstalledDirective,
  ],
  templateUrl: './task-overview.component.html',
  styleUrl: './task-overview.component.scss',
})
export class TaskOverviewComponent {
  task: InputSignal<TaskItemDetail> = input.required<TaskItemDetail>();
  private readonly appConfig = inject(AppConfigService);
  private readonly layoutService = inject(PageLayoutService);

  private readonly layout = computed(() => this.layoutService.for('task', TASK_PAGE, this.task().tasktype));
  protected readonly showTimeline = computed(() => this.layout().has('blocks', 'timeline'));
  protected readonly showAlerts = computed(() => this.layout().has('blocks', 'alerts'));
  protected readonly identity = computed(() => this.resolve('identity'));
  protected readonly execution = computed(() => this.resolve('execution'));
  protected readonly externalTaskUrl = computed(() => {
    const tpl = this.appConfig.get('layouts')?.['task']?.links?.['jeditaskid'];
    return tpl ? fillTemplate(tpl, this.task() as unknown as Record<string, unknown>) : null;
  });

  protected readonly timeline = computed<TimelinePoint[]>(() => {
    const t = this.task();
    return [
      { label: 'Created', time: t.creationdate, phase: 'Queued' },
      { label: 'Started', time: t.starttime, phase: 'Ran', livePhase: 'Running for' },
      { label: 'Ended', time: t.endtime },
    ];
  });

  protected readonly taskLink = computed(() => {
    const tpl =
      this.layout().fields('identity').length >= 0 ? this.layoutService.for('task', TASK_PAGE).fields('_').length : 0; // placeholder removed below
    return null;
  });

  private resolve(section: string) {
    const t = this.task();
    const item = t as unknown as Record<string, unknown>;
    return this.layout()
      .fields(section)
      .flatMap((f) => {
        if (f.hideWhenEqual && t[f.key] === t[f.hideWhenEqual]) {
          return [];
        }
        const text = formatFieldValue(
          f.type,
          t[f.key],
          f.totalKey ? t[f.totalKey] : null,
          f.options,
          f.previousKey ? t[f.previousKey] : null,
        );
        if (text === null) {
          return [];
        }
        const url = f.link ? fillTemplate(f.link, item) : null;
        return [
          {
            key: f.key,
            label: f.hideLabel ? null : f.label,
            text,
            tooltip: f.tooltip,
            url,
            external: !!url && !url.startsWith('/'),
          },
        ];
      });
  }

  protected queryParams(url: string): Record<string, string> {
    return Object.fromEntries(new URLSearchParams(url.split('?')[1] ?? ''));
  }
}
