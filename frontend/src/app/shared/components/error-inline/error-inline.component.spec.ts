import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { ErrorInlineComponent } from './error-inline.component';

describe('ErrorInlineComponent', () => {
  let component: ErrorInlineComponent;
  let fixture: ComponentFixture<ErrorInlineComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ErrorInlineComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ErrorInlineComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
