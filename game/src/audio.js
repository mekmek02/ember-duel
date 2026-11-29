// All sound is synthesized with WebAudio: no audio files, no network. A tiny helper
// builds each effect from oscillators and filtered noise, and a soft drum pulse keeps
// time under a fight. The context is created on the first user gesture, so browsers
// never block it, and every call is safe before that (it simply does nothing).

export function createAudio() {
  let context = null;
  let master = null;
  let musicTimer = null;
  let muted = false;

  function ensure() {
    if (context) return true;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return false;
      context = new Ctor();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
    } catch {
      return false;
    }
    return true;
  }

  /** Unlock audio from a user gesture (click / key press). */
  function unlock() {
    if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
  }

  function tone({ type = 'sine', from = 440, to = null, seconds = 0.15, gain = 0.2, when = 0 }) {
    if (!context || muted) return;
    const t0 = context.currentTime + when;
    const osc = context.createOscillator();
    const amp = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t0);
    if (to !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + seconds);
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(amp);
    amp.connect(master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  function noise({ seconds = 0.1, gain = 0.25, filterFrom = 3000, filterTo = 300, when = 0 }) {
    if (!context || muted) return;
    const t0 = context.currentTime + when;
    const length = Math.max(1, Math.floor(context.sampleRate * seconds));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFrom, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(20, filterTo), t0 + seconds);
    const amp = context.createGain();
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    source.connect(filter);
    filter.connect(amp);
    amp.connect(master);
    source.start(t0);
  }

  return {
    unlock,
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    /** A punch landing: low thump plus a short noise crack. */
    hit(heavy) {
      tone({ type: 'sine', from: heavy ? 180 : 220, to: 50, seconds: heavy ? 0.18 : 0.1, gain: 0.5 });
      noise({ seconds: heavy ? 0.12 : 0.06, gain: heavy ? 0.35 : 0.2, filterFrom: 4000, filterTo: 800 });
    },
    /** A blocked hit: a bright metallic clink. */
    block() {
      tone({ type: 'square', from: 1250, to: 900, seconds: 0.07, gain: 0.12 });
      tone({ type: 'triangle', from: 1900, to: 1500, seconds: 0.05, gain: 0.08 });
    },
    /** A swing that hits nothing: air whoosh. */
    whiff() {
      noise({ seconds: 0.09, gain: 0.1, filterFrom: 2200, filterTo: 500 });
    },
    jump() {
      noise({ seconds: 0.12, gain: 0.08, filterFrom: 900, filterTo: 2600 });
    },
    land() {
      noise({ seconds: 0.06, gain: 0.12, filterFrom: 700, filterTo: 150 });
    },
    /** The special bolt leaving the hand: a rising saw sweep. */
    special() {
      tone({ type: 'sawtooth', from: 220, to: 980, seconds: 0.22, gain: 0.16 });
      noise({ seconds: 0.2, gain: 0.14, filterFrom: 1200, filterTo: 4200 });
    },
    /** A bolt bursting on impact. */
    burst() {
      tone({ type: 'sawtooth', from: 700, to: 90, seconds: 0.25, gain: 0.25 });
      noise({ seconds: 0.22, gain: 0.3, filterFrom: 5000, filterTo: 300 });
    },
    /** The round bell: two clear chimes. */
    bell() {
      tone({ type: 'sine', from: 1180, seconds: 0.5, gain: 0.22 });
      tone({ type: 'sine', from: 1770, seconds: 0.4, gain: 0.12, when: 0.02 });
    },
    /** The KO boom: a deep fall and a long low rumble. */
    ko() {
      tone({ type: 'sine', from: 160, to: 32, seconds: 0.7, gain: 0.6 });
      noise({ seconds: 0.6, gain: 0.3, filterFrom: 900, filterTo: 60 });
      tone({ type: 'sine', from: 880, seconds: 0.35, gain: 0.1, when: 0.05 });
    },
    /** A short win jingle: four rising notes. */
    win() {
      const notes = [523, 659, 784, 1047];
      notes.forEach((note, i) => tone({ type: 'triangle', from: note, seconds: 0.28, gain: 0.18, when: i * 0.11 }));
    },
    /** Start/stop the soft fight pulse: a low drum every half second. */
    startMusic() {
      if (!ensure() || musicTimer !== null) return;
      let beat = 0;
      musicTimer = window.setInterval(() => {
        if (muted || !context) return;
        beat += 1;
        tone({ type: 'sine', from: beat % 4 === 0 ? 98 : 65, to: 40, seconds: 0.16, gain: 0.16 });
        if (beat % 2 === 0) tone({ type: 'triangle', from: 196, seconds: 0.1, gain: 0.05 });
      }, 500);
    },
    stopMusic() {
      if (musicTimer !== null) {
        window.clearInterval(musicTimer);
        musicTimer = null;
      }
    },
  };
}
