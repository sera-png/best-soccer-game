// Synthesised sound, no audio files: a kick thump, a referee whistle and a
// crowd cheer, all built from oscillators and filtered noise. The context is
// created lazily on the first user gesture; in a staged screenshot, or with
// sound off, every call is a silent no-op.
export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context || muted) return context;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) {
        muted = true;
        return null;
      }
      context = new Ctor();
    } catch {
      muted = true;
      context = null;
    }
    return context;
  }

  function tone(frequency, duration, type, gainValue, when = 0) {
    const ctx = ensure();
    if (!ctx) return;
    try {
      const start = ctx.currentTime + when;
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(gainValue, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.02);
    } catch {
      // Sound is garnish: a failure never stops the game.
    }
  }

  function noise(duration, gainValue, filterFrequency) {
    const ctx = ensure();
    if (!ctx) return;
    try {
      const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFrequency;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(gainValue, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      source.connect(filter).connect(gain).connect(ctx.destination);
      source.start();
    } catch {
      // Sound is garnish.
    }
  }

  return {
    unlock() {
      ensure();
      if (context && context.state === 'suspended') context.resume().catch(() => {});
    },
    kick(power = 1) {
      tone(150 + 60 * power, 0.09, 'sine', 0.25 * power);
      noise(0.06, 0.12, 900);
    },
    pass() {
      tone(220, 0.07, 'triangle', 0.12);
    },
    whistle(long = false) {
      tone(2350, 0.18, 'square', 0.07);
      tone(2350, long ? 0.5 : 0.18, 'square', 0.07, 0.22);
      if (long) tone(2350, 0.5, 'square', 0.07, 0.48);
    },
    cheer() {
      noise(1.6, 0.28, 1100);
      noise(1.2, 0.18, 2400);
      tone(523, 0.4, 'triangle', 0.05, 0.05);
      tone(659, 0.4, 'triangle', 0.05, 0.15);
      tone(784, 0.5, 'triangle', 0.05, 0.25);
    },
    bounce() {
      tone(95, 0.06, 'sine', 0.12);
    },
  };
}
