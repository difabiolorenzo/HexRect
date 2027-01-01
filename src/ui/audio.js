// Sons et musique discrets, synthétisés avec Web Audio : aucun fichier, aucun réseau.
// Le navigateur n'autorise le son qu'après un geste de l'utilisateur : `unlock()` est appelé au premier clic ou à la première touche.
const SOUND_FOR = {
  prise: 'prise', recrue: 'bati', ferme: 'bati', tour: 'bati', fusion: 'fusion', faillite: 'chute', cascade: 'chute',
  village: 'bati', fort: 'bati', assaut: 'assaut',
  desertion: 'chute', coupure: 'coupure', elimination: 'coupure', refus: 'refus', vague: 'vague', fin: 'fin',
};

// Chaque son est une suite de notes [fréquence en Hz, durée en s, forme d'onde].
export const TONES = {
  prise: [[392, 0.07, 'triangle'], [523, 0.12, 'triangle']],
  assaut: [[262, 0.05, 'triangle']],
  bati: [[330, 0.06, 'sine'], [440, 0.1, 'sine']],
  fusion: [[392, 0.06, 'triangle'], [494, 0.06, 'triangle'], [659, 0.12, 'triangle']],
  chute: [[294, 0.12, 'sawtooth'], [220, 0.2, 'sawtooth']],
  coupure: [[523, 0.05, 'square'], [262, 0.18, 'square']],
  refus: [[196, 0.09, 'square']],
  vague: [[262, 0.08, 'sine'], [330, 0.08, 'sine'], [392, 0.14, 'sine']],
  fin: [[392, 0.15, 'sine'], [494, 0.15, 'sine'], [587, 0.15, 'sine'], [784, 0.4, 'sine']],
};

/** Gammes de la musique, une par phase (pentatoniques, en Hz). */
export const SCALES = {
  nigredo: [110, 131, 147, 165, 196],
  albedo: [147, 165, 196, 220, 247],
  rubedo: [131, 165, 196, 247, 262],
  cloture: [98, 147, 196, 294, 392],
};
const MOTIF = [0, 2, 1, 3, 2, 4, 3, 1];

/** Sons à jouer pour des événements du moteur : sans doublon, trois au plus. Seuls les événements du joueur ou communs comptent. */
export function soundsFor(events, player = 1) {
  const out = [];
  for (const e of events) {
    const who = e.player ?? e.owner;
    if (who !== undefined && who !== player && !['prise', 'coupure', 'elimination'].includes(e.type)) continue;
    const s = SOUND_FOR[e.type];
    if (s && !out.includes(s)) out.push(s);
  }
  return out.slice(0, 3);
}

export const clampVolume = (v) => Math.min(100, Math.max(0, Math.round(Number(v) || 0)));

export function createAudio(win = globalThis) {
  const Ctx = win.AudioContext ?? win.webkitAudioContext;
  let ctx = null;
  let master = null;
  let volume = 0;
  let music = false;
  let phase = 'nigredo';
  let step = 0;
  let timer = null;

  const level = () => (volume / 100) * 0.3;

  function note(freq, start, dur, type, gain = 1) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(gain, start + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  }

  function tick() {
    if (!ctx || !music || volume === 0) return;
    const scale = SCALES[phase] ?? SCALES.nigredo;
    note(scale[MOTIF[step % MOTIF.length]], ctx.currentTime, 2.4, 'sine', 0.35);
    step++;
  }

  function sync() {
    if (timer) {
      win.clearInterval(timer);
      timer = null;
    }
    if (ctx && music && volume > 0) {
      tick();
      timer = win.setInterval(tick, 3200);
    }
    if (master) master.gain.value = level();
  }

  return {
    /** À appeler lors d'un geste de l'utilisateur. Sans effet si le son n'est pas disponible. */
    unlock() {
      if (!Ctx || ctx) return ctx?.resume?.();
      try {
        ctx = new Ctx();
        master = ctx.createGain();
        master.connect(ctx.destination);
        sync();
      } catch {
        ctx = null;
      }
    },
    play(name) {
      if (!ctx || volume === 0 || !TONES[name]) return;
      let t = ctx.currentTime;
      for (const [freq, dur, type] of TONES[name]) {
        note(freq, t, dur + 0.05, type);
        t += dur;
      }
    },
    setVolume(v) {
      volume = clampVolume(v);
      sync();
    },
    setMusic(on) {
      music = Boolean(on);
      sync();
    },
    setPhase(p) {
      phase = p;
    },
    get state() {
      return { unlocked: Boolean(ctx), volume, music, playing: Boolean(timer) };
    },
  };
}
