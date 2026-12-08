import { Component, computed, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { httpErrorMessage } from '../../utils/http-error-message';

@Component({
  selector: 'app-error-inline',
  imports: [MatButtonModule, MatIconModule],
  templateUrl: './error-inline.component.html',
  styleUrl: './error-inline.component.scss',
})
export class ErrorInlineComponent {
  readonly error = input.required<unknown>();
  readonly context = input<string>('');
  readonly retryable = input(true);
  readonly retry = output<void>();

  readonly message = computed(() => httpErrorMessage(this.error()));
}
