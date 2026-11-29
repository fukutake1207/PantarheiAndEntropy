import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { ProceduralAudioEngine } from "./audio.js";

const DURATION = 180.0;
const PARTICLE_COUNT = 85000;

// DOM要素
const canvas = document.getElementById("gl-canvas");
const frameEl = document.getElementById("cinema-frame");
const cinemaVeil = document.getElementById("cinema-veil");
const introOverlay = document.getElementById("intro-overlay");

const upperStage = document.getElementById("upper-stage");
const upperTitle = document.getElementById("upper-title");
const upperEquation = document.getElementById("upper-equation");

const centerStage = document.getElementById("center-stage");
const centerTitle = document.getElementById("center-title");
const centerEquation = document.getElementById("center-equation");
const btnReplayEnd = document.getElementById("btn-replay-end");

const lowerStage = document.getElementById("lower-stage");
const lowerEquation = document.getElementById("lower-equation");
const lowerCaption = document.getElementById("lower-caption");

const metricsHud = document.getElementById("metrics-hud");
const controlsBar = document.getElementById("controls-bar");
const auditionBar = document.getElementById("audition-bar");
const takePillsEl = document.getElementById("take-pills");
const btnAddTakes = document.getElementById("btn-add-takes");
const blendWrap = document.getElementById("blend-wrap");
const blendLabel = document.getElementById("blend-label");
const blendSlider = document.getElementById("blend-slider");
const dropOverlay = document.getElementById("drop-overlay");

const barSuniv = document.getElementById("bar-suniv");
const barSlocal = document.getElementById("bar-slocal");
const barMutual = document.getElementById("bar-mutual");

const btnStart = document.getElementById("btn-start");
const btnPlayPause = document.getElementById("btn-play-pause");
const btnRestart = document.getElementById("btn-restart");
const btnCameraMode = document.getElementById("btn-camera-mode");
const btnMute = document.getElementById("btn-mute");
const volumeSlider = document.getElementById("volume-slider");
const btnAudioSource = document.getElementById("btn-audio-source");
const audioFileInput = document.getElementById("audio-file-input");
const btnRecord = document.getElementById("btn-record");
const timelineSlider = document.getElementById("timeline-slider");
const timeDisplay = document.getElementById("time-display");

// ============================================================
// 3層タイポグラフィ・キュー（数式と3D空間の色彩シンクロ版）
// ============================================================
const UPPER_CUES = [
  {
    id: "act1_eq",
    start: 24.5,
    end: 32.5,
    title: "1. 必然としての渦",
    latex: String.raw`\color{#7dd3fc}{\frac{dS_{\text{local}}}{dt}} = \frac{d_i S}{dt} + \color{#fda4af}{\frac{d_e S}{dt}} \le 0 \quad \left(\text{ただし } \frac{d_i S}{dt} \ge 0,\; \color{#fda4af}{\frac{dS_{\text{universe}}}{dt}} > 0\right)`
  },
  {
    id: "act2_eq",
    start: 76.5,
    end: 84.5,
    title: "2. 奇跡としての出会い",
    latex: String.raw`\int_{t_0}^{t_0+\Delta t} I(\color{#7dd3fc}{X(t)}; \color{#fcd34d}{Y(t)})\,dt > 0`
  },
  {
    id: "act3_eq",
    start: 136.5,
    end: 145.5,
    title: "3. 共鳴の痕跡",
    latex: String.raw`I(\color{#7dd3fc}{X(t)}; \color{#fcd34d}{Y[t_0, t_0 + \Delta t]}) > 0 \quad (t > t_0 + \Delta t)`
  }
];

const CENTER_CUES = [
  {
    id: "title_open",
    start: 1.8,
    end: 9.5,
    title: "Panta rhei & Entropy",
    latex: "",
    variant: "title"
  },
  {
    id: "limit_eq",
    start: 56.0,
    end: 63.0,
    title: "",
    latex: String.raw`\lim_{T_{\text{universe}} \to \infty} \frac{\Delta t}{T_{\text{universe}}} = 0`,
    variant: ""
  },
  {
    id: "ignition_word",
    start: 72.0,
    end: 76.2,
    title: "にもかかわらず、",
    latex: "",
    variant: "emphasis"
  },
  {
    id: "epilogue_title",
    start: 173.0,
    end: 9999.0,
    title: "Panta rhei & Entropy",
    latex: "",
    variant: "epilogue",
    hasReplay: true
  }
];

const LOWER_CUES = [
  {
    id: "pro_arrow",
    start: 12.5,
    end: 22.5,
    latex: String.raw`\frac{d\color{#fda4af}{S_{\text{universe}}}}{dt} > 0`,
    caption: "万物は流転し、<br>宇宙は絶えず無秩序へと向かう。"
  },
  {
    id: "act1_cap1",
    start: 33.0,
    end: 42.0,
    latex: "",
    caption: "流れに抗うのではない。<br>流れの中でこそ、必然の渦は生まれる。"
  },
  {
    id: "act1_cap2",
    start: 43.0,
    end: 51.5,
    latex: "",
    caption: "外へエントロピーを捨てることで、<br>局所的な秩序は、一瞬の形を保つ。"
  },
  {
    id: "trans12_cap",
    start: 63.5,
    end: 71.5,
    latex: "",
    caption: "果てしない宇宙の時間の中で、<br>すれ違う瞬間は、ゼロに等しい。"
  },
  {
    id: "act2_cap",
    start: 85.0,
    end: 94.5,
    latex: "",
    caption: "一点の出会いから、<br>ふたつの流れは互いに響き合い、広がっていく。"
  },
  {
    id: "act2_echo",
    start: 109.0,
    end: 117.0,
    latex: String.raw`\int_{t_0}^{t_0+\Delta t} I(\color{#7dd3fc}{X(t)}; \color{#fcd34d}{Y(t)})\,dt > 0`,
    caption: ""
  },
  {
    id: "trans23_cap",
    start: 118.5,
    end: 128.5,
    latex: "",
    caption: "やがて時は流れ出し、<br>交わりの光は静かに小さく、消えていく。"
  },
  {
    id: "act3_cap",
    start: 146.0,
    end: 157.0,
    latex: "",
    caption: "去った後も、渦の形は元に戻らない。<br>新しく通り抜ける流れさえ、かつての記憶を帯びて輝く。"
  },
  {
    id: "epi_cap",
    start: 165.0,
    end: 172.5,
    latex: "",
    caption: "万物は流転する。<br>それでも、共鳴の痕跡は消えない。"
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
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x020409);
scene.fog = new THREE.FogExp2(0x020409, 0.008);

const camera = new THREE.PerspectiveCamera(48, 16 / 9, 0.1, 340);
camera.position.set(0, 9, 30);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.enabled = false;

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(new THREE.Vector2(1280, 720), 0.52, 0.55, 0.28);
composer.addPass(bloomPass);

// 35mm映画フィルムグレイン＋周辺光学色収差ポストプロセス
const filmOpticsPass = new ShaderPass({
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uGrain: { value: 0.022 },
    uChroma: { value: 0.0005 }
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uGrain;
    uniform float uChroma;
    varying vec2 vUv;

    void main() {
      vec2 offset = vUv - vec2(0.5);
      float r2 = dot(offset, offset);
      vec2 dir = offset * uChroma * (r2 * 3.2);

      float r = texture2D(tDiffuse, clamp(vUv + dir, 0.0, 1.0)).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, clamp(vUv - dir, 0.0, 1.0)).b;
      vec3 col = vec3(r, g, b);

      float noise = fract(sin(dot(vUv * 1000.0 + fract(uTime) * 113.0, vec2(12.9898, 78.233))) * 43758.5453);
      col += (noise - 0.5) * uGrain;
      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `
});
composer.addPass(filmOpticsPass);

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
// ヘルパー：カスタム帯状リボン束ジオメトリ生成
// ============================================================
function createRibbonBundleGeometry(numStrands, segments) {
  const vertsPerStrand = (segments + 1) * 2;
  const totalVerts = numStrands * vertsPerStrand;
  const positions = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const meta = new Float32Array(totalVerts * 2);
  const indices = [];

  for (let s = 0; s < numStrands; s++) {
    const strandNorm = s / Math.max(1, numStrands - 1);
    const seed = Math.random();
    const base = s * vertsPerStrand;

    for (let i = 0; i <= segments; i++) {
      const u = i / segments;
      for (let side = 0; side < 2; side++) {
        const idx = base + i * 2 + side;
        uvs[idx * 2 + 0] = u;
        uvs[idx * 2 + 1] = side === 0 ? -1.0 : 1.0;
        meta[idx * 2 + 0] = strandNorm;
        meta[idx * 2 + 1] = seed;
      }
      if (i < segments) {
        const a = base + i * 2;
        const b = base + i * 2 + 1;
        const c = base + (i + 1) * 2;
        const d = base + (i + 1) * 2 + 1;
        indices.push(a, b, c, b, d, c);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("aUV", new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute("aMeta", new THREE.BufferAttribute(meta, 2));
  geo.setIndex(indices);
  return geo;
}

// ============================================================
// 共有ユニフォーム
// ============================================================
const sharedUniforms = {
  uFlowTime: { value: 0 },
  uTimeline: { value: 0 },
  uOrderX: { value: 0 },
  uRelSize: { value: 0 },
  uSpark: { value: 0 },
  uParting: { value: 0 },
  uTrace: { value: 0 },
  uYPresence: { value: 0 },
  uScaleOut: { value: 0 },
  uCenterX: { value: new THREE.Vector3(0, 0, 0) },
  uCenterY: { value: new THREE.Vector3(28, 6, -16) }
};

// ============================================================
// システムA：85,000粒子 統合GPU流体（流跡線・18個の他者のミニ渦）
// ============================================================
const particleGeo = new THREE.BufferGeometry();
const roles = new Float32Array(PARTICLE_COUNT);
const seeds = new Float32Array(PARTICLE_COUNT * 4);
const dummyPositions = new Float32Array(PARTICLE_COUNT * 3);

for (let i = 0; i < PARTICLE_COUNT; i++) {
  const r = Math.random();
  roles[i] = r < 0.42 ? 0.0 : r < 0.70 ? 1.0 : r < 0.88 ? 2.0 : 3.0;
  seeds[i * 4 + 0] = Math.random();
  seeds[i * 4 + 1] = Math.random() * Math.PI * 2.0;
  seeds[i * 4 + 2] = Math.random();
  seeds[i * 4 + 3] = Math.random();
}

particleGeo.setAttribute("position", new THREE.BufferAttribute(dummyPositions, 3));
particleGeo.setAttribute("aRole", new THREE.BufferAttribute(roles, 1));
particleGeo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 4));

const particleMat = new THREE.ShaderMaterial({
  uniforms: sharedUniforms,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    attribute float aRole;
    attribute vec4 aSeed;

    uniform float uFlowTime;
    uniform float uOrderX;
    uniform float uRelSize;
    uniform float uParting;
    uniform float uTrace;
    uniform float uYPresence;
    uniform float uScaleOut;
    uniform vec3 uCenterX;
    uniform vec3 uCenterY;

    varying vec3 vColor;
    varying float vAlpha;
    varying vec2 vDir;
    varying float vStretch;

    vec3 evalParticlePos(float tFlow, float role, vec4 sd, out vec3 outCol, out float outAlpha, out float outSize) {
      float s1 = sd.x;
      float ang0 = sd.y;
      float s3 = sd.z;
      float s4 = sd.w;

      vec3 pos = vec3(0.0);
      outCol = vec3(0.2, 0.7, 1.0);
      outAlpha = 0.0;
      outSize = 2.0;

      if (role < 0.5) {
        // --- 0: エントロピーの川から渦Xへ巻き込まれ流れ去る流転粒子 ---
        float life = fract(s1 + tFlow * (0.042 + 0.028 * s4));
        float riverX = (life - 0.5) * 58.0;
        float riverY = (s3 - 0.5) * 8.5 + sin(riverX * 0.13 + tFlow * 0.35 + s4 * 6.28) * 1.4;
        float riverZ = (s4 - 0.5) * 18.0 + cos(riverX * 0.10 + ang0) * 1.6;
        vec3 riverPos = vec3(riverX, riverY, riverZ);

        float capture = exp(-pow((life - 0.5) * 3.3, 2.0)) * uOrderX;
        float rVortex = 0.65 + pow(s3, 0.72) * 7.8;
        float spin = (1.50 - 0.11 * rVortex);
        float theta = ang0 + tFlow * spin + rVortex * 0.72;
        float vHeight = (s4 - 0.5) * (1.2 + 0.22 * rVortex) + sin(theta * 2.0 + tFlow) * 0.26;

        vec3 toY = uCenterY - uCenterX;
        vec3 dipolePull = toY * (0.14 * uRelSize * exp(-rVortex * 0.22));
        vec3 vortexPos = uCenterX + vec3(cos(theta) * rVortex, vHeight, sin(theta) * rVortex) + dipolePull;

        pos = mix(riverPos, vortexPos, capture);

        vec3 riverCol = vec3(0.06, 0.18, 0.42);
        vec3 cyanCol = mix(vec3(0.08, 0.56, 0.96), vec3(0.45, 0.90, 1.0), 1.0 - s3);
        vec3 goldTrace = vec3(1.0, 0.76, 0.24);

        float standingWave = sin(theta * 3.0 - rVortex * 1.6 + tFlow * 2.0) * 0.5 + 0.5;
        float crest = smoothstep(0.58, 0.96, standingWave) * capture;

        outCol = mix(riverCol, cyanCol, capture);
        outCol = mix(outCol, goldTrace, uTrace * crest * 0.85);

        outAlpha = mix(0.16, 0.72, capture) * (1.0 - 0.25 * s3);
        outSize = mix(1.4, 2.6, capture) + uTrace * crest * 1.3;
      }
      else if (role < 1.5) {
        // --- 1: 渦 Y ＆ 双極子流体ブリッジ ---
        float rY = 0.5 + pow(s1, 0.74) * 6.0;
        float thetaY = -ang0 - tFlow * (1.70 - 0.13 * rY) - rY * 0.78;

        float tilt = 0.52;
        vec3 localY = vec3(cos(thetaY) * rY, (s3 - 0.5) * 1.3 + sin(thetaY * 2.0) * 0.25, sin(thetaY) * rY);
        float cy = cos(tilt), sy = sin(tilt);
        localY.yz = mat2(cy, -sy, sy, cy) * localY.yz;

        float edgeRelease = smoothstep(0.0, 1.0, uParting * (0.6 + 0.8 * s1));
        float dissolve = edgeRelease * (3.5 + s1 * 22.0);
        vec3 dissolveDrift = vec3(dissolve * 1.25, (s3 - 0.5) * dissolve * 0.55, (s4 - 0.5) * dissolve * 0.75);

        float isBridge = step(0.68, s4) * uRelSize;
        float bridgeU = fract(s1 + tFlow * 0.34);
        float archScale = 0.25 + 1.45 * uRelSize;
        vec3 bridgePos = mix(uCenterX, uCenterY, bridgeU) + vec3(
          sin(bridgeU * 6.28 + ang0) * archScale,
          cos(bridgeU * 6.28 + ang0) * archScale * 0.8,
          sin(bridgeU * 9.42 + s3 * 6.28) * archScale
        );

        pos = mix(uCenterY + localY + dissolveDrift, bridgePos, isBridge);
        vec3 goldCol = mix(vec3(1.0, 0.48, 0.12), vec3(1.0, 0.88, 0.44), 1.0 - s1);
        vec3 bridgeCol = mix(vec3(0.40, 0.90, 1.0), vec3(1.0, 0.84, 0.38), bridgeU);
        outCol = mix(goldCol, bridgeCol, isBridge);

        outAlpha = uYPresence * mix(0.72, 0.08, edgeRelease) * (1.0 - 0.3 * s1);
        outSize = mix(1.7, 2.8, 1.0 - s1);
      }
      else if (role < 2.5) {
        if (s4 < 0.70) {
          // --- 2a: 18個の孤独な「他者のミニ渦」（交わらずに生まれ消える） ---
          float cid = floor((s4 / 0.70) * 18.0);
          float h1 = fract(sin(cid * 127.1 + 31.7) * 43758.5453);
          float h2 = fract(sin(cid * 269.5 + 17.3) * 43758.5453);
          float h3 = fract(sin(cid * 419.2 + 91.1) * 43758.5453);

          float cRad = 18.0 + h1 * 48.0;
          float cAng = h2 * 6.28318;
          vec3 cCenter = vec3(
            cos(cAng) * cRad + (h3 - 0.5) * 18.0 + tFlow * 0.12,
            (h3 - 0.5) * 32.0,
            sin(cAng) * cRad * 0.75
          );

          float lifePhase = fract(tFlow * 0.032 + h1);
          float lifeEnv = sin(lifePhase * 3.14159);
          float rMini = (0.25 + s1 * 2.4) * (0.4 + 0.6 * lifeEnv);
          float thMini = ang0 + tFlow * (1.6 - 0.2 * rMini) + rMini * 1.1;
          pos = cCenter + vec3(cos(thMini) * rMini, (s3 - 0.5) * 0.6, sin(thMini) * rMini);

          outCol = mix(vec3(0.28, 0.56, 0.92), vec3(0.78, 0.68, 0.95), h2);
          outAlpha = (0.06 + 0.52 * uScaleOut) * lifeEnv;
          outSize = 1.3 + uScaleOut * 1.2;
        } else {
          // --- 2b: 遠景の星屑 ---
          float rad = 24.0 + s1 * 78.0;
          float phi = ang0;
          float elev = (s3 - 0.5) * 52.0;
          float driftX = mod(tFlow * (0.35 + s4 * 0.5) + s1 * 80.0, 140.0) - 70.0;
          pos = vec3(driftX, elev, cos(phi) * rad * 0.65);

          float twinkle = 0.5 + 0.5 * sin(tFlow * (1.4 + s4 * 2.0) + ang0 * 5.0);
          outCol = mix(vec3(0.35, 0.55, 0.95), vec3(0.85, 0.78, 0.65), s4);
          outAlpha = (0.10 + 0.36 * uScaleOut) * twinkle;
          outSize = 1.3 + uScaleOut * 1.1;
        }
      }
      else {
        // --- 3: 排熱プルーム（d_e S / dt < 0） ---
        float age = fract(s1 + tFlow * 0.075);
        float rOut = 6.5 + age * 22.0;
        float phi = ang0 + age * 2.4;
        pos = uCenterX + vec3(cos(phi) * rOut + age * 14.0, (s3 - 0.5) * (4.0 + age * 10.0), sin(phi) * rOut);
        outCol = mix(vec3(0.88, 0.22, 0.42), vec3(0.45, 0.10, 0.35), age);
        outAlpha = uOrderX * (1.0 - age) * 0.30;
        outSize = 1.8;
      }

      return pos;
    }

    void main() {
      vec3 col0;
      float alpha0;
      float pSize0;
      vec3 pos = evalParticlePos(uFlowTime, aRole, aSeed, col0, alpha0, pSize0);

      vec3 dummyCol;
      float dummyAlpha;
      float dummySize;
      vec3 nextPos = evalParticlePos(uFlowTime + 0.035, aRole, aSeed, dummyCol, dummyAlpha, dummySize);

      vec4 clip0 = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      vec4 clip1 = projectionMatrix * modelViewMatrix * vec4(nextPos, 1.0);

      vec2 ndc0 = clip0.xy / max(0.001, clip0.w);
      vec2 ndc1 = clip1.xy / max(0.001, clip1.w);
      vec2 diff = ndc1 - ndc0;
      float dLen = length(diff);

      if (dLen > 0.0002 && dLen < 0.25) {
        vDir = diff / dLen;
        vStretch = clamp(dLen * 42.0, 0.0, 1.0);
      } else {
        vDir = vec2(1.0, 0.0);
        vStretch = 0.0;
      }

      vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
      gl_PointSize = pSize0 * (1.0 + 0.45 * vStretch) * (28.0 / max(1.0, -mvPosition.z));
      gl_Position = clip0;
      vColor = col0;
      vAlpha = alpha0;
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec3 vColor;
    varying float vAlpha;
    varying vec2 vDir;
    varying float vStretch;

    void main() {
      if (vAlpha <= 0.004) discard;
      vec2 uv = gl_PointCoord - vec2(0.5);
      // スクリーン座標のy反転補正
      vec2 dir = vec2(vDir.x, -vDir.y);
      float along = dot(uv, dir);
      float across = dot(uv, vec2(-dir.y, dir.x));

      vec2 scaled = vec2(
        along * mix(1.0, 0.44, vStretch),
        across * mix(1.0, 2.25, vStretch)
      );
      float d = length(scaled);
      if (d > 0.5) discard;
      float glow = pow(1.0 - d * 2.0, 2.15);
      gl_FragColor = vec4(vColor, vAlpha * glow);
    }
  `
});

const particles = new THREE.Points(particleGeo, particleMat);
particles.frustumCulled = false;
scene.add(particles);

// ============================================================
// システムB-0：Singularity Spark（出会いの原点・消滅の残火の点）
// ============================================================
const sparkGeo = new THREE.PlaneGeometry(1.0, 1.0);
const sparkMat = new THREE.ShaderMaterial({
  uniforms: {
    uSpark: sharedUniforms.uSpark,
    uFlowTime: sharedUniforms.uFlowTime
  },
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    uniform float uSpark;
    varying vec2 vUv;

    void main() {
      vUv = uv;
      float scale = 0.8 + 2.4 * uSpark;
      vec4 mvPos = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      mvPos.xy += position.xy * scale;
      gl_Position = projectionMatrix * mvPos;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uSpark;
    uniform float uFlowTime;
    varying vec2 vUv;

    void main() {
      if (uSpark <= 0.01) discard;
      vec2 p = vUv - vec2(0.5);
      float r = length(p);
      if (r > 0.5) discard;

      float core = exp(-r * 24.0);
      float halo = exp(-r * 8.0) * 0.38;
      float flareX = exp(-abs(p.y) * 52.0) * exp(-abs(p.x) * 7.0) * 0.55;
      float flareY = exp(-abs(p.x) * 52.0) * exp(-abs(p.y) * 7.0) * 0.55;
      float pulse = 0.88 + 0.12 * sin(uFlowTime * 5.0);

      vec3 col = mix(vec3(1.0, 0.84, 0.42), vec3(0.95, 0.98, 1.0), core);
      float alpha = uSpark * pulse * (core + halo + flareX + flareY);
      gl_FragColor = vec4(col, alpha);
    }
  `
});
const sparkMesh = new THREE.Mesh(sparkGeo, sparkMat);
sparkMesh.frustumCulled = false;
scene.add(sparkMesh);

// ============================================================
// システムB：球面調和・干渉波動マニフォールド（3D同心波紋・白飛び抑制版）
// ============================================================
const manifoldGeo = new THREE.SphereGeometry(1.0, 96, 96);
const manifoldMat = new THREE.ShaderMaterial({
  uniforms: {
    uFlowTime: sharedUniforms.uFlowTime,
    uRelSize: sharedUniforms.uRelSize
  },
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    uniform float uFlowTime;
    uniform float uRelSize;

    varying vec3 vNormalW;
    varying vec3 vWorldPos;
    varying float vInterference;
    varying float vRipple;

    void main() {
      vec3 dir = normalize(position);
      vec3 srcA = normalize(vec3(-0.75, 0.25, 0.35));
      vec3 srcB = normalize(vec3(0.75, -0.25, -0.35));

      float wA = sin(dot(dir, srcA) * 9.0 - uFlowTime * 2.3);
      float wB = sin(dot(dir, srcB) * 9.0 - uFlowTime * 2.0 + 1.1);
      float harmonic = sin(dir.x * 4.0 + uFlowTime) * cos(dir.y * 5.0 - uFlowTime * 0.8);
      float interf = (wA + wB) * 0.5 + harmonic * 0.35;

      float radius = (0.06 + 3.0 * pow(uRelSize, 0.82)) + interf * 0.30 * uRelSize;
      vec3 displaced = dir * radius;

      vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
      vWorldPos = worldPos.xyz;
      vNormalW = normalize(mat3(modelMatrix) * normalize(dir + vec3(interf * 0.15)));
      vInterference = interf;
      vRipple = sin(length(displaced) * 4.5 - uFlowTime * 3.0) * 0.5 + 0.5;

      gl_Position = projectionMatrix * viewMatrix * worldPos;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uFlowTime;
    uniform float uRelSize;

    varying vec3 vNormalW;
    varying vec3 vWorldPos;
    varying float vInterference;
    varying float vRipple;

    void main() {
      if (uRelSize <= 0.01) discard;

      vec3 viewDir = normalize(cameraPosition - vWorldPos);
      float fresnel = pow(1.0 - abs(dot(normalize(vNormalW), viewDir)), 2.8);
      float caustic = pow(0.5 + 0.5 * sin(vInterference * 8.0 + uFlowTime * 1.5), 3.4);

      vec3 cyan = vec3(0.14, 0.72, 1.0);
      vec3 pearl = vec3(0.90, 0.95, 1.0);
      vec3 gold = vec3(1.0, 0.74, 0.22);

      float phase = 0.5 + 0.5 * sin(vInterference * 3.0 + fresnel * 3.14);
      vec3 col = mix(cyan, gold, phase);
      col = mix(col, pearl, caustic * 0.28 * vRipple);

      float alpha = uRelSize * (fresnel * 0.24 + caustic * 0.11 * (0.6 + 0.4 * vRipple));
      gl_FragColor = vec4(col, alpha);
    }
  `
});

const manifoldMesh = new THREE.Mesh(manifoldGeo, manifoldMat);
manifoldMesh.frustumCulled = false;
scene.add(manifoldMesh);

// ============================================================
// システムC：36本の有機的3D情報共鳴フィラメント（点から広がり・点へ収縮）
// ============================================================
const filamentGeo = createRibbonBundleGeometry(36, 48);
const filamentMat = new THREE.ShaderMaterial({
  uniforms: {
    uFlowTime: sharedUniforms.uFlowTime,
    uRelSize: sharedUniforms.uRelSize,
    uCenterX: sharedUniforms.uCenterX,
    uCenterY: sharedUniforms.uCenterY
  },
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    attribute vec2 aUV;
    attribute vec2 aMeta;

    uniform float uFlowTime;
    uniform float uRelSize;
    uniform vec3 uCenterX;
    uniform vec3 uCenterY;

    varying vec2 vUV;
    varying vec2 vMeta;

    vec3 evalStrand(float u, float sNorm, float seed) {
      vec3 midPoint = (uCenterX + uCenterY) * 0.5;
      float spread = pow(uRelSize, 0.85);

      float angA = sNorm * 6.28318 + uFlowTime * 0.42;
      float rA = 1.6 + seed * 3.8;
      vec3 targetA = uCenterX + vec3(cos(angA) * rA, sin(seed * 12.0 + uFlowTime) * 0.8, sin(angA) * rA);

      float angB = -sNorm * 6.28318 - uFlowTime * 0.48 + 1.5;
      float rB = 1.5 + (1.0 - seed) * 3.4;
      vec3 targetB = uCenterY + vec3(cos(angB) * rB, cos(seed * 9.0 + uFlowTime) * 0.9, sin(angB) * rB);

      vec3 p0 = mix(midPoint, targetA, spread);
      vec3 p3 = mix(midPoint, targetB, spread);

      float arch = (2.4 + seed * 3.2) * spread;
      vec3 p1 = mix(p0, midPoint, 0.45) + vec3(sin(angA + 1.2) * arch, arch * 0.65, cos(angA) * arch);
      vec3 p2 = mix(p3, midPoint, 0.45) + vec3(cos(angB) * arch, -arch * 0.55, sin(angB + 0.8) * arch);

      float iu = 1.0 - u;
      vec3 basePos = iu*iu*iu*p0 + 3.0*iu*iu*u*p1 + 3.0*iu*u*u*p2 + u*u*u*p3;

      float wave = sin(u * 12.56 + uFlowTime * 2.2 + seed * 6.28) * sin(u * 3.14159);
      basePos += vec3(0.0, wave * 0.36 * spread, wave * 0.24 * spread);
      return basePos;
    }

    void main() {
      vUV = aUV;
      vMeta = aMeta;

      float u = aUV.x;
      float v = aUV.y;
      vec3 pos = evalStrand(u, aMeta.x, aMeta.y);
      vec3 nextPos = evalStrand(min(1.0, u + 0.02), aMeta.x, aMeta.y);

      vec3 tangent = normalize(nextPos - pos + vec3(0.0001));
      vec3 viewDir = normalize(cameraPosition - pos);
      vec3 side = normalize(cross(tangent, viewDir));

      float taper = sin(u * 3.14159);
      float width = (0.010 + 0.032 * uRelSize) * taper;
      vec3 finalPos = pos + side * (v * width);

      gl_Position = projectionMatrix * viewMatrix * vec4(finalPos, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uFlowTime;
    uniform float uRelSize;

    varying vec2 vUV;
    varying vec2 vMeta;

    void main() {
      if (uRelSize <= 0.015) discard;

      float u = vUV.x;
      float v = vUV.y;
      float crossGlow = exp(-v * v * 5.6);

      float pulseXY = pow(0.5 + 0.5 * sin((u - uFlowTime * 0.65 + vMeta.y) * 14.0), 4.0);
      float pulseYX = pow(0.5 + 0.5 * sin((-u - uFlowTime * 0.55 + vMeta.x) * 12.0), 4.0);

      vec3 cyan = vec3(0.20, 0.82, 1.0);
      vec3 gold = vec3(1.0, 0.78, 0.28);
      vec3 col = mix(cyan, gold, u) + cyan * pulseXY * 0.45 + gold * pulseYX * 0.45;

      float endFade = smoothstep(0.0, 0.08, u) * smoothstep(1.0, 0.92, u);
      float alpha = uRelSize * crossGlow * endFade * (0.16 + 0.34 * (pulseXY + pulseYX));
      gl_FragColor = vec4(col, alpha);
    }
  `
});

const filamentMesh = new THREE.Mesh(filamentGeo, filamentMat);
filamentMesh.frustumCulled = false;
scene.add(filamentMesh);

// ============================================================
// システムD：24本の対数螺旋・共鳴リボン（Act 1 の流線 & Act 3 の痕跡）
// ============================================================
const spiralRibbonGeo = createRibbonBundleGeometry(24, 64);
const spiralRibbonMat = new THREE.ShaderMaterial({
  uniforms: {
    uFlowTime: sharedUniforms.uFlowTime,
    uOrderX: sharedUniforms.uOrderX,
    uTrace: sharedUniforms.uTrace,
    uCenterX: sharedUniforms.uCenterX
  },
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    attribute vec2 aUV;
    attribute vec2 aMeta;

    uniform float uFlowTime;
    uniform float uOrderX;
    uniform float uTrace;
    uniform vec3 uCenterX;

    varying vec2 vUV;
    varying vec2 vMeta;

    vec3 evalSpiral(float u, float sNorm, float seed) {
      float r = 0.7 + pow(u, 0.85) * 7.6;
      float armAngle = sNorm * 6.28318;
      float theta = armAngle + u * 8.5 + uFlowTime * (0.55 - 0.03 * r);
      float waveY = sin(u * 9.42 + uFlowTime * 1.25 + seed * 6.28) * (0.45 + 0.35 * uTrace)
                  + (seed - 0.5) * 1.4 * u;
      return uCenterX + vec3(cos(theta) * r, waveY, sin(theta) * r);
    }

    void main() {
      vUV = aUV;
      vMeta = aMeta;

      float u = aUV.x;
      float v = aUV.y;
      vec3 pos = evalSpiral(u, aMeta.x, aMeta.y);
      vec3 nextPos = evalSpiral(min(1.0, u + 0.015), aMeta.x, aMeta.y);

      vec3 tangent = normalize(nextPos - pos + vec3(0.0001));
      vec3 viewDir = normalize(cameraPosition - pos);
      vec3 side = normalize(cross(tangent, viewDir));

      float taper = sin(u * 3.14159);
      float width = (0.020 + 0.036 * uTrace) * taper;
      vec3 finalPos = pos + side * (v * width);

      gl_Position = projectionMatrix * viewMatrix * vec4(finalPos, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uFlowTime;
    uniform float uOrderX;
    uniform float uTrace;

    varying vec2 vUV;
    varying vec2 vMeta;

    void main() {
      float vis = uOrderX * (0.14 + 0.86 * uTrace);
      if (vis <= 0.01) discard;

      float u = vUV.x;
      float v = vUV.y;
      float crossGlow = exp(-v * v * 5.2);

      float phaseWave = 0.5 + 0.5 * sin(u * 15.0 - uFlowTime * 2.6 + vMeta.x * 6.28);
      float crest = pow(phaseWave, 3.0);

      vec3 cyan = vec3(0.12, 0.68, 0.96);
      vec3 gold = vec3(1.0, 0.78, 0.24);
      vec3 col = mix(cyan, gold, uTrace * (0.28 + 0.62 * crest));

      float endFade = smoothstep(0.0, 0.1, u) * smoothstep(1.0, 0.85, u);
      float alpha = vis * crossGlow * endFade * (0.18 + 0.44 * crest * uTrace);
      gl_FragColor = vec4(col, alpha);
    }
  `
});

const spiralRibbonMesh = new THREE.Mesh(spiralRibbonGeo, spiralRibbonMat);
spiralRibbonMesh.frustumCulled = false;
scene.add(spiralRibbonMesh);

// ============================================================
// 再生制御 & 3層タイポグラフィ & オートハイド & Living Afterglow
// ============================================================
const audio = new ProceduralAudioEngine();
window.__pantaAudio = audio;
let isPlaying = false;
let isAfterglow = false;
let afterglowSec = 0.0;
let isDirectorMode = true;
let simTime = 0.0;
let flowTime = 0.0;
let lastSimTime = 0.0;
let lastFrameMs = performance.now();

let currentUpperId = "";
let currentCenterId = "";
let currentLowerId = "";
let upperKatexDone = false;
let centerKatexDone = false;
let lowerKatexDone = false;
let upperTimer = null;
let centerTimer = null;
let lowerTimer = null;
let autoHideTimer = null;

let mediaRecorder = null;
let recordedChunks = [];

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function formatTime(sec) {
  const s = Math.min(DURATION, Math.floor(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${mm}:${ss} / 03:00`;
}

function renderKatexSafe(latex, el) {
  if (!latex) {
    el.innerHTML = "";
    el.style.display = "none";
    return true;
  }
  el.style.display = "inline-block";
  if (window.katex) {
    window.katex.render(latex, el, { throwOnError: false, displayMode: false });
    return true;
  }
  el.textContent = latex;
  return false;
}

function updateTypography(t) {
  const uCue = UPPER_CUES.find((c) => t >= c.start && t < c.end) || null;
  const uId = uCue ? uCue.id : "";
  if (uId !== currentUpperId) {
    currentUpperId = uId;
    if (upperTimer) clearTimeout(upperTimer);
    upperStage.classList.add("is-empty");
    if (uCue) {
      upperTimer = setTimeout(() => {
        upperTitle.textContent = uCue.title || "";
        upperTitle.style.display = uCue.title ? "block" : "none";
        upperKatexDone = renderKatexSafe(uCue.latex, upperEquation);
        upperStage.classList.remove("is-empty");
      }, 240);
    }
  } else if (uCue && !upperKatexDone && window.katex) {
    upperKatexDone = renderKatexSafe(uCue.latex, upperEquation);
  }

  const cCue = CENTER_CUES.find((c) => t >= c.start && t < c.end) || null;
  const cId = cCue ? cCue.id : "";
  if (cId !== currentCenterId) {
    currentCenterId = cId;
    if (centerTimer) clearTimeout(centerTimer);
    centerStage.classList.add("is-empty");
    if (cCue) {
      centerTimer = setTimeout(() => {
        centerStage.classList.remove("variant-title", "variant-emphasis", "variant-epilogue");
        if (cCue.variant) centerStage.classList.add(`variant-${cCue.variant}`);
        centerTitle.textContent = cCue.title || "";
        centerTitle.style.display = cCue.title ? "block" : "none";
        centerKatexDone = renderKatexSafe(cCue.latex, centerEquation);
        btnReplayEnd.classList.toggle("hidden", !cCue.hasReplay);
        centerStage.classList.remove("is-empty");
      }, 260);
    }
  } else if (cCue && !centerKatexDone && window.katex) {
    centerKatexDone = renderKatexSafe(cCue.latex, centerEquation);
  }

  if (cCue && cCue.hasReplay) {
    btnReplayEnd.classList.toggle("hidden", t < 177.5);
  }

  const lCue = LOWER_CUES.find((c) => t >= c.start && t < c.end) || null;
  const lId = lCue ? lCue.id : "";
  if (lId !== currentLowerId) {
    currentLowerId = lId;
    if (lowerTimer) clearTimeout(lowerTimer);
    lowerStage.classList.add("is-empty");
    if (lCue) {
      lowerTimer = setTimeout(() => {
        lowerKatexDone = renderKatexSafe(lCue.latex, lowerEquation);
        lowerCaption.innerHTML = lCue.caption || "";
        lowerCaption.style.display = lCue.caption ? "block" : "none";
        lowerStage.classList.remove("is-empty");
      }, 240);
    }
  } else if (lCue && !lowerKatexDone && window.katex) {
    lowerKatexDone = renderKatexSafe(lCue.latex, lowerEquation);
  }

  const hideMetrics = t < 24.0 || (t >= 94.0 && t < 110.0) || t >= 164.0;
  metricsHud.classList.toggle("is-hidden", hideMetrics);
}

function wakeControls() {
  controlsBar.classList.remove("auto-hide");
  auditionBar.classList.remove("auto-hide");
  if (autoHideTimer) clearTimeout(autoHideTimer);
  if (isPlaying && !isAfterglow) {
    autoHideTimer = setTimeout(() => {
      controlsBar.classList.add("auto-hide");
      auditionBar.classList.add("auto-hide");
    }, 2800);
  }
}

frameEl.addEventListener("mousemove", wakeControls);
[controlsBar, auditionBar].forEach((el) => {
  el.addEventListener("mouseenter", () => {
    if (autoHideTimer) clearTimeout(autoHideTimer);
    controlsBar.classList.remove("auto-hide");
    auditionBar.classList.remove("auto-hide");
  });
});

function renderTakePills() {
  takePillsEl.innerHTML = "";

  const synthBtn = document.createElement("button");
  synthBtn.className = `take-pill synth${audio.activeTakeIndex === -1 ? " active" : ""}`;
  synthBtn.textContent = "0: 🎛 Synth";
  synthBtn.addEventListener("click", () => {
    audio.init();
    audio.selectTake(-1, simTime);
    btnAudioSource.textContent = "🎛 Synth";
    renderTakePills();
    wakeControls();
  });
  takePillsEl.appendChild(synthBtn);

  audio.takes.forEach((tk, idx) => {
    const btn = document.createElement("button");
    btn.className = `take-pill${audio.activeTakeIndex === idx ? " active" : ""}`;
    btn.textContent = `${idx + 1}: 🎼 ${tk.name}`;
    btn.addEventListener("click", () => {
      audio.init();
      audio.selectTake(idx, simTime);
      btnAudioSource.textContent = `🎼 ${tk.name}`;
      renderTakePills();
      wakeControls();
    });
    takePillsEl.appendChild(btn);
  });

  blendWrap.classList.toggle("hidden", audio.activeTakeIndex < 0);
}

async function handleAudioFiles(fileList) {
  const files = Array.from(fileList || []).filter((f) =>
    f.type.startsWith("audio/") || /\.(mp3|wav|ogg|m4a)$/i.test(f.name)
  );
  if (!files.length) return;
  audio.init();
  let lastIdx = -1;
  for (const f of files) {
    const idx = await audio.addTakeFromFile(f);
    if (idx >= 0) lastIdx = idx;
  }
  if (lastIdx >= 0) {
    audio.selectTake(lastIdx, simTime);
    btnAudioSource.textContent = `🎼 ${audio.takes[lastIdx].name}`;
  }
  renderTakePills();
  wakeControls();
}

async function loadManifestTakes() {
  try {
    const res = await fetch("./takes/manifest.json", { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    if (!data || !Array.isArray(data.takes) || !data.takes.length) return;
    for (const fname of data.takes) {
      await audio.addTakeFromUrl(`./takes/${fname}`, fname);
    }
    if (audio.takes.length > 0 && audio.activeTakeIndex === -1) {
      audio.selectTake(0, simTime);
      btnAudioSource.textContent = `🎼 ${audio.takes[0].name}`;
    }
    renderTakePills();
  } catch (_) {
    // ローカルtakes未配置時は何もしない
  }
}

renderTakePills();
loadManifestTakes();

function updateSimulation(t, wallDt) {
  const slowDip = smoothstep(54.0, 60.0, t) * (1.0 - smoothstep(73.0, 79.0, t));
  const timeDilation = isAfterglow ? 0.45 : (1.0 - 0.88 * slowDip);

  const simDelta = t - lastSimTime;
  if (Math.abs(simDelta) > 0.6) {
    flowTime = t * 0.72;
  } else if (isPlaying || isAfterglow) {
    flowTime += wallDt * timeDilation;
  }
  lastSimTime = t;

  const orderX = smoothstep(14.0, 42.0, t);
  const scaleOut = smoothstep(53.0, 61.0, t) * (1.0 - smoothstep(73.0, 78.0, t));

  const relExpand = smoothstep(74.0, 102.0, t);
  const relContract = smoothstep(108.0, 128.0, t);
  const relSize = relExpand * (1.0 - relContract);

  const sparkStart = Math.exp(-Math.pow((t - 75.5) / 2.6, 2.0));
  const sparkEnd = Math.exp(-Math.pow((t - 125.5) / 2.8, 2.0)) * 0.72;
  const spark = Math.max(sparkStart, sparkEnd);

  const parting = smoothstep(118.0, 136.0, t);
  const yPresence = smoothstep(66.0, 76.0, t) * (1.0 - smoothstep(130.0, 142.0, t));
  const trace = smoothstep(96.0, 134.0, t);

  const centerX = new THREE.Vector3(
    Math.sin(flowTime * 0.14) * 0.65,
    Math.sin(flowTime * 0.10) * 0.25,
    Math.cos(flowTime * 0.12) * 0.45
  );

  let centerY = new THREE.Vector3(28, 6, -16);
  if (t >= 56.0) {
    const approach = smoothstep(62.0, 84.0, t);
    const depart = smoothstep(118.0, 138.0, t);
    const orbitAngle = (t - 76.0) * 0.28;
    const binaryR = 5.2 - 1.0 * relSize;
    const encounterOffset = new THREE.Vector3(
      Math.cos(orbitAngle) * binaryR,
      Math.sin(orbitAngle * 1.3) * 1.4,
      Math.sin(orbitAngle) * binaryR
    );
    centerY.set(
      28.0 * (1.0 - approach) + encounterOffset.x * approach + 28.0 * depart,
      6.0 * (1.0 - approach) + encounterOffset.y * approach + 4.5 * depart,
      -15.0 * (1.0 - approach) + encounterOffset.z * approach + 12.0 * depart
    );
  }

  sharedUniforms.uFlowTime.value = flowTime;
  sharedUniforms.uTimeline.value = t;
  sharedUniforms.uOrderX.value = orderX;
  sharedUniforms.uRelSize.value = relSize;
  sharedUniforms.uSpark.value = spark;
  sharedUniforms.uParting.value = parting;
  sharedUniforms.uTrace.value = trace;
  sharedUniforms.uYPresence.value = yPresence;
  sharedUniforms.uScaleOut.value = scaleOut;
  sharedUniforms.uCenterX.value.copy(centerX);
  sharedUniforms.uCenterY.value.copy(centerY);

  const mid = centerX.clone().lerp(centerY, 0.5);
  manifoldMesh.position.copy(mid);
  manifoldMesh.rotation.y = flowTime * 0.22;
  sparkMesh.position.copy(mid);

  // フィルム質感＆光学色収差の呼吸
  filmOpticsPass.uniforms.uTime.value = flowTime;
  const diveChroma = Math.exp(-Math.pow((t - 75.5) / 2.2, 2.0)) * 0.0022;
  const peakChroma = Math.exp(-Math.pow((t - 104.0) / 4.0, 2.0)) * 0.0018;
  filmOpticsPass.uniforms.uChroma.value = 0.0005 + diveChroma + peakChroma;

  const diveFlash = Math.exp(-Math.pow((t - 75.5) / 1.4, 2.0)) * 0.24;
  const peakFlash = Math.exp(-Math.pow((t - 105.0) / 2.2, 2.0)) * 0.12;
  cinemaVeil.style.opacity = (diveFlash + peakFlash).toFixed(3);

  const sUniv = Math.min(100, 10 + (t / DURATION) * 90);
  const sLocalOrder = orderX * 86;
  const mutualPct = Math.max(relSize * 100, trace * 44);
  barSuniv.style.width = `${sUniv.toFixed(1)}%`;
  barSlocal.style.width = `${sLocalOrder.toFixed(1)}%`;
  barMutual.style.width = `${mutualPct.toFixed(1)}%`;

  if (isDirectorMode) {
    let targetCam = new THREE.Vector3(0, 9, 30);
    let lookAtTarget = centerX.clone();

    if (t < 24.0) {
      const p = t / 24.0;
      targetCam.set(Math.sin(p * 0.6) * 24, 12 - p * 2, 30 - p * 4);
    } else if (t < 54.0) {
      const p = (t - 24.0) / 30.0;
      targetCam.set(Math.sin(0.6 + p * 0.8) * 20, 10 - p * 4, 26 - p * 7);
      lookAtTarget.y += 1.0;
    } else if (t < 72.0) {
      const p = smoothstep(54.0, 64.0, t);
      targetCam.set(
        Math.sin(1.4 + p * 0.35) * (20 + p * 52),
        6 + p * 28,
        19 + p * 53
      );
    } else if (t < 82.0) {
      const p = smoothstep(72.0, 81.5, t);
      targetCam.set(
        Math.sin(1.75 + p * 0.5) * (72 - p * 57),
        34 - p * 29,
        72 - p * 57
      );
      lookAtTarget.copy(centerX).lerp(mid, p);
      lookAtTarget.y += 0.9 * p;
    } else if (t < 118.0) {
      const p = (t - 82.0) / 36.0;
      const angle = 2.25 + p * 2.5;
      targetCam.set(
        Math.sin(angle) * (15.5 - 2.0 * relSize),
        3.8 + Math.sin(p * Math.PI) * 3.0,
        Math.cos(angle) * (15.5 - 2.0 * relSize)
      );
      lookAtTarget.copy(mid);
    } else if (t < 136.0) {
      const p = (t - 118.0) / 18.0;
      targetCam.set(
        Math.sin(4.75 + p * 0.45) * (15.5 + p * 6.0),
        4.2 + p * 3.2,
        Math.cos(4.75 + p * 0.45) * (15.5 + p * 6.0)
      );
      lookAtTarget.copy(mid).lerp(centerX, p);
    } else {
      const p = Math.min(1.0, (t - 136.0) / 44.0);
      const epiShift = smoothstep(166.0, 176.0, t);
      const driftAng = 5.2 + p * 0.6 + afterglowSec * 0.015;
      targetCam.set(
        Math.sin(driftAng) * (21.5 + p * 12.5),
        7.4 + p * 6.0,
        Math.cos(driftAng) * (21.5 + p * 12.5)
      );
      lookAtTarget.y += 0.9 + 2.5 * epiShift;
    }

    camera.position.lerp(targetCam, 0.045);
    camera.lookAt(lookAtTarget);
  } else {
    controls.update();
  }

  updateTypography(t);
  timelineSlider.value = Math.min(DURATION, t).toFixed(2);
  timeDisplay.textContent = formatTime(t);
  audio.update(t, isPlaying, isAfterglow ? afterglowSec : 0);
  if (audio.isInitialized) {
    volumeSlider.dataset.volume = audio.userVolume.toFixed(2);
    volumeSlider.dataset.peak = audio.getPeakLevel().toFixed(4);
  }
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
      isAfterglow = true;
      afterglowSec = 0.0;
      btnPlayPause.textContent = "▶";
      controlsBar.classList.remove("auto-hide");
      if (mediaRecorder && mediaRecorder.state === "recording") {
        setTimeout(() => {
          if (mediaRecorder && mediaRecorder.state === "recording") mediaRecorder.stop();
        }, 3500);
      }
    }
  } else if (isAfterglow) {
    afterglowSec += dt;
  }

  updateSimulation(simTime, dt);
  composer.render();
}

function resetAndPlay() {
  audio.init();
  simTime = 0;
  flowTime = 0;
  lastSimTime = 0;
  isAfterglow = false;
  afterglowSec = 0;
  audio.onSeek(0);
  isPlaying = true;
  btnPlayPause.textContent = "⏸";
  wakeControls();
}

btnStart.addEventListener("click", () => {
  introOverlay.classList.remove("active");
  controlsBar.classList.remove("hidden");
  auditionBar.classList.remove("hidden");
  resetAndPlay();
});

btnReplayEnd.addEventListener("click", resetAndPlay);
btnRestart.addEventListener("click", resetAndPlay);

btnPlayPause.addEventListener("click", () => {
  audio.init();
  if (isAfterglow || simTime >= DURATION) {
    resetAndPlay();
    return;
  }
  isPlaying = !isPlaying;
  btnPlayPause.textContent = isPlaying ? "⏸" : "▶";
  wakeControls();
});

timelineSlider.addEventListener("input", (e) => {
  simTime = parseFloat(e.target.value);
  isAfterglow = false;
  afterglowSec = 0;
  audio.onSeek(simTime);
  wakeControls();
});

document.querySelectorAll(".act-jump").forEach((btn) => {
  btn.addEventListener("click", () => {
    audio.init();
    simTime = parseFloat(btn.dataset.time);
    isAfterglow = false;
    afterglowSec = 0;
    audio.onSeek(simTime);
    isPlaying = true;
    btnPlayPause.textContent = "⏸";
    wakeControls();
  });
});

btnCameraMode.addEventListener("click", () => {
  isDirectorMode = !isDirectorMode;
  controls.enabled = !isDirectorMode;
  btnCameraMode.textContent = isDirectorMode ? "🎥 Director" : "🖱 Free Orbit";
  wakeControls();
});

btnMute.addEventListener("click", () => {
  const muted = audio.toggleMute();
  btnMute.textContent = muted ? "🔇" : "🔊";
  wakeControls();
});

volumeSlider.addEventListener("input", (e) => {
  audio.init();
  const val = parseFloat(e.target.value);
  audio.setVolume(val);
  if (audio.isMuted && val > 0) {
    audio.toggleMute();
    btnMute.textContent = "🔊";
  }
  wakeControls();
});

btnAudioSource.addEventListener("click", () => {
  audio.init();
  if (audio.takes.length === 0) {
    audioFileInput.click();
  } else {
    const nextIdx = audio.activeTakeIndex + 1 >= audio.takes.length ? -1 : audio.activeTakeIndex + 1;
    audio.selectTake(nextIdx, simTime);
    btnAudioSource.textContent = nextIdx >= 0 ? `🎼 ${audio.takes[nextIdx].name}` : "🎛 Synth";
    renderTakePills();
  }
  wakeControls();
});

btnAddTakes.addEventListener("click", () => {
  audio.init();
  audioFileInput.click();
});

audioFileInput.addEventListener("change", async (e) => {
  await handleAudioFiles(e.target.files);
  audioFileInput.value = "";
});

blendSlider.addEventListener("input", (e) => {
  const v = parseFloat(e.target.value);
  audio.setAiBlend(v);
  const aiPct = Math.round(v * 100);
  const synPct = 100 - aiPct;
  blendLabel.textContent = synPct === 0 ? "AI 100%" : `AI ${aiPct}% + Syn ${synPct}%`;
  wakeControls();
});

// ドラッグ＆ドロップ読込
let dragCounter = 0;
frameEl.addEventListener("dragenter", (e) => {
  e.preventDefault();
  dragCounter++;
  dropOverlay.classList.remove("hidden");
});
frameEl.addEventListener("dragover", (e) => {
  e.preventDefault();
});
frameEl.addEventListener("dragleave", () => {
  dragCounter = Math.max(0, dragCounter - 1);
  if (dragCounter === 0) dropOverlay.classList.add("hidden");
});
frameEl.addEventListener("drop", async (e) => {
  e.preventDefault();
  dragCounter = 0;
  dropOverlay.classList.add("hidden");
  if (e.dataTransfer && e.dataTransfer.files) {
    await handleAudioFiles(e.dataTransfer.files);
  }
});

// キーボードショートカット: 0=Synth, 1..9=Take1..9, Space=再生/一時停止
window.addEventListener("keydown", (e) => {
  if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
  if (e.code === "Space") {
    e.preventDefault();
    btnPlayPause.click();
  } else if (e.key >= "0" && e.key <= "9") {
    const num = parseInt(e.key, 10);
    const targetIdx = num === 0 ? -1 : num - 1;
    if (targetIdx === -1 || targetIdx < audio.takes.length) {
      audio.init();
      audio.selectTake(targetIdx, simTime);
      btnAudioSource.textContent = targetIdx >= 0 ? `🎼 ${audio.takes[targetIdx].name}` : "🎛 Synth";
      renderTakePills();
      wakeControls();
    }
  }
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
  mediaRecorder = new MediaRecorder(combined, { mimeType, videoBitsPerSecond: 14000000 });
  mediaRecorder.ondataavailable = (e) => {
    if (e.data.size > 0) recordedChunks.push(e.data);
  };
  mediaRecorder.onstop = () => {
    const blob = new Blob(recordedChunks, { type: "video/webm" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "PantaRheiAndEntropy_180s.webm";
    a.click();
    URL.revokeObjectURL(url);
    btnRecord.classList.remove("recording");
    btnRecord.textContent = "⏺ Rec WebM";
  };

  resetAndPlay();
  mediaRecorder.start();
  btnRecord.classList.add("recording");
  btnRecord.textContent = "⏹ Stop Rec";
});

requestAnimationFrame(animate);
