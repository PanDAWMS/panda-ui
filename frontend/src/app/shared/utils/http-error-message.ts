import { HttpErrorResponse } from '@angular/common/http';

export function httpErrorMessage(err: unknown): string {
  if (err instanceof HttpErrorResponse) {
    switch (err.status) {
      case 0:
        return 'server unreachable';
      case 403:
        return 'you do not have access';
      case 404:
        return 'not found';
    }
    return err.error?.detail ?? `server error (${err.status})`;
  }
  return err instanceof Error ? err.message : 'unknown error';
}
