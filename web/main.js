import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ProceduralAudioEngine } from "./audio.js";

const DURATION = 60.0;
const PARTICLE_COUNT = 60000;

// DOM要素
const canvas = document.getElementById("gl-canvas");
const frameEl = document.getElementById("cinema-frame");
const introOverlay = document.getElementById("intro-overlay");
const storyHud = document.getElementById("story-hud");
const metricsHud = document.getElementById("metrics-hud");
const controlsBar = document.getElementById("controls-bar");

const actBadge = document.getElementById("act-badge");
const actTitle = document.getElementById("act-title");
const equationBox = document.getElementById("equation-box");
const actCaption = document.getElementById("act-caption");

const barSuniv = document.getElementById("bar-suniv");
const barSlocal = document.getElementById("bar-slocal");
const barMutual = document.getElementById("bar-mutual");

const btnStart = document.getElementById("btn-start");
const btnPlayPause = document.getElementById("btn-play-pause");
const btnRestart = document.getElementById("btn-restart");
const btnCameraMode = document.getElementById("btn-camera-mode");
const btnMute = document.getElementById("btn-mute");
const btnRecord = document.getElementById("btn-record");
const timelineSlider = document.getElementById("timeline-slider");
const timeDisplay = document.getElementById("time-display");

// 3幕ストーリー定義
const ACTS = [
  {
    id: "prologue",
    start: 0,
    end: 4,
    badge: "PROLOGUE",
    title: "Panta rhei & Entropy",
    latex: String.raw`\text{Panta rhei} \;\Longleftrightarrow\; \frac{dS_{\text{universe}}}{dt} > 0`,
    caption: "万物は流転し、宇宙のエントロピーは増大し続ける。"
  },
  {
    id: "act1",
    start: 4,
    end: 20,
    badge: "ACT I — 必然としての渦",
    title: "1. 必然としての渦",
    latex: String.raw`\frac{dS_{\text{local}}}{dt} = \frac{d_i S}{dt} + \frac{d_e S}{dt} \le 0 \quad \left(\frac{d_i S}{dt} \ge 0,\; \frac{dS_{\text{universe}}}{dt} > 0\right)`,
    caption: "外部へエントロピーを排出することで、局所的に美しい散逸構造（渦 X）が必然的に立ち上がる。"
  },
  {
    id: "act2",
    start: 20,
    end: 42,
    badge: "ACT II — 奇跡としての出会い",
    title: "2. 奇跡としての出会い",
    latex: String.raw`\lim_{T_{\text{universe}} \to \infty} \frac{\Delta t}{T_{\text{universe}}} = 0 \;\text{にもかかわらず、}\; \int_{t_0}^{t_0+\Delta t} I(X(t); Y(t))\,dt > 0`,
    caption: "無限の宇宙時間においてゼロに等しい一瞬。それでも2つの渦 X と Y は交差し、相互情報量が結晶化する。"
  },
  {
    id: "act3",
    start: 42,
    end: 60.1,
    badge: "ACT III — 共鳴の痕跡",
    title: "3. 共鳴の痕跡",
    latex: String.raw`I(X(t); Y[t_0, t_0 + \Delta t]) > 0 \quad (t > t_0 + \Delta t)`,
    caption: "Y が宇宙の川へ去った後も、X の構造の中にはかつての共鳴の記憶が黄金の痕跡として生き続ける。"
  }
];

// Three.js セットアップ
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: "high-performance",
  preserveDrawingBuffer: true
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x03050a);
scene.fog = new THREE.FogExp2(0x03050a, 0.012);

const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 200);
camera.position.set(0, 6, 26);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.enabled = false;

// ポストプロセス（Bloom）
const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, camera);
composer.addPass(renderPass);
const bloomPass = new UnrealBloomPass(new THREE.Vector2(1280, 720), 1.15, 0.55, 0.18);
composer.addPass(bloomPass);

function resizeRenderer() {
  const w = frameEl.clientWidth;
  const h = frameEl.clientHeight;
  renderer.setSize(w, h, false);
  composer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener("resize", resizeRenderer);
resizeRenderer();

// ============================================================
// 1. GPUパーティクルシステム（60,000粒子：X渦・Y渦・エントロピー排出）
// ============================================================
const particleGeo = new THREE.BufferGeometry();
const roles = new Float32Array(PARTICLE_COUNT); // 0: X渦, 1: Y渦, 2: 背景エントロピー
const seeds = new Float32Array(PARTICLE_COUNT * 3);
const dummyPositions = new Float32Array(PARTICLE_COUNT * 3);

for (let i = 0; i < PARTICLE_COUNT; i++) {
  const r = Math.random();
  roles[i] = r < 0.48 ? 0.0 : r < 0.86 ? 1.0 : 2.0;
  seeds[i * 3 + 0] = Math.random();
  seeds[i * 3 + 1] = Math.random() * Math.PI * 2.0;
  seeds[i * 3 + 2] = Math.random();
}

particleGeo.setAttribute("position", new THREE.BufferAttribute(dummyPositions, 3));
particleGeo.setAttribute("aRole", new THREE.BufferAttribute(roles, 1));
particleGeo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 3));

const particleUniforms = {
  uTime: { value: 0 },
  uTimeline: { value: 0 },
  uOrderX: { value: 0 },
  uEncounter: { value: 0 },
  uTrace: { value: 0 },
  uYFade: { value: 1 },
  uCenterX: { value: new THREE.Vector3(0, 0, 0) },
  uCenterY: { value: new THREE.Vector3(18, 4, -10) }
};

const particleMat = new THREE.ShaderMaterial({
  uniforms: particleUniforms,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    attribute float aRole;
    attribute vec3 aSeed;

    uniform float uTime;
    uniform float uTimeline;
    uniform float uOrderX;
    uniform float uEncounter;
    uniform float uTrace;
    uniform float uYFade;
    uniform vec3 uCenterX;
    uniform vec3 uCenterY;

    varying vec3 vColor;
    varying float vAlpha;

    void main() {
      float s1 = aSeed.x;
      float angle0 = aSeed.y;
      float s3 = aSeed.z;

      vec3 pos = vec3(0.0);
      vec3 col = vec3(0.2, 0.7, 1.0);
      float alpha = 0.7;
      float pSize = 2.2;

      if (aRole < 0.5) {
        // --- 渦 X (必然としての渦：シアン〜ディープブルー + 痕跡ゴールド) ---
        float radius = mix(14.0 * s1 + 1.5, 0.8 + pow(s1, 0.7) * 7.5, uOrderX);
        float spinSpeed = (1.6 - 0.12 * radius) * (0.4 + 0.9 * uOrderX);
        float theta = angle0 + uTime * spinSpeed + radius * 0.65 * uOrderX;
        float height = (s3 - 0.5) * mix(10.0, 1.6 + 0.25 * radius, uOrderX);

        vec3 vortexPos = vec3(
          cos(theta) * radius,
          height + sin(theta * 2.0 + uTime) * 0.35 * uOrderX,
          sin(theta) * radius
        );
        // ランダムゆらぎ（高エントロピー初期状態）
        vec3 chaosPos = vec3(
          sin(angle0 * 3.1 + uTime * 0.3) * (6.0 + 10.0 * s1),
          cos(s3 * 12.0 + uTime * 0.25) * 7.0,
          cos(angle0 * 2.7 - uTime * 0.2) * (6.0 + 10.0 * s1)
        );
        pos = uCenterX + mix(chaosPos, vortexPos, uOrderX);

        // Xの色彩：基本はシアン〜ブルー、Act IIIでは黄金の共鳴フィラメントが宿る
        vec3 cyanCol = mix(vec3(0.10, 0.55, 0.98), vec3(0.45, 0.92, 1.0), 1.0 - s1);
        vec3 goldTrace = vec3(1.0, 0.78, 0.25);
        float filamentMask = smoothstep(0.55, 0.98, sin(theta * 3.0 - uTime * 1.4) * 0.5 + 0.5);
        col = mix(cyanCol, goldTrace, uTrace * filamentMask * 0.85);
        alpha = mix(0.22, 0.82, uOrderX) * (1.0 - 0.35 * s1);
        pSize = mix(1.8, 3.0, 1.0 - s1) + uTrace * filamentMask * 1.6;
      } else if (aRole < 1.5) {
        // --- 渦 Y (奇跡としての出会い：黄金〜アンバー) ---
        float radius = 0.6 + pow(s1, 0.75) * 5.8;
        float theta = -angle0 - uTime * (1.8 - 0.14 * radius) - radius * 0.75;
        float tilt = 0.55;
        vec3 localY = vec3(
          cos(theta) * radius,
          (s3 - 0.5) * 1.4 + sin(theta * 2.0) * 0.3,
          sin(theta) * radius
        );
        // 傾きを与える
        float cy = cos(tilt), sy = sin(tilt);
        localY.yz = mat2(cy, -sy, sy, cy) * localY.yz;

        // Act III で宇宙の川へ霧散するドリフト
        float drift = (1.0 - uYFade) * (6.0 + s1 * 18.0);
        pos = uCenterY + localY + vec3(-drift, drift * 0.35, -drift * 0.4);

        col = mix(vec3(1.0, 0.52, 0.12), vec3(1.0, 0.88, 0.42), 1.0 - s1);
        alpha = 0.85 * uYFade * smoothstep(14.0, 22.0, uTimeline);
        pSize = mix(2.0, 3.2, 1.0 - s1);
      } else {
        // --- 背景・排出エントロピー粒子 (深紅〜紫：dS_universe/dt > 0) ---
        float rOut = 9.0 + mod(s1 * 28.0 + uTime * 0.9, 26.0);
        float phi = angle0 + uTime * 0.08;
        float elev = (s3 - 0.5) * 22.0;
        pos = vec3(cos(phi) * rOut, elev, sin(phi) * rOut);
        col = mix(vec3(0.55, 0.12, 0.35), vec3(0.95, 0.25, 0.42), s3);
        alpha = 0.28 * (1.0 - (rOut - 9.0) / 28.0);
        pSize = 1.7;
      }

      vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
      gl_PointSize = pSize * (28.0 / max(1.0, -mvPosition.z));
      gl_Position = projectionMatrix * mvPosition;
      vColor = col;
      vAlpha = alpha;
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec3 vColor;
    varying float vAlpha;

    void main() {
      vec2 uv = gl_PointCoord - vec2(0.5);
      float d = length(uv);
      if (d > 0.5) discard;
      float glow = pow(1.0 - d * 2.0, 2.0);
      gl_FragColor = vec4(vColor, vAlpha * glow);
    }
  `
});

const particles = new THREE.Points(particleGeo, particleMat);
particles.frustumCulled = false;
scene.add(particles);

// ============================================================
// 2. 3Dポリゴン干渉ジオメトリ（Act II 相互情報量 I(X;Y) の結晶化）
// ============================================================
const resonanceGroup = new THREE.Group();
scene.add(resonanceGroup);

const icoGeo = new THREE.IcosahedronGeometry(2.6, 2);
const icoWireMat = new THREE.MeshBasicMaterial({
  color: 0xfde047,
  wireframe: true,
  transparent: true,
  opacity: 0.0,
  blending: THREE.AdditiveBlending
});
const icoWire = new THREE.Mesh(icoGeo, icoWireMat);
resonanceGroup.add(icoWire);

const shellMat = new THREE.MeshPhysicalMaterial({
  color: 0x38bdf8,
  emissive: 0xfbbf24,
  emissiveIntensity: 0.4,
  roughness: 0.15,
  metalness: 0.2,
  transmission: 0.75,
  transparent: true,
  opacity: 0.0
});
const icoShell = new THREE.Mesh(new THREE.IcosahedronGeometry(1.9, 1), shellMat);
resonanceGroup.add(icoShell);

const knotGeo = new THREE.TorusKnotGeometry(2.8, 0.06, 180, 16, 2, 3);
const knotMat = new THREE.MeshBasicMaterial({
  color: 0x7dd3fc,
  transparent: true,
  opacity: 0.0,
  blending: THREE.AdditiveBlending
});
const knotMesh = new THREE.Mesh(knotGeo, knotMat);
resonanceGroup.add(knotMesh);

// Act III: Xに刻まれる永続的な共鳴リング（Trace of Resonance）
const traceRingGeo = new THREE.TorusGeometry(4.2, 0.035, 16, 160);
const traceRingMat = new THREE.MeshBasicMaterial({
  color: 0xfbbf24,
  transparent: true,
  opacity: 0.0,
  blending: THREE.AdditiveBlending
});
const traceRing1 = new THREE.Mesh(traceRingGeo, traceRingMat);
traceRing1.rotation.x = Math.PI / 2;
scene.add(traceRing1);

const traceRing2 = new THREE.Mesh(new THREE.TorusGeometry(6.0, 0.025, 16, 160), traceRingMat);
traceRing2.rotation.x = Math.PI / 2.2;
scene.add(traceRing2);

// ライティング
const ambientLight = new THREE.AmbientLight(0x1e293b, 1.5);
scene.add(ambientLight);
const keyLight = new THREE.PointLight(0x38bdf8, 4.0, 40);
keyLight.position.set(4, 6, 8);
scene.add(keyLight);
const goldLight = new THREE.PointLight(0xfbbf24, 0.0, 40);
scene.add(goldLight);

// ============================================================
// 3. 再生制御 & オーディオ & 録画
// ============================================================
const audio = new ProceduralAudioEngine();
let isPlaying = false;
let isDirectorMode = true;
let simTime = 0.0;
let lastFrameMs = performance.now();
let currentActId = "";
let katexRendered = false;
let mediaRecorder = null;
let recordedChunks = [];

function formatTime(sec) {
  const s = Math.floor(sec);
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${mm}:${ss} / 01:00`;
}

function updateStoryHUD(t) {
  const act = ACTS.find((a) => t >= a.start && t < a.end) || ACTS[ACTS.length - 1];
  if (act.id !== currentActId || (!katexRendered && window.katex)) {
    currentActId = act.id;
    actBadge.textContent = act.badge;
    actTitle.textContent = act.title;
    actCaption.textContent = act.caption;
    if (window.katex) {
      window.katex.render(act.latex, equationBox, {
        throwOnError: false,
        displayMode: false
      });
      katexRendered = true;
    } else {
      equationBox.textContent = act.latex;
    }
  }
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function updateSimulation(t, elapsedSec) {
  // 物理パラメータの時間発展
  const orderX = smoothstep(3.0, 16.0, t);
  const encounter = smoothstep(21.0, 29.0, t) * (1.0 - smoothstep(37.0, 43.0, t));
  const yFade = 1.0 - smoothstep(42.0, 53.0, t);
  const trace = smoothstep(30.0, 44.0, t);

  // 渦 X と渦 Y の軌道
  const centerX = new THREE.Vector3(
    Math.sin(t * 0.15) * 0.6,
    0,
    Math.cos(t * 0.12) * 0.4
  );

  let centerY = new THREE.Vector3(24, 6, -14);
  if (t >= 15.0) {
    const approach = smoothstep(16.0, 31.0, t);
    const depart = smoothstep(35.0, 52.0, t);
    centerY.set(
      22 * (1 - approach) - 24 * depart + Math.cos(t * 0.7) * 2.2 * encounter,
      5 * (1 - approach) + 6 * depart + Math.sin(t * 0.9) * 1.2 * encounter,
      -12 * (1 - approach) - 10 * depart
    );
  }

  particleUniforms.uTime.value = elapsedSec;
  particleUniforms.uTimeline.value = t;
  particleUniforms.uOrderX.value = orderX;
  particleUniforms.uEncounter.value = encounter;
  particleUniforms.uTrace.value = trace;
  particleUniforms.uYFade.value = yFade;
  particleUniforms.uCenterX.value.copy(centerX);
  particleUniforms.uCenterY.value.copy(centerY);

  // Act II 干渉ポリゴン（XとYの中間点に結晶化）
  const mid = centerX.clone().lerp(centerY, 0.45);
  resonanceGroup.position.copy(mid);
  resonanceGroup.rotation.y = elapsedSec * 0.45;
  resonanceGroup.rotation.x = Math.sin(elapsedSec * 0.3) * 0.35;
  const polyScale = 0.2 + encounter * 1.15;
  resonanceGroup.scale.setScalar(polyScale);

  icoWireMat.opacity = encounter * 0.65;
  shellMat.opacity = encounter * 0.42;
  knotMat.opacity = encounter * 0.55;
  goldLight.position.copy(centerY);
  goldLight.intensity = encounter * 5.0 + trace * 1.5;

  // Act III 永続する共鳴リング
  traceRing1.position.copy(centerX);
  traceRing2.position.copy(centerX);
  traceRing1.rotation.z = elapsedSec * 0.25;
  traceRing2.rotation.z = -elapsedSec * 0.18;
  traceRingMat.opacity = trace * (0.28 + 0.12 * Math.sin(elapsedSec * 2.2));

  // メトリクスHUD更新
  const sUniv = Math.min(100, 15 + (t / DURATION) * 85);
  const sLocalOrder = orderX * 88;
  const mutualPct = Math.max(encounter * 100, trace * 42);
  barSuniv.style.width = `${sUniv.toFixed(1)}%`;
  barSlocal.style.width = `${sLocalOrder.toFixed(1)}%`;
  barMutual.style.width = `${mutualPct.toFixed(1)}%`;

  // Director Mode カメラワーク
  if (isDirectorMode) {
    let targetCam = new THREE.Vector3(0, 6, 26);
    let lookAtTarget = centerX.clone();

    if (t < 20) {
      // Act I: 俯瞰から渦の螺旋へ回り込む
      const p = t / 20;
      targetCam.set(
        Math.sin(p * 1.2) * 18,
        10 - p * 4,
        24 - p * 7
      );
    } else if (t < 42) {
      // Act II: 2つの渦の交差点へ接近し、周囲を旋回
      const p = (t - 20) / 22;
      const angle = 1.2 + p * 2.1;
      targetCam.set(
        Math.sin(angle) * (15 - 3 * encounter),
        3.5 + Math.sin(p * Math.PI) * 3.5,
        Math.cos(angle) * (15 - 3 * encounter)
      );
      lookAtTarget.copy(mid);
    } else {
      // Act III: 黄金の痕跡を宿したXを見つめながら静かに引く
      const p = (t - 42) / 18;
      targetCam.set(
        Math.sin(3.3 + p * 0.6) * (15 + p * 11),
        4 + p * 6,
        Math.cos(3.3 + p * 0.6) * (15 + p * 11)
      );
    }
    camera.position.lerp(targetCam, 0.045);
    camera.lookAt(lookAtTarget);
  } else {
    controls.update();
  }

  updateStoryHUD(t);
  timelineSlider.value = t.toFixed(2);
  timeDisplay.textContent = formatTime(t);
  audio.update(t, isPlaying);
}

function animate(nowMs) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.1, (nowMs - lastFrameMs) / 1000);
  lastFrameMs = nowMs;

  if (isPlaying) {
    simTime += dt;
    if (simTime >= DURATION) {
      simTime = DURATION;
      isPlaying = false;
      btnPlayPause.textContent = "▶";
      if (mediaRecorder && mediaRecorder.state === "recording") {
        mediaRecorder.stop();
      }
    }
  }

  updateSimulation(simTime, nowMs / 1000);
  composer.render();
}

// イベントリスナー
btnStart.addEventListener("click", () => {
  audio.init();
  introOverlay.classList.remove("active");
  storyHud.classList.remove("hidden");
  metricsHud.classList.remove("hidden");
  controlsBar.classList.remove("hidden");
  simTime = 0;
  isPlaying = true;
  btnPlayPause.textContent = "⏸";
});

btnPlayPause.addEventListener("click", () => {
  audio.init();
  if (simTime >= DURATION) simTime = 0;
  isPlaying = !isPlaying;
  btnPlayPause.textContent = isPlaying ? "⏸" : "▶";
});

btnRestart.addEventListener("click", () => {
  audio.init();
  simTime = 0;
  isPlaying = true;
  btnPlayPause.textContent = "⏸";
});

timelineSlider.addEventListener("input", (e) => {
  simTime = parseFloat(e.target.value);
});

document.querySelectorAll(".act-jump").forEach((btn) => {
  btn.addEventListener("click", () => {
    audio.init();
    simTime = parseFloat(btn.dataset.time);
    isPlaying = true;
    btnPlayPause.textContent = "⏸";
  });
});

btnCameraMode.addEventListener("click", () => {
  isDirectorMode = !isDirectorMode;
  controls.enabled = !isDirectorMode;
  btnCameraMode.textContent = isDirectorMode ? "🎥 Director" : "🖱 Free Orbit";
});

btnMute.addEventListener("click", () => {
  const muted = audio.toggleMute();
  btnMute.textContent = muted ? "🔇" : "🔊";
});

btnRecord.addEventListener("click", () => {
  audio.init();
  if (mediaRecorder && mediaRecorder.state === "recording") {
    mediaRecorder.stop();
    return;
  }
  const videoStream = canvas.captureStream(60);
  const audioStream = audio.getAudioStream();
  const combined = new MediaStream([
    ...videoStream.getVideoTracks(),
    ...(audioStream ? audioStream.getAudioTracks() : [])
  ]);

  const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
    ? "video/webm;codecs=vp9,opus"
    : "video/webm";

  recordedChunks = [];
  mediaRecorder = new MediaRecorder(combined, { mimeType, videoBitsPerSecond: 12000000 });
  mediaRecorder.ondataavailable = (e) => {
    if (e.data.size > 0) recordedChunks.push(e.data);
  };
  mediaRecorder.onstop = () => {
    const blob = new Blob(recordedChunks, { type: "video/webm" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "PantaRheiAndEntropy_WebGL.webm";
    a.click();
    URL.revokeObjectURL(url);
    btnRecord.classList.remove("recording");
    btnRecord.textContent = "⏺ Rec WebM";
  };

  simTime = 0;
  isPlaying = true;
  btnPlayPause.textContent = "⏸";
  mediaRecorder.start();
  btnRecord.classList.add("recording");
  btnRecord.textContent = "⏹ Stop Rec";
});

requestAnimationFrame(animate);
