import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  ViewChild,
  inject,
} from '@angular/core';
import Phaser from 'phaser';
import { RouterLink } from '@angular/router';
import { JetSoundService } from './game/sound.service';
import { GameScene, type GameStatus, type GameEvents } from './game/scene/GameScene';
import { handleGameKeydown, handleGameKeyup } from './game/keyboard';
import { buildPhaserConfig } from './game/phaser-config';

@Component({
  selector: 'app-jet-set-willy',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './jet-set-willy.component.html',
  styleUrl: './jet-set-willy.component.scss',
  changeDetection: ChangeDetectionStrategy.Eager,
})
export class JetSetWillyComponent implements AfterViewInit, OnDestroy {
  @ViewChild('gameContainer') private container!: ElementRef<HTMLDivElement>;

  private readonly sound = inject(JetSoundService);
  private game: Phaser.Game | null = null;
  private scene: GameScene | null = null;

  status: GameStatus = 'title';
  readonly muted = this.sound.muted;
  readonly soundOn = this.sound.unlocked;

  private readonly unlockOnPointerDown = (): void => this.sound.unlock();

  ngAfterViewInit(): void {
    window.addEventListener('pointerdown', this.unlockOnPointerDown, { once: true });
    const events: GameEvents = {
      onLivesChanged: () => {},
      onGlassesChanged: () => {},
      onStatusChanged: status => {
        this.status = status;
      },
      onRoomChanged: () => {},
    };
    this.scene = new GameScene(this.sound, events);
    this.game = new Phaser.Game(
      buildPhaserConfig(this.container.nativeElement, [this.scene])
    );
    this.scheduleRoomJumpFromQuery();
  }

  /** Dev/validation aid: `?room=<id>` starts the game and jumps straight to that room. */
  private scheduleRoomJumpFromQuery(): void {
    const hashQuery = window.location.hash.split('?')[1] ?? '';
    const roomId =
      new URLSearchParams(window.location.search).get('room') ??
      new URLSearchParams(hashQuery).get('room');
    const scene = this.scene;
    if (!roomId || !scene) return;
    void scene.whenReady().then(() => scene.jumpToRoom(roomId));
  }

  ngOnDestroy(): void {
    window.removeEventListener('pointerdown', this.unlockOnPointerDown);
    this.sound.stopMusic();
    this.game?.destroy(true, false);
    this.game = null;
    this.scene = null;
  }

  togglePause(): void {
    this.sound.unlock();
    if (this.status === 'title') {
      this.scene?.startGame();
      return;
    }
    this.scene?.togglePause();
  }

  restart(): void {
    this.sound.unlock();
    if (this.status === 'title') {
      this.scene?.startGame();
      return;
    }
    this.scene?.restart();
  }

  onGamePointerDown(): void {
    this.sound.unlock();
    // startGame also routes gameover/won back into a restart.
    if (this.status !== 'paused' && this.status !== 'running') this.scene?.startGame();
  }

  toggleMute(): void {
    this.sound.unlock();
    this.sound.toggleMute();
  }

  startTouchControl(action: 'left' | 'right' | 'jump' | 'climbUp' | 'climbDown'): void {
    this.sound.unlock();
    if (action === 'left') this.scene?.setLeft(true);
    else if (action === 'right') this.scene?.setRight(true);
    else if (action === 'jump') this.scene?.pressJump();
    else if (action === 'climbUp') this.scene?.setClimbUp(true);
    else if (action === 'climbDown') this.scene?.setClimbDown(true);
  }

  stopTouchControl(action: 'left' | 'right' | 'jump' | 'climbUp' | 'climbDown'): void {
    if (action === 'left') this.scene?.setLeft(false);
    else if (action === 'right') this.scene?.setRight(false);
    else if (action === 'jump') this.scene?.releaseJump();
    else if (action === 'climbUp') this.scene?.setClimbUp(false);
    else if (action === 'climbDown') this.scene?.setClimbDown(false);
  }

  @HostListener('window:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    handleGameKeydown(event, this.scene, {
      onGesture: () => this.sound.unlock(),
      onPause: () => this.togglePause(),
      onMute: () => this.toggleMute(),
      onRestart: () => this.restart(),
    });
  }

  @HostListener('window:keyup', ['$event'])
  onKeyup(event: KeyboardEvent): void {
    handleGameKeyup(this.scene, event.key);
  }
}
