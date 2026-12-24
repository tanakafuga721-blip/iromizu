/* =========================================================
   storage.js : ローカル保存＆引き継ぎコード管理
   ========================================================= */
window.AppStorage = (function () {
  const SAVE_KEY = "irodori_bottle_save_v1";

  const DEFAULT_DATA = {
    level: 1,
    totalCleared: 0,
    drops: 20,
    unlockedSkins: ["classic"],
    selectedSkin: "classic",
    unlockedThemes: ["sunlit"],
    selectedTheme: "sunlit",
    unlockedToppers: ["wood"],
    selectedTopper: "wood",
    unlockedFlowers: [],
    dailyClearedDates: [],
    settings: {
      sfx: true,
      bgm: false,
      patterns: false,
      speed: "normal"
    }
  };

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function mergeDefaults(raw) {
    const base = clone(DEFAULT_DATA);
    if (!raw || typeof raw !== "object") return base;
    if (typeof raw.level === "number" && raw.level >= 1) base.level = Math.floor(raw.level);
    if (typeof raw.totalCleared === "number" && raw.totalCleared >= 0) base.totalCleared = Math.floor(raw.totalCleared);
    if (typeof raw.drops === "number" && raw.drops >= 0) base.drops = Math.floor(raw.drops);
    if (Array.isArray(raw.unlockedSkins) && raw.unlockedSkins.length) {
      base.unlockedSkins = Array.from(new Set(["classic", ...raw.unlockedSkins]));
    }
    if (typeof raw.selectedSkin === "string" && base.unlockedSkins.includes(raw.selectedSkin)) {
      base.selectedSkin = raw.selectedSkin;
    }
    if (Array.isArray(raw.unlockedThemes) && raw.unlockedThemes.length) {
      base.unlockedThemes = Array.from(new Set(["sunlit", ...raw.unlockedThemes]));
    }
    if (typeof raw.selectedTheme === "string" && base.unlockedThemes.includes(raw.selectedTheme)) {
      base.selectedTheme = raw.selectedTheme;
    }
    if (Array.isArray(raw.unlockedToppers) && raw.unlockedToppers.length) {
      base.unlockedToppers = Array.from(new Set(["wood", ...raw.unlockedToppers]));
    }
    if (typeof raw.selectedTopper === "string" && base.unlockedToppers.includes(raw.selectedTopper)) {
      base.selectedTopper = raw.selectedTopper;
    }
    if (Array.isArray(raw.unlockedFlowers)) {
      base.unlockedFlowers = Array.from(new Set(raw.unlockedFlowers.filter(n => Number.isInteger(n) && n >= 0)));
    }
    if (Array.isArray(raw.dailyClearedDates)) {
      base.dailyClearedDates = Array.from(new Set(raw.dailyClearedDates.filter(s => typeof s === "string")));
    }
    if (raw.settings && typeof raw.settings === "object") {
      base.settings.sfx = raw.settings.sfx !== false;
      base.settings.bgm = raw.settings.bgm === true;
      base.settings.patterns = raw.settings.patterns === true;
      if (["slow", "normal", "fast"].includes(raw.settings.speed)) {
        base.settings.speed = raw.settings.speed;
      }
    }
    return base;
  }

  function load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return clone(DEFAULT_DATA);
      return mergeDefaults(JSON.parse(raw));
    } catch (e) {
      return clone(DEFAULT_DATA);
    }
  }

  function save(data) {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
      return true;
    } catch (e) {
      return false;
    }
  }

  function exportCode(data) {
    try {
      const json = JSON.stringify(data);
      const utf8 = unescape(encodeURIComponent(json));
      return "IRDR1-" + btoa(utf8);
    } catch (e) {
      return "";
    }
  }

  function importCode(codeStr) {
    try {
      const trimmed = (codeStr || "").trim();
      if (!trimmed.startsWith("IRDR1-")) return null;
      const b64 = trimmed.slice(6);
      const json = decodeURIComponent(escape(atob(b64)));
      const parsed = JSON.parse(json);
      return mergeDefaults(parsed);
    } catch (e) {
      return null;
    }
  }

  function getTodayKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  return {
    load,
    save,
    exportCode,
    importCode,
    getTodayKey
  };
})();
