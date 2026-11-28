import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ProceduralAudioEngine } from "./audio.js";

const DURATION = 60.0;
const PARTICLE_COUNT = 85000;

// DOM要素
const canvas = document.getElementById("gl-canvas");
const frameEl = document.getElementById("cinema-frame");
const cinemaVeil = document.getElementById("cinema-veil");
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

// 深化コンセプトに基づく7フェーズ構成（劇的な幕間遷移を含む）
const ACTS = [
  {
    id: "prologue",
    start: 0,
    end: 4,
    badge: "PROLOGUE — PANTA RHEI",
    title: "Panta rhei & Entropy",
    latex: String.raw`\text{Panta rhei} \;\Longleftrightarrow\; \frac{dS_{\text{universe}}}{dt} > 0`,
    caption: "万物は流転し、宇宙という巨大なエントロピーの川は止まることなく流れ続ける。"
  },
  {
    id: "act1",
    start: 4,
    end: 18,
    badge: "ACT I — 必然としての渦",
    title: "1. 必然としての渦",
    latex: String.raw`\frac{dS_{\text{local}}}{dt} = \frac{d_i S}{dt} + \frac{d_e S}{dt} \le 0 \quad \left(\frac{d_i S}{dt} \ge 0,\; \frac{dS_{\text{universe}}}{dt} > 0\right)`,
    caption: "流れに逆らう固定物ではなく、散逸を加速する「流れのパターン」として、局所的な秩序（渦 X）が必然的に立ち上がる。"
  },
  {
    id: "trans12_scale",
    start: 18,
    end: 21.5,
    badge: "TRANSITION I → II — 宇宙の永遠",
    title: "測度ゼロの一瞬",
    latex: String.raw`\lim_{T_{\text{universe}} \to \infty} \frac{\Delta t}{T_{\text{universe}}} = 0`,
    caption: "広大な宇宙の時間スケールにおいて、2つの流れがすれ違う時間は極限において「ゼロ」に等しい。"
  },
  {
    id: "act2",
    start: 21.5,
    end: 41,
    badge: "ACT II — 奇跡としての出会い",
    title: "2. 奇跡としての出会い",
    latex: String.raw`\text{にもかかわらず、} \quad \int_{t_0}^{t_0+\Delta t} I(X(t); Y(t))\,dt > 0`,
    caption: "時間膨張の只中で X と Y の流れは互いに軌道を歪め合い、正の相互情報量という有機的な光の干渉場を編む。"
  },
  {
    id: "trans23_parting",
    start: 41,
    end: 46,
    badge: "TRANSITION II → III — 流転の再開",
    title: "ほどける共鳴、還る流れ",
    latex: String.raw`Y(t) \longrightarrow \text{Cosmic River} \quad (t \to t_0 + \Delta t^+)`,
    caption: "時間は再び流れ出し、Y は宇宙のエントロピーの川へと静かにほどけて還っていく。"
  },
  {
    id: "act3",
    start: 46,
    end: 56,
    badge: "ACT III — 共鳴の痕跡",
    title: "3. 共鳴の痕跡",
    latex: String.raw`I(X(t); Y[t_0, t_0 + \Delta t]) > 0 \quad (t > t_0 + \Delta t)`,
    caption: "Y が去った後も X のアトラクタ構造は変容したまま残り、新しく X を通り抜ける流れさえも黄金の共鳴を帯びて輝き続ける。"
  },
  {
    id: "epilogue",
    start: 56,
    end: 60.1,
    badge: "EPILOGUE",
    title: "Panta rhei & Entropy",
    latex: String.raw`I(X(t); Y[t_0, t_0 + \Delta t]) > 0`,
    caption: "物質は流転し続けても、かつて響き合った共鳴の幾何学は流れの中に生き続ける。"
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
renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x020409);
scene.fog = new THREE.FogExp2(0x020409, 0.0085);

const camera = new THREE.PerspectiveCamera(48, 16 / 9, 0.1, 300);
camera.position.set(0, 8, 28);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.enabled = false;

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(new THREE.Vector2(1280, 720), 0.78, 0.62, 0.20);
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
  uEncounter: { value: 0 },
  uParting: { value: 0 },
  uTrace: { value: 0 },
  uYPresence: { value: 0 },
  uScaleOut: { value: 0 },
  uCenterX: { value: new THREE.Vector3(0, 0, 0) },
  uCenterY: { value: new THREE.Vector3(24, 5, -12) }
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
  // 0: 川＆X渦(42%), 1: Y渦＆ブリッジ(28%), 2: 宇宙の遠い無数の渦(18%), 3: 排熱プルーム(12%)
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
    uniform float uTimeline;
    uniform float uOrderX;
    uniform float uEncounter;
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
        // --- 0: エントロピーの川からX渦へ巻き込まれ、流れ去る流転粒子 ---
        float life = fract(s1 + uFlowTime * (0.045 + 0.03 * s4));
        // 上流(-26)から下流(+26)への大河
        float riverX = (life - 0.5) * 52.0;
        float riverY = (s3 - 0.5) * 8.0 + sin(riverX * 0.14 + uFlowTime * 0.4 + s4 * 6.28) * 1.4;
        float riverZ = (s4 - 0.5) * 16.0 + cos(riverX * 0.11 + ang0) * 1.6;
        vec3 riverPos = vec3(riverX, riverY, riverZ);

        // X渦への捕捉（中央付近を通過する粒子ほど強く巻かれる）
        float capture = exp(-pow((life - 0.5) * 3.4, 2.0)) * uOrderX;
        float rVortex = 0.65 + pow(s3, 0.72) * 7.8;
        float spin = (1.55 - 0.11 * rVortex);
        float theta = ang0 + uFlowTime * spin + rVortex * 0.72;
        float vHeight = (s4 - 0.5) * (1.2 + 0.22 * rVortex) + sin(theta * 2.0 + uFlowTime) * 0.28;

        // Act II では Y の重力井戸方向にわずかに歪む
        vec3 toY = uCenterY - uCenterX;
        vec3 dipolePull = toY * (0.14 * uEncounter * exp(-rVortex * 0.22));
        vec3 vortexPos = uCenterX + vec3(cos(theta) * rVortex, vHeight, sin(theta) * rVortex) + dipolePull;

        pos = mix(riverPos, vortexPos, capture);

        // 色彩：川は深い群青、渦Xは澄んだシアン、Act IIIでは新しい流転粒子にも黄金の干渉紋様が宿る
        vec3 riverCol = vec3(0.06, 0.18, 0.42);
        vec3 cyanCol = mix(vec3(0.08, 0.58, 0.98), vec3(0.55, 0.95, 1.0), 1.0 - s3);
        vec3 goldTrace = vec3(1.0, 0.78, 0.28);

        // Yから受け継いだ定在波・共鳴クレスト
        float standingWave = sin(theta * 3.0 - rVortex * 1.6 + uFlowTime * 2.1) * 0.5 + 0.5;
        float crest = smoothstep(0.58, 0.96, standingWave) * capture;

        col = mix(riverCol, cyanCol, capture);
        col = mix(col, goldTrace, uTrace * crest * 0.9);

        alpha = mix(0.16, 0.84, capture) * (1.0 - 0.25 * s3);
        pSize = mix(1.4, 2.8, capture) + uTrace * crest * 1.6;
      }
      else if (aRole < 1.5) {
        // --- 1: 渦 Y（奇跡の相手）＆ 双極子流体ブリッジ ---
        float rY = 0.5 + pow(s1, 0.74) * 6.0;
        float thetaY = -ang0 - uFlowTime * (1.75 - 0.13 * rY) - rY * 0.78;

        // Y自体の傾いた渦構造
        float tilt = 0.52;
        vec3 localY = vec3(cos(thetaY) * rY, (s3 - 0.5) * 1.3 + sin(thetaY * 2.0) * 0.25, sin(thetaY) * rY);
        float cy = cos(tilt), sy = sin(tilt);
        localY.yz = mat2(cy, -sy, sy, cy) * localY.yz;

        // Transition II->III で拘束が解け、下流の川へ優雅にほどけて還る
        float dissolve = uParting * (3.5 + s1 * 20.0);
        vec3 dissolveDrift = vec3(dissolve * 1.25, (s3 - 0.5) * dissolve * 0.55, (s4 - 0.5) * dissolve * 0.75);

        // Act II: 一部の粒子は X と Y の間の双極子流体ブリッジを流れる
        float isBridge = step(0.68, s4) * uEncounter;
        float bridgeU = fract(s1 + uFlowTime * 0.35);
        vec3 bridgePos = mix(uCenterX, uCenterY, bridgeU) + vec3(
          sin(bridgeU * 6.28 + ang0) * (1.2 + sin(bridgeU * 3.14) * 1.6),
          cos(bridgeU * 6.28 + ang0) * 1.1,
          sin(bridgeU * 9.42 + s3 * 6.28) * 1.2
        );

        pos = mix(uCenterY + localY + dissolveDrift, bridgePos, isBridge);
        vec3 goldCol = mix(vec3(1.0, 0.48, 0.12), vec3(1.0, 0.90, 0.48), 1.0 - s1);
        vec3 bridgeCol = mix(vec3(0.45, 0.92, 1.0), vec3(1.0, 0.85, 0.40), bridgeU);
        col = mix(goldCol, bridgeCol, isBridge);

        alpha = uYPresence * mix(0.82, 0.12, uParting) * (1.0 - 0.3 * s1);
        pSize = mix(1.8, 3.1, 1.0 - s1);
      }
      else if (aRole < 2.5) {
        // --- 2: 広大な宇宙に点在する無数の遠い光（Transition I->II 俯瞰用） ---
        float rad = 18.0 + s1 * 72.0;
        float phi = ang0;
        float elev = (s3 - 0.5) * 44.0;
        float driftX = mod(uFlowTime * (0.4 + s4 * 0.6) + s1 * 80.0, 120.0) - 60.0;
        pos = vec3(driftX, elev, cos(phi) * rad * 0.65);

        // 遠い他の渦のきらめき
        float twinkle = 0.5 + 0.5 * sin(uFlowTime * (1.5 + s4 * 2.0) + ang0 * 5.0);
        col = mix(vec3(0.35, 0.55, 0.95), vec3(0.85, 0.78, 0.65), s4);
        alpha = (0.14 + 0.38 * uScaleOut) * twinkle;
        pSize = 1.4 + uScaleOut * 1.3;
      }
      else {
        // --- 3: 排熱プルーム（d_e S / dt < 0：渦の外縁から下流へ排出されるエントロピー） ---
        float age = fract(s1 + uFlowTime * 0.08);
        float rOut = 6.5 + age * 22.0;
        float phi = ang0 + age * 2.4;
        pos = uCenterX + vec3(cos(phi) * rOut + age * 14.0, (s3 - 0.5) * (4.0 + age * 10.0), sin(phi) * rOut);
        col = mix(vec3(0.88, 0.22, 0.42), vec3(0.45, 0.10, 0.35), age);
        alpha = uOrderX * (1.0 - age) * 0.34;
        pSize = 1.9;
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
// システムB：カスタムGLSL 球面調和・干渉波動マニフォールド（Act II）
// ============================================================
const manifoldGeo = new THREE.SphereGeometry(1.0, 96, 96);
const manifoldMat = new THREE.ShaderMaterial({
  uniforms: {
    uFlowTime: sharedUniforms.uFlowTime,
    uEncounter: sharedUniforms.uEncounter,
    uCenterX: sharedUniforms.uCenterX,
    uCenterY: sharedUniforms.uCenterY
  },
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    uniform float uFlowTime;
    uniform float uEncounter;

    varying vec3 vNormalW;
    varying vec3 vWorldPos;
    varying float vInterference;

    void main() {
      vec3 dir = normalize(position);

      // 2つの仮想波源（X側とY側）からの球面調和干渉
      vec3 srcA = normalize(vec3(-0.75, 0.25, 0.35));
      vec3 srcB = normalize(vec3(0.75, -0.25, -0.35));

      float wA = sin(dot(dir, srcA) * 9.0 - uFlowTime * 2.4);
      float wB = sin(dot(dir, srcB) * 9.0 - uFlowTime * 2.1 + 1.1);
      float harmonic = sin(dir.x * 4.0 + uFlowTime) * cos(dir.y * 5.0 - uFlowTime * 0.8);
      float interf = (wA + wB) * 0.5 + harmonic * 0.35;

      float radius = (2.1 + 0.55 * uEncounter) + interf * 0.34 * uEncounter;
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
    uniform float uEncounter;

    varying vec3 vNormalW;
    varying vec3 vWorldPos;
    varying float vInterference;

    void main() {
      if (uEncounter <= 0.01) discard;

      vec3 viewDir = normalize(cameraPosition - vWorldPos);
      float fresnel = pow(1.0 - abs(dot(normalize(vNormalW), viewDir)), 2.6);

      // 微細な干渉縞コースティクス
      float caustic = pow(0.5 + 0.5 * sin(vInterference * 8.0 + uFlowTime * 1.5), 3.0);

      // 薄膜虹彩シフト（シアン <-> パールホワイト <-> 黄金）
      vec3 cyan = vec3(0.18, 0.78, 1.0);
      vec3 pearl = vec3(0.92, 0.96, 1.0);
      vec3 gold = vec3(1.0, 0.76, 0.25);

      float phase = 0.5 + 0.5 * sin(vInterference * 3.0 + fresnel * 3.14);
      vec3 col = mix(cyan, gold, phase);
      col = mix(col, pearl, caustic * 0.45);

      float alpha = uEncounter * (fresnel * 0.48 + caustic * 0.18);
      gl_FragColor = vec4(col, alpha);
    }
  `
});

const manifoldMesh = new THREE.Mesh(manifoldGeo, manifoldMat);
manifoldMesh.frustumCulled = false;
scene.add(manifoldMesh);

// ============================================================
// システムC：36本の有機的3D情報共鳴フィラメント（Act II & 別離）
// ============================================================
const filamentGeo = createRibbonBundleGeometry(36, 48);
const filamentMat = new THREE.ShaderMaterial({
  uniforms: {
    uFlowTime: sharedUniforms.uFlowTime,
    uEncounter: sharedUniforms.uEncounter,
    uParting: sharedUniforms.uParting,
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
    uniform float uEncounter;
    uniform float uParting;
    uniform vec3 uCenterX;
    uniform vec3 uCenterY;

    varying vec2 vUV;
    varying vec2 vMeta;

    vec3 evalStrand(float u, float sNorm, float seed) {
      float angA = sNorm * 6.28318 + uFlowTime * 0.42;
      float rA = 1.6 + seed * 3.6;
      vec3 p0 = uCenterX + vec3(cos(angA) * rA, sin(seed * 12.0 + uFlowTime) * 0.8, sin(angA) * rA);

      float angB = -sNorm * 6.28318 - uFlowTime * 0.48 + 1.5;
      float rB = 1.4 + (1.0 - seed) * 3.2;
      vec3 p3 = uCenterY + vec3(cos(angB) * rB, cos(seed * 9.0 + uFlowTime) * 0.9, sin(angB) * rB);

      vec3 mid = (p0 + p3) * 0.5;
      float arch = 2.4 + seed * 3.2;
      vec3 p1 = mix(p0, mid, 0.55) + vec3(sin(angA + 1.2) * arch, arch * 0.65, cos(angA) * arch);
      vec3 p2 = mix(p3, mid, 0.55) + vec3(cos(angB) * arch, -arch * 0.55, sin(angB + 0.8) * arch);

      float iu = 1.0 - u;
      vec3 basePos = iu*iu*iu*p0 + 3.0*iu*iu*u*p1 + 3.0*iu*u*u*p2 + u*u*u*p3;

      // 3D螺旋マイクロ揺らぎ
      float wave = sin(u * 12.56 + uFlowTime * 2.2 + seed * 6.28) * sin(u * 3.14159);
      basePos += vec3(0.0, wave * 0.38, wave * 0.25);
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
      float width = (0.028 + 0.022 * taper) * (1.0 - 0.5 * uParting);
      vec3 finalPos = pos + side * (v * width);

      gl_Position = projectionMatrix * viewMatrix * vec4(finalPos, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uFlowTime;
    uniform float uEncounter;
    uniform float uParting;

    varying vec2 vUV;
    varying vec2 vMeta;

    void main() {
      float vis = max(uEncounter, (1.0 - uParting) * 0.5) * (1.0 - smoothstep(0.55, 1.0, uParting));
      if (vis <= 0.01) discard;

      float u = vUV.x;
      float v = vUV.y;

      // 滑らかなガウス減衰シルク断面
      float crossGlow = exp(-v * v * 5.2);

      // 双方向に走る光の情報パルス（シアン <-> ゴールド）
      float pulseXY = pow(0.5 + 0.5 * sin((u - uFlowTime * 0.65 + vMeta.y) * 14.0), 4.0);
      float pulseYX = pow(0.5 + 0.5 * sin((-u - uFlowTime * 0.55 + vMeta.x) * 12.0), 4.0);

      vec3 cyan = vec3(0.25, 0.88, 1.0);
      vec3 gold = vec3(1.0, 0.80, 0.30);
      vec3 col = mix(cyan, gold, u) + cyan * pulseXY * 0.65 + gold * pulseYX * 0.65;

      // 別離時は中心からほどける
      float centerFade = 1.0 - uParting * exp(-pow((u - 0.5) * 3.5, 2.0));
      float endFade = smoothstep(0.0, 0.08, u) * smoothstep(1.0, 0.92, u);

      float alpha = vis * crossGlow * endFade * centerFade * (0.28 + 0.55 * (pulseXY + pulseYX));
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
      float waveY = sin(u * 9.42 + uFlowTime * 1.3 + seed * 6.28) * (0.45 + 0.35 * uTrace)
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
      float width = (0.025 + 0.045 * uTrace) * taper;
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
      float vis = uOrderX * (0.16 + 0.84 * uTrace);
      if (vis <= 0.01) discard;

      float u = vUV.x;
      float v = vUV.y;
      float crossGlow = exp(-v * v * 5.0);

      // Act III: シアン流線の内部をY由来の黄金位相波が脈打ちながら伝播する
      float phaseWave = 0.5 + 0.5 * sin(u * 15.0 - uFlowTime * 2.8 + vMeta.x * 6.28);
      float crest = pow(phaseWave, 3.0);

      vec3 cyan = vec3(0.14, 0.72, 0.98);
      vec3 gold = vec3(1.0, 0.80, 0.28);
      vec3 col = mix(cyan, gold, uTrace * (0.35 + 0.65 * crest));

      float endFade = smoothstep(0.0, 0.1, u) * smoothstep(1.0, 0.85, u);
      float alpha = vis * crossGlow * endFade * (0.25 + 0.65 * crest * uTrace);
      gl_FragColor = vec4(col, alpha);
    }
  `
});

const spiralRibbonMesh = new THREE.Mesh(spiralRibbonGeo, spiralRibbonMat);
spiralRibbonMesh.frustumCulled = false;
scene.add(spiralRibbonMesh);

// ============================================================
// 再生制御 & 時間膨張積分 & オーディオ & 録画
// ============================================================
const audio = new ProceduralAudioEngine();
let isPlaying = false;
let isDirectorMode = true;
let simTime = 0.0;
let flowTime = 0.0;
let lastSimTime = 0.0;
let lastFrameMs = performance.now();
let currentActId = "";
let katexRendered = false;
let hudFadeTimer = null;
let mediaRecorder = null;
let recordedChunks = [];

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function formatTime(sec) {
  const s = Math.floor(sec);
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${mm}:${ss} / 01:00`;
}

function renderActContent(act) {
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

function updateStoryHUD(t) {
  const act = ACTS.find((a) => t >= a.start && t < a.end) || ACTS[ACTS.length - 1];
  if (act.id !== currentActId) {
    currentActId = act.id;
    if (hudFadeTimer) clearTimeout(hudFadeTimer);
    storyHud.classList.add("is-fading");
    hudFadeTimer = setTimeout(() => {
      renderActContent(act);
      storyHud.classList.remove("is-fading");
    }, 220);
  } else if (!katexRendered && window.katex) {
    renderActContent(act);
  }
}

function updateSimulation(t, wallDt) {
  // 時間膨張係数：Transition I->II (18.5-23.5s) で宇宙の時間が極限までスローモーション化
  const slowDip = smoothstep(18.0, 20.2, t) * (1.0 - smoothstep(22.5, 25.0, t));
  const timeDilation = 1.0 - 0.88 * slowDip;

  // シーク時は直接補間、通常再生時は時間膨張を積分
  const simDelta = t - lastSimTime;
  if (Math.abs(simDelta) > 0.5) {
    flowTime = t * 0.85;
  } else if (isPlaying) {
    flowTime += wallDt * timeDilation;
  }
  lastSimTime = t;

  // 物理パラメータ
  const orderX = smoothstep(2.5, 14.5, t);
  const scaleOut = smoothstep(17.5, 19.8, t) * (1.0 - smoothstep(22.2, 24.5, t));
  const encounter = smoothstep(22.5, 28.5, t) * (1.0 - smoothstep(39.0, 43.0, t));
  const parting = smoothstep(40.5, 47.5, t);
  const yPresence = smoothstep(19.0, 24.0, t) * (1.0 - smoothstep(45.0, 50.0, t));
  const trace = smoothstep(32.0, 45.0, t);

  // 渦 X（大河の緩やかな蛇行）
  const centerX = new THREE.Vector3(
    Math.sin(t * 0.14) * 0.65,
    Math.sin(t * 0.1) * 0.25,
    Math.cos(t * 0.12) * 0.45
  );

  // 渦 Y（遠方から接近 → Act II 連星交差 → 下流へ離脱）
  let centerY = new THREE.Vector3(28, 6, -16);
  if (t >= 17.0) {
    const approach = smoothstep(19.0, 28.0, t);
    const depart = smoothstep(40.5, 50.0, t);
    const orbitAngle = (t - 24.0) * 0.42;
    const binaryR = 4.2 * (1.0 - 0.35 * Math.sin(smoothstep(24.0, 41.0, t) * Math.PI));
    const encounterOffset = new THREE.Vector3(
      Math.cos(orbitAngle) * binaryR,
      Math.sin(orbitAngle * 1.3) * 1.4,
      Math.sin(orbitAngle) * binaryR
    );
    centerY.set(
      26.0 * (1.0 - approach) + encounterOffset.x * approach + 26.0 * depart,
      5.5 * (1.0 - approach) + encounterOffset.y * approach + 4.0 * depart,
      -14.0 * (1.0 - approach) + encounterOffset.z * approach + 10.0 * depart
    );
  }

  sharedUniforms.uFlowTime.value = flowTime;
  sharedUniforms.uTimeline.value = t;
  sharedUniforms.uOrderX.value = orderX;
  sharedUniforms.uEncounter.value = encounter;
  sharedUniforms.uParting.value = parting;
  sharedUniforms.uTrace.value = trace;
  sharedUniforms.uYPresence.value = yPresence;
  sharedUniforms.uScaleOut.value = scaleOut;
  sharedUniforms.uCenterX.value.copy(centerX);
  sharedUniforms.uCenterY.value.copy(centerY);

  // 干渉波動マニフォールドを X と Y の重心へ配置
  const mid = centerX.clone().lerp(centerY, 0.5);
  manifoldMesh.position.copy(mid);
  manifoldMesh.rotation.y = flowTime * 0.25;

  // 遷移時の光呼吸ベール（21.5sダイブ瞬間 & 41s共鳴ピーク）
  const diveFlash = Math.exp(-Math.pow((t - 22.2) / 0.85, 2.0)) * 0.32;
  const peakFlash = Math.exp(-Math.pow((t - 41.0) / 1.1, 2.0)) * 0.24;
  cinemaVeil.style.opacity = (diveFlash + peakFlash).toFixed(3);

  // メトリクスHUD更新
  const sUniv = Math.min(100, 12 + (t / DURATION) * 88);
  const sLocalOrder = orderX * 86;
  const mutualPct = Math.max(encounter * 100, trace * 44);
  barSuniv.style.width = `${sUniv.toFixed(1)}%`;
  barSlocal.style.width = `${sLocalOrder.toFixed(1)}%`;
  barMutual.style.width = `${mutualPct.toFixed(1)}%`;

  // Director Mode シネマティック・カメラワーク
  if (isDirectorMode) {
    let targetCam = new THREE.Vector3(0, 8, 28);
    let lookAtTarget = centerX.clone();

    if (t < 18.0) {
      // Act I: 川から渦Xへの自己組織化を見つめる
      const p = t / 18.0;
      targetCam.set(Math.sin(p * 1.1) * 19, 11 - p * 4.5, 25 - p * 6);
    } else if (t < 21.5) {
      // Transition I -> II 前半: 宇宙規模へ超広角ズームアウト（Xが極小の点になる）
      const p = smoothstep(18.0, 21.2, t);
      targetCam.set(
        Math.sin(1.1 + p * 0.4) * (19 + p * 40),
        6.5 + p * 24,
        19 + p * 42
      );
    } else if (t < 24.5) {
      // Transition I -> II 後半: 測度ゼロの一点へ急接近ダイブ
      const p = smoothstep(21.5, 24.3, t);
      targetCam.set(
        Math.sin(1.5 + p * 0.6) * (59 - p * 44),
        30.5 - p * 25.5,
        61 - p * 46
      );
      lookAtTarget.copy(centerX).lerp(mid, p);
    } else if (t < 41.0) {
      // Act II: XとYの連星干渉場を優雅に旋回
      const p = (t - 24.5) / 16.5;
      const angle = 2.1 + p * 2.2;
      targetCam.set(
        Math.sin(angle) * (14.5 - 2.0 * encounter),
        3.5 + Math.sin(p * Math.PI) * 3.0,
        Math.cos(angle) * (14.5 - 2.0 * encounter)
      );
      lookAtTarget.copy(mid);
    } else if (t < 46.0) {
      // Transition II -> III: 引き離される2つの渦を見送る
      const p = (t - 41.0) / 5.0;
      targetCam.set(
        Math.sin(4.3 + p * 0.4) * (14.5 + p * 5.0),
        4.0 + p * 3.0,
        Math.cos(4.3 + p * 0.4) * (14.5 + p * 5.0)
      );
      lookAtTarget.copy(mid).lerp(centerX, p);
    } else {
      // Act III + Epilogue: 黄金の痕跡を宿したXが永遠の川を旅する姿を引いて見送る
      const p = (t - 46.0) / 14.0;
      targetCam.set(
        Math.sin(4.7 + p * 0.5) * (19.5 + p * 12),
        7.0 + p * 6.0,
        Math.cos(4.7 + p * 0.5) * (19.5 + p * 12)
      );
    }

    camera.position.lerp(targetCam, 0.055);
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

  updateSimulation(simTime, dt);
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
  flowTime = 0;
  lastSimTime = 0;
  isPlaying = true;
  btnPlayPause.textContent = "⏸";
});

btnPlayPause.addEventListener("click", () => {
  audio.init();
  if (simTime >= DURATION) {
    simTime = 0;
    flowTime = 0;
  }
  isPlaying = !isPlaying;
  btnPlayPause.textContent = isPlaying ? "⏸" : "▶";
});

btnRestart.addEventListener("click", () => {
  audio.init();
  simTime = 0;
  flowTime = 0;
  lastSimTime = 0;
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
  mediaRecorder = new MediaRecorder(combined, { mimeType, videoBitsPerSecond: 14000000 });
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
  flowTime = 0;
  lastSimTime = 0;
  isPlaying = true;
  btnPlayPause.textContent = "⏸";
  mediaRecorder.start();
  btnRecord.classList.add("recording");
  btnRecord.textContent = "⏹ Stop Rec";
});

requestAnimationFrame(animate);
