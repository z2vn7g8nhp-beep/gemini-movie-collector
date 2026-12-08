export type ArchivalSoundKind = 'stamp' | 'pageFlip' | 'shutter' | 'chime';

export const SOUND_PREF_STORAGE_KEY = 'cinearchive.soundEffects.v1';

let cachedAudioCtx: AudioContext | null = null;

export function loadSoundEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(SOUND_PREF_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveSoundEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SOUND_PREF_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;
  if (!cachedAudioCtx) {
    try {
      cachedAudioCtx = new AudioCtx();
    } catch {
      return null;
    }
  }
  if (cachedAudioCtx.state === 'suspended') {
    void cachedAudioCtx.resume().catch(() => {});
  }
  return cachedAudioCtx;
}

function createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

/**
 * Plays a gentle, procedural archival foley sound when sound effects are enabled.
 * Zero external audio assets; works completely offline in PWA mode.
 */
export function playArchivalSound(
  kind: ArchivalSoundKind,
  forcePlay = false
): void {
  if (!forcePlay && !loadSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  try {
    if (kind === 'stamp') {
      // Soft cushioned wax/ink-stamp thump
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(165, now);
      osc.frequency.exponentialRampToValueAtTime(58, now + 0.09);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.13);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.14);

      const noise = ctx.createBufferSource();
      noise.buffer = createNoiseBuffer(ctx, 0.05);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(900, now);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.06, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      noise.start(now);
      return;
    }

    if (kind === 'pageFlip') {
      // Crisp, warm archival paper brush
      const noise = ctx.createBufferSource();
      noise.buffer = createNoiseBuffer(ctx, 0.13);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1400, now);
      filter.frequency.exponentialRampToValueAtTime(2800, now + 0.11);
      filter.Q.setValueAtTime(1.4, now);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.085, now + 0.035);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.13);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      noise.start(now);
      return;
    }

    if (kind === 'shutter') {
      // Delicate analog 35mm shutter double-click
      for (const offset of [0, 0.048]) {
        const noise = ctx.createBufferSource();
        noise.buffer = createNoiseBuffer(ctx, 0.025);
        const filter = ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.setValueAtTime(1800, now + offset);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(offset === 0 ? 0.09 : 0.06, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.024);
        noise.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        noise.start(now + offset);
      }
      return;
    }

    // 'chime': delicate champagne glass harmonic triad
    const freqs = [587.33, 880, 1174.66];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.04);
      gain.gain.setValueAtTime(0.0008, now + idx * 0.04);
      gain.gain.linearRampToValueAtTime(0.045 / (idx + 1), now + idx * 0.04 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0006, now + idx * 0.04 + 0.34);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.04);
      osc.stop(now + idx * 0.04 + 0.36);
    });
  } catch {
    // Ignore audio errors on restricted devices
  }
}
