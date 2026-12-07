// Procedural Web Audio API stadium sound synthesizer (zero external audio files).

export function createAudioEngine() {
  let ctx = null;
  let noiseBuffer = null;
  let muted = false;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      const length = Math.floor(ctx.sampleRate * 1.5);
      noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function unlock() {
    ensureContext();
  }

  function toggleMute() {
    muted = !muted;
    return muted;
  }

  function isMuted() {
    return muted;
  }

  function playKick(power = 0.8) {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = 'triangle';
    const startFreq = 135 + power * 55;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
    gain.gain.setValueAtTime(0.24 * Math.min(1.2, 0.5 + power * 0.7), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain).connect(audio.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  function playPass() {
    playKick(0.45);
  }

  function playTackle() {
    const audio = ensureContext();
    if (!audio || !noiseBuffer) return;
    const now = audio.currentTime;
    const src = audio.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = audio.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(480, now);
    filter.Q.value = 1.6;
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    src.connect(filter).connect(gain).connect(audio.destination);
    src.start(now);
    src.stop(now + 0.15);
  }

  function playPostHit() {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(440, now + 0.25);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain).connect(audio.destination);
    osc.start(now);
    osc.stop(now + 0.29);
  }

  function playNetSwish() {
    const audio = ensureContext();
    if (!audio || !noiseBuffer) return;
    const now = audio.currentTime;
    const src = audio.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = audio.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1100, now);
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    src.connect(filter).connect(gain).connect(audio.destination);
    src.start(now);
    src.stop(now + 0.27);
  }

  function playWhistle(kind = 'kickoff') {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime;
    const bursts = kind === 'fulltime' ? [0, 0.22, 0.44] : kind === 'goal' ? [0, 0.16] : [0];
    const dur = kind === 'fulltime' ? 0.18 : 0.22;
    for (const offset of bursts) {
      const osc = audio.createOscillator();
      const lfo = audio.createOscillator();
      const lfoGain = audio.createGain();
      const gain = audio.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2750, now + offset);
      lfo.frequency.setValueAtTime(38, now + offset);
      lfoGain.gain.setValueAtTime(95, now + offset);
      lfo.connect(lfoGain).connect(osc.frequency);
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(0.13, now + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);
      osc.connect(gain).connect(audio.destination);
      osc.start(now + offset);
      lfo.start(now + offset);
      osc.stop(now + offset + dur + 0.02);
      lfo.stop(now + offset + dur + 0.02);
    }
  }

  function playCrowdRoar(intensity = 1) {
    const audio = ensureContext();
    if (!audio || !noiseBuffer) return;
    const now = audio.currentTime;
    const src = audio.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = audio.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.linearRampToValueAtTime(880, now + 0.35);
    filter.frequency.linearRampToValueAtTime(430, now + 1.4);
    filter.Q.value = 0.9;
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22 * intensity, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.45);
    src.connect(filter).connect(gain).connect(audio.destination);
    src.start(now);
    src.stop(now + 1.48);
  }

  return {
    unlock,
    toggleMute,
    isMuted,
    playKick,
    playPass,
    playTackle,
    playPostHit,
    playNetSwish,
    playWhistle,
    playCrowdRoar,
  };
}
