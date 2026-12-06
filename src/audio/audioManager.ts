// Serene Web Audio API music and sound engine with warm filtered reverb, slow breathing pads, and tranquil pentatonic melodies.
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

const TRANQUIL_INTERVAL_PATTERN = [0, 2, 4, 3, 5, 4, 2, 1, 0, 3, 6, 4];

class GenesisAudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicReverbSend: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private unlocked = false;
  private introPlaying = false;
  private musicRunning = false;
  private stepTimer: number | null = null;
  private stepCount = 0;

  private activeKit: ContentKit | null = null;
  private manifest: KitAudioManifest = getAudioManifest('default');
  private dayTime = 0.32;
  private zoomFactor = 0.5;
  private volumes: VolumeSettings = {
    master: 0.75,
    music: 0.65,
    effects: 0.8,
    muted: false,
  };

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

    // Warm low-pass echo tail for tranquil spacious music
    const delay = ctx.createDelay(1.0);
    delay.delayTime.value = 0.44;
    const echoFilter = ctx.createBiquadFilter();
    echoFilter.type = 'lowpass';
    echoFilter.frequency.value = 920;
    const echoFeedback = ctx.createGain();
    echoFeedback.gain.value = 0.34;
    const echoWet = ctx.createGain();
    echoWet.gain.value = 0.42;

    this.musicReverbSend = ctx.createGain();
    this.musicReverbSend.gain.value = 0.65;
    this.musicReverbSend.connect(delay);
    delay.connect(echoFilter);
    echoFilter.connect(echoFeedback);
    echoFeedback.connect(delay);
    echoFilter.connect(echoWet);
    echoWet.connect(this.musicGain);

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
    this.masterGain.gain.setTargetAtTime(m, now, 0.12);
    this.musicGain.gain.setTargetAtTime(this.volumes.music * 0.5, now, 0.15);
    this.sfxGain.gain.setTargetAtTime(this.volumes.effects * 0.65, now, 0.12);
    this.ambientGain.gain.setTargetAtTime(this.volumes.effects * 0.24, now, 0.35);
  }

  private initAmbientBed(): void {
    if (!this.ctx || !this.ambientGain) return;
    const sr = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, sr * 3, sr);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.025 * white) / 1.025;
      data[i] = last * 2.2;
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

    this.windGain = makeLoop('lowpass', 240, 0.7);
    this.riverGain = makeLoop('bandpass', 440, 1.1);
    this.marketGain = makeLoop('bandpass', 880, 1.8);
    this.nightGain = makeLoop('highpass', 3600, 1.2);
  }

  public updateSceneMix(dayTime: number, zoomLevel: number): void {
    this.dayTime = dayTime;
    this.zoomFactor = Math.max(0, Math.min(1, zoomLevel / 2));

    if (!this.ctx || !this.unlocked || !this.musicRunning) return;
    const now = this.ctx.currentTime;
    const zoomScale = 0.25 + this.zoomFactor * 0.75;
    const sun = Math.sin(dayTime * Math.PI);
    const nightAmt = Math.max(0, 1 - sun * 1.6);
    const dayBusy = Math.max(0, sun - 0.3);

    this.windGain?.gain.setTargetAtTime(0.055 * zoomScale, now, 1.5);
    this.riverGain?.gain.setTargetAtTime(0.045 * zoomScale, now, 1.5);
    this.marketGain?.gain.setTargetAtTime(0.025 * dayBusy * zoomScale, now, 1.5);
    this.nightGain?.gain.setTargetAtTime(0.02 * nightAmt * zoomScale, now, 1.5);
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
      this.windGain?.gain.setTargetAtTime(0, now, 0.6);
      this.riverGain?.gain.setTargetAtTime(0, now, 0.6);
      this.marketGain?.gain.setTargetAtTime(0, now, 0.6);
      this.nightGain?.gain.setTargetAtTime(0, now, 0.6);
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

    // Immediately breathe in a soft opening pad chord
    const initScale = this.activeKit?.instruments.scaleHz ?? [
      220, 261.63, 293.66, 329.63, 392, 440, 523.25,
    ];
    this.triggerWarmPadChord(initScale[0] * 0.5, initScale[2] * 0.5, 6.2, 0.065);

    // Spacious 1800ms meditative pulse: soft floating notes + long breathing harmonic pads
    this.stepTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || !this.musicRunning) return;
      if (this.volumes.muted) return;

      const t = this.dayTime;
      const scale = this.activeKit?.instruments.scaleHz ?? [
        220, 261.63, 293.66, 329.63, 392, 440, 523.25,
      ];

      const isNight = !isIntro && (t < 0.2 || t >= 0.82);
      const isEvening = !isIntro && t >= 0.65 && t < 0.82;
      const isAfternoon = !isIntro && t >= 0.38 && t < 0.65;

      const step = this.stepCount++;

      // Warm breathing pad every 3 steps (~5.4s)
      if (step % 3 === 0) {
        const rootIdx = (Math.floor(step / 3) % 2 === 0) ? 0 : 2;
        const root = scale[rootIdx] * 0.5;
        const fifth = scale[(rootIdx + 3) % scale.length] * 0.5;
        this.triggerWarmPadChord(root, fifth, 6.4, isNight ? 0.05 : 0.075);
      }

      // Leave gentle silence at night & intro so notes feel unhurried and peaceful
      if ((isNight || isIntro) && step % 2 === 1) return;
      if (isEvening && step % 4 === 3) return;

      const patternIdx = TRANQUIL_INTERVAL_PATTERN[step % TRANQUIL_INTERVAL_PATTERN.length];
      const baseHz = scale[patternIdx % scale.length];
      const octaveMult = isNight ? 0.5 : isAfternoon ? 1 : 0.75;

      this.triggerTranquilTone(baseHz * octaveMult, isNight ? 3.8 : 3.0, isNight ? 0.065 : 0.085);

      // Occasional delicate fifth harmonic shimmer in morning/afternoon
      if (!isNight && step % 4 === 2) {
        const shimmerHz = scale[(patternIdx + 2) % scale.length] * 1.0;
        window.setTimeout(() => {
          if (this.musicRunning && !this.volumes.muted) {
            this.triggerTranquilTone(shimmerHz, 2.8, 0.05);
          }
        }, 550);
      }
    }, 1800);
  }

  private triggerTranquilTone(
    freq: number,
    durationSec: number,
    peakGain: number
  ): void {
    if (!this.ctx || !this.musicGain || !this.musicReverbSend) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const subOsc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    // Pure sine + subtle soft triangle harmonic for warm harp/flute timbre
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    subOsc.type = 'triangle';
    subOsc.frequency.setValueAtTime(freq * 2, now);

    const subGain = this.ctx.createGain();
    subGain.gain.value = 0.14;

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1100, now);
    filter.frequency.exponentialRampToValueAtTime(340, now + durationSec);

    // Gentle swell attack (0.22s) so notes blossom softly with zero click
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + 0.22);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(filter);
    subOsc.connect(subGain);
    subGain.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    gain.connect(this.musicReverbSend);

    osc.start(now);
    subOsc.start(now);
    osc.stop(now + durationSec + 0.08);
    subOsc.stop(now + durationSec + 0.08);
  }

  private triggerWarmPadChord(
    freqA: number,
    freqB: number,
    durationSec: number,
    peakGain: number
  ): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 460;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + 2.2);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = 'sine';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(freqA, now);
    osc2.frequency.setValueAtTime(freqB, now);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + durationSec + 0.1);
    osc2.stop(now + durationSec + 0.1);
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
      gain.gain.linearRampToValueAtTime(vol, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + dur + 0.04);
    };

    switch (cue) {
      case 'tap':
        playTone(480, 400, 0.08, 'sine', 0.12);
        break;
      case 'build':
        playTone(140, 68, 0.2, 'sine', 0.26);
        playTone(220, 196, 0.12, 'triangle', 0.12, 0.02);
        break;
      case 'blocked':
        playTone(155, 115, 0.16, 'triangle', 0.14);
        break;
      case 'birth':
        playTone(440, 440, 0.7, 'sine', 0.16, 0);
        playTone(523.25, 523.25, 0.85, 'sine', 0.16, 0.16);
        playTone(659.25, 659.25, 1.0, 'sine', 0.14, 0.32);
        break;
      case 'death':
        playTone(196, 146.83, 1.3, 'sine', 0.16, 0);
        break;
      case 'milestone':
        playTone(329.63, 329.63, 0.45, 'sine', 0.16, 0);
        playTone(392.0, 392.0, 0.55, 'sine', 0.16, 0.15);
        playTone(523.25, 523.25, 0.8, 'sine', 0.18, 0.3);
        break;
    }
  }
}

export const audioManager = new GenesisAudioManager();
