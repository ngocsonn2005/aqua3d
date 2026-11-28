/**
 * Procedural Web Audio API Synthesizer:
 * 1. Aquarium Ambience & SFX (filter flow, oxygen bubbles, food plop, glass tap, chime).
 * 2. Generative Relaxing Ambient Music (warm Fmaj7-Cmaj7-Am9-G6 pads + pentatonic harp
 *    with stereo-style feedback delay), zero external audio files required.
 */
(function (Aqua) {
  'use strict';

  let ctx = null;
  let sfxGain = null;
  let musicGain = null;
  let musicDelay = null;
  let flowGain = null;
  let noiseBuf = null;

  let sfxEnabled = false;
  let musicEnabled = false;
  let initialized = false;

  let bubbleTimer = 0;
  let chordTimer = 0;
  let melodyTimer = 0.8;
  let chordStep = 0;

  // Lush relaxing progression: Fmaj7 -> Cmaj7 -> Am9 -> G6
  const CHORDS = [
    [174.61, 220.00, 261.63, 329.63], // Fmaj7
    [130.81, 196.00, 246.94, 329.63], // Cmaj7
    [110.00, 164.81, 246.94, 261.63], // Am9
    [196.00, 246.94, 293.66, 329.63]  // G6
  ];
  // Peaceful C-major pentatonic upper register for gentle water-harp droplets
  const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.00, 1046.50];

  function ensureAudioContext() {
    if (initialized) return true;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    ctx = new AudioCtx();

    // Separate gain buses so water ambience and background music toggle independently
    sfxGain = ctx.createGain();
    sfxGain.gain.value = sfxEnabled ? 0.40 : 0.0;
    sfxGain.connect(ctx.destination);

    musicGain = ctx.createGain();
    musicGain.gain.value = musicEnabled ? 0.28 : 0.0;

    // Warm low-pass + feedback delay ("ambient underwater reverb") for music bus
    const musicTone = ctx.createBiquadFilter();
    musicTone.type = 'lowpass';
    musicTone.frequency.value = 1650;

    musicDelay = ctx.createDelay(1.0);
    musicDelay.delayTime.value = 0.44;
    const delayFeedback = ctx.createGain();
    delayFeedback.gain.value = 0.36;
    const delayFilter = ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.value = 950;

    musicTone.connect(musicGain);
    musicTone.connect(musicDelay);
    musicDelay.connect(delayFilter);
    delayFilter.connect(delayFeedback);
    delayFeedback.connect(musicDelay);
    delayFilter.connect(musicGain);
    musicGain.connect(ctx.destination);

    // Store music input node on musicDelay.inputRef for convenience
    musicDelay.musicInput = musicTone;

    // 2-second brown/pink noise buffer shared by filter flow & splash transients
    const bufSize = ctx.sampleRate * 2;
    noiseBuf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufSize; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.025 * white) / 1.025;
      data[i] = lastOut * 2.6;
    }

    // Layer 1: Deep gentle aquarium filter water flow
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    noiseSrc.loop = true;

    const lowFilter = ctx.createBiquadFilter();
    lowFilter.type = 'lowpass';
    lowFilter.frequency.value = 380;

    // Layer 2: Soft surface water trickle modulated by slow LFO
    const trickleFilter = ctx.createBiquadFilter();
    trickleFilter.type = 'bandpass';
    trickleFilter.frequency.value = 720;
    trickleFilter.Q.value = 1.4;

    const trickleGain = ctx.createGain();
    trickleGain.gain.value = 0.08;

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.28;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 0.04;
    lfo.connect(lfoDepth);
    lfoDepth.connect(trickleGain.gain);
    lfo.start();

    flowGain = ctx.createGain();
    flowGain.gain.value = 0.24;

    noiseSrc.connect(lowFilter);
    lowFilter.connect(flowGain);
    noiseSrc.connect(trickleFilter);
    trickleFilter.connect(trickleGain);
    trickleGain.connect(flowGain);
    flowGain.connect(sfxGain);
    noiseSrc.start();

    initialized = true;
    return true;
  }

  function triggerPadChord(freqs) {
    if (!musicEnabled || !ctx || ctx.state !== 'running' || !musicDelay?.musicInput) return;
    const now = ctx.currentTime;
    const dur = 8.4;

    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, now);
      // Subtle warm detune chorus
      osc.detune.setValueAtTime((idx % 2 === 0 ? -4 : 4), now);

      const peak = idx === 0 ? 0.14 : 0.065;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(peak, now + 2.4);
      g.gain.setValueAtTime(peak * 0.88, now + 5.2);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      osc.connect(g);
      g.connect(musicDelay.musicInput);
      osc.start(now);
      osc.stop(now + dur + 0.1);
    });
  }

  function triggerHarpNote() {
    if (!musicEnabled || !ctx || ctx.state !== 'running' || !musicDelay?.musicInput) return;
    const now = ctx.currentTime;
    const freq = PENTATONIC[Math.floor(Math.random() * PENTATONIC.length)];
    const osc = ctx.createOscillator();
    const g = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.035);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);

    osc.connect(g);
    g.connect(musicDelay.musicInput);
    osc.start(now);
    osc.stop(now + 2.5);
  }

  function playBubblePop(volume = 0.08, baseFreq = 420) {
    if (!sfxEnabled || !ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    const f0 = baseFreq + Math.random() * 340;
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(f0 * 2.15, now + 0.065);

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(volume, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    osc.connect(g);
    g.connect(sfxGain);
    osc.start(now);
    osc.stop(now + 0.085);

    if (noiseBuf && Math.random() < 0.65) {
      const nSrc = ctx.createBufferSource();
      nSrc.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 2600 + Math.random() * 1400;
      bp.Q.value = 3.0;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(volume * 0.45, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
      nSrc.connect(bp);
      bp.connect(ng);
      ng.connect(sfxGain);
      nSrc.start(now, Math.random() * 1.5, 0.035);
    }
  }

  function playSplash() {
    if (!sfxEnabled || !ensureAudioContext()) return;
    if (ctx.state === 'suspended') ctx.resume();
    if (ctx.state !== 'running') return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(175, now + 0.035);
    osc.frequency.exponentialRampToValueAtTime(540, now + 0.115);

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.018);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

    osc.connect(g);
    g.connect(sfxGain);
    osc.start(now);
    osc.stop(now + 0.14);

    setTimeout(() => playBubblePop(0.08, 480), 70);
    setTimeout(() => playBubblePop(0.05, 620), 130);
  }

  function playGlassTap() {
    if (!sfxEnabled || !ensureAudioContext()) return;
    if (ctx.state === 'suspended') ctx.resume();
    if (ctx.state !== 'running') return;
    const now = ctx.currentTime;

    [2150, 3420].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.96, now + 0.055);
      g.gain.setValueAtTime(idx === 0 ? 0.14 : 0.07, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      osc.connect(g);
      g.connect(sfxGain);
      osc.start(now);
      osc.stop(now + 0.075);
    });
  }

  function playChime() {
    if (!sfxEnabled || !ensureAudioContext()) return;
    if (ctx.state === 'suspended') ctx.resume();
    if (ctx.state !== 'running') return;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const now = ctx.currentTime + i * 0.08;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.09, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(g);
      g.connect(sfxGain);
      osc.start(now);
      osc.stop(now + 0.3);
    });
  }

  function step(dt) {
    if (!initialized || !ctx || ctx.state !== 'running') return;
    const { sim } = Aqua.State;

    if (sfxEnabled) {
      const targetFlow = sim.equip.filterOn ? 0.24 : 0.03;
      flowGain.gain.setTargetAtTime(targetFlow, ctx.currentTime, 0.25);

      if (sim.equip.oxygenOn && sim.speed > 0) {
        bubbleTimer -= dt;
        if (bubbleTimer <= 0) {
          playBubblePop(0.05 + Math.random() * 0.04, 380);
          bubbleTimer = 0.18 + Math.random() * 0.38;
        }
      }
    }

    if (musicEnabled) {
      chordTimer -= dt;
      if (chordTimer <= 0) {
        triggerPadChord(CHORDS[chordStep % CHORDS.length]);
        chordStep++;
        chordTimer = 7.4;
      }

      melodyTimer -= dt;
      if (melodyTimer <= 0) {
        triggerHarpNote();
        melodyTimer = 1.4 + Math.random() * 2.1;
      }
    }
  }

  function syncUI() {
    const sfxBtn = document.getElementById('btn-audio-toggle');
    if (sfxBtn) {
      sfxBtn.classList.toggle('is-active', sfxEnabled);
      sfxBtn.setAttribute('aria-pressed', String(sfxEnabled));
      sfxBtn.title = sfxEnabled ? 'Tắt tiếng nước & bọt khí' : 'Bật tiếng nước lọc & bọt khí';
      const label = document.getElementById('audio-toggle-label');
      if (label) label.textContent = sfxEnabled ? 'Âm: BẬT' : 'Âm: TẮT';
      const iconOn = document.getElementById('audio-icon-on');
      const iconOff = document.getElementById('audio-icon-off');
      if (iconOn) iconOn.classList.toggle('is-hidden', !sfxEnabled);
      if (iconOff) iconOff.classList.toggle('is-hidden', sfxEnabled);
    }

    const musBtn = document.getElementById('btn-music-toggle');
    if (musBtn) {
      musBtn.classList.toggle('is-active', musicEnabled);
      musBtn.setAttribute('aria-pressed', String(musicEnabled));
      musBtn.title = musicEnabled ? 'Tắt nhạc nền thư giãn' : 'Bật nhạc nền thư giãn';
      const mLabel = document.getElementById('music-toggle-label');
      if (mLabel) mLabel.textContent = musicEnabled ? 'Nhạc: BẬT' : 'Nhạc: TẮT';
    }
  }

  function toggle() {
    sfxEnabled = !sfxEnabled;
    if (sfxEnabled && ensureAudioContext()) {
      if (ctx.state === 'suspended') ctx.resume();
      sfxGain.gain.setTargetAtTime(0.40, ctx.currentTime, 0.08);
      setTimeout(() => playBubblePop(0.11, 420), 40);
    } else if (sfxGain && ctx) {
      sfxGain.gain.setTargetAtTime(0.0, ctx.currentTime, 0.08);
    }
    syncUI();
    Aqua.Utils.showToast(sfxEnabled ? 'Đã bật tiếng nước & bọt khí!' : 'Đã tắt tiếng nước.');
  }

  function toggleMusic() {
    musicEnabled = !musicEnabled;
    if (musicEnabled && ensureAudioContext()) {
      const startMusic = () => {
        musicGain.gain.setTargetAtTime(0.28, ctx.currentTime, 0.15);
        chordTimer = 0.05;
        melodyTimer = 0.6;
      };
      if (ctx.state === 'suspended') {
        ctx.resume().then(startMusic);
      } else {
        startMusic();
      }
    } else if (musicGain && ctx) {
      musicGain.gain.setTargetAtTime(0.0, ctx.currentTime, 0.2);
    }
    syncUI();
    Aqua.Utils.showToast(musicEnabled ? 'Đã bật nhạc nền thư giãn thủy cung!' : 'Đã tắt nhạc nền.');
  }

  function isEnabled() {
    return sfxEnabled;
  }

  function isMusicEnabled() {
    return musicEnabled;
  }

  function suspendForBackground() {
    if (ctx && ctx.state === 'running') {
      ctx.suspend().catch(() => {});
    }
  }

  function resumeFromBackground() {
    if ((sfxEnabled || musicEnabled) && ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  function fadeOutAndStop(fadeSec = 1.8) {
    sfxEnabled = false;
    musicEnabled = false;
    if (ctx) {
      if (musicGain) musicGain.gain.setTargetAtTime(0.0, ctx.currentTime, Math.max(0.15, fadeSec * 0.35));
      if (sfxGain) sfxGain.gain.setTargetAtTime(0.0, ctx.currentTime, Math.max(0.15, fadeSec * 0.35));
    }
    syncUI();
  }

  function setMusicDuck(factor = 1) {
    if (musicEnabled && ctx && musicGain) {
      musicGain.gain.setTargetAtTime(0.28 * Math.max(0.05, Math.min(1, factor)), ctx.currentTime, 0.25);
    }
  }

  Aqua.Audio = {
    step,
    toggle,
    toggleMusic,
    syncUI,
    isEnabled,
    isMusicEnabled,
    suspendForBackground,
    resumeFromBackground,
    fadeOutAndStop,
    setMusicDuck,
    playBubblePop,
    playSplash,
    playGlassTap,
    playChime
  };
})(window.Aqua = window.Aqua || {});
