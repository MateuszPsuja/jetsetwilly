import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./scene/retro-room.component').then((m) => m.RetroRoomComponent),
  },
  {
    path: 'game',
    pathMatch: 'full',
    loadComponent: () =>
      import('./games/jet-set-willy/jet-set-willy.component').then((m) => m.JetSetWillyComponent),
  },
];