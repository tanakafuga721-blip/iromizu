/* =========================================================
   game.js : メインゲームコントローラー & UI連携
   - 過去ステージ選択（無制限やり直し＋おまけしずく）
   - 3カテゴリきせかえショップ（ボトル10種・背景10種・せん演出6種）
   - お花図鑑（全24種）・今日の1問カレンダー
   ========================================================= */
(function () {
  const Config = window.AppConfig;
  const Storage = window.AppStorage;
  const Audio = window.AppAudio;
  const Engine = window.PuzzleEngine;
  const RendererClass = window.BottleRenderer;

  const SPEED_MULTIPLIER = {
    slow: 1.35,
    normal: 1.0,
    fast: 0.65
  };

  const STAGES_PER_PAGE = 20;

  let saveData = Storage.load();
  let renderer = null;
  let lastFrameTime = 0;
  let stageModalPage = 0;

  let game = {
    mode: "normal", // "normal" | "daily"
    playingLevel: 1,
    dailyDateKey: Storage.getTodayKey(),
    initialBottles: [],
    bottles: [],
    spec: null,
    history: [],
    moves: 0,
    selectedIdx: -1,
    hint: null,
    extraBottlesAdded: 0,
    maxExtraBottles: 1,
    completedCount: 0,
    stageCleared: false,
    anim: null
  };

  const dom = {
    canvas: document.getElementById("game-canvas"),
    stageBadge: document.getElementById("stage-badge"),
    modeTag: document.getElementById("mode-tag"),
    stageNum: document.getElementById("stage-num"),
    dropCount: document.getElementById("drop-count"),
    statusMsg: document.getElementById("status-message"),
    btnBackNormal: document.getElementById("btn-back-normal"),
    toastLayer: document.getElementById("toast-layer"),

    btnUndo: document.getElementById("btn-undo"),
    btnRestart: document.getElementById("btn-restart"),
    btnHint: document.getElementById("btn-hint"),
    btnAddBottle: document.getElementById("btn-add-bottle"),
    addBottleLeft: document.getElementById("add-bottle-left"),

    btnDaily: document.getElementById("btn-daily"),
    btnGarden: document.getElementById("btn-garden"),
    btnShop: document.getElementById("btn-shop"),
    btnSettings: document.getElementById("btn-settings"),
    dailyDot: document.getElementById("daily-dot"),
    gardenDot: document.getElementById("garden-dot"),
    shopDot: document.getElementById("shop-dot"),

    // クリアモーダル
    modalClear: document.getElementById("modal-clear"),
    clearRibbon: document.getElementById("clear-ribbon"),
    clearTitle: document.getElementById("clear-title"),
    clearSubtitle: document.getElementById("clear-subtitle"),
    clearDrops: document.getElementById("clear-drops"),
    clearMoves: document.getElementById("clear-moves"),
    clearFlowerVisual: document.getElementById("clear-flower-visual"),
    clearFlowerText: document.getElementById("clear-flower-text"),
    clearFlowerBar: document.getElementById("clear-flower-bar"),
    clearFlowerSub: document.getElementById("clear-flower-sub"),
    btnNextStage: document.getElementById("btn-next-stage"),
    btnClearToLatest: document.getElementById("btn-clear-to-latest"),
    btnClearToGarden: document.getElementById("btn-clear-to-garden"),

    // ステージ選択モーダル
    modalStages: document.getElementById("modal-stages"),
    stagesSummary: document.getElementById("stages-summary"),
    btnStagePrev: document.getElementById("btn-stage-prev"),
    btnStageNext: document.getElementById("btn-stage-next"),
    stagePageLabel: document.getElementById("stage-page-label"),
    stagesGrid: document.getElementById("stages-grid"),

    // お庭モーダル
    modalGarden: document.getElementById("modal-garden"),
    gardenSummary: document.getElementById("garden-summary"),
    gardenGrid: document.getElementById("garden-grid"),

    // きせかえモーダル
    modalShop: document.getElementById("modal-shop"),
    shopDropCount: document.getElementById("shop-drop-count"),
    panelBottles: document.getElementById("panel-bottles"),
    panelThemes: document.getElementById("panel-themes"),
    panelToppers: document.getElementById("panel-toppers"),

    // 今日の1問モーダル
    modalDaily: document.getElementById("modal-daily"),
    dailyDateLabel: document.getElementById("daily-date-label"),
    dailyStatusPill: document.getElementById("daily-status-pill"),
    dailyCalTitle: document.getElementById("daily-cal-title"),
    dailyCalGrid: document.getElementById("daily-cal-grid"),
    btnPlayDaily: document.getElementById("btn-play-daily"),

    // せっていモーダル
    modalSettings: document.getElementById("modal-settings"),
    toggleSfx: document.getElementById("toggle-sfx"),
    toggleBgm: document.getElementById("toggle-bgm"),
    togglePatterns: document.getElementById("toggle-patterns"),
    speedSelector: document.getElementById("speed-selector"),
    backupCode: document.getElementById("backup-code"),
    btnExportSave: document.getElementById("btn-export-save"),
    btnImportSave: document.getElementById("btn-import-save"),
    backupMsg: document.getElementById("backup-msg")
  };

  /* ---------------------------------------------------------
     初期化
     --------------------------------------------------------- */
  function init() {
    applyTheme(saveData.selectedTheme);
    Audio.setSettings(saveData.settings.sfx, saveData.settings.bgm);

    renderer = new RendererClass(dom.canvas);
    window.addEventListener("resize", () => {
      renderer.resize();
      renderer.computeLayout(game.bottles.length);
    });

    bindEvents();
    syncSettingsUI();
    startNormalStage(saveData.level);
    updateHeaderAndBadges();

    lastFrameTime = performance.now();
    requestAnimationFrame(loop);
  }

  const THEME_BAR_COLORS = {
    sunlit: "#fff8ee",
    botanical: "#eef8f1",
    cafe: "#fce7d6",
    wa: "#f7f3e6",
    starry: "#18233f",
    sakura: "#fff5f8",
    pearl: "#f2fbff",
    aurora: "#0b1b2b",
    versailles: "#fdf4eb",
    palace: "#141731"
  };

  function applyTheme(themeId) {
    const id = themeId || "sunlit";
    document.body.className = "theme-" + id;
    const meta = document.getElementById("meta-theme-color");
    if (meta) {
      meta.setAttribute("content", THEME_BAR_COLORS[id] || "#fff8ee");
    }
  }

  function setStatus(text, isHighlight) {
    dom.statusMsg.textContent = text;
    dom.statusMsg.classList.toggle("highlight", !!isHighlight);
  }

  function showPraiseToast(text) {
    const el = document.createElement("div");
    el.className = "praise-toast";
    el.textContent = text;
    dom.toastLayer.appendChild(el);
    setTimeout(() => {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 1600);
  }

  /* ---------------------------------------------------------
     ステージ読み込み（最新＆過去ステージ両対応）
     --------------------------------------------------------- */
  function startNormalStage(level) {
    const targetLevel = Math.max(1, Math.min(level, saveData.level));
    const isReplay = targetLevel < saveData.level;
    const generated = Engine.generateStage(targetLevel);

    game.mode = "normal";
    game.playingLevel = targetLevel;
    game.initialBottles = Engine.cloneBottles(generated.bottles);
    game.bottles = Engine.cloneBottles(generated.bottles);
    game.spec = generated.spec;
    game.history = [];
    game.moves = 0;
    game.selectedIdx = -1;
    game.hint = null;
    game.extraBottlesAdded = 0;
    game.completedCount = 0;
    game.stageCleared = false;
    game.anim = null;

    renderer.resetEffects();
    renderer.computeLayout(game.bottles.length);

    dom.modeTag.textContent = isReplay ? "ふりかえり" : "ステージ";
    dom.stageNum.textContent = String(targetLevel);

    if (isReplay) {
      dom.btnBackNormal.textContent = `最新ステージ ${saveData.level} へ戻る`;
      dom.btnBackNormal.classList.remove("hidden");
      setStatus(`過去のステージ ${targetLevel} をもう一度楽しんでいます♪（${game.spec.colors}色）`, true);
    } else {
      dom.btnBackNormal.classList.add("hidden");
      if (targetLevel === 1) {
        setStatus("ボトルをタップして、同じ色の水をまとめましょう💧", true);
      } else if (game.spec.label) {
        setStatus(`${game.spec.label}（${game.spec.colors}色）`, false);
      } else {
        setStatus("同じ色の水を1つのボトルにまとめましょう", false);
      }
    }
    updateControls();
  }

  function startDailyStage() {
    const today = Storage.getTodayKey();
    const generated = Engine.generateDailyStage(today);
    game.mode = "daily";
    game.dailyDateKey = today;
    game.initialBottles = Engine.cloneBottles(generated.bottles);
    game.bottles = Engine.cloneBottles(generated.bottles);
    game.spec = generated.spec;
    game.history = [];
    game.moves = 0;
    game.selectedIdx = -1;
    game.hint = null;
    game.extraBottlesAdded = 0;
    game.completedCount = 0;
    game.stageCleared = false;
    game.anim = null;

    renderer.resetEffects();
    renderer.computeLayout(game.bottles.length);

    dom.modeTag.textContent = "今日の1問";
    dom.stageNum.textContent = today.slice(5).replace("-", "/");
    dom.btnBackNormal.textContent = `通常ステージ ${saveData.level} へ戻る`;
    dom.btnBackNormal.classList.remove("hidden");
    setStatus("今日の特別パズルに挑戦中！✨", true);
    updateControls();
  }

  function restartCurrentStage() {
    if (game.anim || game.stageCleared) return;
    Audio.unlock();
    Audio.playUndo();

    game.bottles = Engine.cloneBottles(game.initialBottles);
    game.history = [];
    game.moves = 0;
    game.selectedIdx = -1;
    game.hint = null;
    game.extraBottlesAdded = 0;
    game.completedCount = 0;
    renderer.resetEffects();
    renderer.computeLayout(game.bottles.length);
    setStatus("最初からやり直しました。ゆっくりどうぞ♪", false);
    updateControls();
  }

  /* ---------------------------------------------------------
     ユーザー操作・注水処理
     --------------------------------------------------------- */
  function handleCanvasTap(clientX, clientY) {
    Audio.unlock();
    if (game.anim || game.stageCleared) return;

    const idx = renderer.hitTest(clientX, clientY);
    if (idx < 0 || idx >= game.bottles.length) {
      if (game.selectedIdx !== -1) {
        game.selectedIdx = -1;
        Audio.playDeselect();
      }
      return;
    }

    const clickedBottle = game.bottles[idx];

    if (game.selectedIdx === -1) {
      if (clickedBottle.length === 0 || Engine.isBottleComplete(clickedBottle)) {
        renderer.triggerShake(idx);
        Audio.playError();
        return;
      }
      game.selectedIdx = idx;
      renderer.triggerWave(idx, 0.45);
      Audio.playSelect(idx);
      if (game.playingLevel === 1 && game.mode === "normal" && game.moves === 0) {
        setStatus("同じ色の上か、空のボトルをタップして注ぎましょう！", true);
      }
      return;
    }

    if (game.selectedIdx === idx) {
      game.selectedIdx = -1;
      Audio.playDeselect();
      return;
    }

    const srcIdx = game.selectedIdx;
    const src = game.bottles[srcIdx];
    const dst = game.bottles[idx];
    const count = Engine.getPourCount(src, dst);

    if (count > 0) {
      beginPour(srcIdx, idx, count);
    } else {
      if (dst.length > 0 && !Engine.isBottleComplete(dst)) {
        game.selectedIdx = idx;
        renderer.triggerWave(idx, 0.42);
        Audio.playSelect(idx);
      } else {
        renderer.triggerShake(idx);
        Audio.playError();
        game.selectedIdx = -1;
      }
    }
  }

  function beginPour(srcIdx, dstIdx, count) {
    const srcBefore = game.bottles[srcIdx].slice();
    const dstBefore = game.bottles[dstIdx].slice();
    const color = srcBefore[srcBefore.length - 1];

    game.history.push({
      bottles: Engine.cloneBottles(game.bottles),
      extraBottlesAdded: game.extraBottlesAdded
    });
    if (game.history.length > 120) game.history.shift();

    game.selectedIdx = -1;
    game.hint = null;
    game.moves++;

    const spd = SPEED_MULTIPLIER[saveData.settings.speed] || 1.0;
    const liftDur = 0.21 * spd;
    const pourDur = (0.24 + count * 0.11) * spd;
    const returnDur = 0.20 * spd;

    game.anim = {
      srcIdx,
      dstIdx,
      color,
      count,
      srcBefore,
      dstBefore,
      phase: "lift",
      phaseTime: 0,
      phaseProgress: 0,
      pourProgress: 0,
      liftDur,
      pourDur,
      returnDur,
      soundPlayed: false
    };

    updateControls();
  }

  function finalizePour(anim) {
    for (let i = 0; i < anim.count; i++) {
      game.bottles[anim.dstIdx].push(game.bottles[anim.srcIdx].pop());
    }

    renderer.triggerWave(anim.dstIdx, 0.65);

    if (Engine.isBottleComplete(game.bottles[anim.dstIdx])) {
      game.completedCount++;
      const colorObj = Config.COLORS[anim.color];
      renderer.triggerBottleComplete(anim.dstIdx, colorObj, saveData.selectedTopper);
      Audio.playBottleComplete(game.completedCount - 1);

      const praise = Config.PRAISE_WORDS[(game.completedCount - 1) % Config.PRAISE_WORDS.length];
      showPraiseToast(praise);
    }

    if (Engine.isSolved(game.bottles)) {
      onStageCleared();
      return;
    }

    if (!Engine.hasAnyValidMove(game.bottles)) {
      setStatus("動かせる場所がなくなりました。「1つ戻る」か「ボトル追加」が使えますよ🌷", true);
    } else if (game.playingLevel === 1 && game.mode === "normal" && game.moves === 1) {
      setStatus("その調子です！すべての色を1本ずつに揃えましょう✨", false);
    }

    updateControls();
  }

  function undoMove() {
    Audio.unlock();
    if (game.anim || game.stageCleared || game.history.length === 0) return;

    const prev = game.history.pop();
    game.bottles = prev.bottles;
    game.extraBottlesAdded = prev.extraBottlesAdded;
    game.selectedIdx = -1;
    game.hint = null;
    renderer.computeLayout(game.bottles.length);

    let comp = 0;
    for (let i = 0; i < game.bottles.length; i++) {
      if (Engine.isBottleComplete(game.bottles[i])) {
        comp++;
      } else {
        delete renderer.corkAnims[i];
      }
    }
    game.completedCount = comp;

    Audio.playUndo();
    setStatus("1つ前に戻しました", false);
    updateControls();
  }

  function requestHint() {
    Audio.unlock();
    if (game.anim || game.stageCleared) return;

    const result = Engine.getHint(game.bottles);
    if (result.solvable) {
      game.hint = { from: result.from, to: result.to };
      game.selectedIdx = -1;
      Audio.playHint();
      setStatus("光っているボトルから矢印の先へ注いでみましょう💡", true);
    } else {
      Audio.playError();
      setStatus("この状態からは難しそうです。「1つ戻る」か「ボトル追加」がおすすめです🌷", true);
    }
  }

  function addExtraBottle() {
    Audio.unlock();
    if (game.anim || game.stageCleared) return;
    if (game.extraBottlesAdded >= game.maxExtraBottles) return;

    game.history.push({
      bottles: Engine.cloneBottles(game.bottles),
      extraBottlesAdded: game.extraBottlesAdded
    });
    game.bottles.push([]);
    game.extraBottlesAdded++;
    game.selectedIdx = -1;
    game.hint = null;

    renderer.computeLayout(game.bottles.length);
    Audio.playAddBottle();
    showPraiseToast("空のボトルを追加しました 🧪");
    setStatus("空のボトルを1本追加しました！ゆっくり整理できますよ", false);
    updateControls();
  }

  /* ---------------------------------------------------------
     ステージクリア＆お花育成
     --------------------------------------------------------- */
  function onStageCleared() {
    game.stageCleared = true;
    game.selectedIdx = -1;
    game.hint = null;
    updateControls();

    renderer.triggerStageClearCelebration(saveData.selectedTopper);
    Audio.playStageClear();

    const isDaily = game.mode === "daily";
    const isReplay = !isDaily && game.playingLevel < saveData.level;
    let earnedDrops = game.spec ? game.spec.reward : 15;
    let newlyBloomedFlower = null;

    if (isDaily) {
      const alreadyDone = saveData.dailyClearedDates.includes(game.dailyDateKey);
      if (!alreadyDone) {
        saveData.dailyClearedDates.push(game.dailyDateKey);
        saveData.drops += earnedDrops;
        saveData.totalCleared++;
      } else {
        earnedDrops = 10;
        saveData.drops += earnedDrops;
      }
    } else if (isReplay) {
      // 過去ステージのやり直し：進行度は保護しておまけしずくをプレゼント
      earnedDrops = Config.REPLAY_REWARD;
      saveData.drops += earnedDrops;
    } else {
      saveData.drops += earnedDrops;
      saveData.totalCleared++;
      saveData.level++;
    }

    // お花開花判定（新しいクリア3回ごとに1輪咲く）
    const totalFlowersEarned = Math.min(
      Config.FLOWERS.length,
      Math.floor(saveData.totalCleared / Config.STAGES_PER_FLOWER)
    );
    for (let f = 0; f < totalFlowersEarned; f++) {
      if (!saveData.unlockedFlowers.includes(f)) {
        saveData.unlockedFlowers.push(f);
        newlyBloomedFlower = Config.FLOWERS[f];
      }
    }

    Storage.save(saveData);
    updateHeaderAndBadges();

    setTimeout(() => {
      openClearModal(earnedDrops, newlyBloomedFlower, isReplay);
    }, 760);
  }

  function openClearModal(reward, newlyBloomedFlower, isReplay) {
    const isDaily = game.mode === "daily";

    if (isDaily) {
      dom.clearRibbon.textContent = "📅 今日の1問 クリア！";
    } else if (isReplay) {
      dom.clearRibbon.textContent = `🔁 ステージ ${game.playingLevel} 再クリア！`;
    } else {
      dom.clearRibbon.textContent = "✨ ステージクリア！ ✨";
    }

    dom.clearTitle.textContent = newlyBloomedFlower
      ? `🌸「${newlyBloomedFlower.name}」が咲きました！`
      : "きれいに揃いました！";

    const subIdx = Math.max(0, saveData.totalCleared - 1) % Config.CLEAR_SUBTITLES.length;
    dom.clearSubtitle.textContent = newlyBloomedFlower
      ? `花言葉：${newlyBloomedFlower.meaning}`
      : (isReplay ? "過去ステージも見事にクリア！おまけのしずくをどうぞ💧" : Config.CLEAR_SUBTITLES[subIdx]);

    dom.clearDrops.textContent = `+${reward} 💧`;
    dom.clearMoves.textContent = `${game.moves} 回`;

    // お花育成ゲージ表示
    const allFlowersDone = saveData.unlockedFlowers.length >= Config.FLOWERS.length;
    if (newlyBloomedFlower) {
      Audio.playFlowerBloom();
      dom.clearFlowerVisual.innerHTML = Config.createFlowerSVG(newlyBloomedFlower, 54, false);
      dom.clearFlowerText.textContent = `おめでとうございます！「${newlyBloomedFlower.name}」開花🌸`;
      dom.clearFlowerBar.style.width = "100%";
      dom.clearFlowerSub.textContent = `お庭のお花：${saveData.unlockedFlowers.length} / ${Config.FLOWERS.length} 種類`;
      dom.btnClearToGarden.classList.remove("hidden");
    } else if (allFlowersDone) {
      const sample = Config.FLOWERS[saveData.totalCleared % Config.FLOWERS.length];
      dom.clearFlowerVisual.innerHTML = Config.createFlowerSVG(sample, 54, false);
      dom.clearFlowerText.textContent = "すべてのお花が満開です！💐";
      dom.clearFlowerBar.style.width = "100%";
      dom.clearFlowerSub.textContent = "これからもゆったり色水パズルを楽しんでくださいね";
      dom.btnClearToGarden.classList.add("hidden");
    } else {
      const mod = saveData.totalCleared % Config.STAGES_PER_FLOWER;
      const remain = Config.STAGES_PER_FLOWER - mod;
      const pct = Math.round((mod / Config.STAGES_PER_FLOWER) * 100);
      dom.clearFlowerVisual.innerHTML = Config.createSproutSVG(mod);
      dom.clearFlowerText.textContent = `次のお花まで あと ${remain} ステージ`;
      dom.clearFlowerBar.style.width = `${Math.max(12, pct)}%`;
      dom.clearFlowerSub.textContent = isReplay
        ? "※最新ステージや今日の1問クリアでお花が育ちます🌱"
        : (remain === 1 ? "つぼみがぷっくり！もうすぐ咲きますよ🌷" : "しずくをもらって元気に育っています🌱");
      dom.btnClearToGarden.classList.add("hidden");
    }

    if (isReplay) {
      const nextReplay = game.playingLevel + 1;
      dom.btnNextStage.textContent = `つづけて ステージ ${nextReplay} へ ➔`;
      dom.btnNextStage.dataset.targetLevel = String(nextReplay);
      if (nextReplay < saveData.level) {
        dom.btnClearToLatest.textContent = `最新ステージ ${saveData.level} へ戻る`;
        dom.btnClearToLatest.classList.remove("hidden");
      } else {
        dom.btnClearToLatest.classList.add("hidden");
      }
    } else {
      dom.btnNextStage.textContent = isDaily
        ? `通常ステージ ${saveData.level} へ ➔`
        : `ステージ ${saveData.level} へ ➔`;
      dom.btnNextStage.dataset.targetLevel = String(saveData.level);
      dom.btnClearToLatest.classList.add("hidden");
    }

    dom.modalClear.classList.remove("hidden");
  }

  /* ---------------------------------------------------------
     UI更新（ボタン・バッジ・各モーダル描画）
     --------------------------------------------------------- */
  function updateControls() {
    const busy = !!game.anim || game.stageCleared;
    dom.btnUndo.disabled = busy || game.history.length === 0;
    dom.btnRestart.disabled = busy || (game.moves === 0 && game.extraBottlesAdded === 0);
    dom.btnHint.disabled = busy;
    const left = game.maxExtraBottles - game.extraBottlesAdded;
    dom.btnAddBottle.disabled = busy || left <= 0;
    dom.addBottleLeft.textContent = left > 0 ? `あと${left}回` : "使用済み";
  }

  function updateHeaderAndBadges() {
    dom.dropCount.textContent = String(saveData.drops);
    dom.shopDropCount.textContent = String(saveData.drops);

    const today = Storage.getTodayKey();
    const dailyUndone = !saveData.dailyClearedDates.includes(today);
    dom.dailyDot.classList.toggle("hidden", !dailyUndone);

    const canBuySkin = Config.BOTTLE_SKINS.some(
      s => !saveData.unlockedSkins.includes(s.id) && saveData.drops >= s.cost
    );
    const canBuyTheme = Config.THEMES.some(
      t => !saveData.unlockedThemes.includes(t.id) && saveData.drops >= t.cost
    );
    const canBuyTopper = Config.TOPPERS.some(
      p => !saveData.unlockedToppers.includes(p.id) && saveData.drops >= p.cost
    );
    dom.shopDot.classList.toggle("hidden", !(canBuySkin || canBuyTheme || canBuyTopper));
  }

  // ステージ選択モーダル描画（20ステージ単位ページネーション）
  function renderStagesModal() {
    const maxLevel = saveData.level;
    const totalPages = Math.max(1, Math.ceil(maxLevel / STAGES_PER_PAGE));
    stageModalPage = Math.max(0, Math.min(stageModalPage, totalPages - 1));

    const startLv = stageModalPage * STAGES_PER_PAGE + 1;
    const endLv = startLv + STAGES_PER_PAGE - 1;

    dom.stagesSummary.textContent = `最高到達：ステージ ${maxLevel}（総ステージ数：無限 ∞）`;
    dom.stagePageLabel.textContent = `ステージ ${startLv} 〜 ${endLv}`;
    dom.btnStagePrev.disabled = stageModalPage <= 0;
    dom.btnStageNext.disabled = stageModalPage >= totalPages - 1;

    dom.stagesGrid.innerHTML = "";
    for (let lv = startLv; lv <= endLv; lv++) {
      const btn = document.createElement("button");
      btn.type = "button";
      const isCleared = lv < maxLevel;
      const isLatest = lv === maxLevel;
      const isLocked = lv > maxLevel;
      const isPlaying = game.mode === "normal" && game.playingLevel === lv;

      let cls = "stage-tile";
      if (isCleared) cls += " cleared";
      else if (isLatest) cls += " latest";
      else cls += " locked";
      if (isPlaying) cls += " playing";

      btn.className = cls;
      btn.disabled = isLocked;
      if (!isLocked) {
        btn.dataset.selectLevel = String(lv);
      }

      const subText = isCleared ? "🌸 クリア" : (isLatest ? "いまここ" : "🔒");
      btn.innerHTML = `
        <span class="stage-tile-num">${lv}</span>
        <span class="stage-tile-sub">${subText}</span>
      `;
      dom.stagesGrid.appendChild(btn);
    }
  }

  function renderGardenModal() {
    dom.gardenSummary.textContent = `咲かせたお花：${saveData.unlockedFlowers.length} / ${Config.FLOWERS.length} 種類`;
    dom.gardenGrid.innerHTML = "";
    Config.FLOWERS.forEach(flower => {
      const unlocked = saveData.unlockedFlowers.includes(flower.id);
      const card = document.createElement("div");
      card.className = "flower-card " + (unlocked ? "unlocked" : "locked");
      card.innerHTML = `
        <div class="flower-svg-wrap">${Config.createFlowerSVG(flower, 56, !unlocked)}</div>
        <div class="flower-name">${unlocked ? flower.name : "？？？？"}</div>
        <div class="flower-meaning">${unlocked ? flower.meaning : `通算 ${(flower.id + 1) * Config.STAGES_PER_FLOWER} ステージで開花`}</div>
      `;
      dom.gardenGrid.appendChild(card);
    });
  }

  function buildShopCard(item, owned, equipped, previewHtml, buyAttr, equipAttr) {
    const canBuy = saveData.drops >= item.cost;
    const card = document.createElement("div");
    let cls = "shop-card";
    if (item.tier === "luxury") cls += " tier-luxury";
    if (item.tier === "royal") cls += " tier-royal";
    if (equipped) cls += " selected";
    card.className = cls;

    const badgeHtml = item.badge
      ? `<span class="tier-badge ${item.tier === "royal" ? "royal" : "luxury"}">${item.badge}</span>`
      : "";

    let btnHtml;
    if (equipped) {
      btnHtml = `<button class="shop-action-btn equipped" disabled>使用中</button>`;
    } else if (owned) {
      btnHtml = `<button class="shop-action-btn equip" ${equipAttr}="${item.id}">これを使う</button>`;
    } else {
      const royalBtn = item.tier === "royal" ? " royal-btn" : "";
      btnHtml = `<button class="shop-action-btn buy${royalBtn}" ${buyAttr}="${item.id}" ${canBuy ? "" : "disabled"}>💧 ${item.cost.toLocaleString()} で交換</button>`;
    }

    card.innerHTML = `
      ${badgeHtml}
      <div class="shop-preview">${previewHtml}</div>
      <div class="shop-item-name">${item.name}</div>
      <div class="shop-item-desc">${item.desc || ""}</div>
      ${btnHtml}
    `;
    return card;
  }

  function renderShopModal() {
    dom.shopDropCount.textContent = String(saveData.drops);

    // 1. ボトル（10種）
    dom.panelBottles.innerHTML = "";
    Config.BOTTLE_SKINS.forEach(skin => {
      const owned = saveData.unlockedSkins.includes(skin.id);
      const equipped = saveData.selectedSkin === skin.id;
      const card = buildShopCard(
        skin, owned, equipped,
        Config.createBottlePreviewSVG(skin.id),
        "data-buy-skin", "data-equip-skin"
      );
      dom.panelBottles.appendChild(card);
    });

    // 2. 背景テーマ（10種）
    dom.panelThemes.innerHTML = "";
    Config.THEMES.forEach(theme => {
      const owned = saveData.unlockedThemes.includes(theme.id);
      const equipped = saveData.selectedTheme === theme.id;
      const card = buildShopCard(
        theme, owned, equipped,
        `<div class="theme-swatch" style="background:${theme.swatch}"></div>`,
        "data-buy-theme", "data-equip-theme"
      );
      dom.panelThemes.appendChild(card);
    });

    // 3. せん・演出（6種）
    dom.panelToppers.innerHTML = "";
    Config.TOPPERS.forEach(topper => {
      const owned = saveData.unlockedToppers.includes(topper.id);
      const equipped = saveData.selectedTopper === topper.id;
      const card = buildShopCard(
        topper, owned, equipped,
        Config.createTopperPreviewSVG(topper.id),
        "data-buy-topper", "data-equip-topper"
      );
      dom.panelToppers.appendChild(card);
    });
  }

  function renderDailyModal() {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    const todayNum = now.getDate();
    const todayKey = Storage.getTodayKey();
    const isDone = saveData.dailyClearedDates.includes(todayKey);

    dom.dailyDateLabel.textContent = `${y}年${m + 1}月${todayNum}日`;
    dom.dailyStatusPill.textContent = isDone ? "🌸 クリア済み！" : "未挑戦（ボーナスあり）";
    dom.dailyStatusPill.classList.toggle("done", isDone);
    dom.btnPlayDaily.textContent = isDone ? "もう一度 今日の1問を遊ぶ" : "今日の1問を遊ぶ";

    const firstDay = new Date(y, m, 1).getDay();
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    const monthPrefix = `${y}-${String(m + 1).padStart(2, "0")}-`;
    const monthClearedCount = saveData.dailyClearedDates.filter(d => d.startsWith(monthPrefix)).length;

    dom.dailyCalTitle.textContent = `${m + 1}月のスタンプ（${monthClearedCount}日クリア）`;
    dom.dailyCalGrid.innerHTML = "";

    for (let i = 0; i < firstDay; i++) {
      const empty = document.createElement("div");
      empty.className = "cal-cell empty";
      dom.dailyCalGrid.appendChild(empty);
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const key = monthPrefix + String(d).padStart(2, "0");
      const cleared = saveData.dailyClearedDates.includes(key);
      const cell = document.createElement("div");
      cell.className = "cal-cell" + (d === todayNum ? " today" : "") + (cleared ? " cleared" : "");
      cell.innerHTML = cleared ? `<span>${d}</span><span>🌸</span>` : `<span>${d}</span>`;
      dom.dailyCalGrid.appendChild(cell);
    }
  }

  function syncSettingsUI() {
    dom.toggleSfx.checked = saveData.settings.sfx;
    dom.toggleBgm.checked = saveData.settings.bgm;
    dom.togglePatterns.checked = saveData.settings.patterns;

    dom.speedSelector.querySelectorAll(".seg-btn").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.speed === saveData.settings.speed);
    });
    dom.backupCode.value = Storage.exportCode(saveData);
    dom.backupMsg.textContent = "";
  }

  /* ---------------------------------------------------------
     イベントバインド
     --------------------------------------------------------- */
  function bindEvents() {
    dom.canvas.addEventListener("pointerdown", e => {
      e.preventDefault();
      handleCanvasTap(e.clientX, e.clientY);
    });

    dom.btnUndo.addEventListener("click", undoMove);
    dom.btnRestart.addEventListener("click", restartCurrentStage);
    dom.btnHint.addEventListener("click", requestHint);
    dom.btnAddBottle.addEventListener("click", addExtraBottle);

    dom.btnBackNormal.addEventListener("click", () => {
      Audio.unlock();
      Audio.playSelect(0);
      startNormalStage(saveData.level);
    });

    // ヘッダー左上タップ → ステージ選択モーダルを開く
    dom.stageBadge.addEventListener("click", () => {
      Audio.unlock();
      Audio.playSelect(0);
      stageModalPage = Math.floor((game.playingLevel - 1) / STAGES_PER_PAGE);
      renderStagesModal();
      dom.modalStages.classList.remove("hidden");
    });

    dom.btnStagePrev.addEventListener("click", () => {
      stageModalPage--;
      renderStagesModal();
    });

    dom.btnStageNext.addEventListener("click", () => {
      stageModalPage++;
      renderStagesModal();
    });

    dom.stagesGrid.addEventListener("click", e => {
      const btn = e.target.closest("button[data-select-level]");
      if (!btn) return;
      const lv = parseInt(btn.dataset.selectLevel, 10);
      if (!Number.isInteger(lv) || lv < 1 || lv > saveData.level) return;
      Audio.unlock();
      Audio.playSelect(3);
      dom.modalStages.classList.add("hidden");
      startNormalStage(lv);
    });

    // 右上ヘッダーアイコン
    dom.btnDaily.addEventListener("click", () => {
      Audio.unlock();
      Audio.playSelect(1);
      renderDailyModal();
      dom.modalDaily.classList.remove("hidden");
    });

    dom.btnGarden.addEventListener("click", () => {
      Audio.unlock();
      Audio.playSelect(2);
      renderGardenModal();
      dom.modalGarden.classList.remove("hidden");
    });

    dom.btnShop.addEventListener("click", () => {
      Audio.unlock();
      Audio.playSelect(3);
      renderShopModal();
      dom.modalShop.classList.remove("hidden");
    });

    dom.btnSettings.addEventListener("click", () => {
      Audio.unlock();
      Audio.playSelect(4);
      syncSettingsUI();
      dom.modalSettings.classList.remove("hidden");
    });

    function closeModal(modalEl) {
      if (!modalEl) return;
      modalEl.classList.add("hidden");
      if (game.stageCleared && dom.modalClear.classList.contains("hidden")) {
        startNormalStage(saveData.level);
      }
    }

    document.querySelectorAll("[data-close]").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-close");
        closeModal(document.getElementById(id));
      });
    });

    [dom.modalStages, dom.modalGarden, dom.modalShop, dom.modalDaily, dom.modalSettings].forEach(modal => {
      modal.addEventListener("click", e => {
        if (e.target === modal) closeModal(modal);
      });
    });

    // クリアモーダルボタン
    dom.btnNextStage.addEventListener("click", () => {
      Audio.unlock();
      Audio.playSelect(5);
      dom.modalClear.classList.add("hidden");
      const target = parseInt(dom.btnNextStage.dataset.targetLevel, 10) || saveData.level;
      startNormalStage(target);
    });

    dom.btnClearToLatest.addEventListener("click", () => {
      Audio.unlock();
      Audio.playSelect(3);
      dom.modalClear.classList.add("hidden");
      startNormalStage(saveData.level);
    });

    dom.btnClearToGarden.addEventListener("click", () => {
      Audio.unlock();
      dom.modalClear.classList.add("hidden");
      renderGardenModal();
      dom.modalGarden.classList.remove("hidden");
    });

    // 今日の1問スタート
    dom.btnPlayDaily.addEventListener("click", () => {
      Audio.unlock();
      Audio.playSelect(2);
      dom.modalDaily.classList.add("hidden");
      startDailyStage();
    });

    // きせかえ3タブ切り替え
    dom.modalShop.querySelectorAll(".tab-btn").forEach(tab => {
      tab.addEventListener("click", () => {
        dom.modalShop.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
        tab.classList.add("active");
        const target = tab.dataset.tab;
        dom.panelBottles.classList.toggle("hidden", target !== "bottles");
        dom.panelThemes.classList.toggle("hidden", target !== "themes");
        dom.panelToppers.classList.toggle("hidden", target !== "toppers");
      });
    });

    // きせかえ購入・装備（3カテゴリ対応）
    dom.modalShop.addEventListener("click", e => {
      const btn = e.target.closest("button");
      if (!btn) return;

      if (btn.dataset.buySkin) {
        const skin = Config.BOTTLE_SKINS.find(s => s.id === btn.dataset.buySkin);
        if (skin && saveData.drops >= skin.cost && !saveData.unlockedSkins.includes(skin.id)) {
          saveData.drops -= skin.cost;
          saveData.unlockedSkins.push(skin.id);
          saveData.selectedSkin = skin.id;
          Storage.save(saveData);
          if (skin.tier === "royal") Audio.playFlowerBloom();
          else Audio.playBottleComplete(2);
          renderShopModal();
          updateHeaderAndBadges();
        }
      } else if (btn.dataset.equipSkin) {
        saveData.selectedSkin = btn.dataset.equipSkin;
        Storage.save(saveData);
        Audio.playSelect(3);
        renderShopModal();
      } else if (btn.dataset.buyTheme) {
        const theme = Config.THEMES.find(t => t.id === btn.dataset.buyTheme);
        if (theme && saveData.drops >= theme.cost && !saveData.unlockedThemes.includes(theme.id)) {
          saveData.drops -= theme.cost;
          saveData.unlockedThemes.push(theme.id);
          saveData.selectedTheme = theme.id;
          Storage.save(saveData);
          applyTheme(theme.id);
          if (theme.tier === "royal") Audio.playFlowerBloom();
          else Audio.playBottleComplete(3);
          renderShopModal();
          updateHeaderAndBadges();
        }
      } else if (btn.dataset.equipTheme) {
        saveData.selectedTheme = btn.dataset.equipTheme;
        Storage.save(saveData);
        applyTheme(btn.dataset.equipTheme || "sunlit");
        Audio.playSelect(4);
        renderShopModal();
      } else if (btn.dataset.buyTopper) {
        const topper = Config.TOPPERS.find(p => p.id === btn.dataset.buyTopper);
        if (topper && saveData.drops >= topper.cost && !saveData.unlockedToppers.includes(topper.id)) {
          saveData.drops -= topper.cost;
          saveData.unlockedToppers.push(topper.id);
          saveData.selectedTopper = topper.id;
          Storage.save(saveData);
          if (topper.tier === "royal") Audio.playFlowerBloom();
          else Audio.playBottleComplete(4);
          renderShopModal();
          updateHeaderAndBadges();
        }
      } else if (btn.dataset.equipTopper) {
        saveData.selectedTopper = btn.dataset.equipTopper;
        Storage.save(saveData);
        Audio.playSelect(5);
        renderShopModal();
      }
    });

    // せってい変更
    dom.toggleSfx.addEventListener("change", () => {
      Audio.unlock();
      saveData.settings.sfx = dom.toggleSfx.checked;
      Audio.setSettings(saveData.settings.sfx, saveData.settings.bgm);
      Storage.save(saveData);
      if (saveData.settings.sfx) Audio.playSelect(2);
    });

    dom.toggleBgm.addEventListener("change", () => {
      Audio.unlock();
      saveData.settings.bgm = dom.toggleBgm.checked;
      Audio.setSettings(saveData.settings.sfx, saveData.settings.bgm);
      Storage.save(saveData);
    });

    dom.togglePatterns.addEventListener("change", () => {
      saveData.settings.patterns = dom.togglePatterns.checked;
      Storage.save(saveData);
    });

    dom.speedSelector.addEventListener("click", e => {
      const btn = e.target.closest(".seg-btn");
      if (!btn) return;
      saveData.settings.speed = btn.dataset.speed;
      Storage.save(saveData);
      syncSettingsUI();
      Audio.unlock();
      Audio.playSelect(1);
    });

    dom.btnExportSave.addEventListener("click", () => {
      const code = Storage.exportCode(saveData);
      dom.backupCode.value = code;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).then(() => {
          dom.backupMsg.textContent = "セーブコードをコピーしました！";
        }).catch(() => {
          dom.backupCode.select();
          dom.backupMsg.textContent = "上の文字を長押ししてコピーしてください";
        });
      } else {
        dom.backupCode.select();
        dom.backupMsg.textContent = "上の文字を長押ししてコピーしてください";
      }
    });

    dom.btnImportSave.addEventListener("click", () => {
      const imported = Storage.importCode(dom.backupCode.value);
      if (!imported) {
        dom.backupMsg.textContent = "コードが正しくないようです。もう一度ご確認ください。";
        return;
      }
      saveData = imported;
      Storage.save(saveData);
      applyTheme(saveData.selectedTheme);
      Audio.setSettings(saveData.settings.sfx, saveData.settings.bgm);
      syncSettingsUI();
      startNormalStage(saveData.level);
      updateHeaderAndBadges();
      dom.backupMsg.textContent = `データを復元しました！（ステージ ${saveData.level}）`;
    });
  }

  /* ---------------------------------------------------------
     メインアニメーションループ（60fps）
     --------------------------------------------------------- */
  function loop(now) {
    const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
    lastFrameTime = now;

    if (game.anim) {
      const a = game.anim;
      a.phaseTime += dt;

      if (a.phase === "lift") {
        a.phaseProgress = Math.min(1, a.phaseTime / a.liftDur);
        if (a.phaseProgress >= 1) {
          a.phase = "pour";
          a.phaseTime = 0;
          a.phaseProgress = 0;
          a.pourProgress = 0;
          if (!a.soundPlayed) {
            Audio.playPour(a.pourDur, a.dstBefore.length, a.count);
            a.soundPlayed = true;
          }
        }
      } else if (a.phase === "pour") {
        a.pourProgress = Math.min(1, a.phaseTime / a.pourDur);
        a.phaseProgress = a.pourProgress;
        if (a.pourProgress >= 1) {
          a.phase = "return";
          a.phaseTime = 0;
          a.phaseProgress = 0;
        }
      } else if (a.phase === "return") {
        a.phaseProgress = Math.min(1, a.phaseTime / a.returnDur);
        if (a.phaseProgress >= 1) {
          const finished = game.anim;
          game.anim = null;
          finalizePour(finished);
        }
      }
    }

    renderer.update(dt, {
      bottles: game.bottles,
      selectedIdx: game.selectedIdx,
      skin: saveData.selectedSkin
    });

    renderer.render({
      bottles: game.bottles,
      selectedIdx: game.selectedIdx,
      hint: game.hint,
      anim: game.anim,
      skin: saveData.selectedSkin,
      topper: saveData.selectedTopper,
      theme: saveData.selectedTheme,
      showPatterns: saveData.settings.patterns
    });

    requestAnimationFrame(loop);
  }

  window.addEventListener("DOMContentLoaded", init);
})();
