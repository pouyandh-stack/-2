/**
 * Lightweight, audible rhythmic Web Audio player for the built-in "علی عقیلی" track.
 * Connects directly to the app's AnalyserNode so the floating equalizer genuinely dances to every beat.
 */
export class AliAghiliSynth {
  private timer: number | null = null;
  private step = 0;
  private masterGain: GainNode | null = null;
  private playing = false;

  // Pleasant warm A-minor melodic phrase (in Hz)
  private readonly melody = [
    440.0, 523.25, 493.88, 440.0,
    392.0, 440.0, 329.63, 0,
    349.23, 440.0, 392.0, 349.23,
    329.63, 392.0, 293.66, 0,
  ];
  private readonly bass = [
    110.0, 110.0, 110.0, 110.0,
    98.0, 98.0, 82.41, 82.41,
    87.31, 87.31, 98.0, 98.0,
    82.41, 82.41, 73.42, 73.42,
  ];

  start(ctx: AudioContext, destination: AudioNode, volume: number) {
    this.stop();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const gain = ctx.createGain();
    gain.gain.value = Math.max(0.02, volume * 0.45);
    gain.connect(destination);
    this.masterGain = gain;
    this.playing = true;
    this.step = 0;

    const playTick = () => {
      if (!this.playing || !this.masterGain) return;
      const now = ctx.currentTime;
      const i = this.step % this.melody.length;

      // Soft warm kick pulse on every even step
      if (i % 2 === 0) {
        const kick = ctx.createOscillator();
        const kGain = ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(128, now);
        kick.frequency.exponentialRampToValueAtTime(42, now + 0.14);
        kGain.gain.setValueAtTime(0.45, now);
        kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        kick.connect(kGain);
        kGain.connect(this.masterGain);
        kick.start(now);
        kick.stop(now + 0.19);
      }

      // Warm bass note
      const bFreq = this.bass[i];
      if (bFreq > 0 && i % 2 === 0) {
        const bass = ctx.createOscillator();
        const bGain = ctx.createGain();
        bass.type = 'triangle';
        bass.frequency.setValueAtTime(bFreq, now);
        bGain.gain.setValueAtTime(0.22, now);
        bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
        bass.connect(bGain);
        bGain.connect(this.masterGain);
        bass.start(now);
        bass.stop(now + 0.44);
      }

      // Clear plucked lead melody note
      const mFreq = this.melody[i];
      if (mFreq > 0) {
        const lead = ctx.createOscillator();
        const lGain = ctx.createGain();
        lead.type = 'triangle';
        lead.frequency.setValueAtTime(mFreq, now);
        lGain.gain.setValueAtTime(0.001, now);
        lGain.gain.linearRampToValueAtTime(0.28, now + 0.02);
        lGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
        lead.connect(lGain);
        lGain.connect(this.masterGain);
        lead.start(now);
        lead.stop(now + 0.36);
      }

      this.step += 1;
    };

    playTick();
    this.timer = window.setInterval(playTick, 290);
  }

  setVolume(volume: number) {
    if (this.masterGain) {
      this.masterGain.gain.value = Math.max(0.0, volume * 0.45);
    }
  }

  stop() {
    this.playing = false;
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    if (this.masterGain) {
      try {
        this.masterGain.disconnect();
      } catch {
        // ignore
      }
      this.masterGain = null;
    }
  }
}
