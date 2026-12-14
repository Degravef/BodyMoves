import { Service } from '@angular/core';

export type ViewKey = 'body' | 'head' | 'handL' | 'handR' | 'footL' | 'footR' | 'feet';

export interface CameraHandler {
  view(key: ViewKey): void;
  focus(joint: string): void;
}

/**
 * Camera commands the panels send to the 3D view ("fly to the left hand", "focus this joint").
 * The viewport registers itself once it has a camera to move.
 */
@Service()
export class CameraBus {
  private handler: CameraHandler | null = null;

  register(handler: CameraHandler) {
    this.handler = handler;
  }

  view(key: ViewKey) {
    this.handler?.view(key);
  }

  focus(joint: string) {
    this.handler?.focus(joint);
  }
}
