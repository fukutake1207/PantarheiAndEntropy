import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ProceduralAudioEngine } from "./audio.js";

const DURATION = 180.0;
const PARTICLE_COUNT = 85000;

// DOM要素
const canvas = document.getElementById("gl-canvas");
const frameEl = document.getElementById("cinema-frame");
const cinemaVeil = document.getElementById("cinema-veil");
const introOverlay = document.getElementById("intro-overlay");

const centerStage = document.getElementById("center-stage");
const centerEyebrow = document.getElementById("center-eyebrow");
const centerTitle = document.getElementById("center-title");
const centerEquation = document.getElementById("center-equation");
const btnReplayEnd = document.getElementById("btn-replay-end");

const lowerStage = document.getElementById("lower-stage");
const lowerEquation = document.getElementById("lower-equation");
const lowerCaption = document.getElementById("lower-caption");

const metricsHud = document.getElementById("metrics-hud");
const controlsBar = document.getElementById("controls-bar");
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

// 動的タイポグラフィ・タイムラインキュー（180秒版）
const CENTER_CUES = [
  {
    id: "title_open",
    start: 2.0,
    end: 9.5,
    eyebrow: "NON-EQUILIBRIUM THERMODYNAMICS & INFORMATION THEORY",
    title: "Panta rhei & Entropy",
    latex: "",
    variant: "title"
  },
  {
    id: "act1_eq",
    start: 25.0,
    end: 32.5,
    eyebrow: "ACT I",
    title: "1. 必然としての渦",
    latex: String.raw`\frac{dS_{\text{local}}}{dt} = \frac{d_i S}{dt} + \frac{d_e S}{dt} \le 0 \quad \left(\frac{d_i S}{dt} \ge 0,\; \frac{dS_{\text{universe}}}{dt} > 0\right)`,
    variant: ""
  },
  {
    id: "trans12_limit",
    start: 56.0,
    end: 64.0,
    eyebrow: "TRANSITION I → II",
    title: "",
    latex: String.raw`\lim_{T_{\text{universe}} \to \infty} \frac{\Delta t}{T_{\text{universe}}} = 0`,
    variant: ""
  },
  {
    id: "ignition_word",
    start: 72.0,
    end: 76.5,
    eyebrow: "",
    title: "にもかかわらず、",
    latex: "",
    variant: "emphasis"
  },
  {
    id: "act2_eq",
    start: 76.5,
    end: 83.5,
    eyebrow: "ACT II",
    title: "2. 奇跡としての出会い",
    latex: String.raw`\int_{t_0}^{t_0+\Delta t} I(X(t); Y(t))\,dt > 0`,
    variant: ""
  },
  {
    id: "act3_eq",
    start: 137.0,
    end: 145.0,
    eyebrow: "ACT III",
    title: "3. 共鳴の痕跡",
    latex: String.raw`I(X(t); Y[t_0, t_0 + \Delta t]) > 0 \quad (t > t_0 + \Delta t)`,
    variant: ""
  },
  {
    id: "epilogue_title",
    start: 173.0,
    end: 9999.0,
    eyebrow: "EPILOGUE",
    title: "Panta rhei & Entropy",
    latex: "",
    variant: "title",
    hasReplay: true
  }
];

const LOWER_CUES = [
  {
    id: "pro_arrow",
    start: 13.0,
    end: 22.5,
    latex: String.raw`\frac{dS_{\text{universe}}}{dt} > 0`,
    caption: "万物は流転し、宇宙は絶えず無秩序へと向かう。"
  },
  {
    id: "act1_cap",
    start: 33.5,
    end: 43.5,
    latex: "",
    caption: "流れに抗う固定物ではなく、エントロピーを外へ捨てることで初めて立ち上がる、必然の流れの秩序。"
  },
  {
    id: "trans12_cap",
    start: 64.5,
    end: 71.5,
    latex: "",
    caption: "果てしない宇宙の時間の中で、ふたつの渦がすれ違う瞬間は、極限において「ゼロ」に等しい。"
  },
  {
    id: "act2_cap",
    start: 84.5,
    end: 94.5,
    latex: "",
    caption: "一点の火花から、ふたつの流れは互いの軌道を深く歪め合い、相手なしでは語れない光へと広がっていく。"
  },
  {
    id: "act2_echo",
    start: 109.5,
    end: 117.5,
    latex: String.raw`\int_{t_0}^{t_0+\Delta t} I(X(t); Y(t))\,dt > 0`,
    caption: ""
  },
  {
    id: "trans23_cap",
    start: 119.0,
    end: 129.0,
    latex: "",
    caption: "やがて時は再び流れ出し、関係性の光は静かに小さくなり、宇宙の川へと消えていく。"
  },
  {
    id: "act3_cap",
    start: 146.0,
    end: 157.0,
    latex: "",
    caption: "Yが去った後も、Xの螺旋構造は変容したまま残り、新しく通り抜ける流れさえもかつての記憶を帯びて輝き続ける。"
  },
  {
    id: "epi_cap",
    start: 165.0,
    end: 172.5,
    latex: "",
    caption: "万物は流転する。それでも、響き合った痕跡は消えない。"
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
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x020409);
scene.fog = new THREE.FogExp2(0x020409, 0.008);

const camera = new THREE.PerspectiveCamera(48, 16 / 9, 0.1, 320);
camera.position.set(0, 9, 30);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.enabled = false;

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(new THREE.Vector2(1280, 720), 0.65, 0.58, 0.24);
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
// システムA：85,000粒子 統合GPU流体（川・渦X・渦Y・遠景渦・排熱）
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

    void main() {
      float s1 = aSeed.x;
      float ang0 = aSeed.y;
      float s3 = aSeed.z;
      float s4 = aSeed.w;

      vec3 pos = vec3(0.0);
      vec3 col = vec3(0.2, 0.7, 1.0);
      float alpha = 0.0;
      float pSize = 2.0;

      if (aRole < 0.5) {
        // --- 0: エントロピーの川から渦Xへ巻き込まれ流れ去る流転粒子 ---
        float life = fract(s1 + uFlowTime * (0.042 + 0.028 * s4));
        float riverX = (life - 0.5) * 56.0;
        float riverY = (s3 - 0.5) * 8.5 + sin(riverX * 0.13 + uFlowTime * 0.35 + s4 * 6.28) * 1.4;
        float riverZ = (s4 - 0.5) * 18.0 + cos(riverX * 0.10 + ang0) * 1.6;
        vec3 riverPos = vec3(riverX, riverY, riverZ);

        float capture = exp(-pow((life - 0.5) * 3.3, 2.0)) * uOrderX;
        float rVortex = 0.65 + pow(s3, 0.72) * 7.8;
        float spin = (1.50 - 0.11 * rVortex);
        float theta = ang0 + uFlowTime * spin + rVortex * 0.72;
        float vHeight = (s4 - 0.5) * (1.2 + 0.22 * rVortex) + sin(theta * 2.0 + uFlowTime) * 0.26;

        vec3 toY = uCenterY - uCenterX;
        vec3 dipolePull = toY * (0.15 * uRelSize * exp(-rVortex * 0.22));
        vec3 vortexPos = uCenterX + vec3(cos(theta) * rVortex, vHeight, sin(theta) * rVortex) + dipolePull;

        pos = mix(riverPos, vortexPos, capture);

        vec3 riverCol = vec3(0.06, 0.18, 0.42);
        vec3 cyanCol = mix(vec3(0.08, 0.58, 0.98), vec3(0.55, 0.95, 1.0), 1.0 - s3);
        vec3 goldTrace = vec3(1.0, 0.78, 0.28);

        float standingWave = sin(theta * 3.0 - rVortex * 1.6 + uFlowTime * 2.0) * 0.5 + 0.5;
        float crest = smoothstep(0.58, 0.96, standingWave) * capture;

        col = mix(riverCol, cyanCol, capture);
        col = mix(col, goldTrace, uTrace * crest * 0.9);

        alpha = mix(0.18, 0.82, capture) * (1.0 - 0.25 * s3);
        pSize = mix(1.4, 2.7, capture) + uTrace * crest * 1.5;
      }
      else if (aRole < 1.5) {
        // --- 1: 渦 Y ＆ 双極子流体ブリッジ ---
        float rY = 0.5 + pow(s1, 0.74) * 6.0;
        float thetaY = -ang0 - uFlowTime * (1.70 - 0.13 * rY) - rY * 0.78;

        float tilt = 0.52;
        vec3 localY = vec3(cos(thetaY) * rY, (s3 - 0.5) * 1.3 + sin(thetaY * 2.0) * 0.25, sin(thetaY) * rY);
        float cy = cos(tilt), sy = sin(tilt);
        localY.yz = mat2(cy, -sy, sy, cy) * localY.yz;

        float dissolve = uParting * (3.5 + s1 * 22.0);
        vec3 dissolveDrift = vec3(dissolve * 1.25, (s3 - 0.5) * dissolve * 0.55, (s4 - 0.5) * dissolve * 0.75);

        float isBridge = step(0.68, s4) * uRelSize;
        float bridgeU = fract(s1 + uFlowTime * 0.34);
        float archScale = 0.25 + 1.45 * uRelSize;
        vec3 bridgePos = mix(uCenterX, uCenterY, bridgeU) + vec3(
          sin(bridgeU * 6.28 + ang0) * archScale,
          cos(bridgeU * 6.28 + ang0) * archScale * 0.8,
          sin(bridgeU * 9.42 + s3 * 6.28) * archScale
        );

        pos = mix(uCenterY + localY + dissolveDrift, bridgePos, isBridge);
        vec3 goldCol = mix(vec3(1.0, 0.48, 0.12), vec3(1.0, 0.90, 0.48), 1.0 - s1);
        vec3 bridgeCol = mix(vec3(0.45, 0.92, 1.0), vec3(1.0, 0.85, 0.40), bridgeU);
        col = mix(goldCol, bridgeCol, isBridge);

        alpha = uYPresence * mix(0.80, 0.10, uParting) * (1.0 - 0.3 * s1);
        pSize = mix(1.8, 3.0, 1.0 - s1);
      }
      else if (aRole < 2.5) {
        // --- 2: 広大な宇宙に点在する無数の遠い光 ---
        float rad = 20.0 + s1 * 76.0;
        float phi = ang0;
        float elev = (s3 - 0.5) * 48.0;
        float driftX = mod(uFlowTime * (0.35 + s4 * 0.5) + s1 * 80.0, 130.0) - 65.0;
        pos = vec3(driftX, elev, cos(phi) * rad * 0.65);

        float twinkle = 0.5 + 0.5 * sin(uFlowTime * (1.4 + s4 * 2.0) + ang0 * 5.0);
        col = mix(vec3(0.35, 0.55, 0.95), vec3(0.85, 0.78, 0.65), s4);
        alpha = (0.12 + 0.42 * uScaleOut) * twinkle;
        pSize = 1.4 + uScaleOut * 1.4;
      }
      else {
        // --- 3: 排熱プルーム（d_e S / dt < 0） ---
        float age = fract(s1 + uFlowTime * 0.075);
        float rOut = 6.5 + age * 22.0;
        float phi = ang0 + age * 2.4;
        pos = uCenterX + vec3(cos(phi) * rOut + age * 14.0, (s3 - 0.5) * (4.0 + age * 10.0), sin(phi) * rOut);
        col = mix(vec3(0.88, 0.22, 0.42), vec3(0.45, 0.10, 0.35), age);
        alpha = uOrderX * (1.0 - age) * 0.32;
        pSize = 1.85;
      }

      vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
      gl_PointSize = pSize * (30.0 / max(1.0, -mvPosition.z));
      gl_Position = projectionMatrix * mvPosition;
      vColor = col;
      vAlpha = alpha;
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec3 vColor;
    varying float vAlpha;

    void main() {
      if (vAlpha <= 0.004) discard;
      vec2 uv = gl_PointCoord - vec2(0.5);
      float d = length(uv);
      if (d > 0.5) discard;
      float glow = pow(1.0 - d * 2.0, 2.2);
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
      float scale = 0.9 + 2.8 * uSpark;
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

      // 鋭い極小コア点 + 繊細な星芒クロス
      float core = exp(-r * 22.0);
      float halo = exp(-r * 7.0) * 0.45;
      float flareX = exp(-abs(p.y) * 48.0) * exp(-abs(p.x) * 6.0) * 0.65;
      float flareY = exp(-abs(p.x) * 48.0) * exp(-abs(p.y) * 6.0) * 0.65;
      float pulse = 0.88 + 0.12 * sin(uFlowTime * 5.0);

      vec3 col = mix(vec3(1.0, 0.85, 0.45), vec3(0.95, 0.98, 1.0), core);
      float alpha = uSpark * pulse * (core + halo + flareX + flareY);
      gl_FragColor = vec4(col, alpha);
    }
  `
});
const sparkMesh = new THREE.Mesh(sparkGeo, sparkMat);
sparkMesh.frustumCulled = false;
scene.add(sparkMesh);

// ============================================================
// システムB：球面調和・干渉波動マニフォールド（点→広がり→収縮・消滅）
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

    void main() {
      vec3 dir = normalize(position);
      vec3 srcA = normalize(vec3(-0.75, 0.25, 0.35));
      vec3 srcB = normalize(vec3(0.75, -0.25, -0.35));

      float wA = sin(dot(dir, srcA) * 9.0 - uFlowTime * 2.3);
      float wB = sin(dot(dir, srcB) * 9.0 - uFlowTime * 2.0 + 1.1);
      float harmonic = sin(dir.x * 4.0 + uFlowTime) * cos(dir.y * 5.0 - uFlowTime * 0.8);
      float interf = (wA + wB) * 0.5 + harmonic * 0.35;

      // 点(0.06)から広がり(3.1)、再び点へ収縮する半径
      float radius = (0.06 + 3.05 * pow(uRelSize, 0.82)) + interf * 0.30 * uRelSize;
      vec3 displaced = dir * radius;

      vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
      vWorldPos = worldPos.xyz;
      vNormalW = normalize(mat3(modelMatrix) * normalize(dir + vec3(interf * 0.15)));
      vInterference = interf;

      gl_Position = projectionMatrix * viewMatrix * worldPos;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uFlowTime;
    uniform float uRelSize;

    varying vec3 vNormalW;
    varying vec3 vWorldPos;
    varying float vInterference;

    void main() {
      if (uRelSize <= 0.01) discard;

      vec3 viewDir = normalize(cameraPosition - vWorldPos);
      float fresnel = pow(1.0 - abs(dot(normalize(vNormalW), viewDir)), 2.8);
      float caustic = pow(0.5 + 0.5 * sin(vInterference * 8.0 + uFlowTime * 1.5), 3.2);

      vec3 cyan = vec3(0.16, 0.76, 1.0);
      vec3 pearl = vec3(0.92, 0.96, 1.0);
      vec3 gold = vec3(1.0, 0.76, 0.24);

      float phase = 0.5 + 0.5 * sin(vInterference * 3.0 + fresnel * 3.14);
      vec3 col = mix(cyan, gold, phase);
      col = mix(col, pearl, caustic * 0.35);

      // 白飛びを防ぐ繊細な透明感
      float alpha = uRelSize * (fresnel * 0.34 + caustic * 0.14);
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
      float rA = 1.4 + seed * 3.6;
      vec3 targetA = uCenterX + vec3(cos(angA) * rA, sin(seed * 12.0 + uFlowTime) * 0.8, sin(angA) * rA);

      float angB = -sNorm * 6.28318 - uFlowTime * 0.48 + 1.5;
      float rB = 1.3 + (1.0 - seed) * 3.2;
      vec3 targetB = uCenterY + vec3(cos(angB) * rB, cos(seed * 9.0 + uFlowTime) * 0.9, sin(angB) * rB);

      // uRelSize が小さい時は中心点に凝集し、大きくなるほど両渦へ広がる
      vec3 p0 = mix(midPoint, targetA, spread);
      vec3 p3 = mix(midPoint, targetB, spread);

      float arch = (2.2 + seed * 3.0) * spread;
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
      float width = (0.012 + 0.036 * uRelSize) * taper;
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
      float crossGlow = exp(-v * v * 5.4);

      float pulseXY = pow(0.5 + 0.5 * sin((u - uFlowTime * 0.65 + vMeta.y) * 14.0), 4.0);
      float pulseYX = pow(0.5 + 0.5 * sin((-u - uFlowTime * 0.55 + vMeta.x) * 12.0), 4.0);

      vec3 cyan = vec3(0.24, 0.86, 1.0);
      vec3 gold = vec3(1.0, 0.80, 0.30);
      vec3 col = mix(cyan, gold, u) + cyan * pulseXY * 0.55 + gold * pulseYX * 0.55;

      float endFade = smoothstep(0.0, 0.08, u) * smoothstep(1.0, 0.92, u);
      float alpha = uRelSize * crossGlow * endFade * (0.24 + 0.48 * (pulseXY + pulseYX));
      gl_FragColor = vec4(col, alpha);
    }
  `
});

const filamentMesh = new THREE.Mesh(filamentGeo, filamentMat);
filamentMesh.frustumCulled = false;
scene.add(filamentMesh);

// ============================================================
// システムD：24本の対数螺旋・共鳴リボン（Act I の流線 & Act III の永続的な痕跡）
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
      float width = (0.024 + 0.042 * uTrace) * taper;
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
      float vis = uOrderX * (0.15 + 0.85 * uTrace);
      if (vis <= 0.01) discard;

      float u = vUV.x;
      float v = vUV.y;
      float crossGlow = exp(-v * v * 5.0);

      float phaseWave = 0.5 + 0.5 * sin(u * 15.0 - uFlowTime * 2.6 + vMeta.x * 6.28);
      float crest = pow(phaseWave, 3.0);

      vec3 cyan = vec3(0.14, 0.72, 0.98);
      vec3 gold = vec3(1.0, 0.80, 0.28);
      vec3 col = mix(cyan, gold, uTrace * (0.35 + 0.65 * crest));

      float endFade = smoothstep(0.0, 0.1, u) * smoothstep(1.0, 0.85, u);
      float alpha = vis * crossGlow * endFade * (0.24 + 0.62 * crest * uTrace);
      gl_FragColor = vec4(col, alpha);
    }
  `
});

const spiralRibbonMesh = new THREE.Mesh(spiralRibbonGeo, spiralRibbonMat);
spiralRibbonMesh.frustumCulled = false;
scene.add(spiralRibbonMesh);

// ============================================================
// 再生制御 & 動的タイポグラフィ & オートハイド & Living Afterglow
// ============================================================
const audio = new ProceduralAudioEngine();
let isPlaying = false;
let isAfterglow = false;
let afterglowSec = 0.0;
let isDirectorMode = true;
let simTime = 0.0;
let flowTime = 0.0;
let lastSimTime = 0.0;
let lastFrameMs = performance.now();

let currentCenterId = "";
let currentLowerId = "";
let centerKatexDone = false;
let lowerKatexDone = false;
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
  // 中央ステージ
  const cCue = CENTER_CUES.find((c) => t >= c.start && t < c.end) || null;
  const cId = cCue ? cCue.id : "";
  if (cId !== currentCenterId) {
    currentCenterId = cId;
    if (centerTimer) clearTimeout(centerTimer);
    centerStage.classList.add("is-empty");
    if (cCue) {
      centerTimer = setTimeout(() => {
        centerStage.classList.remove("variant-title", "variant-emphasis");
        if (cCue.variant === "title") centerStage.classList.add("variant-title");
        if (cCue.variant === "emphasis") centerStage.classList.add("variant-emphasis");
        centerEyebrow.textContent = cCue.eyebrow || "";
        centerEyebrow.style.display = cCue.eyebrow ? "block" : "none";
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

  // エピローグのリプレイボタンを t >= 178 で表示
  if (cCue && cCue.hasReplay) {
    btnReplayEnd.classList.toggle("hidden", t < 178.0);
  }

  // 下部字幕ステージ
  const lCue = LOWER_CUES.find((c) => t >= c.start && t < c.end) || null;
  const lId = lCue ? lCue.id : "";
  if (lId !== currentLowerId) {
    currentLowerId = lId;
    if (lowerTimer) clearTimeout(lowerTimer);
    lowerStage.classList.add("is-empty");
    if (lCue) {
      lowerTimer = setTimeout(() => {
        lowerKatexDone = renderKatexSafe(lCue.latex, lowerEquation);
        lowerCaption.textContent = lCue.caption || "";
        lowerCaption.style.display = lCue.caption ? "block" : "none";
        lowerStage.classList.remove("is-empty");
      }, 240);
    }
  } else if (lCue && !lowerKatexDone && window.katex) {
    lowerKatexDone = renderKatexSafe(lCue.latex, lowerEquation);
  }

  // メトリクスHUDはプロローグ・クライマックス鑑賞・エピローグでは静かに隠す
  const hideMetrics = t < 24.0 || (t >= 94.0 && t < 110.0) || t >= 164.0;
  metricsHud.classList.toggle("is-hidden", hideMetrics);
}

function wakeControls() {
  controlsBar.classList.remove("auto-hide");
  if (autoHideTimer) clearTimeout(autoHideTimer);
  if (isPlaying && !isAfterglow) {
    autoHideTimer = setTimeout(() => {
      controlsBar.classList.add("auto-hide");
    }, 2800);
  }
}

frameEl.addEventListener("mousemove", wakeControls);
controlsBar.addEventListener("mouseenter", () => {
  if (autoHideTimer) clearTimeout(autoHideTimer);
  controlsBar.classList.remove("auto-hide");
});

function updateSimulation(t, wallDt) {
  // Transition I->II (55-75s) で宇宙の時間膨張（スローモーション）
  const slowDip = smoothstep(54.0, 60.0, t) * (1.0 - smoothstep(73.0, 79.0, t));
  const timeDilation = isAfterglow ? 0.45 : (1.0 - 0.88 * slowDip);

  const simDelta = t - lastSimTime;
  if (Math.abs(simDelta) > 0.6) {
    flowTime = t * 0.72;
  } else if (isPlaying || isAfterglow) {
    flowTime += wallDt * timeDilation;
  }
  lastSimTime = t;

  // 180秒物理カーブ
  const orderX = smoothstep(14.0, 42.0, t);
  const scaleOut = smoothstep(53.0, 61.0, t) * (1.0 - smoothstep(73.0, 78.0, t));

  // Act II: 「出会いの瞬間は点」→「関係性が大きくなると広がる」→「時間と共に小さくなり消えていく」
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
    const binaryR = 4.4 * (1.0 - 0.35 * relSize);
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

  // 遷移時の柔らかな光呼吸ベール
  const diveFlash = Math.exp(-Math.pow((t - 75.5) / 1.4, 2.0)) * 0.26;
  const peakFlash = Math.exp(-Math.pow((t - 105.0) / 2.2, 2.0)) * 0.14;
  cinemaVeil.style.opacity = (diveFlash + peakFlash).toFixed(3);

  // メトリクス更新
  const sUniv = Math.min(100, 10 + (t / DURATION) * 90);
  const sLocalOrder = orderX * 86;
  const mutualPct = Math.max(relSize * 100, trace * 44);
  barSuniv.style.width = `${sUniv.toFixed(1)}%`;
  barSlocal.style.width = `${sLocalOrder.toFixed(1)}%`;
  barMutual.style.width = `${mutualPct.toFixed(1)}%`;

  // Director Mode シネマティック・カメラワーク（180秒版）
  if (isDirectorMode) {
    let targetCam = new THREE.Vector3(0, 9, 30);
    let lookAtTarget = centerX.clone();

    if (t < 24.0) {
      const p = t / 24.0;
      targetCam.set(Math.sin(p * 0.6) * 24, 12 - p * 2, 30 - p * 4);
    } else if (t < 54.0) {
      const p = (t - 24.0) / 30.0;
      targetCam.set(Math.sin(0.6 + p * 0.8) * 20, 10 - p * 4, 26 - p * 7);
    } else if (t < 72.0) {
      // Transition I->II: 宇宙規模へ超広角ズームアウト
      const p = smoothstep(54.0, 64.0, t);
      targetCam.set(
        Math.sin(1.4 + p * 0.35) * (20 + p * 46),
        6 + p * 26,
        19 + p * 48
      );
    } else if (t < 82.0) {
      // Ignition: 一点の火花へ吸い込まれるようにダイブ
      const p = smoothstep(72.0, 81.5, t);
      targetCam.set(
        Math.sin(1.75 + p * 0.5) * (66 - p * 51),
        32 - p * 27,
        67 - p * 52
      );
      lookAtTarget.copy(centerX).lerp(mid, p);
    } else if (t < 118.0) {
      // Act II: 広がる関係性を旋回しながら鑑賞
      const p = (t - 82.0) / 36.0;
      const angle = 2.25 + p * 2.5;
      targetCam.set(
        Math.sin(angle) * (15.0 - 2.2 * relSize),
        3.8 + Math.sin(p * Math.PI) * 3.2,
        Math.cos(angle) * (15.0 - 2.2 * relSize)
      );
      lookAtTarget.copy(mid);
    } else if (t < 136.0) {
      // Transition II->III: 収束と別離を見守る
      const p = (t - 118.0) / 18.0;
      targetCam.set(
        Math.sin(4.75 + p * 0.45) * (15.0 + p * 6.0),
        4.2 + p * 3.2,
        Math.cos(4.75 + p * 0.45) * (15.0 + p * 6.0)
      );
      lookAtTarget.copy(mid).lerp(centerX, p);
    } else {
      // Act III + Epilogue + Living Afterglow: 永遠の川を旅するXを静かに見送る
      const p = Math.min(1.0, (t - 136.0) / 44.0);
      const driftAng = 5.2 + p * 0.6 + afterglowSec * 0.015;
      targetCam.set(
        Math.sin(driftAng) * (21.0 + p * 14.0),
        7.4 + p * 6.5,
        Math.cos(driftAng) * (21.0 + p * 14.0)
      );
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
  isPlaying = true;
  btnPlayPause.textContent = "⏸";
  wakeControls();
}

// イベントリスナー
btnStart.addEventListener("click", () => {
  introOverlay.classList.remove("active");
  controlsBar.classList.remove("hidden");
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
  wakeControls();
});

document.querySelectorAll(".act-jump").forEach((btn) => {
  btn.addEventListener("click", () => {
    audio.init();
    simTime = parseFloat(btn.dataset.time);
    isAfterglow = false;
    afterglowSec = 0;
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
