(() => {
  "use strict";

  // Configurações. Todas as posições usam pixels da tela lógica de 720 × 405.
  const CONFIG = {
    width: 720,
    height: 405,
    fps: 15,
    catCellSize: 93,
    spriteScale: 1,
    walkSpeed: 38,
    runSpeed: 165,
    climbSpeed: 54,
    slideSpeed: 94,
    catGravity: 720,
    ballGravity: 790,
    restitution: 0.65,
    wallRestitution: 0.76,
    rollDrag: 3.2,
    ballRadius: 7,
    stopSpeed: 19,
    lowBallHeight: 20,
    huntRange: 48,
    airRange: 88,
    catchRange: 24,
    maxAirReach: 135,
    maxThrowSpeed: 760,
    clickThrow: { x: 156, y: -236 },
    pointerWindow: 105,
    dragThreshold: 6,
    maxStep: 1 / 120,
    walkBounds: { left: 44, right: 676 },
    jumpHeight: 45,
    maxJumpHeight: 108,
    curtainLandingHeight: 26,
    jumpSpeed: 320,
    curtainJumpSpeed: 158,
    fallSpeed: 210,
    durations: {
      walk: [4, 8],
      idle: [3, 7],
      look: [1.8, 3.2],
      sleep: [20, 40],
      deepSleep: [55, 110],
      window: [8, 16],
      loaf: [6, 12],
      hunt: [1.2, 1.8],
      play: [2, 2.6],
      fade: 0.55,
    },
    weights: {
      walk: 42,
      idle: 10,
      toSofa: 7,
      groom: 8,
      sleep: 8,
      climb: 3,
      zoomies: 2,
      yawn: 5,
      stretch: 5,
      scratch: 5,
      toWindow: 5,
    },
    key: { tolerance: 106, fringe: 54 },
    debug: false,
  };

  const SCENE_ANCHORS = {
    floorY: 365,
    sofaPosition: { x: 268, y: 295, approachX: 338 },
    bedPosition: { x: 102, y: 329 },
    curtainBounds: { x: 396, topY: 145, bottomY: 327 },
    clockPosition: { x: 269, y: 123, radius: 12, scale: 0.76 },
    clockWallPatch: { x: 248, y: 99, width: 44, height: 73, sampleX: 243 },
    lightSwitch: { x: 594, y: 204, width: 12, height: 18, pad: 6 },
    windowBounds: { left: 385, right: 565 },
    windowSeat: { x: 452, y: 243, approachX: 452 },
  };

  const BACKGROUND = "./assets/scenes/tarde.webp";
  const CLOCK = "./assets/props/relogio-gato.webp";
  const ROOM_SCENES = [
    {
      id: "madrugada",
      label: "Madrugada",
      start: 4 * 60 + 40,
      src: "./assets/scenes/madrugada.webp",
      catTone: {
        filter: "brightness(0.76) contrast(0.87) saturate(0.76)",
        tint: "rgba(78, 100, 152, 0.22)",
      },
    },
    {
      id: "manha",
      label: "Manhã",
      start: 6 * 60,
      src: "./assets/scenes/manha.webp",
      catTone: { filter: "none", tint: null },
    },
    {
      id: "meio-dia",
      label: "Meio-dia",
      start: 11 * 60 + 30,
      src: "./assets/scenes/meio-dia.webp",
      catTone: { filter: "none", tint: null },
    },
    {
      id: "tarde",
      label: "Tarde",
      start: 14 * 60 + 30,
      src: "./assets/scenes/tarde.webp",
      catTone: { filter: "none", tint: null },
    },
    {
      id: "por-do-sol",
      label: "Pôr do sol",
      start: 17 * 60 + 20,
      src: "./assets/scenes/por-do-sol.webp",
      catTone: {
        filter: "brightness(0.88) contrast(0.94) saturate(0.90)",
        tint: "rgba(116, 86, 134, 0.14)",
      },
    },
    {
      id: "noite-luz-ligada",
      label: "Noite (luz ligada)",
      start: 18 * 60,
      src: "./assets/scenes/noite-luz-ligada.webp",
      catTone: { filter: "none", tint: null },
    },
    {
      id: "noite",
      label: "Noite (luz desligada)",
      start: 23 * 60,
      src: "./assets/scenes/noite.webp",
      catTone: {
        filter: "brightness(0.56) contrast(0.76) saturate(0.58)",
        tint: "rgba(48, 72, 128, 0.38)",
      },
    },
  ];
  const SCENE_BY_ID = Object.fromEntries(ROOM_SCENES.map((s) => [s.id, s]));
  const LIGHT_STORAGE_KEY = "vs-miau-manual-light";

  function isNightMinutes(minutes) {
    return minutes >= 18 * 60 || minutes < 4 * 60 + 40;
  }

  function nightKeyForDate(now = new Date()) {
    const minutes = now.getHours() * 60 + now.getMinutes();
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (minutes < 4 * 60 + 40) d.setDate(d.getDate() - 1);
    return (
      d.getFullYear() +
      "-" +
      String(d.getMonth() + 1).padStart(2, "0") +
      "-" +
      String(d.getDate()).padStart(2, "0")
    );
  }

  function loadManualLight() {
    try {
      const raw = localStorage.getItem(LIGHT_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed && typeof parsed.nightKey === "string" && typeof parsed.on === "boolean") {
        return parsed;
      }
    } catch {}
    return { nightKey: null, on: null };
  }

  function saveManualLight(state) {
    try {
      localStorage.setItem(LIGHT_STORAGE_KEY, JSON.stringify(state));
    } catch {}
  }

  let forcedSceneId = null;
  let manualLight = loadManualLight();

  function sceneForTime(now = new Date()) {
    if (forcedSceneId && SCENE_BY_ID[forcedSceneId]) {
      return SCENE_BY_ID[forcedSceneId];
    }
    const minutes = now.getHours() * 60 + now.getMinutes();
    if (isNightMinutes(minutes)) {
      const key = nightKeyForDate(now);
      if (manualLight.nightKey === key && typeof manualLight.on === "boolean") {
        return SCENE_BY_ID[manualLight.on ? "noite-luz-ligada" : "noite"];
      }
      return SCENE_BY_ID[
        minutes >= 18 * 60 && minutes < 23 * 60 ? "noite-luz-ligada" : "noite"
      ];
    }
    let chosen = ROOM_SCENES[0];
    for (const scene of ROOM_SCENES) {
      if (scene.start < 18 * 60 && minutes >= scene.start) chosen = scene;
    }
    return chosen;
  }

  function isNightActive(now = new Date()) {
    if (forcedSceneId) {
      return forcedSceneId === "noite" || forcedSceneId === "noite-luz-ligada";
    }
    return isNightMinutes(now.getHours() * 60 + now.getMinutes());
  }

  function sprite(file, cols, rows, frameWidth, frameHeight, options = {}) {
    return {
      src: `./assets/sprites/${file}.webp`,
      cols,
      rows,
      totalFrames: cols * rows,
      frameWidth,
      frameHeight,
      fps: CONFIG.fps,
      loop: true,
      anchorX: frameWidth * 0.5,
      anchorY: frameHeight * 0.9,
      sourceFacing: 1,
      ...options,
    };
  }

  const SPRITE_CONFIG = {
    idle: sprite("parado", 4, 4, 512, 512, {
      fps: 3,
      sourceFacing: -1,
      anchorY: 489,
      eyeMasks: [
        [[142, 232, 34, 34], [254, 228, 38, 34]],
        [[142, 232, 34, 34], [254, 228, 38, 34]],
        [[142, 232, 34, 34], [254, 228, 38, 34]],
        [[142, 232, 34, 34], [254, 228, 38, 34]],
        [[142, 232, 34, 34], [250, 228, 38, 34]],
        null,
        null,
        [[142, 232, 34, 34], [252, 228, 38, 34]],
        [[142, 228, 34, 34], [254, 226, 38, 34]],
        [[144, 218, 34, 34], [260, 218, 38, 34]],
        [[144, 218, 34, 34], [260, 218, 38, 34]],
        [[144, 216, 34, 34], [262, 218, 38, 34]],
        [[140, 230, 34, 34], [250, 228, 38, 34]],
        [[140, 230, 34, 34], [250, 228, 38, 34]],
        [[140, 230, 34, 34], [250, 228, 38, 34]],
        [[140, 230, 34, 34], [252, 228, 38, 34]],
      ],
    }),
    walk: sprite("caminhando", 4, 3, 288, 288, {
      fps: 6,
      sourceFacing: -1,
      scaleReference: 264,
      anchorY: 252,
      frameAnchorsY: [
        252, 252, 252, 253, 253, 252, 252, 252, 253, 253, 252, 253,
      ],
      eyeMasks: Array(12).fill([[37, 128, 13, 15], [89, 129, 18, 16]]),
    }),
    look: sprite("olhando", 4, 3, 576, 576, { fps: 4, anchorY: 526 }),
    groom: sprite("banho", 4, 4, 512, 512, { fps: 5, anchorY: 462 }),
    sleep: sprite("dormindo", 4, 3, 576, 576, {
      fps: 2,
      anchorX: 288,
      anchorY: 527,
    }),
    climb: sprite("subindo", 4, 3, 576, 576, { fps: 6, anchorY: 549 }),
    run: sprite("correndo", 4, 3, 576, 576, { fps: 10, anchorY: 526 }),
    hunt: sprite("cacando", 4, 3, 576, 576, { fps: 6, anchorY: 526 }),
    jump: sprite("pulando", 7, 2, 384, 756, {
      fps: 9,
      loop: false,
      anchorY: 686,
      scaleReference: 425,
      frameAnchorsY: [
        690, 673, 667, 628, 605, 589, 592, 542, 588, 672, 672, 672, 669, 689,
      ],
    }),
    play: sprite("brincando", 4, 3, 576, 576, {
      fps: 6,
      loop: false,
      anchorY: 526,
    }),
    pet: sprite("carinho", 4, 3, 576, 576, {
      fps: 5,
      loop: false,
      anchorY: 526,
    }),
    held: sprite("segurando", 4, 3, 576, 576, {
      fps: 8,
      sourceFacing: 1,
      anchorY: 520,
      frameAnchorsY: [
        523, 517, 517, 519, 520, 521, 520, 520, 521, 521, 521, 521,
      ],
    }),
    scared: sprite("susto", 4, 3, 576, 576, {
      fps: 9,
      loop: false,
      sourceFacing: 1,
      anchorY: 526,
    }),
    yawn: sprite("bocejando", 4, 4, 512, 512, {
      fps: 6,
      loop: false,
      sourceFacing: -1,
      anchorY: 485,
    }),
    window: sprite("janela", 4, 3, 576, 576, {
      fps: 3,
      sourceFacing: 1,
      scaleReference: 640,
      anchorY: 544,
    }),
    sleepAlt: sprite("dormindo-alt", 4, 3, 576, 576, {
      fps: 3,
      sourceFacing: 1,
      anchorX: 288,
      anchorY: 526,
      sofaOffsetY: 8,
      frameAnchorsY: [
        483, 491, 491, 526, 526, 526, 526, 526, 526, 526, 526, 526,
      ],
    }),
    stretch: sprite("espreguicando", 4, 3, 576, 576, {
      fps: 6,
      loop: false,
      sourceFacing: 1,
      anchorY: 524,
    }),
    scratch: sprite("arranhando", 4, 3, 576, 576, {
      fps: 7,
      loop: false,
      sourceFacing: 1,
      scaleReference: 480,
      anchorY: 521,
    }),
    rub: sprite("esfregar", 4, 3, 576, 576, {
      fps: 6,
      loop: false,
      sourceFacing: 1,
      anchorY: 517,
    }),
    loaf: sprite("paozinho", 4, 3, 576, 576, {
      fps: 5,
      loop: true,
      sourceFacing: 1,
      anchorY: 518,
    }),
  };
  const CAT_STATES = Object.freeze(
    Object.fromEntries(
      [
        ...Object.keys(SPRITE_CONFIG),
        "toSofa",
        "onSofa",
        "toBed",
        "toCurtain",
        "slide",
        "fall",
        "zoomies",
        "toWindow",
        "onWindow",
        "toScratch",
      ].map((name) => [name, name]),
    ),
  );
  const STATE_LABELS = {
    idle: "Descansando",
    walk: "Passeando",
    look: "Observando",
    groom: "Tomando banho",
    sleep: "Cochilando",
    climb: "Escalando",
    run: "Correndo atrás da bola",
    hunt: "Preparando o bote",
    jump: "Pulando",
    play: "Brincando",
    pet: "Recebendo carinho",
    held: "Segurando",
    fall: "Caindo",
    scared: "Assustado!",
    toSofa: "Indo para o sofá",
    onSofa: "No sofá",
    toBed: "Indo para a caminha",
    toCurtain: "Indo para a cortina",
    slide: "Escorregando",
    zoomies: "Correndo pela sala",
    yawn: "Bocejando",
    stretch: "Espreguiçando",
    window: "Olhando a janela",
    toWindow: "Indo para a janela",
    onWindow: "Na janela",
    sleepAlt: "Dormindo de barriga pra cima",
    scratch: "Arranhando",
    toScratch: "Indo arranhar",
    rub: "Se esfregando",
    loaf: "Fazendo pãozinho",
  };

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const randomBetween = ([min, max]) => min + Math.random() * (max - min);
  const optimizedPath = (path) => path.replace(/\.[^.]+$/, ".webp");

  // Carregamento e limpeza. O conversor Node reutiliza a mesma chave de cor.
  function removeBackground(data, width, height, rows = 1) {
    const { tolerance, fringe } = CONFIG.key;
    const corners = [
      0,
      width - 1,
      (height - 1) * width,
      width * height - 1,
    ].map((pixel) => [...data.subarray(pixel * 4, pixel * 4 + 4)]);
    if (corners.some((color) => color[3] < 250)) return false;

    const magenta = [255, 0, 255];
    const distance = (r, g, b, color) =>
      Math.max(
        Math.abs(r - color[0]),
        Math.abs(g - color[1]),
        Math.abs(b - color[2]),
      );
    const isMagenta =
      corners.filter(([r, g, b]) => distance(r, g, b, magenta) < tolerance)
        .length >= 3;
    const key = isMagenta
      ? magenta
      : corners.find(
          (color) =>
            corners.filter(([r, g, b]) => distance(r, g, b, color) <= fringe)
              .length >= 3,
        );
    if (!key) return false;

    const clear = new Uint8Array(width * height);
    for (let pixel = 0; pixel < clear.length; pixel++) {
      const i = pixel * 4;
      const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
      // A restrição no azul mantém os tons quentes do gato, mesmo em JPEG.
      const matches = isMagenta
        ? b - g > tolerance && r - g > tolerance
        : distance(r, g, b, key) <= fringe;
      if (matches) {
        clear[pixel] = 1;
        data[i + 3] = 0;
      }
    }

    for (let pixel = 0; pixel < clear.length; pixel++) {
      if (clear[pixel]) continue;
      const x = pixel % width;
      const besideKey =
        (x > 0 && clear[pixel - 1]) ||
        (x < width - 1 && clear[pixel + 1]) ||
        clear[pixel - width] ||
        clear[pixel + width];
      if (!besideKey) continue;

      const i = pixel * 4;
      const blueSpill = data[i + 2] - data[i + 1];
      const redSpill = data[i] - data[i + 1];
      if (isMagenta && blueSpill > 0 && redSpill > fringe) {
        data[i + 2] = data[i + 1];
        data[i + 3] *= 1 - clamp(blueSpill / tolerance, 0, 1);
      } else if (!isMagenta) {
        const edgeDistance = distance(data[i], data[i + 1], data[i + 2], key);
        const alpha = clamp((edgeDistance - fringe) / tolerance, 0.25, 1);
        for (let channel = 0; channel < 3; channel++) {
          data[i + channel] = clamp(
            (data[i + channel] - key[channel] * (1 - alpha)) / alpha,
            0,
            255,
          );
        }
        data[i + 3] *= alpha;
      }
    }
    // A sombra violeta fica na metade inferior de cada célula; os contornos
    // das patas são castanhos e devem permanecer opacos.
    const cellHeight = height / rows;
    for (let y = 0; y < height; y++) {
      if (y % cellHeight < cellHeight / 2) continue;
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        const red = data[i],
          green = data[i + 1],
          blue = data[i + 2];
        if (green < 93 && blue > green + 8 && blue >= red - 18) data[i + 3] = 0;
      }
    }
    return true;
  }

  // Permite importar somente a preparação dos assets no Node.
  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      removeBackground,
      optimizedPath,
      BACKGROUND,
      CLOCK,
      SPRITE_CONFIG,
    };
    return;
  }

  const canvas = document.querySelector("#pet-canvas");
  const status = document.querySelector("#cat-status");
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    if (status) status.textContent = "Canvas indisponível";
    return;
  }
  // As folhas grandes precisam de filtragem ao serem reduzidas para a sala.
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  const displaySize = new ResizeObserver(() => {
    const scale =
      (canvas.getBoundingClientRect().width * window.devicePixelRatio) /
      canvas.width;
    canvas.classList.toggle(
      "integer-scale",
      scale >= 1 && Math.abs(scale - Math.round(scale)) < 0.001,
    );
  });
  displaySize.observe(canvas);

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error(`Imagem indisponível: ${src}`));
      image.src = src;
    });
  }

  function cleanImage(image, rows) {
    const buffer = document.createElement("canvas");
    buffer.width = image.naturalWidth;
    buffer.height = image.naturalHeight;
    const layer = buffer.getContext("2d", { willReadFrequently: true });
    layer.drawImage(image, 0, 0);
    const pixels = layer.getImageData(0, 0, buffer.width, buffer.height);
    if (!removeBackground(pixels.data, buffer.width, buffer.height, rows))
      return image;
    layer.putImageData(pixels, 0, 0);
    return buffer;
  }

  async function loadAsset(src, rows = 0) {
    try {
      return await loadImage(optimizedPath(src));
    } catch {
      const original = await loadImage(src);
      return rows ? cleanImage(original, rows) : original;
    }
  }

  const sprites = {};
  async function loadSprite([name, config]) {
    const image = await loadAsset(config.src, config.rows);
    if (
      image.width !== config.cols * config.frameWidth ||
      image.height !== config.rows * config.frameHeight
    ) {
      throw new Error(`Grade inválida: ${config.src}`);
    }
    sprites[name] = { ...config, image };
  }

  function getSprite(name) {
    return sprites[name] || sprites.idle || sprites.walk;
  }

  function animationDuration(name) {
    const animation = getSprite(name);
    return animation ? animation.totalFrames / animation.fps : 0.85;
  }

  // Relógio analógico sobre as seis poses da folha original.
  const CLOCK_FRAME = {
    x: 66,
    y: 742,
    width: 313,
    height: 706,
    tailY: 501,
    sequence: [0, 1, 2, 1],
    fps: 1.5,
    dialX: 161,
    dialY: 375,
    resize: 0.205,
  };
  let background;
  let activeScene = sceneForTime();
  let activeSceneSrc = "";
  const sceneCache = new Map();
  let clock;
  let clockPoses = [];

  const sceneSelect = document.querySelector("#scene-select");
  const toggleLightButton = document.querySelector("#toggle-light");
  const sceneStatus = document.querySelector("#scene-status");

  function updateSceneControls() {
    const night = isNightActive();
    if (toggleLightButton) {
      toggleLightButton.disabled = !night;
      toggleLightButton.textContent = night
        ? activeScene.id === "noite-luz-ligada"
          ? "Apagar luz"
          : "Acender luz"
        : "Luz (só à noite)";
    }
    if (sceneStatus) {
      sceneStatus.textContent = forcedSceneId
        ? "Teste: " + activeScene.label
        : activeScene.label;
    }
  }

  async function applyScene(scene) {
    if (!scene) return;
    activeScene = scene;
    updateSceneControls();
    if (scene.src === activeSceneSrc) return;
    let image = sceneCache.get(scene.src);
    if (!image) {
      image = await loadAsset(scene.src);
      sceneCache.set(scene.src, image);
    }
    background = image;
    activeSceneSrc = scene.src;
    if (stage) {
      stage.style.backgroundImage =
        "url(" + JSON.stringify(background.src) + ")";
    }
  }

  async function syncScene() {
    try {
      await applyScene(sceneForTime());
    } catch (error) {
      console.warn(error);
    }
  }

  function toggleNightLight() {
    if (!isNightActive()) return false;
    const nextOn = activeScene.id !== "noite-luz-ligada";
    if (forcedSceneId) {
      forcedSceneId = nextOn ? "noite-luz-ligada" : "noite";
      if (sceneSelect) sceneSelect.value = forcedSceneId;
    } else {
      manualLight = { nightKey: nightKeyForDate(), on: nextOn };
      saveManualLight(manualLight);
    }
    syncScene();
    return true;
  }

  sceneSelect?.addEventListener("change", () => {
    forcedSceneId = sceneSelect.value === "auto" ? null : sceneSelect.value;
    syncScene();
  });
  toggleLightButton?.addEventListener("click", () => {
    toggleNightLight();
  });

  // A folha só tem caudas inclinadas. Centralizamos a pose intermediária
  // uma vez no carregamento e deslocamos as pupilas junto com a cauda.
  function prepareClockPoses(image) {
    const f = CLOCK_FRAME;
    return [-1, 0, 1].map((direction) => {
      const pose = document.createElement("canvas");
      pose.width = f.width;
      pose.height = f.height;
      const layer = pose.getContext("2d");
      layer.imageSmoothingEnabled = false;
      layer.drawImage(
        image,
        f.x,
        f.y,
        f.width,
        f.tailY,
        0,
        0,
        f.width,
        f.tailY,
      );
      for (let y = f.tailY; y < f.height; y++) {
        const depth = (y - f.tailY) / (f.height - f.tailY);
        const shift = Math.round((direction + 1) * 53 * depth ** 1.5);
        layer.drawImage(image, f.x, f.y + y, f.width, 1, shift, y, f.width, 1);
      }
      if (direction >= 0) {
        for (const x of [80, 185]) {
          layer.fillStyle = "#fff9e9";
          layer.fillRect(x, 112, 25, 37);
          layer.drawImage(
            image,
            f.x + x,
            f.y + 112,
            25,
            37,
            x + (direction + 1) * 12,
            112,
            25,
            37,
          );
        }
      }
      return pose;
    });
  }

  const tintCanvas = document.createElement("canvas");
  const tintCtx = tintCanvas.getContext("2d");

  function prepareTintedSource(image, sx, sy, sw, sh, tint) {
    if (!tint || !tintCtx) return { source: image, sx, sy };
    if (tintCanvas.width !== sw || tintCanvas.height !== sh) {
      tintCanvas.width = sw;
      tintCanvas.height = sh;
    }
    tintCtx.clearRect(0, 0, sw, sh);
    tintCtx.globalCompositeOperation = "source-over";
    tintCtx.drawImage(image, sx, sy, sw, sh, 0, 0, sw, sh);
    tintCtx.globalCompositeOperation = "source-atop";
    tintCtx.fillStyle = tint;
    tintCtx.fillRect(0, 0, sw, sh);
    tintCtx.globalCompositeOperation = "source-over";
    return { source: tintCanvas, sx: 0, sy: 0 };
  }

  function drawClock() {
    const { x, y, radius, scale } = SCENE_ANCHORS.clockPosition;
    const f = CLOCK_FRAME;
    const tone =
      activeScene?.id === "noite"
        ? {
            filter: "brightness(0.44) contrast(0.72) saturate(0.55)",
            tint: "rgba(38, 56, 102, 0.50)",
          }
        : activeScene?.catTone;
    if (clockPoses.length) {
      const factor = f.resize * scale;
      const beat = Math.floor((performance.now() * f.fps) / 1000);
      const pose = clockPoses[f.sequence[beat % f.sequence.length]];
      const tinted = prepareTintedSource(pose, 0, 0, f.width, f.height, tone?.tint);
      ctx.save();
      if (tone?.filter && tone.filter !== "none") ctx.filter = tone.filter;
      ctx.drawImage(
        tinted.source,
        tinted.sx,
        tinted.sy,
        f.width,
        f.height,
        Math.round(x - f.dialX * factor),
        Math.round(y - f.dialY * factor),
        f.width * factor,
        f.height * factor,
      );
      ctx.restore();
    }

    const now = new Date();
    const seconds = now.getSeconds();
    const minutes = now.getMinutes() + seconds / 60;
    const hours = (now.getHours() % 12) + minutes / 60;
    const handRadius = radius * scale;
    // Ponteiros vetoriais nítidos sobre o mostrador pequeno; segundos em etapas.
    ctx.save();
    if (tone?.filter && tone.filter !== "none") ctx.filter = tone.filter;
    drawHand(x, y, seconds / 60, handRadius * 0.96, 0.85, "#829cb0");
    drawHand(x, y, hours / 12, handRadius * 0.58, 1.8, "#1f242c");
    drawHand(x, y, minutes / 60, handRadius * 0.88, 1.25, "#1f242c");
    ctx.fillStyle = "#1f242c";
    ctx.beginPath();
    ctx.arc(x, y, 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawHand(x, y, turn, length, thickness, color) {
    const angle = turn * Math.PI * 2 - Math.PI / 2;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = thickness;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
    ctx.stroke();
    ctx.restore();
  }

  // Física da bolinha.
  let ball = null;
  let pointer = null;
  let catDrag = null;
  const mouseIdle = { x: null, y: null, lastMoveTime: 0 };
  let lastCanvasActivity = performance.now();
  let lastRubTime = -10000;
  const floor = () => SCENE_ANCHORS.floorY;
  const ballFloor = () => floor() - CONFIG.ballRadius;
  const ballIsLow = () => ball.y >= ballFloor() - CONFIG.lowBallHeight;
  const cat = {
    x: 268,
    y: floor(),
    vx: 0,
    vy: 0,
    facing: 1,
    age: 0,
    duration: 0,
    holdAge: 0,
    fallTarget: "floor",
  };
  const isCatSleeping = () =>
    cat.state === CAT_STATES.sleep ||
    (cat.state === CAT_STATES.onSofa &&
      (cat.sofaPose === "sleep" || cat.sofaPose === "sleepAlt"));
  const isDeepSleep = () =>
    activeScene?.id === "noite" ||
    performance.now() - lastCanvasActivity >= 90000;
  const isWindowTime = () =>
    ["manha", "meio-dia", "tarde"].includes(activeScene?.id);
  function sleepDuration() {
    return randomBetween(
      isDeepSleep() ? CONFIG.durations.deepSleep : CONFIG.durations.sleep,
    );
  }
  function setupSleepFlip() {
    cat.sleepAltActive = false;
    cat.sleepAltTime = 0;
    const deep = isDeepSleep();
    cat.willFlipBelly = Math.random() < (deep ? 0.55 : 0.38);
    cat.flipBellyAt = randomBetween(deep ? [8, 16] : [6, 12]);
  }

  function launchBall(point, velocity) {
    const speed = Math.hypot(velocity.x, velocity.y);
    const limit =
      speed > CONFIG.maxThrowSpeed ? CONFIG.maxThrowSpeed / speed : 1;
    ball = {
      x: clamp(point.x, CONFIG.ballRadius, CONFIG.width - CONFIG.ballRadius),
      y: clamp(point.y, CONFIG.ballRadius, ballFloor()),
      vx: velocity.x * limit,
      vy: velocity.y * limit,
      held: false,
      fade: 0,
    };
    if (
      cat.state !== CAT_STATES.pet &&
      cat.state !== CAT_STATES.held &&
      cat.state !== CAT_STATES.fall &&
      cat.state !== CAT_STATES.scared &&
      !isCatSleeping()
    ) {
      startChase();
    }
  }

  function updateBall(dt) {
    if (!ball || ball.held) return;
    if (ball.fade > 0) {
      ball.fade += dt;
      if (ball.fade >= CONFIG.durations.fade) ball = null;
      return;
    }

    const radius = CONFIG.ballRadius;
    ball.vy += CONFIG.ballGravity * dt;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    const wallX = clamp(ball.x, radius, CONFIG.width - radius);
    if (wallX !== ball.x) {
      ball.x = wallX;
      ball.vx *= -CONFIG.wallRestitution;
    }
    if (ball.y < radius) {
      ball.y = radius;
      ball.vy = Math.abs(ball.vy) * CONFIG.wallRestitution;
    }
    if (ball.y >= ballFloor()) {
      ball.y = ballFloor();
      const bounce = Math.abs(ball.vy) * CONFIG.restitution;
      ball.vy = bounce > CONFIG.stopSpeed ? -bounce : 0;
      ball.vx *= Math.exp(-CONFIG.rollDrag * dt);
      if (Math.abs(ball.vx) < CONFIG.stopSpeed) ball.vx = 0;
    }
    if (isCatSleeping()) {
      const dx = ball.x - cat.x;
      const dy = ball.y - (cat.y - 16);
      const rx = 34 + radius;
      const ry = 26 + radius;
      if ((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) <= 1) {
        ball.vx =
          Math.abs(ball.vx) < 40 ? (dx >= 0 ? 1 : -1) * 90 : ball.vx * -0.6;
        ball.vy = -Math.max(140, Math.abs(ball.vy) * 0.65);
        cat.facing = ball.x >= cat.x ? 1 : -1;
        startleCat();
      }
    }
  }

  // Máquina de estados do gato.
  function enterState(state, duration = Infinity) {
    cat.state = state;
    cat.age = 0;
    cat.duration = duration;
    if (status) status.textContent = STATE_LABELS[state];
  }

  let pendingAction = null;
  const pendingOutput = document.querySelector("#pending-action");
  document.querySelector("#action-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const select = document.querySelector("#next-action");
    pendingAction = select.value;
    if (pendingOutput) {
      pendingOutput.textContent =
        "Na fila: " + select.selectedOptions[0].textContent;
    }
  });

  function startWalk() {
    if (pendingAction) return chooseState();
    enterState(CAT_STATES.walk, randomBetween(CONFIG.durations.walk));
  }

  function chooseState() {
    const weights = Object.entries(CONFIG.weights);
    let ticket =
      Math.random() * weights.reduce((total, [, weight]) => total + weight, 0);
    const choice =
      pendingAction ?? weights.find(([, weight]) => (ticket -= weight) < 0)[0];
    if (pendingAction) {
      pendingAction = null;
      if (pendingOutput) pendingOutput.textContent = "";
    }
    switch (choice) {
      case CAT_STATES.pet:
        petCat();
        break;
      case CAT_STATES.run:
        launchBall(
          { x: CONFIG.width / 2, y: floor() - CONFIG.jumpHeight },
          CONFIG.clickThrow,
        );
        startChase();
        break;
      case CAT_STATES.walk:
        startWalk();
        break;
      case CAT_STATES.sleep:
        enterState(CAT_STATES.toBed);
        break;
      case CAT_STATES.climb:
        enterState(CAT_STATES.toCurtain);
        break;
      case CAT_STATES.toSofa:
        enterState(choice);
        break;
      case CAT_STATES.zoomies:
        cat.zoomTargetX =
          cat.x < CONFIG.width / 2
            ? CONFIG.walkBounds.right
            : CONFIG.walkBounds.left;
        enterState(CAT_STATES.zoomies);
        break;
      case CAT_STATES.yawn:
      case CAT_STATES.stretch:
      case CAT_STATES.rub:
        enterState(choice, animationDuration(choice));
        break;
      case CAT_STATES.toWindow:
        if (isWindowTime()) enterState(CAT_STATES.toWindow);
        else startWalk();
        break;
      case CAT_STATES.scratch: {
        cat.scratchTarget = { x: 388, facing: -1 };
        enterState(CAT_STATES.toScratch);
        break;
      }
      case CAT_STATES.loaf:
        cat.bedLoafNext = true;
        enterState(CAT_STATES.toBed);
        break;
      case CAT_STATES.groom:
        enterState(
          choice,
          animationDuration(choice) * (3 + Math.floor(Math.random() * 3)),
        );
        break;
      default:
        enterState(choice, randomBetween(CONFIG.durations[choice]));
    }
  }

  const walkingFrames = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  function walkingFrame(age) {
    return walkingFrames[
      Math.floor(age * getSprite("walk").fps) % walkingFrames.length
    ];
  }
  // 1..6 (índices 0..5) uma vez; depois ping-pong entre 7º (6) e último (11)
  const heldLoopFrames = [6, 7, 8, 9, 10, 11, 10, 9, 8, 7];
  function heldFrame(age) {
    const tick = Math.floor(age * getSprite("held").fps);
    if (tick < 6) return tick;
    return heldLoopFrames[(tick - 6) % heldLoopFrames.length];
  }
  // 1..4 sobe, alterna 5..12 duas vezes, depois 4..1 desce
  const scratchFrames = [
    0, 1, 2, 3,
    4, 5, 6, 7, 8, 9, 10, 11,
    4, 5, 6, 7, 8, 9, 10, 11,
    3, 2, 1, 0,
  ];
  function scratchFrame(age) {
    const tick = Math.floor(age * getSprite("scratch").fps);
    return scratchFrames[clamp(tick, 0, scratchFrames.length - 1)];
  }
  // 3 primeiros frames virando; depois repete barriga pra cima (3..11)
  function sleepAltFrame(age) {
    const tick = Math.floor(age * getSprite("sleepAlt").fps);
    if (tick < 3) return tick;
    return 3 + ((tick - 3) % 9);
  }

  function moveToward(target, speed, dt) {
    const distance = target - cat.x;
    if (Math.abs(distance) > 1) cat.facing = Math.sign(distance);
    cat.x += clamp(distance, -speed * dt, speed * dt);
    return cat.x === target;
  }

  function startJump(kind, vx, vy) {
    cat.jumpKind = kind;
    cat.vx = vx;
    cat.vy = vy;
    if (vx) cat.facing = Math.sign(vx);
    const height = Math.max(0, floor() - cat.y);
    const flight =
      (Math.sqrt(vy * vy + 2 * CONFIG.catGravity * height) - vy) /
      CONFIG.catGravity;
    enterState(CAT_STATES.jump, flight);
  }

  function startChase() {
    enterState(CAT_STATES.run);
    if (cat.y < floor() && cat.vy === 0) cat.vy = CONFIG.fallSpeed;
  }

  function catchBall() {
    ball.held = true;
    enterState(CAT_STATES.play, randomBetween(CONFIG.durations.play));
  }

  function updateCat(dt) {
    cat.age += dt;
    const { bedPosition, curtainBounds } = SCENE_ANCHORS;
    const hasBall = ball && !ball.fade;
    const elapsed = cat.age >= cat.duration;

    switch (cat.state) {
      case CAT_STATES.walk: {
        const { left, right } = CONFIG.walkBounds;
        const target = cat.facing > 0 ? right : left;
        if (moveToward(target, CONFIG.walkSpeed, dt)) cat.facing *= -1;
        // Esfregar no mouse se estiver parado na altura do gato no chão (>=70%)
        const now = performance.now();
        if (
          mouseIdle.x !== null &&
          now - mouseIdle.lastMoveTime >= 600 &&
          now - lastRubTime >= 6000 &&
          mouseIdle.y >= floor() - 80 &&
          mouseIdle.y <= floor() + 10 &&
          Math.abs(cat.x - mouseIdle.x) <= 20
        ) {
          lastRubTime = now;
          if (Math.random() < 0.75) {
            cat.facing = mouseIdle.x >= cat.x ? 1 : -1;
            enterState(CAT_STATES.rub, animationDuration(CAT_STATES.rub));
            break;
          }
        }
        if (elapsed) chooseState();
        break;
      }
      case CAT_STATES.yawn:
      case CAT_STATES.stretch:
      case CAT_STATES.scratch:
        if (elapsed) startWalk();
        break;
      case CAT_STATES.rub: {
        const { left, right } = CONFIG.walkBounds;
        const target = cat.facing > 0 ? right : left;
        if (moveToward(target, CONFIG.walkSpeed * 0.35, dt)) cat.facing *= -1;
        if (elapsed) startWalk();
        break;
      }
      case CAT_STATES.toScratch:
        if (moveToward(cat.scratchTarget.x, CONFIG.walkSpeed, dt)) {
          cat.facing = cat.scratchTarget.facing;
          enterState(
            CAT_STATES.scratch,
            scratchFrames.length / getSprite("scratch").fps,
          );
        }
        break;
      case CAT_STATES.toWindow: {
        const seat = SCENE_ANCHORS.windowSeat;
        if (moveToward(seat.approachX, CONFIG.walkSpeed, dt)) {
          const ascent = Math.sqrt(
            (2 * (floor() - seat.y)) / CONFIG.catGravity,
          );
          startJump(
            "window",
            (seat.x - cat.x) / ascent,
            -CONFIG.catGravity * ascent,
          );
          cat.duration = ascent;
        }
        break;
      }
      case CAT_STATES.onWindow:
        if (elapsed || !isWindowTime()) {
          startJump("dismount", CONFIG.curtainJumpSpeed * (Math.random() < 0.5 ? 1 : -1), -CONFIG.walkSpeed);
        }
        break;
      case CAT_STATES.idle:
      case CAT_STATES.look:
        if (elapsed) chooseState();
        break;
      case CAT_STATES.groom:
        if (elapsed) startWalk();
        break;
      case CAT_STATES.toSofa: {
        const sofa = SCENE_ANCHORS.sofaPosition;
        if (moveToward(sofa.approachX, CONFIG.walkSpeed, dt)) {
          const ascent = Math.sqrt(
            (2 * (floor() - sofa.y)) / CONFIG.catGravity,
          );
          startJump(
            "sofa",
            (sofa.x - cat.x) / ascent,
            -CONFIG.catGravity * ascent,
          );
          cat.duration = ascent;
        }
        break;
      }
      case CAT_STATES.onSofa:
        if (cat.sofaPose === "sleep") {
          if (cat.sleepAltActive) cat.sleepAltTime += dt;
          else if (cat.willFlipBelly && cat.age >= cat.flipBellyAt) {
            cat.sleepAltActive = true;
            cat.sleepAltTime = 0;
          }
        }
        if (elapsed)
          startJump("dismount", CONFIG.curtainJumpSpeed, -CONFIG.walkSpeed);
        break;
      case CAT_STATES.toBed:
        if (moveToward(bedPosition.x, CONFIG.walkSpeed, dt)) {
          cat.y = bedPosition.y;
          if (cat.bedLoafNext || Math.random() < 0.3) {
            cat.bedLoafNext = false;
            enterState(CAT_STATES.loaf, randomBetween(CONFIG.durations.loaf));
          } else {
            setupSleepFlip();
            enterState(CAT_STATES.sleep, sleepDuration());
          }
        }
        break;
      case CAT_STATES.loaf:
        if (elapsed) {
          setupSleepFlip();
          enterState(CAT_STATES.sleep, sleepDuration());
        }
        break;
      case CAT_STATES.sleep:
        if (cat.sleepAltActive) cat.sleepAltTime += dt;
        else if (cat.willFlipBelly && cat.age >= cat.flipBellyAt) {
          cat.sleepAltActive = true;
          cat.sleepAltTime = 0;
        }
        if (elapsed) {
          cat.sleepAltActive = false;
          cat.y = floor();
          cat.facing = 1;
          startWalk();
        }
        break;
      case CAT_STATES.toCurtain:
        if (moveToward(curtainBounds.x, CONFIG.walkSpeed, dt)) {
          const lift = Math.sqrt(
            2 * CONFIG.catGravity * (floor() - curtainBounds.bottomY),
          );
          startJump("grab", 0, -lift);
          cat.duration = lift / CONFIG.catGravity;
        }
        break;
      case CAT_STATES.climb:
        cat.y = Math.max(curtainBounds.topY, cat.y - CONFIG.climbSpeed * dt);
        if (cat.y === curtainBounds.topY) {
          if (Math.random() < 0.5) enterState(CAT_STATES.slide);
          else
            startJump(
              "curtain",
              CONFIG.curtainJumpSpeed * cat.facing,
              -CONFIG.fallSpeed / 2,
            );
        }
        break;
      case CAT_STATES.slide:
        cat.y = Math.min(floor(), cat.y + CONFIG.slideSpeed * dt);
        if (cat.y === floor()) startWalk();
        break;
      case CAT_STATES.zoomies:
        if (moveToward(cat.zoomTargetX, CONFIG.runSpeed, dt)) {
          startWalk();
        }
        break;
      case CAT_STATES.held:
        cat.holdAge += dt;
        break;
      case CAT_STATES.fall:
        cat.holdAge += dt;
        cat.vy += CONFIG.catGravity * dt;
        cat.y += cat.vy * dt;
        if (cat.fallTarget === "sofa" && cat.y >= SCENE_ANCHORS.sofaPosition.y) {
          placeOnSofa();
        } else if (cat.y >= floor()) {
          cat.y = floor();
          cat.vy = 0;
          if (hasBall) startChase();
          else startWalk();
        }
        break;
      case CAT_STATES.scared:
        settleCat(dt);
        if (elapsed && cat.y >= floor()) {
          if (hasBall) startChase();
          else startWalk();
        }
        break;
      case CAT_STATES.pet:
        settleCat(dt);
        if (elapsed) {
          if (hasBall) startChase();
          else if (cat.y >= floor()) startWalk();
        }
        break;
      case CAT_STATES.run: {
        if (!hasBall) {
          if (settleCat(dt)) startWalk();
          break;
        }
        const distance = ball.x - cat.x;
        if (settleCat(dt)) {
          const low = ballIsLow();
          if (low && Math.abs(distance) <= CONFIG.huntRange) {
            if (Math.abs(distance) > 1) cat.facing = Math.sign(distance);
            enterState(CAT_STATES.hunt, randomBetween(CONFIG.durations.hunt));
            break;
          }
          const height = floor() - ball.y;
          if (
            !low &&
            height <= CONFIG.maxAirReach &&
            Math.abs(distance) <= CONFIG.airRange
          ) {
            pounce("air");
            break;
          }
        }
        moveToward(
          clamp(ball.x, CONFIG.ballRadius, CONFIG.width - CONFIG.ballRadius),
          CONFIG.runSpeed,
          dt,
        );
        break;
      }
      case CAT_STATES.hunt:
        if (!hasBall || Math.abs(ball.x - cat.x) > CONFIG.airRange)
          startChase();
        else if (elapsed) pounce("hunt");
        break;
      case CAT_STATES.jump:
        if (cat.jumpKind === "grab" && elapsed) {
          cat.y = curtainBounds.bottomY;
          cat.vy = 0;
          enterState(CAT_STATES.climb);
          break;
        }
        if (cat.jumpKind === "window" && elapsed) {
          const seat = SCENE_ANCHORS.windowSeat;
          cat.x = seat.x;
          cat.y = seat.y;
          cat.vy = 0;
          enterState(CAT_STATES.onWindow, randomBetween(CONFIG.durations.window));
          break;
        }
        if (cat.jumpKind === "sofa" && elapsed) {
          placeOnSofa();
          break;
        }
        cat.x = clamp(
          cat.x + cat.vx * dt,
          CONFIG.ballRadius,
          CONFIG.width - CONFIG.ballRadius,
        );
        if (settleCat(dt)) {
          if (
            hasBall &&
            cat.jumpKind === "hunt" &&
            ballIsLow() &&
            Math.abs(ball.x - cat.x) < CONFIG.catchRange
          )
            catchBall();
          else if (hasBall) startChase();
          else startWalk();
        } else if (
          hasBall &&
          cat.jumpKind !== "curtain" &&
          (cat.jumpKind === "hunt" || !ballIsLow()) &&
          Math.hypot(ball.x - cat.x, ball.y - (cat.y - CONFIG.catchRange)) <
            CONFIG.catchRange
        ) {
          catchBall();
        }
        break;
      case CAT_STATES.play:
        settleCat(dt);
        if (ball?.held) {
          ball.x = clamp(
            cat.x + cat.facing * CONFIG.catchRange,
            CONFIG.ballRadius,
            CONFIG.width - CONFIG.ballRadius,
          );
          ball.y = Math.min(ballFloor(), cat.y - CONFIG.ballRadius);
        }
        if (elapsed && cat.y >= floor()) {
          if (ball?.held) {
            ball.held = false;
            ball.fade = dt;
          }
          startWalk();
        }
        break;
    }
  }

  function settleCat(dt) {
    cat.vy += CONFIG.catGravity * dt;
    cat.y += cat.vy * dt;
    if (cat.y < floor()) return false;
    cat.y = floor();
    cat.vy = 0;
    return true;
  }

  function pounce(kind) {
    const height =
      kind === "air"
        ? clamp(
            floor() - ball.y - CONFIG.catchRange,
            CONFIG.jumpHeight,
            CONFIG.maxJumpHeight,
          )
        : CONFIG.jumpHeight;
    const lift = Math.sqrt(2 * CONFIG.catGravity * height);
    const intercept = (lift / CONFIG.catGravity) * (kind === "hunt" ? 2 : 1);
    const target = clamp(
      ball.x + ball.vx * intercept,
      CONFIG.ballRadius,
      CONFIG.width - CONFIG.ballRadius,
    );
    const vx = clamp(
      (target - cat.x) / intercept,
      -CONFIG.jumpSpeed,
      CONFIG.jumpSpeed,
    );
    startJump(kind, vx, -lift);
  }

  function petCat() {
    if (ball?.held) {
      ball.held = false;
      ball.fade = CONFIG.maxStep;
    }
    enterState(CAT_STATES.pet, animationDuration(CAT_STATES.pet));
  }

  function startleCat() {
    cat.vx = 0;
    cat.vy = cat.y < floor() ? -120 : 0;
    const duration = sprites.scared ? animationDuration(CAT_STATES.scared) : 0.6;
    enterState(CAT_STATES.scared, duration);
  }

  function placeOnSofa() {
    const sofa = SCENE_ANCHORS.sofaPosition;
    cat.x = sofa.x;
    cat.y = sofa.y;
    cat.vy = 0;
    cat.fallTarget = "floor";
    const roll = Math.random();
    if (roll < 0.4) {
      cat.sofaPose = "sleep";
      setupSleepFlip();
      enterState(CAT_STATES.onSofa, sleepDuration());
    } else if (roll < 0.65) {
      cat.sofaPose = "loaf";
      enterState(CAT_STATES.onSofa, randomBetween(CONFIG.durations.loaf));
    } else {
      cat.sofaPose = "idle";
      enterState(CAT_STATES.onSofa, randomBetween(CONFIG.durations.idle));
    }
  }

  function isOverSofa(x, y) {
    return (
      x >= 205 &&
      x <= 340 &&
      y >= 210 &&
      y <= SCENE_ANCHORS.sofaPosition.y + 30
    );
  }

  function releaseHeldCat() {
    cat.vx = 0;
    cat.vy = 0;
    const sofa = SCENE_ANCHORS.sofaPosition;
    if (isOverSofa(cat.x, cat.y)) {
      if (cat.y >= sofa.y - 12) {
        placeOnSofa();
      } else {
        cat.fallTarget = "sofa";
        enterState(CAT_STATES.fall);
      }
      return;
    }
    cat.fallTarget = "floor";
    if (cat.y >= floor()) {
      cat.y = floor();
      startWalk();
    } else {
      enterState(CAT_STATES.fall);
    }
  }

  // Renderizador. A caixa e o teste de toque usam o mesmo recorte e pivô.
  function catPose() {
    const movingTo = [
      "toBed",
      "toCurtain",
      "toSofa",
      "toWindow",
      "toScratch",
    ].includes(cat.state);
    const sleepingAlt =
      cat.sleepAltActive &&
      (cat.state === CAT_STATES.sleep ||
        (cat.state === CAT_STATES.onSofa && cat.sofaPose === "sleep"));
    const name = sleepingAlt
      ? "sleepAlt"
      : cat.state === CAT_STATES.onSofa
        ? cat.sofaPose
        : cat.state === CAT_STATES.onWindow
          ? "window"
          : movingTo
            ? "walk"
            : cat.state === CAT_STATES.slide
              ? "climb"
              : cat.state === CAT_STATES.fall
                ? "held"
                : cat.state === CAT_STATES.zoomies
                  ? "run"
                  : cat.state === CAT_STATES.scared && !sprites.scared
                    ? "jump"
                    : cat.state;
    const sprite = getSprite(name);
    if (!sprite) return null;
    const time =
      name === "jump" && sprites.jump
        ? (cat.age / Math.max(cat.duration, CONFIG.maxStep)) *
          animationDuration(name) *
          (["sofa", "grab", "window"].includes(cat.jumpKind) ? 0.5 : 1)
        : cat.age;
    let tick =
      name === "look" && sprites.look
        ? cat.lookFrame
        : Math.floor(time * sprite.fps);
    if (name === "jump" && sprites.jump && cat.jumpKind === "curtain") {
      // Quadros 3–8 não têm sombra. A aterrissagem começa perto do piso.
      const clearance = floor() - cat.y;
      if (clearance > CONFIG.curtainLandingHeight || cat.vy < 0) {
        tick = clamp(3 + Math.floor(cat.age * sprite.fps), 3, 8);
      } else {
        const progress = 1 - clearance / CONFIG.curtainLandingHeight;
        tick = 9 + Math.floor(clamp(progress, 0, 1) * 4);
      }
    }
    if (cat.state === "slide") tick = 0;
    const frame =
      name === "held" && sprites.held
        ? heldFrame(cat.holdAge)
        : name === "scratch" && sprites.scratch
          ? scratchFrame(time)
          : name === "sleepAlt" && sprites.sleepAlt
            ? sleepAltFrame(cat.sleepAltTime)
            : name === "walk" && sprites.walk
              ? walkingFrame(time)
              : clamp(
                  sprite.loop ? tick % sprite.totalFrames : tick,
                  0,
                  sprite.totalFrames - 1,
                );
    const scale =
      (CONFIG.catCellSize * CONFIG.spriteScale) /
      (sprite.scaleReference ?? sprite.frameWidth);
    const anchorY = sprite.frameAnchorsY?.[frame] ?? sprite.anchorY;
    const offsetY =
      sleepingAlt && cat.state === CAT_STATES.onSofa && frame >= 3
        ? (sprite.sofaOffsetY ?? 0)
        : 0;
    return {
      sprite,
      frame,
      scale,
      anchorY,
      offsetY,
      flipX: cat.facing !== sprite.sourceFacing,
    };
  }

  function drawCat() {
    const pose = catPose();
    if (!pose) {
      ctx.fillStyle = "#b8643e";
      ctx.fillRect(Math.round(cat.x) - 16, Math.round(cat.y) - 30, 32, 30);
      ctx.fillRect(Math.round(cat.x) - 16, Math.round(cat.y) - 38, 8, 9);
      ctx.fillRect(Math.round(cat.x) + 8, Math.round(cat.y) - 38, 8, 9);
      return;
    }
    const { sprite, frame, scale, anchorY, offsetY = 0, flipX } = pose;
    const sx = Math.floor((frame % sprite.cols) * sprite.frameWidth);
    const sy = Math.floor(Math.floor(frame / sprite.cols) * sprite.frameHeight);
    const sw = Math.floor(sprite.frameWidth);
    const sh = Math.floor(sprite.frameHeight);
    const tone = activeScene?.catTone;
    const tinted = prepareTintedSource(sprite.image, sx, sy, sw, sh, tone?.tint);

    ctx.save();
    if (tone?.filter && tone.filter !== "none") ctx.filter = tone.filter;
    ctx.translate(Math.round(cat.x), Math.round(cat.y + offsetY));
    if (flipX) ctx.scale(-1, 1);
    ctx.drawImage(
      tinted.source,
      tinted.sx,
      tinted.sy,
      sw,
      sh,
      -sprite.anchorX * scale,
      -anchorY * scale,
      sw * scale,
      sh * scale,
    );
    ctx.restore();
    drawGlowingEyes(pose);
  }

  function drawGlowingEyes(pose) {
    if (activeScene?.id !== "noite") return;
    if (cat.state !== CAT_STATES.idle && cat.state !== CAT_STATES.walk) return;
    const { left, right } = SCENE_ANCHORS.windowBounds;
    if (cat.x < left || cat.x > right) return;
    const eyes = pose.sprite.eyeMasks?.[pose.frame];
    if (!eyes?.length) return;

    const fadeEdge = 24;
    const intensity = clamp(
      Math.min(cat.x - left, right - cat.x) / fadeEdge,
      0,
      1,
    );
    const { sprite, scale, anchorY, flipX } = pose;

    ctx.save();
    ctx.filter = "none";
    ctx.translate(Math.round(cat.x), Math.round(cat.y));
    if (flipX) ctx.scale(-1, 1);
    for (const [cx, cy, rx, ry] of eyes) {
      const x = (cx - sprite.anchorX) * scale;
      const y = (cy - anchorY) * scale;
      const coreX = Math.max(1.8, rx * scale * 0.42);
      const coreY = Math.max(2.0, ry * scale * 0.48);
      const haloR = Math.max(coreX, coreY) * 2.9;

      // Halo amarelo-esbranquiçado vivo (estável nos centros das elipses)
      const halo = ctx.createRadialGradient(x, y, coreX * 0.2, x, y, haloR);
      halo.addColorStop(0, `rgba(255, 253, 214, ${0.95 * intensity})`);
      halo.addColorStop(0.35, `rgba(255, 244, 158, ${0.55 * intensity})`);
      halo.addColorStop(1, "rgba(255, 238, 130, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(x, y, haloR, 0, Math.PI * 2);
      ctx.fill();

      // Núcleo luminoso dentro da íris
      ctx.fillStyle = `rgba(255, 254, 230, ${0.98 * intensity})`;
      ctx.beginPath();
      ctx.ellipse(x, y, coreX, coreY, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawLightSwitch() {
    const { x, y, width, height } = SCENE_ANCHORS.lightSwitch;
    const isDark = activeScene?.id === "noite";
    const isDim = activeScene?.id === "madrugada" || activeScene?.id === "por-do-sol";
    const lightOn = activeScene?.id !== "noite";
    const border = isDark ? "#232a3d" : isDim ? "#564a56" : "#8b6650";
    const plate = isDark ? "#59637d" : isDim ? "#b6a9ad" : "#f6e7cf";
    const shade = isDark ? "#434c63" : isDim ? "#9a8e94" : "#dec3a0";
    const rockerTop = lightOn ? (isDark ? "#7c89a6" : "#fff7ea") : shade;
    const rockerBot = lightOn ? shade : isDark ? "#2d354a" : "#7c6b66";

    ctx.save();
    // Moldura em pixel art
    ctx.fillStyle = border;
    ctx.fillRect(x, y, width, height);
    ctx.fillStyle = plate;
    ctx.fillRect(x + 1, y + 1, width - 2, height - 2);
    // Parafusos discretos
    ctx.fillStyle = border;
    ctx.fillRect(x + 5, y + 2, 2, 1);
    ctx.fillRect(x + 5, y + height - 3, 2, 1);
    // Botão basculante (para cima = ligado, para baixo = desligado)
    ctx.fillStyle = border;
    ctx.fillRect(x + 3, y + 4, 6, 10);
    ctx.fillStyle = rockerTop;
    ctx.fillRect(x + 4, y + 5, 4, 4);
    ctx.fillStyle = rockerBot;
    ctx.fillRect(x + 4, y + 9, 4, 4);
    // Pontinho fosforescente sutil quando está no escuro total para facilitar achar o interruptor
    if (isDark) {
      ctx.fillStyle = "#f2c179";
      ctx.fillRect(x + 5, y + 6, 2, 2);
    }
    ctx.restore();
  }

  function hitLightSwitch(point) {
    const { x, y, width, height, pad } = SCENE_ANCHORS.lightSwitch;
    return (
      point.x >= x - pad &&
      point.x <= x + width + pad &&
      point.y >= y - pad &&
      point.y <= y + height + pad
    );
  }

  function drawBall(point, opacity = 1) {
    ctx.save();
    ctx.globalAlpha = opacity;
    const x = Math.round(point.x);
    const y = Math.round(point.y);
    const r = CONFIG.ballRadius;
    ctx.fillStyle = "#622a38";
    ctx.fillRect(x - r, y - r + 3, r * 2, r * 2 - 6);
    ctx.fillRect(x - r + 3, y - r, r * 2 - 6, r * 2);
    ctx.fillStyle = "#c95b62";
    ctx.fillRect(x - r + 2, y - r + 2, r * 2 - 4, r * 2 - 5);
    ctx.fillStyle = "#ffe1bb";
    ctx.fillRect(x - 3, y - 4, 4, 2);
    ctx.restore();
  }

  const stage = document.querySelector(".scene-stage");
  const shadow = document.querySelector(".ground-shadow");
  function render() {
    ctx.clearRect(0, 0, CONFIG.width, CONFIG.height);
    const proximity = clamp(1 - (floor() - cat.y) / 26, 0, 1);
    shadow.style.opacity = 0.26 * proximity;
    shadow.style.left = (100 * cat.x) / CONFIG.width + "%";
    shadow.style.top = (100 * floor()) / CONFIG.height + "%";
    if (background) {
      if (clock) {
        const { x, y, width, height, sampleX } = SCENE_ANCHORS.clockWallPatch;
        const ratio = background.width / CONFIG.width;
        ctx.drawImage(
          background,
          sampleX * ratio,
          y * ratio,
          ratio,
          height * ratio,
          x,
          y,
          width,
          height,
        );
      }
    }
    drawClock();
    drawLightSwitch();
    drawCat();
    if (
      background &&
      (cat.state === "onSofa" ||
        (cat.state === "fall" && cat.fallTarget === "sofa") ||
        (cat.state === "jump" && ["sofa", "dismount"].includes(cat.jumpKind)))
    ) {
      ctx.save();
      ctx.beginPath();
      // Silhueta do braço esquerdo (mais próximo da câmera) na resolução lógica do cenário.
      const leftArm = [
        [188, 273],
        [194, 263],
        [204, 262],
        [248, 270],
        [259, 276],
        [262, 285],
        [261, 337],
        [246, 340],
        [196, 333],
        [195, 289],
        [188, 283],
      ];
      leftArm.forEach(([x, y], index) =>
        index ? ctx.lineTo(x, y) : ctx.moveTo(x, y),
      );
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(background, 0, 0, CONFIG.width, CONFIG.height);
      ctx.restore();
    }
    if (ball) drawBall(ball, 1 - ball.fade / CONFIG.durations.fade);
    if (pointer) drawBall(pointer.samples.at(-1), 0.65);
    if (CONFIG.debug) drawAnchors();
  }

  function drawAnchors() {
    const { bedPosition, curtainBounds, clockPosition } = SCENE_ANCHORS;
    ctx.fillStyle = "#c91969";
    ctx.fillRect(0, floor(), CONFIG.width, 1);
    ctx.fillRect(bedPosition.x - 5, bedPosition.y, 10, 2);
    ctx.fillRect(
      curtainBounds.x,
      curtainBounds.topY,
      2,
      curtainBounds.bottomY - curtainBounds.topY,
    );
    ctx.fillRect(clockPosition.x - 5, clockPosition.y - 5, 10, 10);
  }

  // Eventos de mouse, toque e teclado.
  function pointerPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) * CONFIG.width) / rect.width,
      y: ((event.clientY - rect.top) * CONFIG.height) / rect.height,
      time: event.timeStamp,
    };
  }

  const hitCanvas = document.createElement("canvas");
  hitCanvas.width = hitCanvas.height = 1;
  const hit = hitCanvas.getContext("2d", { willReadFrequently: true });

  function hitCat(point) {
    const pose = catPose();
    if (!pose)
      return (
        Math.abs(point.x - cat.x) <= 18 &&
        point.y >= cat.y - 38 &&
        point.y <= cat.y
      );
    const { sprite, scale, anchorY, flipX, frame } = pose;
    const deltaX = (point.x - Math.round(cat.x)) * (flipX ? -1 : 1);
    const x = Math.floor(sprite.anchorX + deltaX / scale);
    const y = Math.floor(anchorY + (point.y - Math.round(cat.y)) / scale);
    if (x < 0 || x >= sprite.frameWidth || y < 0 || y >= sprite.frameHeight)
      return false;
    hit.clearRect(0, 0, 1, 1);
    hit.drawImage(
      sprite.image,
      (frame % sprite.cols) * sprite.frameWidth + x,
      Math.floor(frame / sprite.cols) * sprite.frameHeight + y,
      1,
      1,
      0,
      0,
      1,
      1,
    );
    try {
      return hit.getImageData(0, 0, 1, 1).data[3] > 48;
    } catch {
      // Navegadores podem vetar leitura de pixels em file://.
      return (
        x > sprite.frameWidth * 0.14 &&
        x < sprite.frameWidth * 0.89 &&
        y > anchorY - sprite.frameWidth * 0.78 &&
        y <= anchorY
      );
    }
  }

  function recordPointer(event) {
    const point = pointerPoint(event);
    const { origin, samples } = pointer;
    pointer.dragged ||=
      Math.hypot(point.x - origin.x, point.y - origin.y) >=
      CONFIG.dragThreshold;
    samples.push(point);
    while (
      samples.length > 1 &&
      point.time - samples[0].time > CONFIG.pointerWindow
    )
      samples.shift();
  }

  canvas.addEventListener("pointerdown", (event) => {
    lastCanvasActivity = performance.now();
    if (
      !event.isPrimary ||
      event.button !== 0 ||
      pointer ||
      catDrag ||
      !cat.state
    )
      return;
    const point = pointerPoint(event);
    if (isNightActive() && hitLightSwitch(point)) {
      toggleNightLight();
      return;
    }
    if (hitCat(point)) {
      canvas.setPointerCapture(event.pointerId);
      catDrag = {
        id: event.pointerId,
        origin: point,
        grabOffsetX: cat.x - point.x,
        grabOffsetY: cat.y - point.y,
        dragged: false,
      };
      return;
    }
    canvas.setPointerCapture(event.pointerId);
    pointer = {
      id: event.pointerId,
      origin: point,
      samples: [point],
      dragged: false,
    };
  });

  let nextAttentionTime = 0;
  function noticeMouse(event) {
    if (
      pendingAction ||
      event.pointerType !== "mouse" ||
      pointer ||
      catDrag ||
      event.buttons
    )
      return;
    const point = pointerPoint(event);
    if (cat.state !== "look") {
      if (
        !["idle", "walk"].includes(cat.state) ||
        event.timeStamp < nextAttentionTime
      )
        return;
      nextAttentionTime = event.timeStamp + 3500;
      if (Math.random() >= 0.25) return;
      enterState("look", randomBetween(CONFIG.durations.look));
    }
    cat.lookFrame = point.y < cat.y - CONFIG.catCellSize / 2 ? 2 : 7;
    cat.facing = point.x >= cat.x ? 1 : -1;
  }

  canvas.addEventListener("pointermove", (event) => {
    if (catDrag?.id === event.pointerId) {
      const point = pointerPoint(event);
      if (
        !catDrag.dragged &&
        Math.hypot(point.x - catDrag.origin.x, point.y - catDrag.origin.y) >=
          CONFIG.dragThreshold
      ) {
        catDrag.dragged = true;
        if (ball?.held) {
          ball.held = false;
          ball.fade = CONFIG.maxStep;
        }
        cat.vx = 0;
        cat.vy = 0;
        cat.holdAge = 0;
        cat.fallTarget = "floor";
        enterState(CAT_STATES.held);
      }
      if (catDrag.dragged) {
        cat.x = clamp(point.x + catDrag.grabOffsetX, 34, CONFIG.width - 34);
        cat.y = clamp(point.y + catDrag.grabOffsetY, 52, floor());
      }
      return;
    }
    if (event.pointerType === "mouse") {
      const mp = pointerPoint(event);
      lastCanvasActivity = performance.now();
      mouseIdle.x = mp.x;
      mouseIdle.y = mp.y;
      mouseIdle.lastMoveTime = lastCanvasActivity;
    }
    if (!pointer && !catDrag) {
      const hoverPoint = pointerPoint(event);
      canvas.style.cursor =
        isNightActive() && hitLightSwitch(hoverPoint) ? "pointer" : "";
    }
    noticeMouse(event);
    if (pointer?.id !== event.pointerId) return;
    for (const sample of event.getCoalescedEvents?.() ?? [])
      recordPointer(sample);
    recordPointer(event);
  });

  canvas.addEventListener("pointerup", (event) => {
    if (catDrag?.id === event.pointerId) {
      const wasDragged = catDrag.dragged;
      catDrag = null;
      if (wasDragged) releaseHeldCat();
      else petCat();
      return;
    }
    if (pointer?.id !== event.pointerId) return;
    recordPointer(event);
    const point = pointer.samples.at(-1);
    const first = pointer.samples[0];
    const duration = (point.time - first.time) / 1000;
    let velocity = CONFIG.clickThrow;
    if (pointer.dragged) {
      velocity =
        duration > 0
          ? {
              x: (point.x - first.x) / duration,
              y: (point.y - first.y) / duration,
            }
          : { x: 0, y: 0 };
    }
    launchBall(point, velocity);
    pointer = null;
  });

  function cancelPointer(event) {
    if (catDrag?.id === event.pointerId) {
      const wasDragged = catDrag.dragged;
      catDrag = null;
      if (wasDragged) releaseHeldCat();
    }
    if (pointer?.id === event.pointerId) pointer = null;
  }

  canvas.addEventListener("pointercancel", cancelPointer);
  canvas.addEventListener("lostpointercapture", cancelPointer);

  canvas.addEventListener("keydown", (event) => {
    lastCanvasActivity = performance.now();
    if (!cat.state || event.repeat) return;
    if (event.key === "Enter") petCat();
    else if (event.code === "Space") {
      launchBall(
        {
          x: clamp(cat.x + 110, 70, CONFIG.width - 70),
          y: CONFIG.height * 0.63,
        },
        CONFIG.clickThrow,
      );
    } else return;
    event.preventDefault();
  });

  async function start() {
    const initialScene = sceneForTime();
    activeScene = initialScene;
    const [backgroundResult, clockResult, ...spriteResults] =
      await Promise.allSettled([
        loadAsset(initialScene.src).catch(() => loadAsset(BACKGROUND)),
        loadAsset(CLOCK),
        ...Object.entries(SPRITE_CONFIG).map(loadSprite),
      ]);
    background = backgroundResult.value;
    if (background) {
      activeSceneSrc = initialScene.src;
      sceneCache.set(initialScene.src, background);
      stage.style.backgroundImage =
        "url(" + JSON.stringify(background.src) + ")";
    }
    updateSceneControls();
    clock = clockResult.value;
    if (clock) clockPoses = prepareClockPoses(clock);
    for (const result of [backgroundResult, clockResult, ...spriteResults]) {
      if (result.status === "rejected") console.warn(result.reason);
    }
    setInterval(syncScene, 30000);
    startWalk();
    let previousTime = performance.now();
    let nextPaint = previousTime;

    function animate(time) {
      const elapsed = clamp((time - previousTime) / 1000, 0, 0.05);
      previousTime = time;
      const steps = Math.max(1, Math.ceil(elapsed / CONFIG.maxStep));
      const dt = elapsed / steps;
      for (let step = 0; step < steps; step++) {
        updateBall(dt);
        updateCat(dt);
      }
      if (time >= nextPaint) {
        render();
        const interval = 1000 / CONFIG.fps;
        nextPaint = time + interval - ((time - nextPaint) % interval);
      }
      requestAnimationFrame(animate);
    }

    requestAnimationFrame(animate);
  }

  start();
})();
