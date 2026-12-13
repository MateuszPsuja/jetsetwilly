import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { RetroRoomComponent } from './retro-room.component';

describe('RetroRoomComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RetroRoomComponent],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('creates and falls back gracefully when WebGL is unavailable', () => {
    // jsdom has no WebGL context, so RetroRoomScene throws and the component
    // must surface the failed state instead of breaking the page.
    const fixture = TestBed.createComponent(RetroRoomComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();
    expect(component).toBeTruthy();
    expect(component.failed()).toBe(true);
    expect(component.ready()).toBe(false);
  });

  it('toggles the mute signal', () => {
    const fixture = TestBed.createComponent(RetroRoomComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();
    expect(component.muted()).toBe(false);
    component.toggleMute();
    expect(component.muted()).toBe(true);
  });

  it('destroys without throwing', () => {
    const fixture = TestBed.createComponent(RetroRoomComponent);
    fixture.detectChanges();
    expect(() => fixture.destroy()).not.toThrow();
  });
});
