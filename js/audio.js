/* =========================================================
   audio.js : Web Audio API プロシージャル高品質サウンドエンジン
   - 水位上昇に合わせてピッチが上がるリアルな注水・気泡音
   - クリスタルなガラス音・コルク栓音・ハープ和音・オルゴールBGM
   - iOS Safari自動アンロック＆バックグラウンド自動消音対応
   ========================================================= */
window.AppAudio = (function () {
  let ctx = null;
  let noiseBuffer = null;
  let sfxEnabled = true;
  let bgmEnabled = false;
  let bgmTimer = null;
  let bgmStep = 0;
  let unlocked = false;

  // 優しいCメジャー・ペンタトニック音階（Hz）
  const GLASS_SCALE = [523.25, 587.33, 659.25, 783.99, 880.00, 1046.50, 1174.66, 1318.51];

  // 穏やかなオルゴールBGM（32ステップ・3拍子/4拍子風の優しい循環コード）
  const BGM_MELODY = [
    523.25, 659.25, 783.99, 0,      880.00, 783.99, 659.25, 0,
    587.33, 659.25, 783.99, 0,      659.25, 587.33, 523.25, 0,
    440.00, 523.25, 659.25, 783.99, 659.25, 0,      587.33, 0,
    523.25, 659.25, 587.33, 440.00, 392.00, 0,      523.25, 0
  ];
  const BGM_BASS = [
    261.63, 0, 0, 0, 261.63, 0, 0, 0,
    293.66, 0, 0, 0, 246.94, 0, 0, 0,
    220.00, 0, 0, 0, 174.61, 0, 0, 0,
    196.00, 0, 0, 0, 196.00, 0, 261.63, 0
  ];

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    if (!noiseBuffer && ctx) {
      const len = ctx.sampleRate * 2;
      noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    return ctx;
  }

  function unlock() {
    const c = ensureContext();
    if (!c) return;
    if (!unlocked) {
      try {
        const buf = c.createBuffer(1, 1, 22050);
        const src = c.createBufferSource();
        src.buffer = buf;
        src.connect(c.destination);
        src.start(0);
        unlocked = true;
      } catch (e) {}
    }
    if (bgmEnabled && !bgmTimer) {
      startBgmLoop();
    }
  }

  function setSettings(sfx, bgm) {
    sfxEnabled = !!sfx;
    bgmEnabled = !!bgm;
    if (bgmEnabled) {
      if (unlocked) startBgmLoop();
    } else {
      stopBgmLoop();
    }
  }

  // ガラスを軽く弾く音
  function playSelect(bottleIndex) {
    if (!sfxEnabled) return;
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const freq = GLASS_SCALE[bottleIndex % GLASS_SCALE.length];

    // 基音
    const osc1 = c.createOscillator();
    const g1 = c.createGain();
    osc1.type = "sine";
    osc1.frequency.setValueAtTime(freq, now);
    g1.gain.setValueAtTime(0.001, now);
    g1.gain.linearRampToValueAtTime(0.14, now + 0.008);
    g1.gain.exponentialRampToValueAtTime(0.0008, now + 0.24);
    osc1.connect(g1).connect(c.destination);
    osc1.start(now);
    osc1.stop(now + 0.26);

    // ガラス倍音
    const osc2 = c.createOscillator();
    const g2 = c.createGain();
    osc2.type = "sine";
    osc2.frequency.setValueAtTime(freq * 2.756, now);
    g2.gain.setValueAtTime(0.001, now);
    g2.gain.linearRampToValueAtTime(0.045, now + 0.005);
    g2.gain.exponentialRampToValueAtTime(0.0005, now + 0.11);
    osc2.connect(g2).connect(c.destination);
    osc2.start(now);
    osc2.stop(now + 0.12);
  }

  // 選択解除音
  function playDeselect() {
    if (!sfxEnabled) return;
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(300, now + 0.09);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g).connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  // 注ぐ音（水位上昇ピッチ＋トクトク気泡音）
  function playPour(durationSec, dstStartLevel, units) {
    if (!sfxEnabled) return;
    const c = ensureContext();
    if (!c || !noiseBuffer) return;

    const dur = Math.max(0.22, Math.min(1.4, durationSec || 0.45));
    const now = c.currentTime;
    const endLevel = Math.min(4, dstStartLevel + units);

    // 1. 水流のさらさら音（ヘルムホルツ共鳴のピッチ上昇）
    const noise = c.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;

    const filter = c.createBiquadFilter();
    filter.type = "bandpass";
    const startFreq = 580 + dstStartLevel * 210;
    const endFreq = 680 + endLevel * 250;
    filter.frequency.setValueAtTime(startFreq, now);
    filter.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
    filter.Q.setValueAtTime(4.8, now);

    const nGain = c.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(0.09, now + 0.05);
    nGain.gain.setValueAtTime(0.085, Math.max(now + 0.06, now + dur - 0.06));
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur + 0.03);

    noise.connect(filter).connect(nGain).connect(c.destination);
    noise.start(now);
    noise.stop(now + dur + 0.05);

    // 2. トクトク・コポコポ気泡音（連続する短いピッチスイープ）
    const bubbleCount = Math.max(3, Math.round(dur * 13));
    for (let i = 0; i < bubbleCount; i++) {
      const progress = i / Math.max(1, bubbleCount - 1);
      const jitter = (Math.random() - 0.5) * 0.015;
      const t = now + progress * (dur - 0.04) + Math.max(0, jitter);
      const levelNow = dstStartLevel + progress * units;
      const baseHz = 300 + levelNow * 115 + (Math.random() * 45 - 20);

      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(baseHz, t);
      osc.frequency.exponentialRampToValueAtTime(baseHz * 1.62, t + 0.048);

      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.068, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.058);

      osc.connect(g).connect(c.destination);
      osc.start(t);
      osc.stop(t + 0.065);
    }
  }

  // 1本揃った時の「ポンッ（コルク）」＋ハープのアルペジオ
  function playBottleComplete(comboCount) {
    if (!sfxEnabled) return;
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;

    // コルク栓が「ポンッ！」と閉まる快感音
    const popOsc = c.createOscillator();
    const popGain = c.createGain();
    popOsc.type = "sine";
    popOsc.frequency.setValueAtTime(175, now);
    popOsc.frequency.exponentialRampToValueAtTime(490, now + 0.055);
    popGain.gain.setValueAtTime(0.001, now);
    popGain.gain.linearRampToValueAtTime(0.22, now + 0.01);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    popOsc.connect(popGain).connect(c.destination);
    popOsc.start(now);
    popOsc.stop(now + 0.1);

    // 続いてハープのきらめき和音（コンボで半音〜全音ずつ上品に上がる）
    const shift = Math.pow(2, (Math.min(comboCount || 0, 5) * 2) / 12);
    const notes = [523.25, 659.25, 783.99, 1046.50];
    notes.forEach((n, idx) => {
      const t = now + 0.07 + idx * 0.055;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(n * shift, t);

      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.55);

      osc.connect(g).connect(c.destination);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }

  // ステージクリアの温かいファンファーレ
  function playStageClear() {
    if (!sfxEnabled) return;
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;

    const seq = [
      { f: 523.25, t: 0.00, d: 0.35, v: 0.12 },
      { f: 659.25, t: 0.09, d: 0.35, v: 0.12 },
      { f: 783.99, t: 0.18, d: 0.35, v: 0.13 },
      { f: 1046.50, t: 0.28, d: 0.70, v: 0.15 },
      { f: 783.99, t: 0.28, d: 0.65, v: 0.08 },
      { f: 659.25, t: 0.28, d: 0.65, v: 0.08 },
      { f: 1318.51, t: 0.42, d: 0.85, v: 0.13 }
    ];

    seq.forEach(item => {
      const t = now + item.t;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(item.f, t);

      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(item.v, t + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0008, t + item.d);

      osc.connect(g).connect(c.destination);
      osc.start(t);
      osc.stop(t + item.d + 0.03);
    });
  }

  // お花が咲いた時のきらめき音
  function playFlowerBloom() {
    if (!sfxEnabled) return;
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const notes = [783.99, 987.77, 1174.66, 1567.98, 1975.53];
    notes.forEach((f, idx) => {
      const t = now + idx * 0.07;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.09, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.7);
      osc.connect(g).connect(c.destination);
      osc.start(t);
      osc.stop(t + 0.75);
    });
  }

  // ヒント閃き音
  function playHint() {
    if (!sfxEnabled) return;
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    [659.25, 987.77].forEach((f, i) => {
      const t = now + i * 0.08;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.10, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.25);
      osc.connect(g).connect(c.destination);
      osc.start(t);
      osc.stop(t + 0.28);
    });
  }

  // 戻す音（優しい木琴）
  function playUndo() {
    if (!sfxEnabled) return;
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.09);
    g.gain.setValueAtTime(0.10, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g).connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  // ボトル追加音
  function playAddBottle() {
    if (!sfxEnabled) return;
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    [440, 554.37, 659.25, 880].forEach((f, i) => {
      const t = now + i * 0.045;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.08, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.28);
      osc.connect(g).connect(c.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  // 注げない時の控えめなコツン音
  function playError() {
    if (!sfxEnabled) return;
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(155, now + 0.08);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(g).connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  // 穏やかなオルゴールBGM再生
  function playMusicBoxNote(freq, vol, dur) {
    if (!ctx || ctx.state !== "running" || !bgmEnabled) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0005, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0004, now + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.04);
  }

  function startBgmLoop() {
    if (bgmTimer || !bgmEnabled) return;
    const c = ensureContext();
    if (!c) return;
    bgmTimer = setInterval(() => {
      if (!bgmEnabled || document.hidden) return;
      const m = BGM_MELODY[bgmStep % BGM_MELODY.length];
      const b = BGM_BASS[bgmStep % BGM_BASS.length];
      if (m > 0) playMusicBoxNote(m, 0.032, 0.85);
      if (b > 0) playMusicBoxNote(b, 0.024, 1.45);
      bgmStep = (bgmStep + 1) % BGM_MELODY.length;
    }, 460);
  }

  function stopBgmLoop() {
    if (bgmTimer) {
      clearInterval(bgmTimer);
      bgmTimer = null;
    }
  }

  // バックグラウンド移行・終了時に即座に消音
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stopBgmLoop();
      if (ctx && ctx.state === "running") {
        ctx.suspend().catch(() => {});
      }
    } else {
      if (ctx && ctx.state === "suspended" && unlocked) {
        ctx.resume().catch(() => {});
      }
      if (bgmEnabled && unlocked) {
        startBgmLoop();
      }
    }
  });

  window.addEventListener("pagehide", () => {
    stopBgmLoop();
    if (ctx && ctx.state === "running") {
      ctx.suspend().catch(() => {});
    }
  });

  return {
    unlock,
    setSettings,
    playSelect,
    playDeselect,
    playPour,
    playBottleComplete,
    playStageClear,
    playFlowerBloom,
    playHint,
    playUndo,
    playAddBottle,
    playError
  };
})();
