// Audio manager public exports including intro music hooks, cue playback, and volume controls.
import { audioManager } from './audioManager';

export { audioManager, type SoundCueName } from './audioManager';
export { getAudioManifest, type KitAudioManifest } from './manifest';

export function playIntroMusic(): void {
  audioManager.playIntro();
}

export function stopIntroMusic(): void {
  audioManager.stopIntro();
}
