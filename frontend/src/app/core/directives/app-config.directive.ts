import { Directive, effect, inject, input, TemplateRef, ViewContainerRef } from '@angular/core';
import { AppConfigService } from '../services/app-config.service';

@Directive({ selector: '[appIfInstalled]' })
export class IfInstalledDirective {
  private readonly config = inject(AppConfigService);
  private readonly tpl = inject(TemplateRef<unknown>);
  private readonly vcr = inject(ViewContainerRef);
  private hasView = false;

  readonly appIfInstalled = input.required<string>();

  constructor() {
    effect(() => {
      const show = this.config.hasApp(this.appIfInstalled());
      if (show && !this.hasView) {
        this.vcr.createEmbeddedView(this.tpl);
        this.hasView = true;
      } else if (!show && this.hasView) {
        this.vcr.clear();
        this.hasView = false;
      }
    });
  }
}
