import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  ViewChild,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { JetSoundService } from '../games/jet-set-willy/game/sound.service';
import { handleGameKeydown, handleGameKeyup } from '../games/jet-set-willy/game/keyboard';
import type { GameStatus } from '../games/jet-set-willy/game/scene/GameScene';
import { createPhaserCrtBridge, type PhaserCrtBridge } from './three/phaser-crt-bridge';
import { RetroRoomScene } from './three/retro-room-scene';

/**
 * Home view: a three.js 1980s game-den diorama. The real Jet Set Willy runs
 * offscreen (Phaser, Canvas renderer) and is mapped onto the console TV's
 * screen as a live CanvasTexture; keyboard drives Willy while a fixed
 * cinematic camera drifts and reacts to the pointer.
 */
@Component({
  selector: 'app-retro-room',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './retro-room.component.html',
  styleUrl: './retro-room.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RetroRoomComponent implements AfterViewInit, OnDestroy {
  @ViewChild('sceneCanvas', { static: true })
  private readonly canvasRef!: ElementRef<HTMLCanvasElement>;

  private readonly sound = inject(JetSoundService);

  readonly ready = signal(false);
  readonly failed = signal(false);
  readonly muted = this.sound.muted;
  readonly soundOn = this.sound.unlocked;
  readonly status = signal<GameStatus>('title');

  private readonly unlockOnPointerDown = (): void => this.sound.unlock();

  private three: RetroRoomScene | null = null;
  private bridge: PhaserCrtBridge | null = null;

  ngAfterViewInit(): void {
    window.addEventListener('pointerdown', this.unlockOnPointerDown, { once: true });
    try {
      this.bridge = createPhaserCrtBridge(this.sound, {
        onLivesChanged: () => {},
        onGlassesChanged: () => {},
        onStatusChanged: (status) => this.status.set(status),
        onRoomChanged: () => {},
      });
      this.three = new RetroRoomScene(this.canvasRef.nativeElement, this.bridge, () => {
        this.ready.set(true);
      });
    } catch (error) {
      console.error('Retro room failed to start:', error);
      this.failed.set(true);
      this.bridge?.dispose();
      this.bridge = null;
    }
  }

  ngOnDestroy(): void {
    window.removeEventListener('pointerdown', this.unlockOnPointerDown);
    this.three?.dispose();
    this.three = null;
    this.bridge?.dispose();
    this.bridge = null;
    this.sound.stopMusic();
  }

  onCanvasPointerDown(): void {
    this.sound.unlock();
    // startGame also routes gameover/won back into a restart.
    const status = this.status();
    if (status !== 'paused' && status !== 'running') this.bridge?.scene.startGame();
  }

  toggleMute(): void {
    this.sound.unlock();
    this.sound.toggleMute();
  }


  @HostListener('window:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    handleGameKeydown(event, this.bridge?.scene ?? null, {
      onGesture: () => this.sound.unlock(),
      onPause: () => this.bridge?.scene?.togglePause(),
      onMute: () => this.toggleMute(),
      onRestart: () => {
        const scene = this.bridge?.scene;
        if (!scene) return;
        if (this.status() === 'title') scene.startGame();
        else scene.restart();
      },
    });
  }

  @HostListener('window:keyup', ['$event'])
  onKeyup(event: KeyboardEvent): void {
    handleGameKeyup(this.bridge?.scene ?? null, event.key);
  }
}
