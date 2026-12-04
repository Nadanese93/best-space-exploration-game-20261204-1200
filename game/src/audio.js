// Starlight Hauler — sound: small synthesized blips from the Web Audio API.
// No audio files are shipped; everything is generated. Every call is guarded so a
// browser without audio (or a headless one taking screenshots) never breaks the game.
let ctx = null;
let muted = false;

function audio() {
  if (muted || typeof window === 'undefined' || !window.AudioContext) return null;
  try {
    if (!ctx) ctx = new window.AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq, dur, type, gain, when = 0) {
  const ac = audio();
  if (!ac) return;
  try {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, ac.currentTime + when);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + when + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(ac.currentTime + when);
    osc.stop(ac.currentTime + when + dur);
  } catch {
    // Sound is garnish; a failure here must never stop the game.
  }
}

export function setMuted(value) {
  muted = value;
}

export function playDock() {
  tone(523, 0.12, 'sine', 0.12);
  tone(784, 0.18, 'sine', 0.12, 0.1);
}

export function playTrade() {
  tone(880, 0.07, 'triangle', 0.1);
  tone(1174, 0.1, 'triangle', 0.1, 0.06);
}

export function playDiscovery() {
  tone(659, 0.12, 'sine', 0.12);
  tone(880, 0.12, 'sine', 0.12, 0.1);
  tone(1318, 0.22, 'sine', 0.12, 0.2);
}

export function playScan() {
  tone(440, 0.3, 'sine', 0.06);
  tone(660, 0.3, 'sine', 0.05, 0.08);
}

export function playError() {
  tone(180, 0.15, 'square', 0.06);
}

export function playWin() {
  [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.25, 'sine', 0.12, i * 0.14));
}
