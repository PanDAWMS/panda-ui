import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { DetailFieldComponent } from './detail-field.component';

describe('DetailFieldComponent', () => {
  let component: DetailFieldComponent;
  let fixture: ComponentFixture<DetailFieldComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DetailFieldComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(DetailFieldComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('label', 'Status');
    fixture.componentRef.setInput('value', 'running');
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
