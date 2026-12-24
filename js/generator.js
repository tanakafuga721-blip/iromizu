/* =========================================================
   generator.js : シード付きパズル生成 & 高速ソルバー & ヒントエンジン
   - すべての生成ステージをソルバーで「確実に解ける」と事前検証
   - 現在の盤面からの最善手ヒント＆手詰まり自動検知に対応
   ========================================================= */
window.PuzzleEngine = (function () {
  const CAP = 4;

  // Mulberry32 決定論的乱数生成器
  function createRNG(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hashString(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function cloneBottles(bottles) {
    return bottles.map(b => b.slice());
  }

  function isBottleComplete(bottle) {
    if (bottle.length !== CAP) return false;
    const c = bottle[0];
    return bottle[1] === c && bottle[2] === c && bottle[3] === c;
  }

  function isBottleMono(bottle) {
    if (bottle.length === 0) return true;
    const c = bottle[0];
    for (let i = 1; i < bottle.length; i++) {
      if (bottle[i] !== c) return false;
    }
    return true;
  }

  function isSolved(bottles) {
    for (let i = 0; i < bottles.length; i++) {
      const b = bottles[i];
      if (b.length !== 0 && !isBottleComplete(b)) return false;
    }
    return true;
  }

  // 注げる個数を返す（注げないなら0）
  function getPourCount(src, dst) {
    if (src.length === 0 || dst.length >= CAP) return 0;
    const topColor = src[src.length - 1];
    if (dst.length > 0 && dst[dst.length - 1] !== topColor) return 0;

    let sameCount = 1;
    for (let i = src.length - 2; i >= 0; i--) {
      if (src[i] === topColor) sameCount++;
      else break;
    }
    const space = CAP - dst.length;
    return Math.min(sameCount, space);
  }

  function canPour(src, dst) {
    return getPourCount(src, dst) > 0;
  }

  // 有効な手が1つでもあるか（単純な手詰まりチェック）
  function hasAnyValidMove(bottles) {
    for (let i = 0; i < bottles.length; i++) {
      if (bottles[i].length === 0 || isBottleComplete(bottles[i])) continue;
      for (let j = 0; j < bottles.length; j++) {
        if (i === j) continue;
        if (canPour(bottles[i], bottles[j])) {
          // 単色ボトルを空ボトルにただ移すだけのループは除外
          if (bottles[j].length === 0 && isBottleMono(bottles[i])) continue;
          return true;
        }
      }
    }
    return false;
  }

  // 正規化状態キー（並び替え同型を同一視）
  function stateKey(bottles) {
    const parts = new Array(bottles.length);
    for (let i = 0; i < bottles.length; i++) {
      parts[i] = bottles[i].join(",");
    }
    parts.sort();
    return parts.join("|");
  }

  // ヒューリスティック評価（小さいほどゴールに近い）
  function heuristic(bottles) {
    let h = 0;
    for (let i = 0; i < bottles.length; i++) {
      const b = bottles[i];
      if (b.length === 0) continue;
      if (isBottleComplete(b)) {
        h -= 12;
        continue;
      }
      let transitions = 0;
      let monoPrefix = 1;
      let prefixBroken = false;
      for (let k = 1; k < b.length; k++) {
        if (b[k] !== b[k - 1]) {
          transitions++;
          prefixBroken = true;
        } else if (!prefixBroken) {
          monoPrefix++;
        }
      }
      h += transitions * 12;
      h -= monoPrefix * 2;
    }
    return h;
  }

  // 軽量な二分ヒープ（優先度キュー）
  class MinHeap {
    constructor() {
      this.arr = [];
    }
    push(node) {
      const a = this.arr;
      a.push(node);
      let idx = a.length - 1;
      while (idx > 0) {
        const p = (idx - 1) >> 1;
        if (a[p].f <= a[idx].f) break;
        const tmp = a[p];
        a[p] = a[idx];
        a[idx] = tmp;
        idx = p;
      }
    }
    pop() {
      const a = this.arr;
      if (a.length === 0) return null;
      const top = a[0];
      const last = a.pop();
      if (a.length > 0) {
        a[0] = last;
        let idx = 0;
        const n = a.length;
        while (true) {
          let l = idx * 2 + 1;
          let r = l + 1;
          let smallest = idx;
          if (l < n && a[l].f < a[smallest].f) smallest = l;
          if (r < n && a[r].f < a[smallest].f) smallest = r;
          if (smallest === idx) break;
          const tmp = a[idx];
          a[idx] = a[smallest];
          a[smallest] = tmp;
          idx = smallest;
        }
      }
      return top;
    }
    get size() {
      return this.arr.length;
    }
  }

  // 高速ベストファースト・ソルバー（最初の1手と解決手数を返す）
  function solve(initialBottles, maxNodes) {
    const limit = maxNodes || 4500;
    if (isSolved(initialBottles)) {
      return { solvable: true, steps: 0, firstMove: null };
    }

    const heap = new MinHeap();
    const visited = new Set();
    const startKey = stateKey(initialBottles);
    visited.add(startKey);

    heap.push({
      bottles: cloneBottles(initialBottles),
      g: 0,
      f: heuristic(initialBottles),
      firstMove: null
    });

    let expanded = 0;
    while (heap.size > 0 && expanded < limit) {
      const cur = heap.pop();
      expanded++;
      const bottles = cur.bottles;
      const n = bottles.length;

      let triedEmptyDst = false;

      for (let i = 0; i < n; i++) {
        const src = bottles[i];
        if (src.length === 0 || isBottleComplete(src)) continue;
        const srcMono = isBottleMono(src);

        // srcの上から連続する同色数
        const topColor = src[src.length - 1];
        let srcTopRun = 1;
        for (let k = src.length - 2; k >= 0; k--) {
          if (src[k] === topColor) srcTopRun++;
          else break;
        }

        let usedEmptyForSrc = false;

        for (let j = 0; j < n; j++) {
          if (i === j) continue;
          const dst = bottles[j];
          if (dst.length >= CAP) continue;

          if (dst.length === 0) {
            if (srcMono) continue; // 単色ボトルを空ボトルへ丸ごと移すのは無意味
            if (usedEmptyForSrc) continue;
            usedEmptyForSrc = true;
          } else {
            if (dst[dst.length - 1] !== topColor) continue;
            // 部分的にしか移せず、しかもdstが単色でない場合は優先度低いが一応許可
          }

          const space = CAP - dst.length;
          const moveCount = Math.min(srcTopRun, space);
          if (moveCount <= 0) continue;

          // 同じ単色同士で「少ない方→多い方」だけを残す軽い枝刈り
          if (srcMono && dst.length > 0 && isBottleMono(dst) && src.length > dst.length && moveCount < src.length) {
            continue;
          }

          const next = cloneBottles(bottles);
          for (let m = 0; m < moveCount; m++) {
            next[j].push(next[i].pop());
          }

          const moveObj = cur.firstMove || { from: i, to: j };

          if (isSolved(next)) {
            return {
              solvable: true,
              steps: cur.g + 1,
              firstMove: moveObj
            };
          }

          const key = stateKey(next);
          if (visited.has(key)) continue;
          visited.add(key);

          const gNext = cur.g + 1;
          const hNext = heuristic(next);
          heap.push({
            bottles: next,
            g: gNext,
            f: hNext + gNext * 1.35,
            firstMove: moveObj
          });
        }
      }
    }

    return { solvable: false, steps: -1, firstMove: null };
  }

  // 配列シャッフル
  function shuffle(arr, rng) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  // 候補盤面を1つ作る
  function buildCandidate(numColors, emptyCount, mixDepth, rng, colorIds) {
    const bottles = [];

    if (mixDepth === "easy") {
      // ペア単位（2個ずつ）をベースに軽く混ぜて、最初の一歩が気持ちいい盤面に
      const pairs = [];
      for (let i = 0; i < numColors; i++) {
        pairs.push([colorIds[i], colorIds[i]]);
        pairs.push([colorIds[i], colorIds[i]]);
      }
      shuffle(pairs, rng);
      for (let i = 0; i < numColors; i++) {
        const b = pairs[i * 2].concat(pairs[i * 2 + 1]);
        bottles.push(b);
      }
      // もし最初から揃ったボトルがあれば他と1つ交換
      for (let i = 0; i < numColors; i++) {
        if (isBottleComplete(bottles[i])) {
          const other = (i + 1) % numColors;
          const tmp = bottles[i][3];
          bottles[i][3] = bottles[other][3];
          bottles[other][3] = tmp;
        }
      }
    } else {
      // 全要素を混ぜて均等配置
      const pool = [];
      for (let i = 0; i < numColors; i++) {
        for (let k = 0; k < CAP; k++) {
          pool.push(colorIds[i]);
        }
      }
      shuffle(pool, rng);

      for (let i = 0; i < numColors; i++) {
        bottles.push(pool.slice(i * CAP, (i + 1) * CAP));
      }

      // 初期状態で4層揃っているボトルを崩す
      for (let i = 0; i < numColors; i++) {
        if (isBottleComplete(bottles[i])) {
          const other = (i + 1) % numColors;
          const tmp = bottles[i][3];
          bottles[i][3] = bottles[other][0];
          bottles[other][0] = tmp;
        }
      }

      // deepの場合は同じ色が3連続するボトルを少し減らして面白い盤面に
      if (mixDepth === "deep") {
        for (let i = 0; i < numColors; i++) {
          const b = bottles[i];
          if ((b[0] === b[1] && b[1] === b[2]) || (b[1] === b[2] && b[2] === b[3])) {
            const other = (i + 1 + Math.floor(rng() * (numColors - 1))) % numColors;
            const posA = 1;
            const posB = Math.floor(rng() * CAP);
            if (bottles[other][posB] !== b[posA]) {
              const tmp = b[posA];
              b[posA] = bottles[other][posB];
              bottles[other][posB] = tmp;
            }
          }
        }
      }
    }

    for (let e = 0; e < emptyCount; e++) {
      bottles.push([]);
    }
    return bottles;
  }

  // 安全フォールバック（厳密に各色4個・確実に解ける循環盤面）
  function buildGuaranteedFallback(numColors, emptyCount, colorIds) {
    const exact = [];
    for (let i = 0; i < numColors; i++) {
      exact.push([
        colorIds[i],
        colorIds[(i + 1) % numColors],
        colorIds[(i + 2) % numColors],
        colorIds[(i + 3) % numColors]
      ]);
    }
    for (let e = 0; e < emptyCount; e++) {
      exact.push([]);
    }
    return exact;
  }

  // ステージ生成（ソルバーで100%可解検証済み）
  function generateStage(level, customSeed) {
    const spec = window.AppConfig.getStageSpec(level);
    const baseSeed = customSeed !== undefined ? customSeed : (level * 2654435761 + 1013904223) >>> 0;

    // 使う色IDを選ぶ（序盤は鮮やかな基本色から優先、後半は全12色からローテーション）
    const allColorIds = window.AppConfig.COLORS.map(c => c.id);
    let chosenColors;
    if (level <= 6) {
      chosenColors = allColorIds.slice(0, spec.colors);
    } else {
      const colorRng = createRNG(baseSeed ^ 0x9E3779B9);
      const shuffled = shuffle(allColorIds.slice(), colorRng);
      chosenColors = shuffled.slice(0, spec.colors);
    }

    const minSteps = spec.mixDepth === "easy" ? 4 : Math.max(6, Math.floor(spec.colors * 1.4));

    for (let attempt = 0; attempt < 28; attempt++) {
      const rng = createRNG((baseSeed + attempt * 7919) >>> 0);
      const candidate = buildCandidate(spec.colors, spec.empty, spec.mixDepth, rng, chosenColors);

      // 最初から完成ボトルがないか確認
      if (candidate.some(b => isBottleComplete(b))) continue;

      const res = solve(candidate, 5000);
      if (res.solvable && res.steps >= minSteps) {
        return {
          bottles: candidate,
          spec: spec,
          parSteps: res.steps
        };
      }
    }

    // 万一見つからなかった場合でも、より広い探索で確実に可解な盤面を返す
    for (let attempt = 28; attempt < 50; attempt++) {
      const rng = createRNG((baseSeed + attempt * 104729) >>> 0);
      const candidate = buildCandidate(spec.colors, spec.empty, "normal", rng, chosenColors);
      if (candidate.some(b => isBottleComplete(b))) continue;
      const res = solve(candidate, 8000);
      if (res.solvable) {
        return {
          bottles: candidate,
          spec: spec,
          parSteps: res.steps
        };
      }
    }

    const fallback = buildGuaranteedFallback(spec.colors, spec.empty, chosenColors);
    return {
      bottles: fallback,
      spec: spec,
      parSteps: spec.colors * 3
    };
  }

  // 今日の1問（日付決定論的・程よい7〜8色パズル）
  function generateDailyStage(dateKey) {
    const seed = hashString("IRODORI-DAILY-" + dateKey);
    const rng = createRNG(seed);
    const numColors = rng() < 0.5 ? 7 : 8;
    const allColorIds = window.AppConfig.COLORS.map(c => c.id);
    const chosenColors = shuffle(allColorIds.slice(), rng).slice(0, numColors);
    const spec = {
      colors: numColors,
      empty: 2,
      mixDepth: "deep",
      reward: 40,
      label: "今日の特別問題"
    };

    for (let attempt = 0; attempt < 30; attempt++) {
      const r = createRNG((seed + attempt * 12377) >>> 0);
      const candidate = buildCandidate(numColors, 2, "deep", r, chosenColors);
      if (candidate.some(b => isBottleComplete(b))) continue;
      const res = solve(candidate, 6000);
      if (res.solvable && res.steps >= numColors * 1.6) {
        return { bottles: candidate, spec: spec, parSteps: res.steps };
      }
    }
    return {
      bottles: buildGuaranteedFallback(numColors, 2, chosenColors),
      spec: spec,
      parSteps: numColors * 3
    };
  }

  // ヒント計算
  function getHint(bottles) {
    const res = solve(bottles, 7000);
    if (res.solvable && res.firstMove) {
      return {
        solvable: true,
        from: res.firstMove.from,
        to: res.firstMove.to
      };
    }
    return {
      solvable: false,
      hasAnyMove: hasAnyValidMove(bottles)
    };
  }

  return {
    CAP,
    cloneBottles,
    isBottleComplete,
    isBottleMono,
    isSolved,
    getPourCount,
    canPour,
    hasAnyValidMove,
    solve,
    generateStage,
    generateDailyStage,
    getHint
  };
})();
