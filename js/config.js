/* =========================================================
   config.js : ゲーム定数・カラーパレット・スキン・テーマ・豪華演出・お花図鑑
   ========================================================= */
window.AppConfig = (function () {
  const BOTTLE_CAPACITY = 4;
  const STAGES_PER_FLOWER = 3;
  const REPLAY_REWARD = 5;

  // 視認性と美しさを両立した12色パレット（序盤に出る色ほど色相差が大きい配置）
  const COLORS = [
    { id: 0,  name: "ローズ",       main: "#E84A5F", light: "#FF7E8E", dark: "#B92B3E", symbol: "♥" },
    { id: 1,  name: "ソラ",         main: "#2F86EB", light: "#6CB2FF", dark: "#1B5FB3", symbol: "★" },
    { id: 2,  name: "ヒマワリ",     main: "#F2B705", light: "#FFE066", dark: "#C48B00", symbol: "☀" },
    { id: 3,  name: "エメラルド",   main: "#29B473", light: "#63E0A4", dark: "#178250", symbol: "♣" },
    { id: 4,  name: "ラベンダー",   main: "#8E5CE6", light: "#BE9BFF", dark: "#6336B5", symbol: "◆" },
    { id: 5,  name: "アプリコット", main: "#F57C20", light: "#FFAE6B", dark: "#C45408", symbol: "✿" },
    { id: 6,  name: "ターコイズ",   main: "#14B8C4", light: "#5CE6F0", dark: "#0B858E", symbol: "▲" },
    { id: 7,  name: "ココア",       main: "#8D5B4C", light: "#BC8A7B", dark: "#5E372B", symbol: "●" },
    { id: 8,  name: "サクラ",       main: "#F48FB1", light: "#FFC1D6", dark: "#C95E82", symbol: "♪" },
    { id: 9,  name: "マッチャ",     main: "#6D9B2F", light: "#A3CF65", dark: "#4A6E1A", symbol: "❖" },
    { id: 10, name: "アイイロ",     main: "#3B4CA8", light: "#6F81E0", dark: "#222E75", symbol: "☾" },
    { id: 11, name: "ブドウ",       main: "#9B2C5D", light: "#CF6392", dark: "#6B153B", symbol: "✦" }
  ];

  // ボトルスキン全10種（定番〜超高額ロイヤルボトルまで）
  const BOTTLE_SKINS = [
    { id: "classic",    name: "ガラス試験管",     cost: 0,    tier: "",       badge: "",           desc: "すっきり美しい定番ボトル" },
    { id: "apothecary", name: "小びん",           cost: 60,   tier: "",       badge: "",           desc: "ころんと可愛い薬びん風" },
    { id: "perfume",    name: "香水ボトル",       cost: 110,  tier: "",       badge: "",           desc: "上品な曲線のおしゃれ瓶" },
    { id: "flask",      name: "まるフラスコ",     cost: 160,  tier: "",       badge: "",           desc: "たっぷり丸みのある瓶" },
    { id: "vase",       name: "一輪ざし",         cost: 220,  tier: "",       badge: "",           desc: "お花が似合うエレガント瓶" },
    { id: "crystal",    name: "クリスタルカット瓶", cost: 320, tier: "luxury", badge: "豪華✨",      desc: "宝石カットがきらめく瓶" },
    { id: "star",       name: "星型の魔法びん",   cost: 450,  tier: "luxury", badge: "豪華✨",      desc: "星シルエットの夢かわボトル" },
    { id: "decanter",   name: "王室のデキャンタ", cost: 650,  tier: "luxury", badge: "プレミアム👑", desc: "金縁が輝く気品あふれる瓶" },
    { id: "tiara",      name: "ティアラ香水瓶",   cost: 900,  tier: "royal",  badge: "プレミアム👑", desc: "宝石ブローチ付きの高級瓶" },
    { id: "chalice",    name: "黄金の聖杯ボトル", cost: 1500, tier: "royal",  badge: "至高💎",      desc: "金縁＆虹オーラが舞う最高峰" }
  ];

  // 背景テーマ全10種（定番〜超高額ラグジュアリー空間まで）
  const THEMES = [
    { id: "sunlit",     name: "陽だまりの窓辺",       cost: 0,    tier: "",       badge: "",           dark: false, desc: "あたたかい朝の光",           swatch: "linear-gradient(135deg, #fff8ee, #eed9be)" },
    { id: "botanical",  name: "ボタニカル温室",       cost: 50,   tier: "",       badge: "",           dark: false, desc: "さわやかな緑の癒やし",       swatch: "linear-gradient(135deg, #eef8f1, #bfe1cc)" },
    { id: "cafe",       name: "夕暮れカフェ",         cost: 90,   tier: "",       badge: "",           dark: false, desc: "ほっと落ち着く夕焼け色",     swatch: "linear-gradient(135deg, #fce7d6, #d9a49c)" },
    { id: "wa",         name: "和の茶室",             cost: 130,  tier: "",       badge: "",           dark: false, desc: "抹茶と和紙の穏やかな空間",   swatch: "linear-gradient(135deg, #f7f3e6, #d8cfa8)" },
    { id: "starry",     name: "星空アトリエ",         cost: 180,  tier: "",       badge: "",           dark: true,  desc: "静かに星が瞬く夜空",         swatch: "linear-gradient(135deg, #18233f, #394d8a)" },
    { id: "sakura",     name: "満開の桜庭園",         cost: 280,  tier: "luxury", badge: "豪華✨",      dark: false, desc: "春風に包まれる淡い桜色",     swatch: "linear-gradient(135deg, #fff5f8, #f6c4d8)" },
    { id: "pearl",      name: "真珠の海辺",           cost: 420,  tier: "luxury", badge: "豪華✨",      dark: false, desc: "真珠とアクアの透き通る海",   swatch: "linear-gradient(135deg, #f2fbff, #9fdaf0)" },
    { id: "aurora",     name: "オーロラの夜空",       cost: 600,  tier: "luxury", badge: "プレミアム👑", dark: true,  desc: "幻想的な極北の光のカーテン", swatch: "linear-gradient(135deg, #0b1b2b, #239b84, #4c3b8e)" },
    { id: "versailles", name: "ベルサイユの薔薇",     cost: 950,  tier: "royal",  badge: "プレミアム👑", dark: false, desc: "薔薇と金彩の宮殿サロン",     swatch: "linear-gradient(135deg, #fdf4eb, #e8b7bf, #f2cc7e)" },
    { id: "palace",     name: "ロイヤル・ゴールド宮殿", cost: 1600, tier: "royal", badge: "至高💎",      dark: true,  desc: "濃紺と黄金の最高級空間",     swatch: "linear-gradient(135deg, #141731, #3c2a4d, #e8b548)" }
  ];

  // 新設：完成ボトルの「せん・きらめき演出」全6種（最高額2,000💧の究極ご褒美あり！）
  const TOPPERS = [
    { id: "wood",      name: "木のコルク",         cost: 0,    tier: "",       badge: "",           desc: "あたたかみのある定番コルク" },
    { id: "rose",      name: "バラのガラス栓",     cost: 200,  tier: "luxury", badge: "豪華✨",      desc: "薔薇の宝石栓＆ピンク花びら" },
    { id: "diamond",   name: "クリスタルダイヤ栓", cost: 380,  tier: "luxury", badge: "豪華✨",      desc: "透き通るダイヤ＆白銀の結晶" },
    { id: "crown",     name: "黄金の王冠キャップ", cost: 700,  tier: "luxury", badge: "プレミアム👑", desc: "輝く金色のミニ王冠＆星吹雪" },
    { id: "butterfly", name: "蝶々のブローチ栓",   cost: 1100, tier: "royal",  badge: "プレミアム👑", desc: "優雅な蝶がとまる七色の光" },
    { id: "rainbow",   name: "虹のティアラ＆花吹雪", cost: 2000, tier: "royal", badge: "至高💎",      desc: "宝石ティアラ＆盛大な虹演出" }
  ];

  // お花図鑑（全24種類・既存16種＋豪華8種追加）
  const FLOWERS = [
    { id: 0,  name: "チューリップ",   petal: "#FF6B8B", center: "#FFD166", meaning: "思いやり・やさしい心" },
    { id: 1,  name: "すずらん",       petal: "#FFFFFF", center: "#C7E9B0", meaning: "再び幸せが訪れる" },
    { id: 2,  name: "ひまわり",       petal: "#FFC93C", center: "#7C4D2B", meaning: "あこがれ・明るい笑顔" },
    { id: 3,  name: "ラベンダー",     petal: "#A678E2", center: "#E5D4FF", meaning: "安らぎ・静かなひととき" },
    { id: 4,  name: "さくら",         petal: "#FFB7C5", center: "#FF6F91", meaning: "優美な心・春の訪れ" },
    { id: 5,  name: "ネモフィラ",     petal: "#5DA9E9", center: "#FFFFFF", meaning: "可憐・どこでも成功" },
    { id: 6,  name: "コスモス",       petal: "#F473B9", center: "#FFD93D", meaning: "調和・おだやかな毎日" },
    { id: 7,  name: "ミモザ",         petal: "#FFD449", center: "#E6A800", meaning: "感謝・優雅な心" },
    { id: 8,  name: "あじさい",       petal: "#7E9AE8", center: "#C8D7FF", meaning: "家族の絆・仲良し" },
    { id: 9,  name: "ガーベラ",       petal: "#FF8450", center: "#FFF099", meaning: "希望・いつも前向き" },
    { id: 10, name: "ローズ",         petal: "#E63956", center: "#FF9EB0", meaning: "愛情・美しさ" },
    { id: 11, name: "マーガレット",   petal: "#FFFDF7", center: "#F6C90E", meaning: "真実の愛・信頼" },
    { id: 12, name: "きんもくせい",   petal: "#F79D2B", center: "#FFE299", meaning: "謙虚・やすらぐ香り" },
    { id: 13, name: "つばき",         petal: "#D93855", center: "#FFD166", meaning: "控えめな優しさ" },
    { id: 14, name: "すいれん",       petal: "#F8BBD0", center: "#FFE082", meaning: "清らかな心・信頼" },
    { id: 15, name: "カトレア",       petal: "#C56CF0", center: "#FFD32A", meaning: "優雅な品格・ご褒美" },
    { id: 16, name: "カサブランカ",   petal: "#FFFDF9", center: "#F7D060", meaning: "高貴・祝福の香り" },
    { id: 17, name: "プルメリア",     petal: "#FFF5D6", center: "#FF9F43", meaning: "恵まれた人・気品" },
    { id: 18, name: "ダリア",         petal: "#E84393", center: "#FFD166", meaning: "華麗・感謝の気持ち" },
    { id: 19, name: "胡蝶蘭",         petal: "#FDE2F3", center: "#E88D67", meaning: "幸福が飛んでくる" },
    { id: 20, name: "すずらんブーケ", petal: "#F4FFF8", center: "#A3D9A5", meaning: "純粋なよろこび" },
    { id: 21, name: "ブルーローズ",   petal: "#4B7BEC", center: "#A5D8FF", meaning: "夢かなう・奇跡" },
    { id: 22, name: "月下美人",       petal: "#EEF6FF", center: "#FFEAA7", meaning: "艶やかな美・特別な夜" },
    { id: 23, name: "黄金の蓮",       petal: "#FFD54F", center: "#FFF8E1", meaning: "満ち足りた幸せ・至宝" }
  ];

  // 1本揃った時のほめ言葉バリエーション
  const PRAISE_WORDS = [
    "きれい！✨",
    "いい調子！🌷",
    "お見事！💧",
    "スッキリ！🌿",
    "すてき！🌸",
    "ナイス！⭐"
  ];

  // クリア時の一言メッセージ
  const CLEAR_SUBTITLES = [
    "とてもスッキリ揃いましたね！",
    "見事なひらめきでした✨",
    "色とりどりでうっとりしますね",
    "いいリズムで進んでいます♪",
    "頭もスッキリ冴えていますね！",
    "ほっと一息、次も楽しみましょう"
  ];

  function isDarkTheme(themeId) {
    const t = THEMES.find(x => x.id === themeId);
    return !!(t && t.dark);
  }

  // ステージ番号に応じた難易度設計（総ステージ数は無限！無理なく段階的に奥深くなるカーブ）
  function getStageSpec(level) {
    const isRelaxBonus = level >= 10 && level % 5 === 0;

    if (level === 1) {
      return { colors: 3, empty: 2, mixDepth: "easy", reward: 15, label: "まずは練習" };
    }
    if (level === 2) {
      return { colors: 3, empty: 2, mixDepth: "normal", reward: 15, label: "慣れてきました" };
    }
    if (level <= 4) {
      return { colors: 4, empty: 2, mixDepth: "normal", reward: 15, label: "ウォーミングアップ" };
    }
    if (level <= 7) {
      return { colors: 5, empty: 2, mixDepth: "normal", reward: 18, label: "ほどよい楽しさ" };
    }
    if (level <= 12) {
      return { colors: isRelaxBonus ? 5 : 6, empty: 2, mixDepth: "normal", reward: isRelaxBonus ? 28 : 20, label: isRelaxBonus ? "ほっとボーナス" : "いい感じの歯ごたえ" };
    }
    if (level <= 20) {
      return { colors: isRelaxBonus ? 6 : 7, empty: 2, mixDepth: "deep", reward: isRelaxBonus ? 32 : 22, label: isRelaxBonus ? "ほっとボーナス" : "じっくりパズル" };
    }
    if (level <= 32) {
      return { colors: isRelaxBonus ? 6 : 8, empty: 2, mixDepth: "deep", reward: isRelaxBonus ? 36 : 26, label: isRelaxBonus ? "ほっとボーナス" : "ひらめきタイム" };
    }
    if (level <= 50) {
      return { colors: isRelaxBonus ? 7 : 9, empty: 2, mixDepth: "deep", reward: isRelaxBonus ? 40 : 30, label: isRelaxBonus ? "ほっとボーナス" : "熟練のいろどり" };
    }
    if (level <= 75) {
      return { colors: isRelaxBonus ? 8 : 10, empty: 2, mixDepth: "deep", reward: isRelaxBonus ? 45 : 34, label: isRelaxBonus ? "ほっとボーナス" : "達人ボトル" };
    }
    const cycle = [9, 10, 10, 11, 8];
    const c = cycle[(level - 1) % cycle.length];
    return { colors: c, empty: 2, mixDepth: "deep", reward: isRelaxBonus ? 55 : 38, label: isRelaxBonus ? "ご褒美ステージ" : "マスターパズル" };
  }

  // お花SVG生成（図鑑・クリア画面用）
  function createFlowerSVG(flower, size, locked) {
    const s = size || 54;
    if (locked) {
      return `<svg width="${s}" height="${s}" viewBox="0 0 64 64" aria-hidden="true">
        <path d="M32 54 C32 42, 32 36, 32 28" stroke="#8CB396" stroke-width="4" stroke-linecap="round"/>
        <ellipse cx="24" cy="40" rx="8" ry="4" transform="rotate(-25 24 40)" fill="#9EC7A8"/>
        <ellipse cx="40" cy="42" rx="8" ry="4" transform="rotate(25 40 42)" fill="#9EC7A8"/>
        <circle cx="32" cy="24" r="10" fill="#D5DDD7"/>
        <text x="32" y="29" text-anchor="middle" font-size="13" font-weight="800" fill="#7D8C82">?</text>
      </svg>`;
    }
    const p = flower.petal;
    const c = flower.center;
    return `<svg width="${s}" height="${s}" viewBox="0 0 64 64" aria-hidden="true">
      <path d="M32 57 C32 45, 32 39, 32 30" stroke="#539E6B" stroke-width="4" stroke-linecap="round"/>
      <ellipse cx="23" cy="45" rx="9" ry="4.5" transform="rotate(-28 23 45)" fill="#73BE8A"/>
      <ellipse cx="41" cy="47" rx="9" ry="4.5" transform="rotate(28 41 47)" fill="#5CA874"/>
      <g transform="translate(32, 24)">
        <ellipse cx="0" cy="-11" rx="6.5" ry="9.5" fill="${p}" stroke="rgba(0,0,0,0.08)" stroke-width="1"/>
        <ellipse cx="0" cy="-11" rx="6.5" ry="9.5" fill="${p}" stroke="rgba(0,0,0,0.08)" stroke-width="1" transform="rotate(60)"/>
        <ellipse cx="0" cy="-11" rx="6.5" ry="9.5" fill="${p}" stroke="rgba(0,0,0,0.08)" stroke-width="1" transform="rotate(120)"/>
        <ellipse cx="0" cy="-11" rx="6.5" ry="9.5" fill="${p}" stroke="rgba(0,0,0,0.08)" stroke-width="1" transform="rotate(180)"/>
        <ellipse cx="0" cy="-11" rx="6.5" ry="9.5" fill="${p}" stroke="rgba(0,0,0,0.08)" stroke-width="1" transform="rotate(240)"/>
        <ellipse cx="0" cy="-11" rx="6.5" ry="9.5" fill="${p}" stroke="rgba(0,0,0,0.08)" stroke-width="1" transform="rotate(300)"/>
        <circle cx="0" cy="0" r="6.8" fill="${c}" stroke="rgba(0,0,0,0.1)" stroke-width="1"/>
        <circle cx="-2" cy="-2" r="2" fill="rgba(255,255,255,0.55)"/>
      </g>
    </svg>`;
  }

  // 成長段階の芽・つぼみSVG（クリアモーダル用）
  function createSproutSVG(step) {
    if (step <= 1) {
      return `<svg width="52" height="52" viewBox="0 0 64 64" aria-hidden="true">
        <ellipse cx="32" cy="52" rx="18" ry="5" fill="#C7A27C"/>
        <path d="M32 50 C32 40, 32 36, 32 30" stroke="#539E6B" stroke-width="4" stroke-linecap="round"/>
        <ellipse cx="24" cy="32" rx="9" ry="5" transform="rotate(-25 24 32)" fill="#7AD194"/>
        <ellipse cx="40" cy="32" rx="9" ry="5" transform="rotate(25 40 32)" fill="#5BB877"/>
      </svg>`;
    }
    return `<svg width="52" height="52" viewBox="0 0 64 64" aria-hidden="true">
      <ellipse cx="32" cy="54" rx="18" ry="5" fill="#C7A27C"/>
      <path d="M32 52 C32 40, 32 32, 32 24" stroke="#4F9A67" stroke-width="4" stroke-linecap="round"/>
      <ellipse cx="22" cy="40" rx="10" ry="5" transform="rotate(-28 22 40)" fill="#73BE8A"/>
      <ellipse cx="42" cy="42" rx="10" ry="5" transform="rotate(28 42 42)" fill="#5CA874"/>
      <path d="M32 10 C40 16, 40 28, 32 30 C24 28, 24 16, 32 10 Z" fill="#FF8FA3"/>
      <path d="M32 13 C36 18, 36 26, 32 28 C28 26, 28 18, 32 13 Z" fill="#FFB8C6"/>
    </svg>`;
  }

  // ボトルプレビューSVG（全10種）
  function createBottlePreviewSVG(skinId) {
    const shapes = {
      classic: `<rect x="20" y="10" width="24" height="46" rx="12" fill="#E3F2FD" stroke="#607D8B" stroke-width="2.5"/>
                <rect x="22" y="34" width="20" height="20" rx="10" fill="#E84A5F" opacity="0.85"/>
                <rect x="17" y="7" width="30" height="5" rx="2.5" fill="#FFFFFF" stroke="#607D8B" stroke-width="2"/>`,
      apothecary: `<path d="M25 10 H39 V18 L46 24 V50 Q46 56 40 56 H24 Q18 56 18 50 V24 L25 18 Z" fill="#E3F2FD" stroke="#607D8B" stroke-width="2.5"/>
                   <path d="M20 35 H44 V49 Q44 54 39 54 H25 Q20 54 20 49 Z" fill="#29B473" opacity="0.85"/>
                   <rect x="22" y="7" width="20" height="4.5" rx="2" fill="#FFFFFF" stroke="#607D8B" stroke-width="2"/>`,
      perfume: `<path d="M26 10 H38 V17 C48 20 49 32 45 48 C43 54 40 56 32 56 C24 56 21 54 19 48 C15 32 16 20 26 17 Z" fill="#E3F2FD" stroke="#607D8B" stroke-width="2.5"/>
                <path d="M20 36 H44 C44 46 41 54 32 54 C23 54 20 46 20 36 Z" fill="#8E5CE6" opacity="0.85"/>
                <rect x="23" y="7" width="18" height="4.5" rx="2" fill="#FFFFFF" stroke="#607D8B" stroke-width="2"/>`,
      flask: `<path d="M26 10 H38 V23 L48 42 C51 49 46 56 38 56 H26 C18 56 13 49 16 42 L26 23 Z" fill="#E3F2FD" stroke="#607D8B" stroke-width="2.5"/>
              <path d="M20 38 H44 L47 43 C49 49 45 54 38 54 H26 C19 54 15 49 17 43 Z" fill="#F2B705" opacity="0.88"/>
              <rect x="23" y="7" width="18" height="4.5" rx="2" fill="#FFFFFF" stroke="#607D8B" stroke-width="2"/>`,
      vase: `<path d="M23 10 Q32 13 41 10 L38 22 C45 30 46 44 41 56 H23 C18 44 19 30 26 22 Z" fill="#E3F2FD" stroke="#607D8B" stroke-width="2.5"/>
             <path d="M21 36 H43 C44 44 42 51 39 54 H25 C22 51 20 44 21 36 Z" fill="#2F86EB" opacity="0.85"/>
             <ellipse cx="32" cy="10" rx="10" ry="2.6" fill="#FFFFFF" stroke="#607D8B" stroke-width="2"/>`,
      crystal: `<polygon points="26,10 38,10 47,25 47,46 39,56 25,56 17,46 17,25" fill="#E6F7FF" stroke="#4FA8D5" stroke-width="2.4"/>
                <polygon points="19,36 45,36 45,45 38,54 26,54 19,45" fill="#14B8C4" opacity="0.86"/>
                <line x1="26" y1="10" x2="25" y2="56" stroke="#FFFFFF" stroke-width="1.6" opacity="0.75"/>
                <line x1="38" y1="10" x2="39" y2="56" stroke="#FFFFFF" stroke-width="1.2" opacity="0.6"/>
                <rect x="23" y="7" width="18" height="4.5" rx="2" fill="#FFFFFF" stroke="#4FA8D5" stroke-width="2"/>`,
      star: `<path d="M27 10 H37 V19 L49 27 L43 40 L47 54 L32 48 L17 54 L21 40 L15 27 L27 19 Z" fill="#FFF8E1" stroke="#E6A82E" stroke-width="2.4" stroke-linejoin="round"/>
             <path d="M21 37 H43 L45 51 L32 46 L19 51 Z" fill="#F48FB1" opacity="0.88"/>
             <rect x="24" y="7" width="16" height="4.5" rx="2" fill="#FFFDF5" stroke="#E6A82E" stroke-width="2"/>`,
      decanter: `<path d="M27 9 H37 V23 C47 28 49 41 44 51 Q41 56 32 56 Q23 56 20 51 C15 41 17 28 27 23 Z" fill="#FFF8EC" stroke="#D49B2A" stroke-width="2.6"/>
                 <path d="M19 38 H45 C46 45 43 53 32 54 C21 53 18 45 19 38 Z" fill="#9B2C5D" opacity="0.88"/>
                 <rect x="24" y="19" width="16" height="3.5" rx="1.5" fill="#F3C95D"/>
                 <rect x="24" y="6" width="16" height="4.5" rx="2" fill="#F9DF8B" stroke="#C48B1C" stroke-width="1.8"/>`,
      tiara: `<path d="M26 11 H38 V18 C48 22 48 37 44 50 Q41 56 32 56 Q23 56 20 50 C16 37 16 22 26 18 Z" fill="#FFF0F6" stroke="#D9A026" stroke-width="2.6"/>
              <path d="M19 36 H45 C45 46 42 54 32 54 C22 54 19 46 19 36 Z" fill="#E84A5F" opacity="0.86"/>
              <polygon points="32,26 36,31 32,36 28,31" fill="#FFD966" stroke="#C48B1C" stroke-width="1.3"/>
              <path d="M22 10 L26 6 L32 9 L38 6 L42 10 Z" fill="#FFD54F" stroke="#C48B1C" stroke-width="1.5"/>`,
      chalice: `<path d="M21 11 H43 C44 26 42 38 36 44 L38 52 H44 V56 H20 V52 H26 L28 44 C22 38 20 26 21 11 Z" fill="#FFF9E6" stroke="#D49B2A" stroke-width="2.6"/>
                <path d="M23 26 H41 C41 34 39 40 32 43 C25 40 23 34 23 26 Z" fill="#8E5CE6" opacity="0.88"/>
                <circle cx="32" cy="19" r="3" fill="#FFD54F"/>
                <rect x="18" y="8" width="28" height="4.5" rx="2.2" fill="#FFE082" stroke="#B88214" stroke-width="1.8"/>`
    };
    return `<svg width="56" height="56" viewBox="0 0 64 64" aria-hidden="true">${shapes[skinId] || shapes.classic}</svg>`;
  }

  // せん・演出プレビューSVG（全6種）
  function createTopperPreviewSVG(topperId) {
    const shapes = {
      wood: `<polygon points="18,18 46,18 42,46 22,46" fill="#C7925B" stroke="#7D5229" stroke-width="2.5"/>
             <circle cx="28" cy="28" r="2" fill="#8D5B2B"/><circle cx="37" cy="36" r="2" fill="#8D5B2B"/>`,
      rose: `<rect x="24" y="34" width="16" height="16" rx="4" fill="#F8BBD0" stroke="#C95E82" stroke-width="2"/>
             <circle cx="32" cy="24" r="12" fill="#E84A5F" stroke="#B92B3E" stroke-width="2"/>
             <path d="M26 24 C26 18, 38 18, 38 24 C38 29, 28 29, 28 24" fill="none" stroke="#FFC1D6" stroke-width="2.2"/>`,
      diamond: `<rect x="25" y="36" width="14" height="14" rx="3" fill="#DDF5FF" stroke="#4FA8D5" stroke-width="2"/>
                <polygon points="32,8 46,22 32,38 18,22" fill="#B8ECFF" stroke="#368BB8" stroke-width="2.2"/>
                <polygon points="32,8 39,22 32,38 25,22" fill="#FFFFFF" opacity="0.68"/>`,
      crown: `<path d="M14 44 L18 20 L27 30 L32 14 L37 30 L46 20 L50 44 Z" fill="#FFD54F" stroke="#B88214" stroke-width="2.4" stroke-linejoin="round"/>
              <rect x="14" y="42" width="36" height="7" rx="3" fill="#F5B82E" stroke="#B88214" stroke-width="2"/>
              <circle cx="32" cy="36" r="3" fill="#E84A5F"/>`,
      butterfly: `<ellipse cx="21" cy="24" rx="11" ry="8" transform="rotate(-24 21 24)" fill="#A78BFA" stroke="#6D28D9" stroke-width="2"/>
                  <ellipse cx="43" cy="24" rx="11" ry="8" transform="rotate(24 43 24)" fill="#F472B6" stroke="#BE185D" stroke-width="2"/>
                  <ellipse cx="23" cy="36" rx="8" ry="6" transform="rotate(20 23 36)" fill="#60A5FA" stroke="#2563EB" stroke-width="2"/>
                  <ellipse cx="41" cy="36" rx="8" ry="6" transform="rotate(-20 41 36)" fill="#FBBF24" stroke="#B45309" stroke-width="2"/>
                  <rect x="30" y="18" width="4" height="24" rx="2" fill="#4C1D95"/>`,
      rainbow: `<path d="M12 44 C12 24, 52 24, 52 44" fill="none" stroke="#FF6B8B" stroke-width="4" stroke-linecap="round"/>
                <path d="M17 44 C17 29, 47 29, 47 44" fill="none" stroke="#FFD166" stroke-width="4" stroke-linecap="round"/>
                <path d="M22 44 C22 34, 42 34, 42 44" fill="none" stroke="#5DA9E9" stroke-width="4" stroke-linecap="round"/>
                <path d="M20 38 L24 22 L32 29 L40 22 L44 38 Z" fill="#FFE082" stroke="#C48B1C" stroke-width="2"/>
                <circle cx="32" cy="15" r="4" fill="#A855F7"/>`
    };
    return `<svg width="56" height="56" viewBox="0 0 64 64" aria-hidden="true">${shapes[topperId] || shapes.wood}</svg>`;
  }

  return {
    BOTTLE_CAPACITY,
    STAGES_PER_FLOWER,
    REPLAY_REWARD,
    COLORS,
    BOTTLE_SKINS,
    THEMES,
    TOPPERS,
    FLOWERS,
    PRAISE_WORDS,
    CLEAR_SUBTITLES,
    isDarkTheme,
    getStageSpec,
    createFlowerSVG,
    createSproutSVG,
    createBottlePreviewSVG,
    createTopperPreviewSVG
  };
})();
