export function setup(ctx) {
  const SETTINGS_KEY = "spindle_custom_quote_settings_v1";

  const DEFAULT_SETTINGS = {
    ratio: "1:1", // "1:1" | "2:3" | "3:4"
    bgType: "preset", // "preset" | "color" | "image"
    bgPreset: "sky_mist",
    bgColor: "#8FA8C8",
    bgDim: true, // 배경 보정
    textBlur: false, // 글자 주변 블러
    fontFamily: "serif", // "serif" | "sans" | "hand"
    fontSizeStep: 2, // 1: 작게, 2: 보통, 3: 크게, 4: 아주 크게
    dialogueColor: "#111111",
    narrationColor: "#4B4742",
    sourceLabel: "LUMIVERSE"
  };

  const PRESETS = [
    { id: "sky_mist", name: "안개 블루", colors: ["#93B1D6", "#B8CCE4"] },
    { id: "sunset_amber", name: "노을 호박", colors: ["#FF9A2E", "#D9480F"] },
    { id: "midnight_violet", name: "밤의 보라", colors: ["#2B2144", "#5B468A"] },
    { id: "paper_cream", name: "미색 종이", colors: ["#F4EFE6", "#E6DEC8"] },
    { id: "blush_petal", name: "연분홍 결", colors: ["#F7E1E3", "#E8C5C9"] }
  ];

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

  function getFontCss(type, sizePx) {
    if (type === "serif") {
      return `500 ${sizePx}px "Noto Serif KR", "Batang", "AppleMyungjo", Georgia, serif`;
    }
    if (type === "hand") {
      return `500 ${sizePx}px "Nanum Pen Script", "KyoboHand", "Apple SD Gothic Neo", cursive, sans-serif`;
    }
    return `500 ${sizePx}px -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Pretendard", sans-serif`;
  }

  // 문장을 대사("...")와 지문 토큰으로 분리해 줄바꿈 계산
  function parseStyledLines(ctx, text, maxWidth) {
    const paragraphs = (text || "").split("\n");
    const resultLines = [];

    for (const para of paragraphs) {
      if (para.trim() === "") {
        resultLines.push([]);
        continue;
      }

      // 따옴표(" ", “ ”) 구간 판별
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

  // 고해상도 커스텀 발췌 카드 렌더링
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

    // 2. 배경 보정 (가독성 톤 보정 오버레이)
    if (settings.bgDim) {
      const isLightText =
        isColorDark(settings.dialogueColor) === false &&
        isColorDark(settings.narrationColor) === false;
      c.fillStyle = isLightText ? "rgba(12, 12, 18, 0.36)" : "rgba(255, 255, 255, 0.28)";
      c.fillRect(0, 0, width, height);
    }

    const padX = 76;
    const topY = 74;
    const bottomY = height - 66;
    const maxTextWidth = width - padX * 2;

    // 3. 상단 출처 워터마크
    c.fillStyle = settings.narrationColor;
    c.globalAlpha = 0.72;
    c.font = `600 20px -apple-system, BlinkMacSystemFont, sans-serif`;
    c.textBaseline = "top";
    c.fillText((settings.sourceLabel || "LUMIVERSE").toUpperCase(), padX, topY);
    c.globalAlpha = 1.0;

    // 4. 본문 폰트 크기 설정
    const sizeMap = { 1: 24, 2: 28, 3: 33, 4: 38 };
    const fontSize = sizeMap[settings.fontSizeStep] || 28;
    const lineHeight = Math.round(fontSize * 1.72);

    c.font = getFontCss(settings.fontFamily, fontSize);
    const lines = parseStyledLines(c, text.trim(), maxTextWidth);

    // 텍스트 영역 높이 및 수직 중앙 정렬 보정
    const contentTopMin = topY + 56;
    const contentBottomMax = bottomY - 56;
    const availableH = contentBottomMax - contentTopMin;
    const totalTextH = lines.reduce((acc, l) => acc + (l.length === 0 ? lineHeight * 0.55 : lineHeight), 0);

    let startY = contentTopMin;
    if (totalTextH < availableH) {
      startY = contentTopMin + (availableH - totalTextH) * 0.35;
    }

    // 5. 글자 주변 블러 (텍스트 영역 반투명 글래스 패널)
    if (settings.textBlur && lines.length > 0) {
      const boxPadX = 28;
      const boxPadY = 24;
      const boxX = padX - boxPadX;
      const boxY = Math.max(contentTopMin - 12, startY - boxPadY);
      const boxW = maxTextWidth + boxPadX * 2;
      const boxH = Math.min(availableH + 16, totalTextH + boxPadY * 2);

      const isLightText = !isColorDark(settings.dialogueColor);
      c.save();
      c.fillStyle = isLightText ? "rgba(18, 18, 26, 0.45)" : "rgba(255, 255, 255, 0.52)";
      roundRectPath(c, boxX, boxY, boxW, boxH, 22);
      c.fill();
      c.restore();
    }

    // 6. 대사 / 지문 색상 구분 렌더링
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
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    return luma < 140;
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
            <!-- 갤러리 이미지 업로드 -->
            <label style="
              width:48px; height:48px; flex-shrink:0; border-radius:10px; background:#27272a;
              border:1px solid #3f3f46; display:flex; align-items:center; justify-content:center;
              cursor:pointer; color:#e4e4e7; font-size:18px;
            " title="갤러리에서 이미지 선택">
              🖼️+
              <input id="scq-bg-file" type="file" accept="image/*" style="display:none;" />
            </label>

            <!-- 단색 컬러 피커 -->
            <label style="
              width:48px; height:48px; flex-shrink:0; border-radius:10px;
              background: conic-gradient(red, yellow, lime, aqua, blue, magenta, red);
              border:1px solid #3f3f46; display:flex; align-items:center; justify-content:center;
              cursor:pointer; color:#fff; font-weight:700; font-size:18px; text-shadow:0 1px 3px #000;
            " title="배경 단색 선택">
              +
              <input id="scq-bg-color" type="color" value="${settings.bgColor}" style="opacity:0; width:0; height:0; position:absolute;" />
            </label>

            <!-- 내장 감성 프리셋 -->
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
            <input id="scq-dim-toggle" type="checkbox" ${settings.bgDim ? "checked" : ""} style="width:20px; height:20px; accent-color:#ec4899; cursor:pointer;" />
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span style="font-size:14px; font-weight:600; color:#f3f4f6;">글자 주변 블러</span>
            <input id="scq-blur-toggle" type="checkbox" ${settings.textBlur ? "checked" : ""} style="width:20px; height:20px; accent-color:#ec4899; cursor:pointer;" />
          </div>
        </div>

        <!-- 폰트 -->
        <div style="display:flex; flex-direction:column; gap:8px;">
          <span style="font-size:14px; font-weight:700; color:#fff;">폰트</span>
          <select id="scq-font-select" style="
            width:100%; background:#27272a; border:1px solid #3f3f46; border-radius:10px;
            padding:11px 12px; color:#f4f4f5; font-size:14px; outline:none;
          ">
            <option value="serif" ${settings.fontFamily === "serif" ? "selected" : ""}>바탕체 (명조 감성)</option>
            <option value="sans" ${settings.fontFamily === "sans" ? "selected" : ""}>고딕체 (깔끔한 기본)</option>
            <option value="hand" ${settings.fontFamily === "hand" ? "selected" : ""}>손글씨체 (부드러운 필기)</option>
          </select>
        </div>

        <!-- 글자 크기 슬라이더 -->
        <div style="display:flex; flex-direction:column; gap:8px;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span style="font-size:14px; font-weight:700; color:#fff;">글자 크기</span>
            <span id="scq-size-badge" style="
              background:#27272a; border-radius:8px; padding:4px 10px; font-size:12px; color:#e4e4e7;
            ">${fontSizeLabels[settings.fontSizeStep] || "보통"}</span>
          </div>
          <input id="scq-size-range" type="range" min="1" max="4" step="1" value="${settings.fontSizeStep}" style="
            width:100%; accent-color:#f43f5e; cursor:pointer;
          " />
        </div>

        <!-- 색상 (대사 / 지문 분리) -->
        <div style="display:flex; flex-direction:column; gap:8px;">
          <span style="font-size:14px; font-weight:700; color:#fff;">색상</span>
          <div style="display:flex; gap:12px; align-items:center;">
            <label style="flex:1; display:flex; align-items:center; gap:8px; background:#27272a; padding:8px 10px; border-radius:10px; cursor:pointer;">
              <span style="font-size:12px; color:#a1a1aa;">대사</span>
              <input id="scq-dialogue-color" type="color" value="${settings.dialogueColor}" style="width:26px; height:26px; border:none; background:transparent; cursor:pointer;" />
              <span id="scq-dialogue-hex" style="font-size:12px; color:#e4e4e7; font-family:monospace;">${settings.dialogueColor.toUpperCase()}</span>
            </label>
            <label style="flex:1; display:flex; align-items:center; gap:8px; background:#27272a; padding:8px 10px; border-radius:10px; cursor:pointer;">
              <span style="font-size:12px; color:#a1a1aa;">지문</span>
              <input id="scq-narration-color" type="color" value="${settings.narrationColor}" style="width:26px; height:26px; border:none; background:transparent; cursor:pointer;" />
              <span id="scq-narration-hex" style="font-size:12px; color:#e4e4e7; font-family:monospace;">${settings.narrationColor.toUpperCase()}</span>
            </label>
          </div>
        </div>

        <!-- 추가 옵션 (문구 편집 / 출처 / 캐릭터명) -->
        <details style="background:#27272a; border-radius:12px; padding:10px 12px;">
          <summary style="font-size:13px; font-weight:600; color:#e4e4e7; cursor:pointer; text-align:center;">
            추가 옵션 (문구·캐릭터명·출처 수정)
          </summary>
          <div style="display:flex; flex-direction:column; gap:8px; margin-top:10px;">
            <textarea id="scq-text-edit" rows="3" style="
              width:100%; box-sizing:border-box; background:#18181b; border:1px solid #3f3f46;
              border-radius:8px; padding:8px; color:#f4f4f5; font-size:12px; line-height:1.5; font-family:inherit;
            "></textarea>
            <div style="display:flex; gap:8px;">
              <input id="scq-source-edit" type="text" placeholder="상단 출처" value="${settings.sourceLabel}" style="
                flex:1; min-width:0; box-sizing:border-box; background:#18181b; border:1px solid #3f3f46;
                border-radius:8px; padding:7px 9px; color:#e4e4e7; font-size:12px;
              " />
              <input id="scq-char-edit" type="text" placeholder="캐릭터 이름" value="${currentChar}" style="
                flex:1; min-width:0; box-sizing:border-box; background:#18181b; border:1px solid #3f3f46;
                border-radius:8px; padding:7px 9px; color:#e4e4e7; font-size:12px;
              " />
            </div>
          </div>
        </details>

        <!-- 하단 취소 / 저장 버튼 -->
        <div style="display:flex; gap:10px; margin-top:2px;">
          <button id="scq-cancel" type="button" style="
            flex:1; padding:13px 0; border-radius:12px; border:none;
            background:#3f3f46; color:#ffffff; font-size:14px; font-weight:700; cursor:pointer;
          ">취소</button>
          <button id="scq-save" type="button" style="
            flex:1; padding:13px 0; border-radius:12px; border:none;
            background:#e11d48; color:#ffffff; font-size:14px; font-weight:700; cursor:pointer;
          ">저장</button>
        </div>
      </div>
    `;

    document.documentElement.appendChild(modal);

    const previewImg = modal.querySelector("#scq-preview-img");
    const textEdit = modal.querySelector("#scq-text-edit");
    const sourceEdit = modal.querySelector("#scq-source-edit");
    const charEdit = modal.querySelector("#scq-char-edit");
    const sizeBadge = modal.querySelector("#scq-size-badge");
    const dHex = modal.querySelector("#scq-dialogue-hex");
    const nHex = modal.querySelector("#scq-narration-hex");
    const saveBtn = modal.querySelector("#scq-save");

    textEdit.value = selectedText;
    let latestCanvas = null;

    function refreshUI() {
      saveSettings(settings);

      modal.querySelectorAll(".scq-ratio-btn").forEach((btn) => {
        const active = btn.dataset.ratio === settings.ratio;
        btn.style.background = active ? "#ffffff" : "transparent";
        btn.style.color = active ? "#111827" : "#d4d4d8";
        btn.style.borderColor = active ? "#ffffff" : "#3f3f46";
      });

      modal.querySelectorAll(".scq-preset-btn").forEach((btn) => {
        const active = settings.bgType === "preset" && btn.dataset.preset === settings.bgPreset;
        btn.style.borderColor = active ? "#ffffff" : "transparent";
      });

      sizeBadge.textContent = fontSizeLabels[settings.fontSizeStep] || "보통";
      dHex.textContent = settings.dialogueColor.toUpperCase();
      nHex.textContent = settings.narrationColor.toUpperCase();

      latestCanvas = renderCustomCard({
        text: currentText || "발췌할 문구를 입력해 주세요.",
        charName: currentChar,
        settings
      });
      previewImg.src = latestCanvas.toDataURL("image/png");
    }

    refreshUI();

    // 비율 선택
    modal.querySelectorAll(".scq-ratio-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        settings.ratio = btn.dataset.ratio;
        refreshUI();
      });
    });

    // 프리셋 배경 선택
    modal.querySelectorAll(".scq-preset-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        settings.bgType = "preset";
        settings.bgPreset = btn.dataset.preset;
        refreshUI();
      });
    });

    // 단색 배경 선택
    modal.querySelector("#scq-bg-color").addEventListener("input", (e) => {
      settings.bgType = "color";
      settings.bgColor = e.target.value;
      refreshUI();
    });

    // 갤러리 이미지 업로드
    modal.querySelector("#scq-bg-file").addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          uploadedBgImage = img;
          settings.bgType = "image";
          refreshUI();
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });

    // 배경 보정 & 블러 토글
    modal.querySelector("#scq-dim-toggle").addEventListener("change", (e) => {
      settings.bgDim = e.target.checked;
      refreshUI();
    });
    modal.querySelector("#scq-blur-toggle").addEventListener("change", (e) => {
      settings.textBlur = e.target.checked;
      refreshUI();
    });

    // 폰트 & 글자 크기
    modal.querySelector("#scq-font-select").addEventListener("change", (e) => {
      settings.fontFamily = e.target.value;
      refreshUI();
    });
    modal.querySelector("#scq-size-range").addEventListener("input", (e) => {
      settings.fontSizeStep = parseInt(e.target.value, 10) || 2;
      refreshUI();
    });

    // 대사/지문 색상
    modal.querySelector("#scq-dialogue-color").addEventListener("input", (e) => {
      settings.dialogueColor = e.target.value;
      refreshUI();
    });
    modal.querySelector("#scq-narration-color").addEventListener("input", (e) => {
      settings.narrationColor = e.target.value;
      refreshUI();
    });

    // 추가 옵션 텍스트 수정
    textEdit.addEventListener("input", (e) => {
      currentText = e.target.value;
      refreshUI();
    });
    sourceEdit.addEventListener("input", (e) => {
      settings.sourceLabel = e.target.value;
      refreshUI();
    });
    charEdit.addEventListener("input", (e) => {
      currentChar = e.target.value;
      refreshUI();
    });

    // 설정 초기화
    modal.querySelector("#scq-reset").addEventListener("click", (e) => {
      e.stopPropagation();
      uploadedBgImage = null;
      settings = { ...DEFAULT_SETTINGS };
      modal.querySelector("#scq-dim-toggle").checked = settings.bgDim;
      modal.querySelector("#scq-blur-toggle").checked = settings.textBlur;
      modal.querySelector("#scq-font-select").value = settings.fontFamily;
      modal.querySelector("#scq-size-range").value = settings.fontSizeStep;
      modal.querySelector("#scq-dialogue-color").value = settings.dialogueColor;
      modal.querySelector("#scq-narration-color").value = settings.narrationColor;
      sourceEdit.value = settings.sourceLabel;
      refreshUI();
    });

    // 이미지 저장
    saveBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!latestCanvas) return;
      const link = document.createElement("a");
      link.download = `custom_quote_${currentChar || "card"}_${Date.now()}.png`;
      link.href = latestCanvas.toDataURL("image/png");
      document.body.appendChild(link);
      link.click();
      link.remove();

      saveBtn.textContent = "저장 완료!";
      setTimeout(() => {
        saveBtn.textContent = "저장";
      }, 1400);
    });

    const blockEvent = (e) => {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
    };

    ["scq-close", "scq-cancel"].forEach((id) => {
      const btn = modal.querySelector(`#${id}`);
      ["pointerdown", "touchstart", "touchend", "click"].forEach((evtName) => {
        btn.addEventListener(evtName, (e) => {
          blockEvent(e);
          if (Date.now() - openedAt < 350) return;
          if (evtName === "click" || evtName === "touchend") {
            safeCloseModal(modal);
          }
        });
      });
    });

    modal.addEventListener("click", (e) => {
      if (Date.now() - openedAt < 350) {
        blockEvent(e);
        return;
      }
      if (e.target === modal) {
        blockEvent(e);
        safeCloseModal(modal);
      }
    });
  }

  // 채팅방 상단 헤더에서 정확한 캐릭터 이름 추출
  function detectCharacterNameFromRoom() {
    try {
      const visibleTexts = Array.from(document.querySelectorAll("header *, nav *, div, span, h1, h2, h3, p")).filter((el) => {
        if (el.children.length > 0) return false;
        const style = window.getComputedStyle(el);
        if (style.display === "none" || style.visibility === "hidden" || parseFloat(style.opacity) === 0) {
          return false;
        }
        const rect = el.getBoundingClientRect();
        return (
          rect.width > 0 &&
          rect.height > 0 &&
          rect.top >= 4 &&
          rect.top <= 68 &&
          rect.left >= 40 &&
          rect.left <= window.innerWidth * 0.68
        );
      });

      const blacklisted = /^(자료|메뉴|설정|채팅|목록|검색|프로필|추론|프리셋|연결|탐색기|weaver|loom|lumiverse|openrouter|gemini|claude|gpt)$/i;

      for (const el of visibleTexts) {
        const txt = (el.textContent || "").trim();
        if (!txt || txt.length > 20 || blacklisted.test(txt)) continue;
        const parentText = (el.parentElement?.parentElement?.innerText || "").trim();
        if (parentText.includes("·") || /gemini|claude|gpt|argon|flash|carbon/i.test(parentText)) {
          return txt;
        }
      }

      if (document.title) {
        const titlePart = document.title.split(/[-|·]/)[0].trim();
        if (titlePart && titlePart.length <= 20 && !blacklisted.test(titlePart)) {
          return titlePart;
        }
      }
    } catch (_) {}
    return "";
  }

  // 기존 '” 발췌' 버튼 옆에 나란히 배치되는 '✨ 커스텀 발췌' 플로팅 버튼
  let customFloatBtn = null;
  let lastSelectedText = "";
  let lastCharName = "";

  function hideCustomFloatingButton() {
    if (customFloatBtn) {
      customFloatBtn.remove();
      customFloatBtn = null;
    }
  }

  function showCustomFloatingButton(rect, selectedText, charName) {
    hideCustomFloatingButton();
    lastSelectedText = selectedText;
    lastCharName = charName;

    const btn = document.createElement("button");
    btn.id = "spindle-custom-drag-quote-btn";
    btn.type = "button";
    btn.textContent = "✨ 커스텀 발췌";

    // 기존 '” 발췌' 버튼이 있으면 그 바로 오른쪽에 배치, 없으면 단독 중앙 배치
    const existingBasicBtn = document.getElementById("spindle-drag-quote-btn");
    const topPos = Math.max(12, rect.top - 46);
    let leftPos = Math.min(
      window.innerWidth - 135,
      Math.max(12, rect.left + rect.width / 2 + 46)
    );

    if (existingBasicBtn) {
      const bRect = existingBasicBtn.getBoundingClientRect();
      if (bRect.width > 0) {
        // 기존 버튼을 살짝 왼쪽으로 당겨 나란히 정렬
        const totalW = bRect.width + 124 + 8;
        const groupStart = Math.min(
          window.innerWidth - totalW - 10,
          Math.max(10, rect.left + rect.width / 2 - totalW / 2)
        );
        existingBasicBtn.style.left = `${groupStart}px`;
        leftPos = groupStart + bRect.width + 8;
      }
    } else {
      leftPos = Math.min(
        window.innerWidth - 135,
        Math.max(12, rect.left + rect.width / 2 - 60)
      );
    }

    btn.setAttribute(
      "style",
      [
        "position: fixed !important",
        `top: ${topPos}px !important`,
        `left: ${leftPos}px !important`,
        "z-index: 2147483646 !important",
        "background: #e11d48 !important",
        "color: #ffffff !important",
        "border: 1px solid rgba(255,255,255,0.28) !important",
        "border-radius: 999px !important",
        "padding: 7px 13px !important",
        "font-size: 13px !important",
        "font-weight: 700 !important",
        "box-shadow: 0 8px 20px rgba(0, 0, 0, 0.5) !important",
        "cursor: pointer !important",
        "pointer-events: auto !important",
        "user-select: none !important",
        "-webkit-user-select: none !important"
      ].join(";")
    );

    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      const textToUse = lastSelectedText;
      const charToUse = lastCharName;
      hideCustomFloatingButton();
      const basicBtn = document.getElementById("spindle-drag-quote-btn");
      if (basicBtn) basicBtn.remove();
      try {
        window.getSelection()?.removeAllRanges();
      } catch (_) {}
      openCustomQuoteModal(textToUse, charToUse);
    });

    document.documentElement.appendChild(btn);
    customFloatBtn = btn;
  }

  let selTimer = null;
  function handleSelectionChange() {
    clearTimeout(selTimer);
    selTimer = setTimeout(() => {
      if (
        document.getElementById("spindle-custom-quote-modal") ||
        document.getElementById("spindle-quote-modal")
      ) {
        hideCustomFloatingButton();
        return;
      }

      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
        hideCustomFloatingButton();
        return;
      }

      const text = sel.toString().trim();
      if (!text || text.length < 2) {
        hideCustomFloatingButton();
        return;
      }

      const range = sel.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      if (!rect || (rect.width === 0 && rect.height === 0)) {
        hideCustomFloatingButton();
        return;
      }

      const charName = detectCharacterNameFromRoom();
      showCustomFloatingButton(rect, text, charName);
    }, 210);
  }

  document.addEventListener("selectionchange", handleSelectionChange);
  document.addEventListener("touchend", handleSelectionChange, { passive: true });
  document.addEventListener("mouseup", handleSelectionChange, { passive: true });
}
