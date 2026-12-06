// Web Audio API manager handling first-tap unlock, 4-second time-of-day crossfades, cues, and zoom-scaled ambience.
import type { ContentKit } from '../content/kits';
import { getAudioManifest, type KitAudioManifest } from './manifest';

export type SoundCueName =
  | 'tap'
  | 'build'
  | 'blocked'
  | 'birth'
  | 'death'
  | 'milestone';

interface VolumeSettings {
  master: number;
  music: number;
  effects: number;
  muted: boolean;
}

class GenesisAudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private unlocked = false;
  private introPlaying = false;
  private musicRunning = false;
  private stepTimer: number | null = null;
  private stepCount = 0;

  private activeKit: ContentKit | null = null;
  private manifest: KitAudioManifest = getAudioManifest('default');
  private dayTime = 0.3;
  private zoomFactor = 0.5; // 0 far, 0.5 medium, 1 close
  private volumes: VolumeSettings = {
    master: 0.75,
    music: 0.65,
    effects: 0.8,
    muted: false,
  };

  // Continuous ambient noise nodes
  private riverGain: GainNode | null = null;
  private nightGain: GainNode | null = null;
  private marketGain: GainNode | null = null;
  private windGain: GainNode | null = null;

  public isUnlocked(): boolean {
    return this.unlocked;
  }

  public unlock(): void {
    if (this.unlocked && this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    this.masterGain = ctx.createGain();
    this.musicGain = ctx.createGain();
    this.sfxGain = ctx.createGain();
    this.ambientGain = ctx.createGain();

    this.musicGain.connect(this.masterGain);
    this.sfxGain.connect(this.masterGain);
    this.ambientGain.connect(this.masterGain);
    this.masterGain.connect(ctx.destination);

    this.unlocked = true;
    this.applyVolumeGains();
    this.initAmbientBed();

    if (this.introPlaying) {
      this.startMusicLoop(true);
    }
  }

  public setKit(kit: ContentKit): void {
    this.activeKit = kit;
    this.manifest = getAudioManifest(kit.id);
  }

  public setVolumes(next: Partial<VolumeSettings>): void {
    this.volumes = { ...this.volumes, ...next };
    this.applyVolumeGains();
  }

  public getVolumes(): VolumeSettings {
    return { ...this.volumes };
  }

  private applyVolumeGains(): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain || !this.ambientGain) {
      return;
    }
    const now = this.ctx.currentTime;
    const m = this.volumes.muted ? 0 : this.volumes.master;
    this.masterGain.gain.setTargetAtTime(m, now, 0.08);
    this.musicGain.gain.setTargetAtTime(this.volumes.music * 0.55, now, 0.08);
    this.sfxGain.gain.setTargetAtTime(this.volumes.effects * 0.75, now, 0.08);
    this.ambientGain.gain.setTargetAtTime(this.volumes.effects * 0.35, now, 0.25);
  }

  private initAmbientBed(): void {
    if (!this.ctx || !this.ambientGain) return;
    // Create shared pink-ish filtered noise buffer for wind, river, chatter, insects
    const sr = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, sr * 2, sr);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = last * 2.6;
    }

    const makeLoop = (filterType: BiquadFilterType, freq: number, q: number): GainNode => {
      const src = this.ctx!.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const filter = this.ctx!.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.value = freq;
      filter.Q.value = q;
      const g = this.ctx!.createGain();
      g.gain.value = 0;
      src.connect(filter);
      filter.connect(g);
      g.connect(this.ambientGain!);
      src.start();
      return g;
    };

    this.windGain = makeLoop('lowpass', 320, 0.8);
    this.riverGain = makeLoop('bandpass', 580, 1.4);
    this.marketGain = makeLoop('bandpass', 1100, 2.2);
    this.nightGain = makeLoop('highpass', 3200, 1.5);
  }

  public updateSceneMix(dayTime: number, zoomLevel: number): void {
    this.dayTime = dayTime;
    this.zoomFactor = Math.max(0, Math.min(1, zoomLevel / 2));

    if (!this.ctx || !this.unlocked || !this.musicRunning) return;
    const now = this.ctx.currentTime;
    const zoomScale = 0.25 + this.zoomFactor * 0.75;

    // Night factor: 1 around midnight (0 or 1), 0 around noon (0.5)
    const sun = Math.sin(dayTime * Math.PI);
    const nightAmt = Math.max(0, 1 - sun * 1.6);
    const dayBusy = Math.max(0, sun - 0.25);

    // 4-second smooth crossfade on ambient beds
    this.windGain?.gain.setTargetAtTime(0.08 * zoomScale, now, 1.2);
    this.riverGain?.gain.setTargetAtTime(0.06 * zoomScale, now, 1.2);
    this.marketGain?.gain.setTargetAtTime(0.05 * dayBusy * zoomScale, now, 1.2);
    this.nightGain?.gain.setTargetAtTime(0.035 * nightAmt * zoomScale, now, 1.2);
  }

  public startWorldMusic(): void {
    this.introPlaying = false;
    this.startMusicLoop(false);
  }

  public stopWorldMusic(): void {
    this.musicRunning = false;
    if (this.stepTimer !== null) {
      window.clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
    if (this.ctx) {
      const now = this.ctx.currentTime;
      this.windGain?.gain.setTargetAtTime(0, now, 0.5);
      this.riverGain?.gain.setTargetAtTime(0, now, 0.5);
      this.marketGain?.gain.setTargetAtTime(0, now, 0.5);
      this.nightGain?.gain.setTargetAtTime(0, now, 0.5);
    }
  }

  public playIntro(): void {
    this.introPlaying = true;
    if (this.unlocked) {
      this.startMusicLoop(true);
    }
  }

  public stopIntro(): void {
    this.introPlaying = false;
    if (!this.musicRunning) return;
    this.stopWorldMusic();
  }

  private startMusicLoop(isIntro: boolean): void {
    if (!this.ctx || !this.unlocked) return;
    if (this.stepTimer !== null) {
      window.clearInterval(this.stepTimer);
    }
    this.musicRunning = true;
    this.stepCount = 0;

    // Step every 650ms; note density, octave, and timbre smoothly adapt to time of day (~4s crossfade)
    this.stepTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || !this.musicRunning) return;
      if (this.volumes.muted) return;

      const t = this.dayTime;
      const scale = this.activeKit?.instruments.scaleHz ?? [
        220, 246.94, 261.63, 293.66, 329.63, 392, 440,
      ];
      const wave = this.activeKit?.instruments.melodyWave ?? 'triangle';

      // Determine time-of-day weights (morning 0.2..0.4, afternoon 0.4..0.65, evening 0.65..0.82, night else)
      const isNight = !isIntro && (t < 0.2 || t >= 0.82);
      const isAfternoon = !isIntro && t >= 0.4 && t < 0.65;
      const isEvening = !isIntro && t >= 0.65 && t < 0.82;

      const step = this.stepCount++;
      // Sparse notes at night / intro, busier in afternoon
      if (isIntro && step % 2 !== 0) return;
      if (isNight && step % 3 !== 0) return;
      if (isEvening && step % 2 === 1 && step % 4 !== 3) return;

      const noteIdx = (step * 3 + (isAfternoon ? 2 : 0)) % scale.length;
      const freq = scale[noteIdx] * (isNight ? 0.5 : isEvening ? 0.75 : 1);

      this.triggerPluck(freq, wave, isNight ? 1.8 : 0.9, isNight ? 0.09 : 0.14);

      // Soft frame drum pulse during morning/afternoon
      if (!isIntro && !isNight && step % 2 === 0) {
        this.triggerFrameDrum(isAfternoon ? 0.1 : 0.05);
      }
      // Subtle bass drone every 8 steps
      if (step % 8 === 0) {
        this.triggerPad(scale[0] * 0.5, 3.8, 0.08);
      }
    }, 650);
  }

  private triggerPluck(
    freq: number,
    wave: OscillatorType,
    durationSec: number,
    peakGain: number
  ): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = wave;
    osc.frequency.setValueAtTime(freq, now);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + durationSec);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    osc.start(now);
    osc.stop(now + durationSec + 0.05);
  }

  private triggerPad(freq: number, durationSec: number, peakGain: number): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + 1.1);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(now);
    osc.stop(now + durationSec + 0.05);
  }

  private triggerFrameDrum(peakGain: number): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.14);
    gain.gain.setValueAtTime(peakGain, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playCue(cue: SoundCueName): void {
    if (!this.ctx || !this.sfxGain || !this.unlocked || this.volumes.muted) return;
    const customUrl = this.manifest.cues[cue];
    if (customUrl) {
      const audio = new Audio(customUrl);
      audio.volume = this.volumes.master * this.volumes.effects;
      void audio.play().catch(() => {});
      return;
    }

    const now = this.ctx.currentTime;
    const playTone = (
      freq: number,
      endFreq: number,
      dur: number,
      wave: OscillatorType,
      vol: number,
      delay = 0
    ) => {
      if (!this.ctx || !this.sfxGain) return;
      const t0 = now + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, t0);
      if (endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + dur);
      }
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(vol, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + dur + 0.03);
    };

    switch (cue) {
      case 'tap':
        playTone(540, 420, 0.07, 'triangle', 0.16);
        break;
      case 'build':
        playTone(145, 62, 0.18, 'sine', 0.35);
        playTone(220, 180, 0.09, 'triangle', 0.18, 0.02);
        break;
      case 'blocked':
        playTone(150, 110, 0.16, 'sawtooth', 0.14);
        break;
      case 'birth':
        playTone(523.25, 523.25, 0.45, 'sine', 0.22, 0);
        playTone(659.25, 659.25, 0.55, 'sine', 0.2, 0.12);
        playTone(783.99, 783.99, 0.65, 'triangle', 0.16, 0.24);
        break;
      case 'death':
        playTone(196, 146.83, 1.1, 'sine', 0.22, 0);
        break;
      case 'milestone':
        playTone(329.63, 329.63, 0.3, 'triangle', 0.22, 0);
        playTone(440, 440, 0.35, 'triangle', 0.22, 0.12);
        playTone(554.37, 554.37, 0.5, 'triangle', 0.24, 0.24);
        break;
    }
  }
}

export const audioManager = new GenesisAudioManager();
