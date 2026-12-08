import { inject, Injectable, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { MatSnackBar, MatSnackBarConfig } from '@angular/material/snack-bar';

export interface SnackBarMessage {
  message: string;
  action?: string;
  config?: MatSnackBarConfig;
}

@Injectable({ providedIn: 'root' })
export class MessageBufferService {
  private readonly snackBar = inject(MatSnackBar);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  private readonly queue: SnackBarMessage[] = [];
  private current: SnackBarMessage | null = null;
  private isUiReady = false;

  add(message: string, action = 'Close', config?: MatSnackBarConfig): void {
    if (!this.isBrowser) {
      return;
    } // no snackbars during SSR

    // Skip if the same message is already showing or waiting
    if (this.current?.message === message || this.queue.some((m) => m.message === message)) {
      return;
    }

    this.queue.push({ message, action, config });
    this.showNext();
  }

  /** Call once the shell is rendered (e.g. afterNextRender in AppComponent). */
  flush(): void {
    this.isUiReady = true;
    this.showNext();
  }

  private showNext(): void {
    if (!this.isUiReady || this.current || this.queue.length === 0) return;

    const item = this.queue.shift()!;
    this.current = item;

    const isPersistent = item.config?.duration === 0;
    const ref = this.snackBar.open(item.message, item.action || (isPersistent ? 'Close' : undefined), {
      duration: 5000,
      horizontalPosition: 'center',
      verticalPosition: 'top',
      politeness: item.config?.panelClass?.toString().includes('error') ? 'assertive' : 'polite',
      ...item.config,
    });

    ref.afterDismissed().subscribe(() => {
      this.current = null;
      this.showNext();
    });
  }
}
