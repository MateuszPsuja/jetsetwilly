import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { JetSetWillyComponent } from './jet-set-willy.component';

describe('JetSetWillyComponent', () => {
  let component: JetSetWillyComponent;
  let fixture: ComponentFixture<JetSetWillyComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [JetSetWillyComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(JetSetWillyComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should start on the title screen with a fresh game', () => {
    expect(component.status).toBe('title');
  });

  it('should toggle mute via toggleMute', () => {
    const initial = component.muted();
    component.toggleMute();
    expect(component.muted()).toBe(!initial);
  });
});
