import type { MusicTrack } from '../types';

/**
 * Lightweight Web Audio API polyphonic synth engine for Freddy's built-in chill & gaming tracks.
 * Plays rich, gentle ambient chords and arpeggios without external audio file dependencies.
 */
class SynthAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private stepTimer: number | null = null;
  private stepIndex = 0;
  private volume = 0.5;
  private isPlaying = false;
  private currentTrack: MusicTrack | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume * 0.35;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume * 0.35, this.ctx.currentTime, 0.03);
    }
  }

  private triggerNote(freq: number, duration: number, type: OscillatorType, gainAmt: number): void {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(type === 'sawtooth' ? 1100 : 1600, now);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(gainAmt, now + 0.04);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(filter);
    filter.connect(env);
    env.connect(master);

    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  public start(track: MusicTrack): void {
    this.stop();
    this.currentTrack = track;
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.isPlaying = true;
    const beatMs = Math.round((60 / track.bpm) * 500);

    const playStep = () => {
      if (!this.isPlaying || !this.currentTrack) return;
      const notes = this.currentTrack.scaleNotes;
      const note = notes[this.stepIndex % notes.length];
      const mood = this.currentTrack.waveformMood;

      if (mood === 'synthwave') {
        this.triggerNote(note, 0.38, 'triangle', 0.28);
        if (this.stepIndex % 4 === 0) {
          this.triggerNote(note / 2, 0.75, 'sawtooth', 0.16);
        }
      } else if (mood === 'lofi') {
        this.triggerNote(note, 0.55, 'sine', 0.32);
        if (this.stepIndex % 3 === 0) {
          this.triggerNote(note * 1.5, 0.45, 'triangle', 0.12);
        }
      } else {
        this.triggerNote(note, 0.9, 'sine', 0.25);
        if (this.stepIndex % 2 === 0) {
          this.triggerNote(note / 2, 1.1, 'sine', 0.18);
        }
      }

      this.stepIndex += 1;
    };

    playStep();
    this.stepTimer = window.setInterval(playStep, beatMs);
  }

  public stop(): void {
    this.isPlaying = false;
    if (this.stepTimer !== null) {
      window.clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
  }
}

export const synthAudio = new SynthAudioEngine();
