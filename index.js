export function setup(ctx) {
  const SETTINGS_KEY = "spindle_custom_quote_settings_v3";
  const CUSTOM_SWATCH_KEY = "spindle_custom_quote_swatches_v1";

  const DEFAULT_SETTINGS = {
    ratio: "1:1",
    bgType: "preset",
    bgPreset: "sky_mist",
    bgColor: "#8FA8C8",
    bgDim: true,
    textBlur: false,
    fontFamily: "gowun_batang",
    fontSizeStep: 2,
    dialogueColor: "#111111",
    narrationColor: "#4B4742",
    sourceLabel: "LUMIVERSE"
  };

  const PRESETS = [
    { id: "sky_mist", name: "안개 블루", colors: ["#93B1D6", "#B8CCE4"] },
    { id: "sunset_amber", name: "노을 호박", colors: ["#FF9A2E", "#D9480F"] },
    { id: "midnight_violet", name: "밤의 보라", colors: ["#2B2144", "#5B468A"] },
    { id: "paper_cream", name: "미색 종이", colors: ["#F4EFE6", "#E6DEC8"] },
    { id: "blush_petal", name: "연분홍 결", colors: ["#F7E1E3", "#E8C5C9"] },
    { id: "charcoal_noir", name: "딥 차콜", colors: ["#1C1B22", "#2D2A38"] }
  ];

  const FONT_OPTIONS = [
    { id: "gowun_batang", label: "고운바탕 (단아한 소설 명조)", css: '"Gowun Batang", Georgia, serif' },
    { id: "noto_serif", label: "정통 명조 (묵직한 세리프)", css: '"Noto Serif KR", Georgia, serif' },
    { id: "gowun_dodum", label: "고운돋움 (따뜻한 감성 고딕)", css: '"Gowun Dodum", sans-serif' },
    { id: "noto_sans", label: "본고딕 (깔끔한 기본)", css: '"Noto Sans KR", -apple-system, sans-serif' },
    { id: "nanum_pen", label: "나눔펜스크립트 (자연스러운 손글씨)", css: '"Nanum Pen Script", cursive' },
    { id: "gamja_flower", label: "감자꽃 (귀여운 손글씨)", css: '"Gamja Flower", cursive' }
  ];

  const DEFAULT_SWATCHES = [
    "#FFFFFF", "#F3F4F6", "#FDE68A", "#FECDD3", "#DDD6FE", "#BAE6FD",
    "#111111", "#374151", "#504B44", "#7F1D1D", "#1E3A8A", "#4C1D95"
  ];

  function loadCustomSwatches() {
    try {
      const arr = JSON.parse(localStorage.getItem(CUSTOM_SWATCH_KEY) || "[]");
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function saveCustomSwatches(list) {
    try {
      localStorage.setItem(CUSTOM_SWATCH_KEY, JSON.stringify(list));
    } catch (_) {}
  }

  function ensureKoreanFontsLoaded() {
    if (document.getElementById("spindle-kr-webfonts")) return;
    const link = document.createElement("link");
    link.id = "spindle-kr-webfonts";
    link.rel = "stylesheet";
    link.href =
      "https://fonts.googleapis.com/css2?family=Gamja+Flower&family=Gowun+Batang:wght@400;700&family=Gowun+Dodum&family=Nanum+Pen+Script&family=Noto+Sans+KR:wght@400;500;700&family=Noto+Serif+KR:wght@400;600;700&display=swap";
    document.head.appendChild(link);
  }

  ensureKoreanFontsLoaded();

  let uploadedBgImage = null;

  function loadSettings() {
    try {
      const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "null");
      return { ...DEFAULT_SETTINGS, ...(raw || {}) };
    } catch (_) {
      return { ...DEFAULT_SETTINGS };
    }
  }

  function saveSettings(s) {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
    } catch (_) {}
  }

  function getFontCss(fontId, sizePx) {
    const found = FONT_OPTIONS.find((f) => f.id === fontId) || FONT_OPTIONS[0];
    const adjustedSize = fontId === "nanum_pen" || fontId === "gamja_flower" ? Math.round(sizePx * 1.24) : sizePx;
    return `500 ${adjustedSize}px${found.css}`;
  }

  function parseStyledLines(ctx, text, maxWidth) {
    const paragraphs = (text || "").split("\n");
    const resultLines = [];

    for (const para of paragraphs) {
      if (para.trim() === "") {
        resultLines.push([]);
        continue;
      }

      const chars = [];
      let inDialogue = false;
      for (let i = 0; i < para.length; i++) {
        const ch = para[i];
        if (ch === '"' || ch === "“") {
          inDialogue = true;
          chars.push({ ch, isDialogue: true });
        } else if (ch === '"' || ch === "”") {
          chars.push({ ch, isDialogue: true });
          inDialogue = false;
        } else {
          chars.push({ ch, isDialogue: inDialogue });
        }
      }

      let currentLine = [];
      let currentStr = "";

      for (const item of chars) {
        const testStr = currentStr + item.ch;
        if (ctx.measureText(testStr).width > maxWidth && currentLine.length > 0) {
          resultLines.push(currentLine);
          currentLine = item.ch === " " ? [] : [item];
          currentStr = item.ch === " " ? "" : item.ch;
        } else {
          currentLine.push(item);
          currentStr = testStr;
        }
      }
      if (currentLine.length > 0) resultLines.push(currentLine);
    }

    return resultLines;
  }

  function renderCustomCard({ text, charName, settings }) {
    const scale = 2;
    const width = 900;
    let height = 900;
    if (settings.ratio === "2:3") height = 1350;
    else if (settings.ratio === "3:4") height = 1200;

    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = height * scale;

    const c = canvas.getContext("2d");
    c.scale(scale, scale);

    // 1. 배경 렌더링
    if (settings.bgType === "image" && uploadedBgImage) {
      const imgRatio = uploadedBgImage.width / uploadedBgImage.height;
      const boxRatio = width / height;
      let drawW = width;
      let drawH = height;
      let offsetX = 0;
      let offsetY = 0;

      if (imgRatio > boxRatio) {
        drawW = height * imgRatio;
        offsetX = (width - drawW) / 2;
      } else {
        drawH = width / imgRatio;
        offsetY = (height - drawH) / 2;
      }
      c.drawImage(uploadedBgImage, offsetX, offsetY, drawW, drawH);
    } else if (settings.bgType === "color") {
      c.fillStyle = settings.bgColor || "#8FA8C8";
      c.fillRect(0, 0, width, height);
    } else {
      const preset = PRESETS.find((p) => p.id === settings.bgPreset) || PRESETS[0];
      const grad = c.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, preset.colors[0]);
      grad.addColorStop(1, preset.colors[1]);
      c.fillStyle = grad;
      c.fillRect(0, 0, width, height);
    }

    // 2. 배경 보정
    if (settings.bgDim) {
      const isLightText = !isColorDark(settings.dialogueColor) && !isColorDark(settings.narrationColor);
      c.fillStyle = isLightText ? "rgba(12, 12, 18, 0.38)" : "rgba(255, 255, 255, 0.28)";
      c.fillRect(0, 0, width, height);
    }

    const padX = 76;
    const topY = 74;
    const bottomY = height - 66;
    const maxTextWidth = width - padX * 2;

    // 3. 상단 출처
    c.fillStyle = settings.narrationColor;
    c.globalAlpha = 0.72;
    c.font = `600 20px -apple-system, BlinkMacSystemFont, sans-serif`;
    c.textBaseline = "top";
    c.fillText((settings.sourceLabel || "LUMIVERSE").toUpperCase(), padX, topY);
    c.globalAlpha = 1.0;

    // 4. 본문 폰트 설정
    const sizeMap = { 1: 24, 2: 28, 3: 33, 4: 38 };
    const fontSize = sizeMap[settings.fontSizeStep] || 28;
    const lineHeight = Math.round(fontSize * 1.72);

    c.font = getFontCss(settings.fontFamily, fontSize);
    const lines = parseStyledLines(c, text.trim(), maxTextWidth);

    const contentTopMin = topY + 56;
    const contentBottomMax = bottomY - 56;
    const availableH = contentBottomMax - contentTopMin;
    const totalTextH = lines.reduce((acc, l) => acc + (l.length === 0 ? lineHeight * 0.55 : lineHeight), 0);

    let startY = contentTopMin;
    if (totalTextH < availableH) {
      startY = contentTopMin + (availableH - totalTextH) * 0.35;
    }

    // 5. 글자 주변 블러
    if (settings.textBlur && lines.length > 0) {
      const boxPadX = 28;
      const boxPadY = 24;
      const boxX = padX - boxPadX;
      const boxY = Math.max(contentTopMin - 12, startY - boxPadY);
      const boxW = maxTextWidth + boxPadX * 2;
      const boxH = Math.min(availableH + 16, totalTextH + boxPadY * 2);

      const isLightText = !isColorDark(settings.dialogueColor);
      c.save();
      c.fillStyle = isLightText ? "rgba(18, 18, 26, 0.46)" : "rgba(255, 255, 255, 0.54)";
      roundRectPath(c, boxX, boxY, boxW, boxH, 22);
      c.fill();
      c.restore();
    }

    // 6. 대사 / 지문 색상 렌더링
    let y = startY;
    for (const line of lines) {
      if (y + lineHeight > contentBottomMax + 10) break;
      if (line.length === 0) {
        y += lineHeight * 0.55;
        continue;
      }
      let x = padX;
      for (const token of line) {
        c.fillStyle = token.isDialogue ? settings.dialogueColor : settings.narrationColor;
        c.fillText(token.ch, x, y);
        x += c.measureText(token.ch).width;
      }
      y += lineHeight;
    }

    // 7. 우측 하단 캐릭터 이름
    if (charName) {
      c.textAlign = "right";
      c.fillStyle = settings.narrationColor;
      c.globalAlpha = 0.85;
      c.font = `600 22px -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", sans-serif`;
      c.fillText(charName, width - padX, bottomY);
      c.globalAlpha = 1.0;
      c.textAlign = "left";
    }

    return canvas;
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function isColorDark(hex) {
    const clean = (hex || "#000000").replace("#", "");
    if (clean.length < 6) return true;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return 0.299 * r + 0.587 * g + 0.114 * b < 140;
  }

  // HSV(색조, 채도, 값/밝기) <-> HEX 변환 유틸리티
  function hexToHsv(hex) {
    const clean = (hex || "#FFFFFF").replace("#", "");
    const r = (parseInt(clean.slice(0, 2), 16) || 0) / 255;
    const g = (parseInt(clean.slice(2, 4), 16) || 0) / 255;
    const b = (parseInt(clean.slice(4, 6), 16) || 0) / 255;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const d = max - min;
    let h = 0;
    const s = max === 0 ? 0 : d / max;
    const v = max;

    if (d !== 0) {
      switch (max) {
        case r:
          h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
          break;
        case g:
          h = ((b - r) / d + 2) / 6;
          break;
        case b:
          h = ((r - g) / d + 4) / 6;
          break;
      }
    }
    return {
      h: Math.round(h * 360),
      s: Math.round(s * 100),
      v: Math.round(v * 100)
    };
  }

  function hsvToHex(h, s, v) {
    const H = ((h % 360) + 360) % 360;
    const S = Math.max(0, Math.min(100, s)) / 100;
    const V = Math.max(0, Math.min(100, v)) / 100;

    const c = V * S;
    const x = c * (1 - Math.abs(((H / 60) % 2) - 1));
    const m = V - c;

    let r1 = 0, g1 = 0, b1 = 0;
    if (H < 60) { r1 = c; g1 = x; b1 = 0; }
    else if (H < 120) { r1 = x; g1 = c; b1 = 0; }
    else if (H < 180) { r1 = 0; g1 = c; b1 = x; }
    else if (H < 240) { r1 = 0; g1 = x; b1 = c; }
    else if (H < 300) { r1 = x; g1 = 0; b1 = c; }
    else { r1 = c; g1 = 0; b1 = x; }

    const toHex = (n) => Math.round((n + m) * 255).toString(16).padStart(2, "0").toUpperCase();
    return `#${toHex(r1)}${toHex(g1)}${toHex(b1)}`;
  }

  // 색조 · 채도 · 값(밝기) 슬라이더 + 나만의 색상 추가/삭제 기능이 포함된 컬러피커
  function openHsvColorPicker({ title, initialColor, onSelect }) {
    const existing = document.getElementById("scq-color-popup");
    if (existing) existing.remove();

    let currentHex = (initialColor || "#FFFFFF").toUpperCase();
    if (!/^#[0-9A-F]{6}$/.test(currentHex)) currentHex = "#FFFFFF";
    let hsv = hexToHsv(currentHex);
    let customSwatches = loadCustomSwatches();

    const overlay = document.createElement("div");
    overlay.id = "scq-color-popup";
    overlay.setAttribute(
      "style",
      [
        "position: fixed !important",
        "inset: 0 !important",
        "background: rgba(0, 0, 0, 0.74) !important",
        "z-index: 2147483647 !important",
        "display: flex !important",
        "align-items: center !important",
        "justify-content: center !important",
        "padding: 18px !important",
        "box-sizing: border-box !important"
      ].join(";")
    );

    overlay.innerHTML = `
      <div style="
        width:100%; max-width:340px; max-height:90vh; overflow-y:auto;
        background:#ffffff; border-radius:20px; padding:20px 18px; color:#111827;
        font-family:-apple-system, BlinkMacSystemFont, sans-serif;
        display:flex; flex-direction:column; gap:14px;
        box-shadow:0 24px 50px rgba(0,0,0,0.65);
      ">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <span style="font-size:18px; font-weight:700; color:#111827;">${title}</span>
          <button id="scq-cp-add-swatch" type="button" style="
            background:#eff6ff; border:1px solid #bfdbfe; border-radius:8px;
            color:#2563eb; font-size:12px; font-weight:700; padding:5px 10px; cursor:pointer;
          ">+ 나만의 색 추가</button>
        </div>

        <!-- 색조 (Hue) -->
        <div style="display:flex; flex-direction:column; gap:6px;">
          <div style="display:flex; justify-content:space-between; font-size:13px; font-weight:600; color:#374151;">
            <span>색조</span>
            <span id="scq-hsv-h-val">${hsv.h}°</span>
          </div>
          <input id="scq-hsv-h" type="range" min="0" max="360" value="${hsv.h}" style="
            width:100%; height:18px; border-radius:9px; appearance:none; -webkit-appearance:none;
            background: linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%);
            outline:none; cursor:pointer;
          " />
        </div>

        <!-- 채도 (Saturation) -->
        <div style="display:flex; flex-direction:column; gap:6px;">
          <div style="display:flex; justify-content:space-between; font-size:13px; font-weight:600; color:#374151;">
            <span>채도</span>
            <span id="scq-hsv-s-val">${hsv.s}%</span>
          </div>
          <input id="scq-hsv-s" type="range" min="0" max="100" value="${hsv.s}" style="
            width:100%; height:18px; border-radius:9px; appearance:none; -webkit-appearance:none;
            outline:none; cursor:pointer; border:1px solid #e5e7eb;
          " />
        </div>

        <!-- 값 / 밝기 (Value / Brightness) -->
        <div style="display:flex; flex-direction:column; gap:6px;">
          <div style="display:flex; justify-content:space-between; font-size:13px; font-weight:600; color:#374151;">
            <span>값 (밝기)</span>
            <span id="scq-hsv-v-val">${hsv.v}%</span>
          </div>
          <input id="scq-hsv-v" type="range" min="0" max="100" value="${hsv.v}" style="
            width:100%; height:18px; border-radius:9px; appearance:none; -webkit-appearance:none;
            outline:none; cursor:pointer; border:1px solid #e5e7eb;
          " />
        </div>

        <!-- 선택한 색상 미리보기 + HEX 코드 입력 -->
        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; padding-top:2px;">
          <div style="display:flex; align-items:center; gap:8px;">
            <span style="font-size:13px; font-weight:600; color:#374151;">선택한 색상</span>
            <div id="scq-cp-preview" style="
              width:34px; height:34px; border-radius:8px; border:1px solid #d1d5db;
              background:${currentHex};
            "></div>
          </div>
          <input id="scq-cp-hex" type="text" maxlength="7" value="${currentHex}" style="
            width:94px; background:#f3f4f6; border:1px solid #d1d5db; border-radius:8px;
            padding:7px 9px; color:#111827; font-family:monospace; font-size:13px; font-weight:600; text-align:center;
          " />
        </div>

        <!-- 저장된 나만의 색상 + 기본 추천 팔레트 -->
        <div style="display:flex; flex-direction:column; gap:6px;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span style="font-size:12px; font-weight:700; color:#4b5563;">팔레트 (추가한 색은 길게 눌러 삭제)</span>
          </div>
          <div id="scq-swatch-grid" style="display:grid; grid-template-columns:repeat(6, 1fr); gap:7px;"></div>
        </div>

        <!-- 하단 취소 / 설정 -->
        <div style="display:flex; justify-content:flex-end; gap:16px; padding-top:4px;">
          <button id="scq-cp-cancel" type="button" style="
            background:transparent; border:none; color:#4b5563; font-size:15px; font-weight:700; cursor:pointer; padding:6px 10px;
          ">취소</button>
          <button id="scq-cp-ok" type="button" style="
            background:transparent; border:none; color:#2563eb; font-size:15px; font-weight:700; cursor:pointer; padding:6px 10px;
          ">설정</button>
        </div>
      </div>
    `;

    document.documentElement.appendChild(overlay);

    const hInput = overlay.querySelector("#scq-hsv-h");
    const sInput = overlay.querySelector("#scq-hsv-s");
    const vInput = overlay.querySelector("#scq-hsv-v");
    const hVal = overlay.querySelector("#scq-hsv-h-val");
    const sVal = overlay.querySelector("#scq-hsv-s-val");
    const vVal = overlay.querySelector("#scq-hsv-v-val");
    const preview = overlay.querySelector("#scq-cp-preview");
    const hexInput = overlay.querySelector("#scq-cp-hex");
    const swatchGrid = overlay.querySelector("#scq-swatch-grid");
    const addSwatchBtn = overlay.querySelector("#scq-cp-add-swatch");

    function renderSwatches() {
      swatchGrid.innerHTML = "";
      // 1. 사용자가 직접 추가한 색상 먼저 표시
      customSwatches.forEach((hex, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.title = `${hex} (길게 눌러 삭제)`;
        btn.style.cssText = `
          position:relative; width:100%; aspect-ratio:1/1; border-radius:8px;
          background:${hex}; border:2px solid #3b82f6; cursor:pointer;
        `;
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          hsv = hexToHsv(hex);
          syncUI();
        });
        let pressTimer = null;
        btn.addEventListener("pointerdown", () => {
          pressTimer = setTimeout(() => {
            customSwatches.splice(idx, 1);
            saveCustomSwatches(customSwatches);
            renderSwatches();
          }, 550);
        });
        btn.addEventListener("pointerup", () => clearTimeout(pressTimer));
        btn.addEventListener("pointerleave", () => clearTimeout(pressTimer));
        swatchGrid.appendChild(btn);
      });

      // 2. 기본 추천 색상 표시
      DEFAULT_SWATCHES.forEach((hex) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.title = hex;
        btn.style.cssText = `
          width:100%; aspect-ratio:1/1; border-radius:8px;
          background:${hex}; border:1px solid #d1d5db; cursor:pointer;
        `;
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          hsv = hexToHsv(hex);
          syncUI();
        });
        swatchGrid.appendChild(btn);
      });
    }

    function syncUI() {
      currentHex = hsvToHex(hsv.h, hsv.s, hsv.v);
      const pureHueColor = hsvToHex(hsv.h, 100, 100);
      const satEndColor = hsvToHex(hsv.h, 100, hsv.v);
      const satStartColor = hsvToHex(hsv.h, 0, hsv.v);

      sInput.style.background = `linear-gradient(to right, ${satStartColor} 0\%,${satEndColor} 100%)`;
      vInput.style.background = `linear-gradient(to right, #000000 0%, ${pureHueColor} 100%)`;

      hInput.value = hsv.h;
      sInput.value = hsv.s;
      vInput.value = hsv.v;
      hVal.textContent = `${hsv.h}°`; sVal.textContent = `${hsv.s}%`;
      vVal.textContent = `${hsv.v}\%`;  preview.style.background = currentHex; hexInput.value = currentHex; }  renderSwatches(); syncUI();  hInput.addEventListener("input", () => { hsv.h = parseInt(hInput.value, 10); // 색조만 움직였는데 밝기/채도가 0이라 색이 안 보이면 자동으로 85\%로 올려줌 if (hsv.v === 0) hsv.v = 85; if (hsv.s === 0) hsv.s = 80; syncUI(); });  sInput.addEventListener("input", () => { hsv.s = parseInt(sInput.value, 10); if (hsv.v === 0) hsv.v = 85; syncUI(); });  vInput.addEventListener("input", () => { hsv.v = parseInt(vInput.value, 10); syncUI(); });  hexInput.addEventListener("input", () => { let val = hexInput.value.trim(); if (!val.startsWith("#")) val = "#" + val; if (/^#[0-9A-Fa-f]{6}$/.test(val)) { hsv = hexToHsv(val); currentHex = val.toUpperCase(); preview.style.background = currentHex; hInput.value = hsv.h; sInput.value = hsv.s; vInput.value = hsv.v; hVal.textContent = `${hsv.h}°`;
        sVal.textContent = `${hsv.s}\%`; vVal.textContent = `${hsv.v}%`;
      }
    });

    addSwatchBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!customSwatches.includes(currentHex)) {
        customSwatches.unshift(currentHex);
        if (customSwatches.length > 18) customSwatches.pop();
        saveCustomSwatches(customSwatches);
        renderSwatches();
      }
      addSwatchBtn.textContent = "추가됨!";
      setTimeout(() => {
        addSwatchBtn.textContent = "+ 나만의 색 추가";
      }, 1000);
    });

    overlay.querySelector("#scq-cp-cancel").addEventListener("click", (e) => {
      e.stopPropagation();
      overlay.remove();
    });

    overlay.querySelector("#scq-cp-ok").addEventListener("click", (e) => {
      e.stopPropagation();
      onSelect(currentHex);
      overlay.remove();
    });

    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) overlay.remove();
    });
  }

  function safeCloseModal(modal) {
    if (!modal || modal.dataset.closing === "1") return;
    modal.dataset.closing = "1";
    modal.style.opacity = "0";
    setTimeout(() => modal.remove(), 150);
  }

  function openCustomQuoteModal(selectedText, detectedCharName) {
    const existing = document.getElementById("spindle-custom-quote-modal");
    if (existing) existing.remove();

    ensureKoreanFontsLoaded();

    let settings = loadSettings();
    let currentText = selectedText;
    let currentChar = detectedCharName;
    const openedAt = Date.now();

    const modal = document.createElement("div");
    modal.id = "spindle-custom-quote-modal";
    modal.setAttribute(
      "style",
      [
        "position: fixed !important",
        "inset: 0 !important",
        "width: 100vw !important",
        "height: 100vh !important",
        "background: rgba(8, 8, 12, 0.88) !important",
        "backdrop-filter: blur(8px) !important",
        "z-index: 2147483647 !important",
        "display: flex !important",
        "align-items: center !important",
        "justify-content: center !important",
        "padding: 12px !important",
        "box-sizing: border-box !important",
        "pointer-events: auto !important",
        "transition: opacity 0.12s ease !important"
      ].join(";")
    );

    const fontSizeLabels = { 1: "작게", 2: "보통", 3: "크게", 4: "아주 크게" };

    modal.innerHTML = `
      <div style="
        width: 100%; max-width: 420px; max-height: 92vh; overflow-y: auto;
        background: #1d1c22; border: 1px solid rgba(255,255,255,0.12);
        border-radius: 22px; padding: 20px 18px; color: #f3f4f6;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        box-shadow: 0 24px 54px rgba(0, 0, 0, 0.8);
        display: flex; flex-direction: column; gap: 16px;
      ">
        <!-- 헤더 -->
        <div style="display:flex; justify-content:space-between; align-items:flex-start;">
          <div>
            <div style="font-size:19px; font-weight:700; color:#ffffff;">카드 만들기</div>
            <div style="font-size:12px; color:#9ca3af; margin-top:4px; line-height:1.4;">
              마음에 드는 문장을 카드로 저장해요. 내용이 길어지면 글자 크기 조절이 어려울 수 있어요.
            </div>
          </div>
          <button id="scq-close" type="button" style="
            background:transparent; border:none; color:#d1d5db; font-size:22px; cursor:pointer; padding:2px 6px;
          ">✕</button>
        </div>

        <!-- 설정 초기화 -->
        <div style="display:flex; justify-content:flex-end; margin-top:-6px;">
          <button id="scq-reset" type="button" style="
            background:transparent; border:none; color:#d1d5db; font-size:12px; font-weight:600; cursor:pointer; padding:2px 4px;
          ">설정 초기화</button>
        </div>

        <!-- 미리보기 캔버스 이미지 -->
        <div style="
          width:100%; background:#131217; border-radius:14px; padding:12px; box-sizing:border-box;
          display:flex; justify-content:center; align-items:center;
        ">
          <img id="scq-preview-img" style="max-width:100%; max-height:270px; width:auto; height:auto; border-radius:6px; display:block;" />
        </div>

        <!-- 이미지 비율 -->
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <span style="font-size:14px; font-weight:700; color:#fff;">이미지 비율</span>
          <div style="display:flex; gap:8px;">
            ${["1:1", "2:3", "3:4"]
              .map(
                (r) => `
              <button class="scq-ratio-btn" data-ratio="${r}" type="button" style="
                padding:7px 16px; border-radius:999px; font-size:13px; font-weight:700; cursor:pointer;
                border:1px solid #3f3f46; background:transparent; color:#d4d4d8;
              ">${r}</button>
            `
              )
              .join("")}
          </div>
        </div>

        <!-- 배경 -->
        <div style="display:flex; flex-direction:column; gap:10px;">
          <span style="font-size:14px; font-weight:700; color:#fff;">배경</span>
          <div style="display:flex; gap:8px; align-items:center; overflow-x:auto; padding-bottom:2px;">
            <label style="
              width:48px; height:48px; flex-shrink:0; border-radius:10px; background:#27272a;
              border:1px solid #3f3f46; display:flex; align-items:center; justify-content:center;
              cursor:pointer; color:#e4e4e7; font-size:18px;
            " title="갤러리에서 이미지 선택">
              🖼️+
              <input id="scq-bg-file" type="file" accept="image/*" style="display:none;" />
            </label>

            <button id="scq-bg-color-btn" type="button" style="
              width:48px; height:48px; flex-shrink:0; border-radius:10px;
              background: conic-gradient(red, yellow, lime, aqua, blue, magenta, red);
              border:1px solid #3f3f46; display:flex; align-items:center; justify-content:center;
              cursor:pointer; color:#fff; font-weight:700; font-size:18px; text-shadow:0 1px 3px #000;
            " title="배경 단색 선택">+</button>

            ${PRESETS.map(
              (p) => `
              <button class="scq-preset-btn" data-preset="${p.id}" type="button" title="${p.name}" style="
                width:48px; height:48px; flex-shrink:0; border-radius:10px; border:2px solid transparent;
                background: linear-gradient(135deg, ${p.colors[0]}, ${p.colors[1]}); cursor:pointer;
              "></button>
            `
            ).join("")}
          </div>
        </div>

        <!-- 배경 보정 & 글자 주변 블러 토글 -->
        <div style="display:flex; flex-direction:column; gap:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span style="font-size:14px; font-weight:600; color:#f3f4f6;">배경 보정</span>
            <input id="scq-dim-toggle" type="checkbox" ${settings.bgDim ?
