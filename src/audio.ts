// Ton komplett selbst erzeugt (Web Audio): eine ruhige Spieluhr-Musik und kleine Effekte.
// Keine Audiodateien, damit gibt es auch keine Lizenzfragen.
import { settings } from "./store";

let ctx: AudioContext | null = null;
let master: GainNode;
let musicBus: GainNode;
let sfxBus: GainNode;
let musicTimer: number | null = null;
let musicStep = 0;
let nextNoteTime = 0;

/** Muss aus einer Nutzeraktion heraus aufgerufen werden (iOS). */
export function unlockAudio(): void {
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new AC();
    master = ctx.createGain();
    master.connect(ctx.destination);
    musicBus = ctx.createGain();
    sfxBus = ctx.createGain();

    // Weiches Echo für die Spieluhr
    const delay = ctx.createDelay(1);
    delay.delayTime.value = 0.36;
    const fb = ctx.createGain();
    fb.gain.value = 0.32;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 2200;
    musicBus.connect(master);
    musicBus.connect(delay);
    delay.connect(lp);
    lp.connect(fb);
    fb.connect(delay);
    lp.connect(master);
    sfxBus.connect(master);
    applyVolume();
  }
  if (ctx.state === "suspended") void ctx.resume();
  // iOS spielt Web Audio sonst nicht, wenn der Stummschalter aktiv ist – das ist gewollt.
  syncMusic();
}

export function applyVolume(): void {
  if (!ctx) return;
  master.gain.setTargetAtTime(settings.volume, ctx.currentTime, 0.05);
  musicBus.gain.setTargetAtTime(0.16, ctx.currentTime, 0.05);
  sfxBus.gain.setTargetAtTime(0.5, ctx.currentTime, 0.05);
}

/** Musik leiser, solange die Stimme spricht. */
export function duckMusic(on: boolean): void {
  if (!ctx) return;
  musicBus.gain.setTargetAtTime(on ? 0.05 : 0.16, ctx.currentTime, 0.15);
}

export function syncMusic(): void {
  if (!ctx) return;
  if (settings.music && musicTimer === null) {
    nextNoteTime = ctx.currentTime + 0.2;
    musicTimer = window.setInterval(scheduleMusic, 120);
  } else if (!settings.music && musicTimer !== null) {
    clearInterval(musicTimer);
    musicTimer = null;
  }
}

// Akkordfolge C – Am – F – G, gebrochen gespielt; Melodie aus der Pentatonik.
const CHORDS = [
  [60, 64, 67, 72],
  [57, 60, 64, 69],
  [53, 57, 60, 65],
  [55, 59, 62, 67],
];
const PENTA = [72, 74, 76, 79, 81, 84];
const BEAT = 0.42;

function midi(n: number): number {
  return 440 * Math.pow(2, (n - 69) / 12);
}

function bell(freq: number, time: number, vel: number, bus: AudioNode, len = 1.6): void {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const o2 = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = "sine";
  o2.type = "triangle";
  o.frequency.value = freq;
  o2.frequency.value = freq * 2.001;
  const g2 = ctx.createGain();
  g2.gain.value = 0.18;
  g.gain.setValueAtTime(0.0001, time);
  g.gain.exponentialRampToValueAtTime(vel, time + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, time + len);
  o.connect(g);
  o2.connect(g2);
  g2.connect(g);
  g.connect(bus);
  o.start(time);
  o2.start(time);
  o.stop(time + len + 0.05);
  o2.stop(time + len + 0.05);
}

function scheduleMusic(): void {
  if (!ctx || document.hidden) return;
  while (nextNoteTime < ctx.currentTime + 0.5) {
    const bar = Math.floor(musicStep / 8) % CHORDS.length;
    const pos = musicStep % 8;
    const chord = CHORDS[bar];
    // Bass auf 1 und 5
    if (pos === 0 || pos === 4) bell(midi(chord[0] - 12), nextNoteTime, 0.22, musicBus, 2.2);
    // gebrochener Akkord
    const arp = [0, 1, 2, 3, 2, 1, 2, 3][pos];
    bell(midi(chord[arp]), nextNoteTime, 0.1, musicBus, 1.4);
    // ab und zu eine Melodienote
    if ((pos === 0 || pos === 3 || pos === 6) && Math.random() < 0.55) {
      const note = PENTA[Math.floor(Math.random() * PENTA.length)];
      bell(midi(note), nextNoteTime + BEAT / 2, 0.12, musicBus, 1.8);
    }
    nextNoteTime += BEAT;
    musicStep++;
    // Nach 16 Takten kurze Atempause, damit es nicht nervt
    if (musicStep % 128 === 0) nextNoteTime += BEAT * 8;
  }
}

function noise(time: number, len: number, freq: number, vel: number): void {
  if (!ctx) return;
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * len), ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = freq;
  f.Q.value = 0.8;
  const g = ctx.createGain();
  g.gain.value = vel;
  src.connect(f);
  f.connect(g);
  g.connect(sfxBus);
  src.start(time);
}

function tone(type: OscillatorType, f0: number, f1: number, time: number, len: number, vel: number): void {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, time);
  o.frequency.exponentialRampToValueAtTime(f1, time + len);
  g.gain.setValueAtTime(0.0001, time);
  g.gain.exponentialRampToValueAtTime(vel, time + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, time + len);
  o.connect(g);
  g.connect(sfxBus);
  o.start(time);
  o.stop(time + len + 0.05);
}

export type Sfx = "tap" | "fill" | "pop" | "success" | "star" | "scrub" | "munch" | "sparkle" | "oops" | "unlock" | "snip" | "cool" | "whoosh" | "heart" | "fanfare";

let lastScrub = 0;

export function sfx(kind: Sfx): void {
  if (!ctx) return;
  const t = ctx.currentTime;
  switch (kind) {
    case "tap":
      tone("sine", 880, 660, t, 0.08, 0.25);
      break;
    case "fill":
      tone("sine", 300, 900, t, 0.18, 0.35);
      noise(t, 0.12, 2500, 0.15);
      break;
    case "pop":
      tone("sine", 500, 1400, t, 0.1, 0.4);
      break;
    case "success":
      [0, 4, 7, 12, 16].forEach((n, i) => bell(midi(72 + n), t + i * 0.09, 0.35, sfxBus, 1.2));
      break;
    case "star":
      [0, 7, 12, 19, 24].forEach((n, i) => bell(midi(79 + n), t + i * 0.07, 0.3, sfxBus, 1.5));
      break;
    case "unlock":
      [0, 4, 7, 11, 14].forEach((n, i) => bell(midi(76 + n), t + i * 0.11, 0.3, sfxBus, 1.5));
      break;
    case "sparkle":
      for (let i = 0; i < 6; i++) bell(midi(88 + Math.floor(Math.random() * 10)), t + i * 0.05, 0.12, sfxBus, 0.5);
      break;
    case "scrub":
      if (t - lastScrub < 0.09) return;
      lastScrub = t;
      noise(t, 0.08, 1800 + Math.random() * 1500, 0.25);
      break;
    case "munch":
      // Knusper: mehrere kurze, raue Bisse
      for (let i = 0; i < 5; i++) {
        noise(t + i * 0.13, 0.06, 900 + Math.random() * 1400, 0.65);
        noise(t + i * 0.13 + 0.03, 0.04, 3500, 0.25);
      }
      break;
    case "snip":
      // Schere: zwei kurze helle Klicks
      noise(t, 0.04, 5200, 0.7);
      noise(t + 0.07, 0.05, 4200, 0.6);
      tone("square", 2400, 1800, t, 0.03, 0.08);
      break;
    case "cool":
      // Kühlpack: leises Zischen, nach unten
      noise(t, 0.5, 3000, 0.25);
      tone("sine", 700, 350, t, 0.4, 0.12);
      break;
    case "whoosh":
      noise(t, 0.18, 1200, 0.35);
      tone("sine", 300, 700, t, 0.15, 0.12);
      break;
    case "heart":
      [0, 5, 9].forEach((n, i) => bell(midi(79 + n), t + i * 0.08, 0.3, sfxBus, 0.9));
      break;
    case "fanfare":
      [0, 4, 7, 12].forEach((n, i) => {
        tone("triangle", midi(67 + n), midi(67 + n), t + i * 0.13, i === 3 ? 0.9 : 0.16, 0.25);
        bell(midi(79 + n), t + i * 0.13, 0.2, sfxBus, 1.2);
      });
      break;
    case "oops":
      tone("sine", 330, 220, t, 0.25, 0.3);
      break;
  }
}
