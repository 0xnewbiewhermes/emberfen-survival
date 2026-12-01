// Procedural Web Audio API sound effects and atmospheric wind/rain/campfire soundscape.

export function createProceduralAudio() {
  let ctx = null;
  let noiseBuffer = null;
  let ambientGain = null;
  let ambientFilter = null;
  let muted = false;

  function ensureContext() {
    if (muted || typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) {
      try {
        ctx = new AudioCtx();
        const len = ctx.sampleRate * 1.5;
        noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

        // Subtle wind & rain ambient bed
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer;
        src.loop = true;
        ambientFilter = ctx.createBiquadFilter();
        ambientFilter.type = 'bandpass';
        ambientFilter.frequency.value = 340;
        ambientFilter.Q.value = 1.2;
        ambientGain = ctx.createGain();
        ambientGain.gain.value = 0.0;
        src.connect(ambientFilter);
        ambientFilter.connect(ambientGain);
        ambientGain.connect(ctx.destination);
        src.start();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playTone(freqStart, freqEnd, duration, type = 'triangle', gainPeak = 0.14) {
    const audioCtx = ensureContext();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + duration);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playNoiseBurst(duration, freq, gainPeak) {
    const audioCtx = ensureContext();
    if (!audioCtx || !noiseBuffer) return;
    const now = audioCtx.currentTime;
    const src = audioCtx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  return {
    unlock: () => ensureContext(),
    toggleMute() {
      muted = !muted;
      if (ambientGain && ctx) ambientGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
      return muted;
    },
    isMuted: () => muted,
    playWeaponSwing(isFiery) {
      playNoiseBurst(0.14, isFiery ? 950 : 620, 0.12);
      playTone(isFiery ? 320 : 210, 95, 0.13, 'sawtooth', 0.06);
    },
    playHarvestSound(isStone) {
      playNoiseBurst(0.08, isStone ? 1850 : 480, 0.14);
      playTone(isStone ? 440 : 145, isStone ? 190 : 72, 0.09, 'triangle', 0.12);
    },
    playHitImpact(isPlayerHit) {
      playNoiseBurst(0.11, isPlayerHit ? 280 : 740, 0.18);
      playTone(isPlayerHit ? 140 : 260, 58, 0.15, 'sawtooth', 0.14);
    },
    playBuildThud() {
      playTone(130, 56, 0.14, 'triangle', 0.16);
      playNoiseBurst(0.09, 360, 0.11);
    },
    playCraftChime() {
      playTone(520, 780, 0.14, 'sine', 0.1);
      setTimeout(() => playTone(780, 1040, 0.16, 'sine', 0.09), 70);
    },
    playPickupChime() {
      playTone(640, 920, 0.09, 'sine', 0.08);
    },
    playEatSound() {
      playNoiseBurst(0.12, 880, 0.08);
      playTone(340, 480, 0.12, 'triangle', 0.07);
    },
    updateAmbientSoundscape(weatherProfile, nearFire) {
      if (!ctx || !ambientGain || !ambientFilter || muted) return;
      const targetGain = 0.014 + weatherProfile.rainRate * 0.042 + (nearFire ? 0.012 : 0);
      const targetFreq = 260 + weatherProfile.rainRate * 780;
      ambientGain.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.3);
      ambientFilter.frequency.setTargetAtTime(targetFreq, ctx.currentTime, 0.3);
    },
  };
}
