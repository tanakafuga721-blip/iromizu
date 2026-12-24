/* =========================================================
   renderer.js : 高DPI HTML5 Canvas 液体＆ガラス物理風レンダラー
   - 全10種のガラスボトル造形（定番〜クリスタル・王室・黄金の聖杯）
   - 全6種の豪華コルク栓＆完成きらめき演出（王冠・蝶・虹のティアラ等）
   - 傾きに追従する水平液面＆ゆらゆら波打ち＆ツヤ水流
   ========================================================= */
window.BottleRenderer = (function () {
  const CAP = 4;

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.width = 360;
      this.height = 500;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);

      this.layouts = [];
      this.particles = [];
      this.bubbles = [];
      this.rings = [];
      this.corkAnims = {};
      this.shakeAnims = {};
      this.waveEnergy = {};
      this.liftLevels = {};

      this.time = 0;
      this.resize();
    }

    resize() {
      const rect = this.canvas.parentElement.getBoundingClientRect();
      this.width = Math.max(240, rect.width);
      this.height = Math.max(260, rect.height);
      this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    computeLayout(count) {
      const W = this.width;
      const H = this.height;
      const padX = Math.max(16, W * 0.05);
      const topReserve = Math.min(58, H * 0.12);
      const botReserve = Math.min(26, H * 0.05);
      const availW = W - padX * 2;
      const availH = H - topReserve - botReserve;

      let rows;
      if (count <= 5) {
        rows = [count];
      } else {
        const topRow = Math.ceil(count / 2);
        const botRow = count - topRow;
        rows = [topRow, botRow];
      }

      const maxCols = Math.max(...rows);
      const rowCount = rows.length;
      const rowGap = rowCount === 2 ? Math.min(50, Math.max(30, availH * 0.11)) : 0;

      const maxHByHeight = (availH - rowGap * (rowCount - 1)) / rowCount;
      const colGapRatio = 0.38;
      const maxWByWidth = availW / (maxCols + (maxCols - 1) * colGapRatio);

      let bw = Math.min(maxWByWidth, maxHByHeight / 2.95, 72);
      bw = Math.max(36, bw);
      let bh = bw * 2.95;

      if (bh * rowCount + rowGap * (rowCount - 1) > availH) {
        bh = (availH - rowGap * (rowCount - 1)) / rowCount;
        bw = bh / 2.95;
      }

      const colGap = Math.min(28, Math.max(10, (availW - maxCols * bw) / Math.max(1, maxCols - 1)));
      const totalH = bh * rowCount + rowGap * (rowCount - 1);
      const startY = topReserve + (availH - totalH) / 2;

      const layouts = [];
      let idx = 0;
      for (let r = 0; r < rowCount; r++) {
        const cols = rows[r];
        const rowW = cols * bw + (cols - 1) * colGap;
        const startX = (W - rowW) / 2;
        const cy = startY + r * (bh + rowGap) + bh / 2;
        for (let c = 0; c < cols; c++) {
          const cx = startX + c * (bw + colGap) + bw / 2;
          layouts.push({ x: cx, y: cy, w: bw, h: bh, row: r, idx: idx++ });
        }
      }
      this.layouts = layouts;
      return layouts;
    }

    hitTest(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;

      let bestIdx = -1;
      let bestDist = Infinity;

      for (let i = 0; i < this.layouts.length; i++) {
        const L = this.layouts[i];
        const padX = Math.max(10, L.w * 0.22);
        const padY = Math.max(14, L.h * 0.12);
        if (
          x >= L.x - L.w / 2 - padX &&
          x <= L.x + L.w / 2 + padX &&
          y >= L.y - L.h / 2 - padY - 16 &&
          y <= L.y + L.h / 2 + padY
        ) {
          const d = Math.hypot(x - L.x, y - L.y);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = i;
          }
        }
      }
      return bestIdx;
    }

    resetEffects() {
      this.particles = [];
      this.bubbles = [];
      this.rings = [];
      this.corkAnims = {};
      this.shakeAnims = {};
      this.waveEnergy = {};
      this.liftLevels = {};
    }

    triggerShake(idx) {
      this.shakeAnims[idx] = { t: 0, dur: 0.34 };
      this.waveEnergy[idx] = 0.85;
    }

    triggerWave(idx, power) {
      this.waveEnergy[idx] = Math.min(1.0, Math.max(this.waveEnergy[idx] || 0, power || 0.7));
    }

    // 選択中の「せん・演出（topper）」に合わせて完成エフェクトを豪華に分岐！
    triggerBottleComplete(idx, colorObj, topperId) {
      const topId = topperId || "wood";
      this.corkAnims[idx] = { t: 0, dur: 0.46 };
      const L = this.layouts[idx];
      if (!L) return;

      const topY = L.y - L.h * 0.48;

      // 光の輪
      this.rings.push({
        x: L.x,
        y: topY,
        r: L.w * 0.28,
        maxR: L.w * (topId === "rainbow" ? 2.4 : 1.75),
        alpha: 0.95,
        color: topId === "crown" ? "#FFD54F" : (topId === "diamond" ? "#B8ECFF" : (colorObj ? colorObj.light : "#FFE066"))
      });

      if (topId === "rainbow" || topId === "butterfly" || topId === "crown") {
        this.rings.push({
          x: L.x,
          y: topY,
          r: L.w * 0.14,
          maxR: L.w * 1.9,
          alpha: 0.85,
          color: topId === "rainbow" ? "#FF7EB3" : "#FFFFFF"
        });
      }

      let palette;
      let count = 24;
      let kinds = ["petal", "star"];

      if (topId === "rose") {
        palette = ["#E84A5F", "#FF7E8E", "#FFC1D6", "#FFE5EC", "#FFD54F"];
        count = 32;
        kinds = ["petal", "petal", "star"];
      } else if (topId === "diamond") {
        palette = ["#FFFFFF", "#CCF2FF", "#8BE0FF", "#E6F7FF", "#FFD966"];
        count = 34;
        kinds = ["star", "diamond", "star"];
      } else if (topId === "crown") {
        palette = ["#FFD54F", "#FFB300", "#FFF3B0", "#FFFFFF", "#FF6B8B"];
        count = 40;
        kinds = ["star", "star", "confetti"];
      } else if (topId === "butterfly") {
        palette = ["#A78BFA", "#F472B6", "#60A5FA", "#FBBF24", "#34D399", "#FFFFFF"];
        count = 42;
        kinds = ["petal", "star", "diamond"];
      } else if (topId === "rainbow") {
        palette = ["#FF6B8B", "#FFA94D", "#FFD43B", "#51CF66", "#339AF0", "#9775FA", "#FFFFFF"];
        count = 56;
        kinds = ["petal", "star", "confetti", "diamond"];
      } else {
        palette = colorObj
          ? [colorObj.light, colorObj.main, "#FFFFFF", "#FFE066"]
          : ["#FFE066", "#FFFFFF", "#FF9EB0"];
      }

      for (let i = 0; i < count; i++) {
        const ang = -Math.PI / 2 + (Math.random() - 0.5) * (topId === "rainbow" ? 2.7 : 2.2);
        const spd = (topId === "rainbow" ? 105 : 85) + Math.random() * 155;
        this.particles.push({
          x: L.x + (Math.random() - 0.5) * L.w * 0.6,
          y: topY + (Math.random() - 0.5) * 14,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 40,
          size: 4 + Math.random() * (topId === "rainbow" ? 6.5 : 5.5),
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 8,
          life: 0,
          maxLife: 0.8 + Math.random() * (topId === "rainbow" ? 0.85 : 0.55),
          color: palette[i % palette.length],
          kind: kinds[i % kinds.length]
        });
      }
    }

    triggerStageClearCelebration(topperId) {
      const isRainbow = topperId === "rainbow";
      const colors = ["#FF6B8B", "#FFD166", "#5DA9E9", "#63E0A4", "#BE9BFF", "#FFAE6B", "#FFFFFF"];
      const total = isRainbow ? 110 : 68;
      for (let i = 0; i < total; i++) {
        const x = Math.random() * this.width;
        const y = -10 - Math.random() * 120;
        this.particles.push({
          x,
          y,
          vx: (Math.random() - 0.5) * 80,
          vy: 75 + Math.random() * 120,
          size: 5 + Math.random() * 6.5,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 8,
          life: 0,
          maxLife: 1.9 + Math.random() * 1.3,
          color: colors[i % colors.length],
          kind: i % 3 === 0 ? "star" : (i % 2 === 0 ? "petal" : "confetti")
        });
      }
    }

    spawnSplash(x, y, colorObj, bottleIdx) {
      if (Math.random() < 0.55) {
        const ang = -Math.PI / 2 + (Math.random() - 0.5) * 1.4;
        const spd = 25 + Math.random() * 48;
        this.particles.push({
          x: x + (Math.random() - 0.5) * 6,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 2.2 + Math.random() * 2.4,
          rot: 0,
          vrot: 0,
          life: 0,
          maxLife: 0.28 + Math.random() * 0.18,
          color: colorObj ? colorObj.light : "#FFFFFF",
          kind: "drop"
        });
      }
      if (Math.random() < 0.45 && bottleIdx !== undefined) {
        const L = this.layouts[bottleIdx];
        if (L) {
          this.bubbles.push({
            bottleIdx,
            rx: (Math.random() - 0.5) * 0.52,
            ry: 0.05 + Math.random() * 0.18,
            size: 2 + Math.random() * 3,
            speed: 0.45 + Math.random() * 0.4,
            life: 0,
            maxLife: 0.75 + Math.random() * 0.4
          });
        }
      }
    }

    update(dt, state) {
      this.time += dt;

      for (let i = 0; i < state.bottles.length; i++) {
        const target = state.selectedIdx === i ? 1 : 0;
        const cur = this.liftLevels[i] || 0;
        this.liftLevels[i] = cur + (target - cur) * Math.min(1, dt * 14);

        if (this.waveEnergy[i] > 0.005) {
          this.waveEnergy[i] *= Math.pow(0.14, dt);
        } else {
          this.waveEnergy[i] = 0;
        }
      }

      // 至高ボトル（黄金の聖杯）装備時はうっすら金色の星粒が舞う
      if (state.skin === "chalice" && this.layouts.length > 0 && Math.random() < dt * 5) {
        const L = this.layouts[Math.floor(Math.random() * this.layouts.length)];
        if (L) {
          this.particles.push({
            x: L.x + (Math.random() - 0.5) * L.w * 0.9,
            y: L.y + (Math.random() - 0.5) * L.h * 0.6,
            vx: (Math.random() - 0.5) * 14,
            vy: -18 - Math.random() * 20,
            size: 2.5 + Math.random() * 2.5,
            rot: 0,
            vrot: 3,
            life: 0,
            maxLife: 0.9 + Math.random() * 0.5,
            color: Math.random() < 0.6 ? "#FFE082" : "#FFFFFF",
            kind: "star"
          });
        }
      }

      for (const key in this.corkAnims) {
        const ca = this.corkAnims[key];
        ca.t = Math.min(ca.dur, ca.t + dt);
      }

      for (const key in this.shakeAnims) {
        const sa = this.shakeAnims[key];
        sa.t += dt;
        if (sa.t >= sa.dur) delete this.shakeAnims[key];
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          this.particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.vy < 0 && p.kind === "star" && Math.abs(p.vx) < 16) {
          // 聖杯の浮遊星はそのまま上へ漂う
        } else {
          p.vy += (p.kind === "confetti" ? 35 : 220) * dt;
        }
        p.rot += p.vrot * dt;
        if (p.kind === "petal" || p.kind === "confetti") {
          p.x += Math.sin(this.time * 5 + i) * 18 * dt;
        }
      }

      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i];
        r.r += (r.maxR - r.r) * Math.min(1, dt * 6.5);
        r.alpha -= dt * 1.35;
        if (r.alpha <= 0) this.rings.splice(i, 1);
      }

      for (let i = this.bubbles.length - 1; i >= 0; i--) {
        const b = this.bubbles[i];
        b.life += dt;
        b.ry += b.speed * dt;
        if (b.life >= b.maxLife) {
          this.bubbles.splice(i, 1);
        }
      }
    }

    // 全10種のボトル内側パスを定義（中心(0,0), 幅w, 高さh）
    traceBottlePath(ctx, skin, w, h) {
      const hw = w / 2;
      const hh = h / 2;
      const topY = -hh;
      const botY = hh;

      ctx.beginPath();
      if (skin === "apothecary") {
        const neckW = hw * 0.62;
        const neckH = h * 0.14;
        const shoulderH = h * 0.23;
        const r = hw * 0.42;
        ctx.moveTo(-neckW, topY);
        ctx.lineTo(-neckW, topY + neckH);
        ctx.quadraticCurveTo(-neckW, topY + shoulderH, -hw, topY + shoulderH + 4);
        ctx.lineTo(-hw, botY - r);
        ctx.quadraticCurveTo(-hw, botY, -hw + r, botY);
        ctx.lineTo(hw - r, botY);
        ctx.quadraticCurveTo(hw, botY, hw, botY - r);
        ctx.lineTo(hw, topY + shoulderH + 4);
        ctx.quadraticCurveTo(neckW, topY + shoulderH, neckW, topY + neckH);
        ctx.lineTo(neckW, topY);
      } else if (skin === "perfume") {
        const neckW = hw * 0.56;
        const neckY = topY + h * 0.13;
        ctx.moveTo(-neckW, topY);
        ctx.lineTo(-neckW, neckY);
        ctx.bezierCurveTo(-hw * 1.18, neckY + h * 0.08, -hw * 1.12, botY - h * 0.12, -hw * 0.62, botY);
        ctx.quadraticCurveTo(0, botY + 3, hw * 0.62, botY);
        ctx.bezierCurveTo(hw * 1.12, botY - h * 0.12, hw * 1.18, neckY + h * 0.08, neckW, neckY);
        ctx.lineTo(neckW, topY);
      } else if (skin === "flask") {
        const neckW = hw * 0.52;
        const neckY = topY + h * 0.24;
        ctx.moveTo(-neckW, topY);
        ctx.lineTo(-neckW, neckY);
        ctx.bezierCurveTo(-neckW, neckY + h * 0.08, -hw * 1.24, botY - h * 0.26, -hw * 1.05, botY - h * 0.08);
        ctx.quadraticCurveTo(-hw * 0.9, botY, -hw * 0.45, botY);
        ctx.lineTo(hw * 0.45, botY);
        ctx.quadraticCurveTo(hw * 0.9, botY, hw * 1.05, botY - h * 0.08);
        ctx.bezierCurveTo(hw * 1.24, botY - h * 0.26, neckW, neckY + h * 0.08, neckW, neckY);
        ctx.lineTo(neckW, topY);
      } else if (skin === "vase") {
        const mouthW = hw * 0.78;
        const waistW = hw * 0.56;
        const waistY = topY + h * 0.20;
        ctx.moveTo(-mouthW, topY);
        ctx.quadraticCurveTo(-waistW, topY + h * 0.10, -waistW, waistY);
        ctx.bezierCurveTo(-hw * 1.12, topY + h * 0.44, -hw * 1.04, botY - h * 0.16, -hw * 0.74, botY);
        ctx.lineTo(hw * 0.74, botY);
        ctx.bezierCurveTo(hw * 1.04, botY - h * 0.16, hw * 1.12, topY + h * 0.44, waistW, waistY);
        ctx.quadraticCurveTo(waistW, topY + h * 0.10, mouthW, topY);
      } else if (skin === "crystal") {
        // クリスタルカット瓶（宝石多面体）
        const neckW = hw * 0.60;
        const y1 = topY + h * 0.14;
        const y2 = topY + h * 0.28;
        const y3 = botY - h * 0.16;
        ctx.moveTo(-neckW, topY);
        ctx.lineTo(-neckW, y1);
        ctx.lineTo(-hw * 1.08, y2);
        ctx.lineTo(-hw * 1.08, y3);
        ctx.lineTo(-hw * 0.62, botY);
        ctx.lineTo(hw * 0.62, botY);
        ctx.lineTo(hw * 1.08, y3);
        ctx.lineTo(hw * 1.08, y2);
        ctx.lineTo(neckW, y1);
        ctx.lineTo(neckW, topY);
      } else if (skin === "star") {
        // 星型の魔法びん（柔らかな曲線スター）
        const neckW = hw * 0.52;
        const neckY = topY + h * 0.16;
        ctx.moveTo(-neckW, topY);
        ctx.lineTo(-neckW, neckY);
        ctx.quadraticCurveTo(-hw * 1.28, topY + h * 0.26, -hw * 1.18, topY + h * 0.42);
        ctx.quadraticCurveTo(-hw * 0.78, topY + h * 0.56, -hw * 1.08, botY - h * 0.12);
        ctx.quadraticCurveTo(-hw * 0.92, botY + 2, -hw * 0.36, botY - h * 0.04);
        ctx.quadraticCurveTo(0, botY + 2, hw * 0.36, botY - h * 0.04);
        ctx.quadraticCurveTo(hw * 0.92, botY + 2, hw * 1.08, botY - h * 0.12);
        ctx.quadraticCurveTo(hw * 0.78, topY + h * 0.56, hw * 1.18, topY + h * 0.42);
        ctx.quadraticCurveTo(hw * 1.28, topY + h * 0.26, neckW, neckY);
        ctx.lineTo(neckW, topY);
      } else if (skin === "decanter") {
        // 王室のデキャンタ
        const neckW = hw * 0.48;
        const neckY = topY + h * 0.26;
        ctx.moveTo(-neckW, topY);
        ctx.lineTo(-neckW, neckY);
        ctx.bezierCurveTo(-hw * 1.24, neckY + h * 0.08, -hw * 1.20, botY - h * 0.14, -hw * 0.68, botY);
        ctx.lineTo(hw * 0.68, botY);
        ctx.bezierCurveTo(hw * 1.20, botY - h * 0.14, hw * 1.24, neckY + h * 0.08, neckW, neckY);
        ctx.lineTo(neckW, topY);
      } else if (skin === "tiara") {
        // ティアラ香水瓶（くびれのある優雅シルエット）
        const neckW = hw * 0.54;
        const neckY = topY + h * 0.15;
        ctx.moveTo(-neckW, topY);
        ctx.lineTo(-neckW, neckY);
        ctx.bezierCurveTo(-hw * 1.22, neckY + h * 0.10, -hw * 0.92, topY + h * 0.56, -hw * 1.12, botY - h * 0.16);
        ctx.quadraticCurveTo(-hw * 1.02, botY, -hw * 0.52, botY);
        ctx.lineTo(hw * 0.52, botY);
        ctx.quadraticCurveTo(hw * 1.02, botY, hw * 1.12, botY - h * 0.16);
        ctx.bezierCurveTo(hw * 0.92, topY + h * 0.56, hw * 1.22, neckY + h * 0.10, neckW, neckY);
        ctx.lineTo(neckW, topY);
      } else if (skin === "chalice") {
        // 黄金の聖杯ボトル（優雅なゴブレット曲線）
        const mouthW = hw * 0.92;
        ctx.moveTo(-mouthW, topY);
        ctx.bezierCurveTo(-hw * 1.14, topY + h * 0.36, -hw * 1.02, botY - h * 0.20, -hw * 0.42, botY - h * 0.08);
        ctx.lineTo(-hw * 0.72, botY);
        ctx.lineTo(hw * 0.72, botY);
        ctx.lineTo(hw * 0.42, botY - h * 0.08);
        ctx.bezierCurveTo(hw * 1.02, botY - h * 0.20, hw * 1.14, topY + h * 0.36, mouthW, topY);
      } else {
        // classic ガラス試験管
        const r = hw;
        ctx.moveTo(-hw, topY);
        ctx.lineTo(-hw, botY - r);
        ctx.arc(0, botY - r, r, Math.PI, 0, true);
        ctx.lineTo(hw, topY);
      }
      ctx.closePath();
    }

    getMouthHalfWidth(skin, w) {
      const hw = w / 2;
      if (skin === "apothecary") return hw * 0.62;
      if (skin === "perfume") return hw * 0.56;
      if (skin === "flask") return hw * 0.52;
      if (skin === "vase") return hw * 0.78;
      if (skin === "crystal") return hw * 0.60;
      if (skin === "star") return hw * 0.52;
      if (skin === "decanter") return hw * 0.48;
      if (skin === "tiara") return hw * 0.54;
      if (skin === "chalice") return hw * 0.92;
      return hw;
    }

    isGoldSkin(skin) {
      return skin === "decanter" || skin === "tiara" || skin === "chalice";
    }

    // 豪華ボトルの固有装飾（ファセット・金帯・宝石ブローチ・聖杯の虹オーラ）
    drawBottleLuxuryDetails(ctx, skin, w, h) {
      const hw = w / 2;
      const hh = h / 2;

      if (skin === "crystal") {
        // 多面体クリスタルカット線
        ctx.save();
        this.traceBottlePath(ctx, skin, w, h);
        ctx.clip();
        ctx.strokeStyle = "rgba(255, 255, 255, 0.48)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-hw * 0.42, -hh + h * 0.14);
        ctx.lineTo(-hw * 0.48, hh);
        ctx.moveTo(hw * 0.42, -hh + h * 0.14);
        ctx.lineTo(hw * 0.48, hh);
        ctx.moveTo(-hw * 1.05, -hh + h * 0.28);
        ctx.lineTo(hw * 1.05, -hh + h * 0.28);
        ctx.stroke();
        ctx.restore();
      } else if (skin === "decanter") {
        // 首元の豪華ゴールドリング帯
        ctx.save();
        const bandY = -hh + h * 0.21;
        const g = ctx.createLinearGradient(-hw * 0.6, 0, hw * 0.6, 0);
        g.addColorStop(0, "#C98D1E");
        g.addColorStop(0.5, "#FFF0A8");
        g.addColorStop(1, "#B87A14");
        ctx.fillStyle = g;
        ctx.beginPath();
        this.roundRectPath(ctx, -hw * 0.54, bandY, hw * 1.08, Math.max(5, h * 0.042), 3);
        ctx.fill();
        ctx.restore();
      } else if (skin === "tiara") {
        // 胸元の宝石ブローチ装飾
        ctx.save();
        const cy = -hh + h * 0.27;
        const r = Math.max(4.5, w * 0.12);
        ctx.fillStyle = "#FFD54F";
        ctx.strokeStyle = "#B87A14";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, cy - r * 1.25);
        ctx.lineTo(r * 0.9, cy);
        ctx.lineTo(0, cy + r * 1.25);
        ctx.lineTo(-r * 0.9, cy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 中央のルビー風輝き
        ctx.beginPath();
        ctx.arc(0, cy, r * 0.36, 0, Math.PI * 2);
        ctx.fillStyle = "#FFFFFF";
        ctx.fill();
        ctx.restore();
      } else if (skin === "chalice") {
        // 聖杯の底ゴールド台座ライン＆中央クレスト
        ctx.save();
        const g = ctx.createLinearGradient(-hw, 0, hw, 0);
        g.addColorStop(0, "#C48A18");
        g.addColorStop(0.5, "#FFF4B8");
        g.addColorStop(1, "#B87914");
        ctx.fillStyle = g;
        ctx.beginPath();
        this.roundRectPath(ctx, -hw * 0.76, hh - 4.5, hw * 1.52, 5.5, 2.5);
        ctx.fill();

        // 聖杯正面の小さな星宝石
        const sy = -hh + h * 0.16;
        ctx.fillStyle = "#FFE082";
        this.drawStar(ctx, 0, sy, 4, w * 0.13, w * 0.05);
        ctx.fill();
        ctx.restore();
      }
    }

    // 完成時の6種の「せん・豪華キャップ」描画
    drawTopper(ctx, topperId, mouthHW, h, corkProgress) {
      const p = corkProgress !== undefined ? corkProgress : 1;
      const bounce = p < 1 ? this.easeOutBack(p) : 1;
      const dropOffset = (1 - bounce) * -42;
      const baseTopY = -h / 2 + dropOffset;

      ctx.save();
      if (topperId === "rose") {
        // バラのガラス栓
        const stemW = mouthHW * 1.15;
        const stemH = Math.max(8, h * 0.06);
        ctx.fillStyle = "rgba(255, 215, 230, 0.92)";
        ctx.strokeStyle = "#C95E82";
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        this.roundRectPath(ctx, -stemW / 2, baseTopY - stemH * 0.55, stemW, stemH, 3);
        ctx.fill();
        ctx.stroke();

        const r = Math.max(9, mouthHW * 0.78);
        const cy = baseTopY - stemH * 0.55 - r * 0.75;
        ctx.beginPath();
        ctx.arc(0, cy, r, 0, Math.PI * 2);
        const rg = ctx.createRadialGradient(-r * 0.3, cy - r * 0.3, 1, 0, cy, r);
        rg.addColorStop(0, "#FF9EB5");
        rg.addColorStop(0.65, "#E84A5F");
        rg.addColorStop(1, "#B92B3E");
        ctx.fillStyle = rg;
        ctx.fill();
        ctx.strokeStyle = "#9A1F31";
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // バラのうずまき光沢
        ctx.beginPath();
        ctx.arc(0, cy, r * 0.5, 0.2, Math.PI * 1.6);
        ctx.strokeStyle = "rgba(255, 230, 238, 0.85)";
        ctx.lineWidth = 1.6;
        ctx.stroke();
      } else if (topperId === "diamond") {
        // クリスタルダイヤ栓
        const baseW = mouthHW * 1.15;
        const baseH = Math.max(7, h * 0.055);
        ctx.fillStyle = "rgba(220, 245, 255, 0.92)";
        ctx.strokeStyle = "#4FA8D5";
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        this.roundRectPath(ctx, -baseW / 2, baseTopY - baseH * 0.5, baseW, baseH, 3);
        ctx.fill();
        ctx.stroke();

        const dw = Math.max(10, mouthHW * 0.95);
        const dh = dw * 1.15;
        const cy = baseTopY - baseH * 0.5 - dh * 0.55;
        ctx.beginPath();
        ctx.moveTo(0, cy - dh * 0.65);
        ctx.lineTo(dw, cy);
        ctx.lineTo(0, cy + dh * 0.55);
        ctx.lineTo(-dw, cy);
        ctx.closePath();
        const dg = ctx.createLinearGradient(-dw, cy - dh * 0.5, dw, cy + dh * 0.5);
        dg.addColorStop(0, "#FFFFFF");
        dg.addColorStop(0.45, "#B8ECFF");
        dg.addColorStop(1, "#5CC6F2");
        ctx.fillStyle = dg;
        ctx.fill();
        ctx.strokeStyle = "#368BB8";
        ctx.lineWidth = 1.3;
        ctx.stroke();

        // 内部カット反射
        ctx.beginPath();
        ctx.moveTo(0, cy - dh * 0.65);
        ctx.lineTo(dw * 0.42, cy);
        ctx.lineTo(0, cy + dh * 0.55);
        ctx.lineTo(-dw * 0.42, cy);
        ctx.closePath();
        ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
        ctx.fill();
      } else if (topperId === "crown") {
        // 黄金の王冠キャップ
        const cw = Math.max(18, mouthHW * 1.8);
        const ch = Math.max(14, h * 0.115);
        const bot = baseTopY + 1;
        const top = bot - ch;

        const cg = ctx.createLinearGradient(-cw / 2, top, cw / 2, bot);
        cg.addColorStop(0, "#FFF2A6");
        cg.addColorStop(0.45, "#FFD54F");
        cg.addColorStop(1, "#D4921A");

        ctx.beginPath();
        ctx.moveTo(-cw * 0.44, bot);
        ctx.lineTo(-cw * 0.52, top + ch * 0.25);
        ctx.lineTo(-cw * 0.22, top + ch * 0.55);
        ctx.lineTo(0, top);
        ctx.lineTo(cw * 0.22, top + ch * 0.55);
        ctx.lineTo(cw * 0.52, top + ch * 0.25);
        ctx.lineTo(cw * 0.44, bot);
        ctx.closePath();
        ctx.fillStyle = cg;
        ctx.fill();
        ctx.strokeStyle = "#A36B0D";
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // 中央の赤い宝石
        ctx.beginPath();
        ctx.arc(0, bot - ch * 0.28, Math.max(2.4, cw * 0.095), 0, Math.PI * 2);
        ctx.fillStyle = "#E84A5F";
        ctx.fill();
      } else if (topperId === "butterfly") {
        // 優雅な蝶々のブローチ栓（羽がほんのり揺れる！）
        const flap = 0.88 + 0.12 * Math.sin(this.time * 5.2);
        const cy = baseTopY - Math.max(10, h * 0.08);
        const r = Math.max(8, mouthHW * 0.68);

        // 左上・右上羽
        ctx.save();
        ctx.translate(0, cy);
        ctx.scale(flap, 1);

        ctx.beginPath();
        ctx.ellipse(-r * 0.85, -r * 0.35, r * 0.88, r * 0.58, -0.42, 0, Math.PI * 2);
        ctx.fillStyle = "#A78BFA";
        ctx.fill();
        ctx.strokeStyle = "#FFD54F";
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.beginPath();
        ctx.ellipse(r * 0.85, -r * 0.35, r * 0.88, r * 0.58, 0.42, 0, Math.PI * 2);
        ctx.fillStyle = "#F472B6";
        ctx.fill();
        ctx.stroke();

        // 左下・右下羽
        ctx.beginPath();
        ctx.ellipse(-r * 0.65, r * 0.45, r * 0.62, r * 0.42, 0.35, 0, Math.PI * 2);
        ctx.fillStyle = "#60A5FA";
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.ellipse(r * 0.65, r * 0.45, r * 0.62, r * 0.42, -0.35, 0, Math.PI * 2);
        ctx.fillStyle = "#FBBF24";
        ctx.fill();
        ctx.stroke();

        // 胴体
        ctx.fillStyle = "#5B21B6";
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.18, r * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (topperId === "rainbow") {
        // 究極の「虹のティアラ」栓（背後に虹アーク＋宝石ティアラ）
        const cw = Math.max(20, mouthHW * 1.95);
        const ch = Math.max(16, h * 0.13);
        const bot = baseTopY + 1;
        const top = bot - ch;

        // 背後の小さな虹アーク
        const arcR = cw * 0.68;
        const rainbowCols = ["#FF6B8B", "#FFD43B", "#51CF66", "#5DA9E9"];
        rainbowCols.forEach((col, k) => {
          ctx.beginPath();
          ctx.arc(0, bot - 2, arcR - k * 2.4, Math.PI, 0, false);
          ctx.strokeStyle = col;
          ctx.globalAlpha = 0.75;
          ctx.lineWidth = 2.2;
          ctx.stroke();
        });
        ctx.globalAlpha = 1;

        // 宝石ティアラ本体
        const tg = ctx.createLinearGradient(-cw / 2, top, cw / 2, bot);
        tg.addColorStop(0, "#FFF9D6");
        tg.addColorStop(0.5, "#FFE082");
        tg.addColorStop(1, "#E5A524");
        ctx.beginPath();
        ctx.moveTo(-cw * 0.45, bot);
        ctx.lineTo(-cw * 0.48, top + ch * 0.42);
        ctx.lineTo(-cw * 0.24, top + ch * 0.62);
        ctx.lineTo(0, top + ch * 0.08);
        ctx.lineTo(cw * 0.24, top + ch * 0.62);
        ctx.lineTo(cw * 0.48, top + ch * 0.42);
        ctx.lineTo(cw * 0.45, bot);
        ctx.closePath();
        ctx.fillStyle = tg;
        ctx.fill();
        ctx.strokeStyle = "#B87A14";
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // 頂上の輝くダイヤ宝石
        const gemR = Math.max(3.2, cw * 0.13);
        ctx.beginPath();
        ctx.arc(0, top + ch * 0.05, gemR, 0, Math.PI * 2);
        ctx.fillStyle = "#C084FC";
        ctx.fill();
        ctx.strokeStyle = "#FFFFFF";
        ctx.lineWidth = 1.2;
        ctx.stroke();
      } else {
        // 定番：木のコルク
        const corkTopW = mouthHW * 1.65;
        const corkBotW = mouthHW * 1.38;
        const corkH = Math.max(12, h * 0.095);
        const cyTop = baseTopY - corkH * 0.78;

        ctx.beginPath();
        ctx.moveTo(-corkTopW / 2, cyTop);
        ctx.lineTo(corkTopW / 2, cyTop);
        ctx.lineTo(corkBotW / 2, cyTop + corkH);
        ctx.lineTo(-corkBotW / 2, cyTop + corkH);
        ctx.closePath();

        const cGrad = ctx.createLinearGradient(-corkTopW / 2, 0, corkTopW / 2, 0);
        cGrad.addColorStop(0, "#E0B382");
        cGrad.addColorStop(0.45, "#C7925B");
        cGrad.addColorStop(1, "#9E6D3B");
        ctx.fillStyle = cGrad;
        ctx.fill();
        ctx.strokeStyle = "#7D5229";
        ctx.lineWidth = 1.4;
        ctx.stroke();

        ctx.fillStyle = "rgba(92, 56, 24, 0.28)";
        ctx.fillRect(-corkBotW * 0.25, cyTop + corkH * 0.3, 2.5, 2);
        ctx.fillRect(corkBotW * 0.12, cyTop + corkH * 0.55, 2, 2);
        ctx.fillRect(-corkBotW * 0.04, cyTop + corkH * 0.2, 2, 1.8);
      }
      ctx.restore();
    }

    drawBottle(ctx, opts) {
      const {
        x, y, w, h, angle,
        layers,
        skin,
        topper,
        isSelected,
        isComplete,
        corkProgress,
        isHintFrom,
        isHintTo,
        wavePower,
        showPatterns,
        bottleIdx,
        isDarkTheme
      } = opts;

      const goldSkin = this.isGoldSkin(skin);

      ctx.save();
      ctx.translate(x, y);

      // 選択時・ヒント時・至高聖杯のオーラ
      if (isSelected || isHintFrom || isHintTo) {
        const pulse = 0.55 + 0.45 * Math.sin(this.time * 6);
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(0, h * 0.54, w * 0.58, w * 0.16, 0, 0, Math.PI * 2);
        if (isHintFrom || isHintTo) {
          ctx.fillStyle = `rgba(245, 185, 50, ${0.32 + pulse * 0.25})`;
        } else {
          ctx.fillStyle = `rgba(255, 255, 255, ${0.35 + pulse * 0.2})`;
        }
        ctx.fill();
        ctx.restore();
      } else {
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(0, h * 0.55, w * 0.46, w * 0.11, 0, 0, Math.PI * 2);
        ctx.fillStyle = isDarkTheme ? "rgba(0, 0, 0, 0.34)" : "rgba(75, 52, 34, 0.14)";
        ctx.fill();
        ctx.restore();
      }

      // 至高ボトル（黄金の聖杯）のやわらかい背面ゴールド光彩
      if (skin === "chalice") {
        ctx.save();
        const glow = ctx.createRadialGradient(0, 0, w * 0.1, 0, 0, h * 0.58);
        glow.addColorStop(0, "rgba(255, 224, 130, 0.22)");
        glow.addColorStop(1, "rgba(255, 224, 130, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.ellipse(0, 0, w * 0.9, h * 0.58, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.rotate(angle);

      // 1. ガラス背面ベース
      this.traceBottlePath(ctx, skin, w, h);
      const backGrad = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
      if (isDarkTheme) {
        backGrad.addColorStop(0, "rgba(255, 255, 255, 0.22)");
        backGrad.addColorStop(0.5, "rgba(255, 255, 255, 0.08)");
        backGrad.addColorStop(1, "rgba(255, 255, 255, 0.17)");
      } else {
        backGrad.addColorStop(0, "rgba(255, 255, 255, 0.65)");
        backGrad.addColorStop(0.5, "rgba(255, 255, 255, 0.28)");
        backGrad.addColorStop(1, "rgba(255, 255, 255, 0.50)");
      }
      ctx.fillStyle = backGrad;
      ctx.fill();

      // 2. 内部の液体
      const totalUnits = layers.reduce((acc, l) => acc + l.amount, 0);
      if (totalUnits > 0.001) {
        ctx.save();
        this.traceBottlePath(ctx, skin, w - 4, h - 4);
        ctx.clip();

        const usableH = h * 0.80;
        const unitH = usableH / CAP;
        const liquidBottomY = h / 2 - (skin === "chalice" ? 6 : 2);

        const liquidMidY = liquidBottomY - (totalUnits * unitH) * 0.5;
        ctx.translate(0, liquidMidY);
        ctx.rotate(-angle);

        const spanW = Math.max(w, h) * 1.9;
        let curBottom = (totalUnits * unitH) * 0.5;
        const extraBottom = Math.abs(angle) > 0.05 ? h * 0.35 : 8;

        for (let idx = 0; idx < layers.length; idx++) {
          const seg = layers[idx];
          if (seg.amount <= 0.001) continue;
          const colorObj = window.AppConfig.COLORS[seg.colorId] || window.AppConfig.COLORS[0];
          const segH = seg.amount * unitH;
          const segTop = curBottom - segH;
          const isTopLayer = idx === layers.length - 1;

          const g = ctx.createLinearGradient(-w * 0.5, segTop, w * 0.5, curBottom);
          g.addColorStop(0, colorObj.light);
          g.addColorStop(0.28, colorObj.main);
          g.addColorStop(0.82, colorObj.main);
          g.addColorStop(1, colorObj.dark);

          ctx.fillStyle = g;
          ctx.beginPath();
          const drawBot = idx === 0 ? curBottom + extraBottom : curBottom + 1.2;

          if (isTopLayer) {
            const amp = (1.1 + (wavePower || 0) * 4.2 + (Math.abs(angle) > 0.05 ? 1.5 : 0));
            const freq = 0.085;
            const phase = this.time * 7.5 + bottleIdx * 1.7;
            ctx.moveTo(-spanW, drawBot);
            ctx.lineTo(-spanW, segTop);
            const steps = 18;
            for (let s = 0; s <= steps; s++) {
              const px = -w * 0.9 + (w * 1.8) * (s / steps);
              const py = segTop + Math.sin(px * freq + phase) * amp;
              ctx.lineTo(px, py);
            }
            ctx.lineTo(spanW, segTop);
            ctx.lineTo(spanW, drawBot);
          } else {
            ctx.rect(-spanW, segTop, spanW * 2, drawBot - segTop);
          }
          ctx.closePath();
          ctx.fill();

          if (idx > 0) {
            ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
            ctx.fillRect(-spanW, curBottom - 1, spanW * 2, 1.5);
          }

          if (isTopLayer) {
            ctx.save();
            ctx.beginPath();
            ctx.ellipse(0, segTop + 1, w * 0.44, Math.max(3, w * 0.085), 0, 0, Math.PI * 2);
            ctx.fillStyle = colorObj.light;
            ctx.globalAlpha = 0.65;
            ctx.fill();

            ctx.beginPath();
            ctx.ellipse(-w * 0.10, segTop + 0.5, w * 0.22, Math.max(1.8, w * 0.042), 0, 0, Math.PI * 2);
            ctx.fillStyle = "rgba(255, 255, 255, 0.62)";
            ctx.globalAlpha = 1;
            ctx.fill();
            ctx.restore();
          }

          if (showPatterns && seg.amount >= 0.55 && Math.abs(angle) < 0.25) {
            ctx.save();
            ctx.fillStyle = "rgba(255, 255, 255, 0.86)";
            ctx.shadowColor = "rgba(0, 0, 0, 0.25)";
            ctx.shadowBlur = 2;
            ctx.font = `700 ${Math.round(Math.min(w * 0.32, unitH * 0.55))}px sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(colorObj.symbol, 0, segTop + segH * 0.52);
            ctx.restore();
          }

          curBottom = segTop;
        }

        for (let b = 0; b < this.bubbles.length; b++) {
          const bub = this.bubbles[b];
          if (bub.bottleIdx !== bottleIdx) continue;
          const by = (totalUnits * unitH) * 0.5 - bub.ry * usableH;
          const topBound = -(totalUnits * unitH) * 0.5 + 4;
          if (by < topBound) continue;
          const bx = bub.rx * w;
          const alpha = 1 - bub.life / bub.maxLife;
          ctx.beginPath();
          ctx.arc(bx, by, bub.size, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.58})`;
          ctx.fill();
        }

        ctx.restore();
      }

      // 3. ガラスの光沢・反射・豪華装飾
      ctx.save();
      this.traceBottlePath(ctx, skin, w, h);
      ctx.clip();

      const shineW = Math.max(4, w * 0.14);
      const shineX = -w * 0.34;
      const shineGrad = ctx.createLinearGradient(shineX, 0, shineX + shineW, 0);
      shineGrad.addColorStop(0, "rgba(255, 255, 255, 0.0)");
      shineGrad.addColorStop(0.45, "rgba(255, 255, 255, 0.54)");
      shineGrad.addColorStop(1, "rgba(255, 255, 255, 0.0)");
      ctx.fillStyle = shineGrad;
      ctx.fillRect(shineX, -h * 0.44, shineW, h * 0.84);

      ctx.fillStyle = "rgba(255, 255, 255, 0.24)";
      ctx.fillRect(w * 0.29, -h * 0.38, Math.max(2, w * 0.05), h * 0.72);

      ctx.beginPath();
      ctx.ellipse(0, h * 0.47, w * 0.38, w * 0.08, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
      ctx.fill();
      ctx.restore();

      // ガラス外枠ライン（ゴールド系スキンは上品な金縁！）
      this.traceBottlePath(ctx, skin, w, h);
      if (isHintFrom || isHintTo) {
        ctx.strokeStyle = "#F5B82E";
        ctx.lineWidth = 3.2;
      } else if (isSelected) {
        ctx.strokeStyle = isDarkTheme ? "#FFFFFF" : "#E47A5B";
        ctx.lineWidth = 2.9;
      } else if (goldSkin) {
        ctx.strokeStyle = "#DCA126";
        ctx.lineWidth = 2.4;
      } else if (skin === "crystal") {
        ctx.strokeStyle = isDarkTheme ? "rgba(184, 236, 255, 0.85)" : "rgba(79, 168, 213, 0.65)";
        ctx.lineWidth = 2.2;
      } else {
        ctx.strokeStyle = isDarkTheme ? "rgba(220, 232, 255, 0.65)" : "rgba(115, 96, 82, 0.42)";
        ctx.lineWidth = 2.1;
      }
      ctx.stroke();

      // 豪華装飾（ファセット・金帯・宝石等）
      this.drawBottleLuxuryDetails(ctx, skin, w, h);

      // 口元のガラスリム（ゴールドスキンは金リム）
      const mouthHW = this.getMouthHalfWidth(skin, w);
      const rimW = mouthHW * 2 + 7;
      const rimH = Math.max(6, h * 0.044);
      ctx.beginPath();
      this.roundRectPath(ctx, -rimW / 2, -h / 2 - rimH * 0.45, rimW, rimH, rimH / 2);
      if (goldSkin) {
        const rg = ctx.createLinearGradient(-rimW / 2, 0, rimW / 2, 0);
        rg.addColorStop(0, "#D49822");
        rg.addColorStop(0.5, "#FFF2B2");
        rg.addColorStop(1, "#C08218");
        ctx.fillStyle = rg;
        ctx.fill();
        ctx.strokeStyle = "#9A640E";
      } else {
        ctx.fillStyle = isDarkTheme ? "rgba(235, 242, 255, 0.42)" : "rgba(255, 255, 255, 0.86)";
        ctx.fill();
        ctx.strokeStyle = isDarkTheme ? "rgba(220, 232, 255, 0.75)" : "rgba(115, 96, 82, 0.45)";
      }
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // 4. 完成時の「せん・キャップ」
      if (isComplete) {
        this.drawTopper(ctx, topper || "wood", mouthHW, h, corkProgress);
      }

      ctx.restore();
    }

    roundRectPath(ctx, x, y, w, h, r) {
      const rr = Math.min(r, w / 2, h / 2);
      ctx.moveTo(x + rr, y);
      ctx.arcTo(x + w, y, x + w, y + h, rr);
      ctx.arcTo(x + w, y + h, x, y + h, rr);
      ctx.arcTo(x, y + h, x, y, rr);
      ctx.arcTo(x, y, x + w, y, rr);
      ctx.closePath();
    }

    easeOutBack(x) {
      const c1 = 1.70158;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
    }

    easeInOutCubic(x) {
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    }

    compressLayers(bottleArr) {
      const layers = [];
      for (let i = 0; i < bottleArr.length; i++) {
        const c = bottleArr[i];
        if (layers.length > 0 && layers[layers.length - 1].colorId === c) {
          layers[layers.length - 1].amount += 1;
        } else {
          layers.push({ colorId: c, amount: 1 });
        }
      }
      return layers;
    }

    drawHintArrow(ctx, fromIdx, toIdx) {
      const A = this.layouts[fromIdx];
      const B = this.layouts[toIdx];
      if (!A || !B) return;

      const x1 = A.x;
      const y1 = A.y - A.h * 0.58;
      const x2 = B.x;
      const y2 = B.y - B.h * 0.58;
      const mx = (x1 + x2) / 2;
      const my = Math.min(y1, y2) - Math.max(36, Math.abs(x2 - x1) * 0.24);

      ctx.save();
      ctx.strokeStyle = "#F5A623";
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      ctx.setLineDash([8, 7]);
      ctx.lineDashOffset = -this.time * 36;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(mx, my, x2, y2);
      ctx.stroke();

      const ang = Math.atan2(y2 - my, x2 - mx);
      const head = 12;
      ctx.setLineDash([]);
      ctx.fillStyle = "#F5A623";
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - head * Math.cos(ang - 0.5), y2 - head * Math.sin(ang - 0.5));
      ctx.lineTo(x2 - head * Math.cos(ang + 0.5), y2 - head * Math.sin(ang + 0.5));
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    render(state) {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.width, this.height);

      if (this.layouts.length !== state.bottles.length) {
        this.computeLayout(state.bottles.length);
      }

      const skin = state.skin || "classic";
      const topper = state.topper || "wood";
      const showPatterns = !!state.showPatterns;
      const isDarkTheme = window.AppConfig.isDarkTheme(state.theme);
      const anim = state.anim;

      let pouringStreamData = null;
      let activeSrcDraw = null;

      for (let i = 0; i < state.bottles.length; i++) {
        const L = this.layouts[i];
        if (!L) continue;

        let drawX = L.x;
        let drawY = L.y - (this.liftLevels[i] || 0) * Math.min(24, L.h * 0.14);
        let angle = 0;
        let layers = this.compressLayers(state.bottles[i]);
        let wavePower = this.waveEnergy[i] || 0;

        if (this.shakeAnims[i]) {
          const sa = this.shakeAnims[i];
          const p = sa.t / sa.dur;
          drawX += Math.sin(p * Math.PI * 5) * (1 - p) * 7;
        }

        if (anim && i === anim.dstIdx) {
          const baseLayers = this.compressLayers(anim.dstBefore);
          const pouredSoFar = anim.phase === "pour"
            ? anim.count * anim.pourProgress
            : (anim.phase === "return" ? anim.count : 0);

          if (pouredSoFar > 0.001) {
            if (baseLayers.length > 0 && baseLayers[baseLayers.length - 1].colorId === anim.color) {
              baseLayers[baseLayers.length - 1].amount += pouredSoFar;
            } else {
              baseLayers.push({ colorId: anim.color, amount: pouredSoFar });
            }
            wavePower = Math.max(wavePower, anim.phase === "pour" ? 0.95 : 0.45);
          }
          layers = baseLayers;
        }

        if (anim && i === anim.srcIdx) {
          const dstL = this.layouts[anim.dstIdx];
          const dir = dstL.x >= L.x ? 1 : -1;
          const targetAngle = dir * 1.16;

          const mouthHW = this.getMouthHalfWidth(skin, L.w);
          const spoutLocalX = dir * mouthHW;
          const spoutLocalY = -L.h / 2;

          const cosA = Math.cos(targetAngle);
          const sinA = Math.sin(targetAngle);
          const rotatedSpoutX = spoutLocalX * cosA - spoutLocalY * sinA;
          const rotatedSpoutY = spoutLocalX * sinA + spoutLocalY * cosA;

          const desiredSpoutX = dstL.x;
          const desiredSpoutY = dstL.y - dstL.h * 0.58;
          const pourCenterX = desiredSpoutX - rotatedSpoutX;
          const pourCenterY = desiredSpoutY - rotatedSpoutY;

          let curX = drawX;
          let curY = drawY;
          let curAngle = 0;

          const srcLayers = this.compressLayers(anim.srcBefore);
          let removed = 0;

          if (anim.phase === "lift") {
            const p = this.easeInOutCubic(anim.phaseProgress);
            curX = L.x + (pourCenterX - L.x) * p;
            curY = (L.y - Math.min(24, L.h * 0.14)) + (pourCenterY - (L.y - Math.min(24, L.h * 0.14))) * p - Math.sin(p * Math.PI) * 24;
            curAngle = targetAngle * p;
            wavePower = 0.6;
          } else if (anim.phase === "pour") {
            curX = pourCenterX;
            curY = pourCenterY;
            curAngle = targetAngle + dir * 0.12 * anim.pourProgress;
            removed = anim.count * anim.pourProgress;
            wavePower = 0.85;

            const cA = Math.cos(curAngle);
            const sA = Math.sin(curAngle);
            const spX = curX + spoutLocalX * cA - spoutLocalY * sA;
            const spY = curY + spoutLocalX * sA + spoutLocalY * cA;

            const dstUsableH = dstL.h * 0.80;
            const dstLevelNow = anim.dstBefore.length + anim.count * anim.pourProgress;
            const targetWaterY = (dstL.y + dstL.h / 2 - 2) - (dstLevelNow / CAP) * dstUsableH;

            pouringStreamData = {
              x1: spX,
              y1: spY,
              x2: dstL.x,
              y2: targetWaterY,
              colorObj: window.AppConfig.COLORS[anim.color] || window.AppConfig.COLORS[0],
              dstIdx: anim.dstIdx
            };
          } else if (anim.phase === "return") {
            const p = this.easeInOutCubic(anim.phaseProgress);
            curX = pourCenterX + (L.x - pourCenterX) * p;
            curY = pourCenterY + (L.y - pourCenterY) * p - Math.sin(p * Math.PI) * 14;
            curAngle = (targetAngle + dir * 0.12) * (1 - p);
            removed = anim.count;
            wavePower = 0.45 * (1 - p);
          }

          if (removed > 0.001 && srcLayers.length > 0) {
            const top = srcLayers[srcLayers.length - 1];
            top.amount = Math.max(0, top.amount - removed);
            if (top.amount <= 0.001) srcLayers.pop();
          }

          activeSrcDraw = {
            x: curX,
            y: curY,
            w: L.w,
            h: L.h,
            angle: curAngle,
            layers: srcLayers,
            skin,
            topper,
            isSelected: false,
            isComplete: false,
            corkProgress: 0,
            isHintFrom: false,
            isHintTo: false,
            wavePower,
            showPatterns,
            bottleIdx: i,
            isDarkTheme
          };
          continue;
        }

        const complete = window.PuzzleEngine.isBottleComplete(state.bottles[i]) && !(anim && anim.dstIdx === i && anim.phase !== "return");
        const corkProgress = this.corkAnims[i] ? (this.corkAnims[i].t / this.corkAnims[i].dur) : (complete ? 1 : 0);

        this.drawBottle(ctx, {
          x: drawX,
          y: drawY,
          w: L.w,
          h: L.h,
          angle,
          layers,
          skin,
          topper,
          isSelected: state.selectedIdx === i,
          isComplete: complete,
          corkProgress,
          isHintFrom: state.hint && state.hint.from === i,
          isHintTo: state.hint && state.hint.to === i,
          wavePower,
          showPatterns,
          bottleIdx: i,
          isDarkTheme
        });
      }

      if (pouringStreamData) {
        const S = pouringStreamData;
        ctx.save();
        const wobble = Math.sin(this.time * 28) * 1.4;
        const streamW = Math.max(6, (this.layouts[0] ? this.layouts[0].w : 48) * 0.15);

        ctx.beginPath();
        ctx.moveTo(S.x1, S.y1);
        ctx.quadraticCurveTo(S.x1 + (S.x2 - S.x1) * 0.25 + wobble, (S.y1 + S.y2) * 0.48, S.x2, S.y2 + 3);
        ctx.strokeStyle = S.colorObj.main;
        ctx.lineWidth = streamW;
        ctx.lineCap = "round";
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(S.x1 - 1, S.y1);
        ctx.quadraticCurveTo(S.x1 + (S.x2 - S.x1) * 0.25 + wobble - 1, (S.y1 + S.y2) * 0.48, S.x2 - 1, S.y2 + 2);
        ctx.strokeStyle = S.colorObj.light;
        ctx.lineWidth = streamW * 0.38;
        ctx.lineCap = "round";
        ctx.stroke();

        ctx.restore();
        this.spawnSplash(S.x2, S.y2, S.colorObj, S.dstIdx);
      }

      if (activeSrcDraw) {
        this.drawBottle(ctx, activeSrcDraw);
      }

      if (state.hint && !anim) {
        this.drawHintArrow(ctx, state.hint.from, state.hint.to);
      }

      for (let i = 0; i < this.rings.length; i++) {
        const r = this.rings[i];
        ctx.save();
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        ctx.strokeStyle = r.color;
        ctx.globalAlpha = Math.max(0, r.alpha);
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
      }

      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;

        if (p.kind === "drop") {
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === "star") {
          this.drawStar(ctx, 0, 0, 5, p.size, p.size * 0.45);
          ctx.fill();
        } else if (p.kind === "diamond") {
          ctx.beginPath();
          ctx.moveTo(0, -p.size);
          ctx.lineTo(p.size * 0.65, 0);
          ctx.lineTo(0, p.size);
          ctx.lineTo(-p.size * 0.65, 0);
          ctx.closePath();
          ctx.fill();
        } else if (p.kind === "confetti") {
          ctx.fillRect(-p.size * 0.6, -p.size * 0.35, p.size * 1.2, p.size * 0.7);
        } else {
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * 0.8, p.size * 0.45, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    drawStar(ctx, cx, cy, spikes, outerR, innerR) {
      let rot = (Math.PI / 2) * 3;
      const step = Math.PI / spikes;
      ctx.beginPath();
      ctx.moveTo(cx, cy - outerR);
      for (let i = 0; i < spikes; i++) {
        ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
        rot += step;
        ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
        rot += step;
      }
      ctx.closePath();
    }
  }

  return Renderer;
})();
