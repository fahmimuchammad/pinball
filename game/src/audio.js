// Midnight Midway — sound. One job: synthesize every sound effect with the
// Web Audio API. No audio files, nothing to load, nothing over the network.

export function makeAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
      } catch (err) {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo) {
    const ac = ensure();
    if (!ac || muted) return;
    const t0 = ac.currentTime;
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp);
    amp.connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  const sounds = {
    flipper() { tone(180, 0.07, 'square', 0.12, 320); },
    bumper() { tone(660, 0.12, 'sine', 0.22, 990); tone(1320, 0.08, 'sine', 0.1, 1320); },
    sling() { tone(220, 0.09, 'sawtooth', 0.14, 440); },
    rollover() { tone(880, 0.1, 'sine', 0.16, 1174); },
    drop() { tone(330, 0.1, 'triangle', 0.18, 220); },
    ramp() { tone(523, 0.09, 'sine', 0.14, 784); },
    rampDone() { tone(523, 0.09, 'sine', 0.16, 523); tone(659, 0.09, 'sine', 0.16, 659); tone(784, 0.16, 'sine', 0.18, 784); },
    launch() { tone(140, 0.25, 'sawtooth', 0.14, 520); },
    save() { tone(587, 0.12, 'sine', 0.18, 587); tone(880, 0.2, 'sine', 0.18, 880); },
    drain() { tone(392, 0.18, 'sawtooth', 0.14, 98); },
    bonus() { tone(659, 0.1, 'sine', 0.15, 659); tone(784, 0.1, 'sine', 0.15, 784); tone(1046, 0.22, 'sine', 0.16, 1046); },
    lanes() { tone(784, 0.1, 'sine', 0.16, 784); tone(988, 0.14, 'sine', 0.16, 988); },
    targets() { tone(440, 0.1, 'triangle', 0.16, 660); tone(660, 0.16, 'triangle', 0.16, 880); },
    multiball() { tone(523, 0.1, 'square', 0.12, 523); tone(659, 0.1, 'square', 0.12, 659); tone(784, 0.1, 'square', 0.12, 784); tone(1046, 0.25, 'square', 0.12, 1046); },
    start() { tone(262, 0.12, 'triangle', 0.16, 262); tone(392, 0.12, 'triangle', 0.16, 392); tone(523, 0.2, 'triangle', 0.16, 523); },
    gameover() { tone(523, 0.16, 'triangle', 0.15, 392); tone(392, 0.16, 'triangle', 0.15, 330); tone(330, 0.3, 'triangle', 0.15, 262); },
  };

  return {
    // Call from a user gesture so the browser lets audio start.
    unlock() { ensure(); },
    play(name) {
      const fn = sounds[name];
      if (fn) fn();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() { return muted; },
  };
}
