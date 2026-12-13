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
  readonly muted = signal(false);
  readonly status = signal<GameStatus>('title');

  private three: RetroRoomScene | null = null;
  private bridge: PhaserCrtBridge | null = null;

  ngAfterViewInit(): void {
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
    this.three?.dispose();
    this.three = null;
    this.bridge?.dispose();
    this.bridge = null;
    this.sound.stopMusic();
  }

  onCanvasPointerDown(): void {
    this.sound.unlock();
    if (this.status() === 'title') this.bridge?.scene.startGame();
  }

  toggleMute(): void {
    this.sound.unlock();
    this.muted.set(this.sound.toggleMute());
  }

  @HostListener('window:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    const key = event.key;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(key)) {
      event.preventDefault();
    }
    this.sound.unlock();
    const scene = this.bridge?.scene;
    if (!scene) return;
    switch (key) {
      case 'ArrowLeft':
      case 'a':
      case 'A':
        scene.setLeft(true);
        break;
      case 'ArrowRight':
      case 'd':
      case 'D':
        scene.setRight(true);
        break;
      case 'ArrowUp':
      case 'w':
      case 'W':
        scene.setClimbUp(true);
        break;
      case 'ArrowDown':
      case 's':
      case 'S':
        scene.setClimbDown(true);
        break;
      case ' ':
        scene.pressJump();
        break;
      case 'Enter':
        scene.startGame();
        break;
      case 'p':
      case 'P':
        scene.togglePause();
        break;
      case 'm':
      case 'M':
        this.toggleMute();
        break;
      case 'r':
      case 'R':
        if (this.status() === 'title') scene.startGame();
        else scene.restart();
        break;
    }
  }

  @HostListener('window:keyup', ['$event'])
  onKeyup(event: KeyboardEvent): void {
    const scene = this.bridge?.scene;
    if (!scene) return;
    switch (event.key) {
      case 'ArrowLeft':
      case 'a':
      case 'A':
        scene.setLeft(false);
        break;
      case 'ArrowRight':
      case 'd':
      case 'D':
        scene.setRight(false);
        break;
      case 'ArrowUp':
      case 'w':
      case 'W':
        scene.setClimbUp(false);
        break;
      case 'ArrowDown':
      case 's':
      case 'S':
        scene.setClimbDown(false);
        break;
      case ' ':
        scene.releaseJump();
        break;
    }
  }
}