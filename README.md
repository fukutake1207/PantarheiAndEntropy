# Panta rhei & Entropy

> **万物は流転し（Panta rhei）、エントロピーが増大し続ける宇宙の中で、なお「必然としての渦」が生まれ、「奇跡としての出会い」が起き、去った後も消えない「共鳴の痕跡」が刻まれる。**

本プロジェクトは、非平衡熱力学・情報理論の3つの数式をモチーフに、**リアルタイム3D WebGLシネマティック作品**・**プロシージャル音響**・**Google Colab GPU（500 CCU）を活用した4K/1080p60 3D物理シミュレーション＆AI音楽パイプライン**を統合したアート＆テクノロジー・プロジェクトです。

![原案数式リファレンス](assets/reference/equations.jpg)

---

## テーマとなる3つの数式

### 1. 必然としての渦（Dissipative Vortex）
$$\frac{dS_{\text{local}}}{dt} = \frac{d_i S}{dt} + \frac{d_e S}{dt} \le 0 \quad \left( \text{ただし } \frac{d_i S}{dt} \ge 0,\; \frac{dS_{\text{universe}}}{dt} > 0 \right)$$
宇宙全体のエントロピーが増大し続ける（$dS_{\text{universe}}/dt > 0$）からこそ、外部へエントロピーを排出する（$d_e S/dt < 0$）ことで、局所的に秩序ある「渦（散逸構造）」が必然的に結晶化する。

### 2. 奇跡としての出会い（Miraculous Encounter）
$$\lim_{T_{\text{universe}} \to \infty} \frac{\Delta t}{T_{\text{universe}}} = 0 \quad \text{にもかかわらず、} \quad \int_{t_0}^{t_0+\Delta t} I(X(t); Y(t))\,dt > 0$$
宇宙の歴史 $T_{\text{universe}}$ に対して遭遇時間 $\Delta t$ は極限においてゼロに等しい。それでも、その一瞬の交差の中で2つの渦 $X(t)$ と $Y(t)$ の間に正の相互情報量 $I(X(t); Y(t)) > 0$ が生まれる。

### 3. 共鳴の痕跡（Trace of Resonance）
$$I(X(t); Y[t_0, t_0 + \Delta t]) > 0 \quad (t > t_0 + \Delta t)$$
$Y$ が去り、時間が過ぎ去った後（$t > t_0 + \Delta t$）もなお、現在の $X(t)$ の構造の中に過去の $Y$ との相互情報量が消えない痕跡として生き続ける。

---

## 7幕シンフォニック構成ストーリーボード（全180秒・16:9 + Living Afterglow）

| タイムコード | 幕 / タイトル | 映像＆動的タイポグラフィ演出 | 音響演出 |
| :--- | :--- | :--- | :--- |
| **0:00 – 0:24** | **Prologue: 万物流転** | 漆黒の宇宙を横切る「エントロピーの川」が流れ始め、中央タイトルと $\frac{dS_{\text{universe}}}{dt}>0$ が浮かぶ | 深宇宙サブベースドローン＋広帯域ノイズ |
| **0:24 – 0:54** | **Act I: 必然としての渦** | 川のせん断からシアン渦 $X$ と24本の螺旋流線が自己組織化し、下流へ排熱プルームを放出 | バンドパスノイズの倍音結晶化＋$X$ 声部 |
| **0:54 – 1:12** | **Transition I → II: 永遠の静寂** | 宇宙規模へ超広角ズームアウト。$X$ は遠い星明かりの中の極小点となり $\lim \Delta t / T = 0$ が浮かぶ | 時間膨張スローモーション＋真空ドロップ |
| **1:12 – 1:58** | **Act II: 点→広がる関係性** | **「にもかかわらず、」** とともに接点に**極小の光の点**が灯り、関係性の深まりとともに干渉波動マニフォールドと36本のシルクフィラメントが広がる | 単音チャイム → 2声対位法＋Dmaj9クレッシェンド |
| **1:58 – 2:16** | **Transition II → III: 収束と別離** | 関係性の光が再び小さな点へ収縮して消え、川の流れが戻って $Y$ が下流へ霧散する | $Y$ 声部がシマーリバーブへ溶け落ちる |
| **2:16 – 2:44** | **Act III: 共鳴の痕跡** | $X$ の螺旋構造と新しく通り抜ける流転粒子の中に $Y$ 由来の黄金の定在波が永続的に脈打つ | $X$ の旋律に温かい長3度・長9度倍音が残響 |
| **2:44 – 3:00+** | **Epilogue & Living Afterglow** | 3:00以降も映像と流れを止めず、永遠の川を旅する $X$ を静かに見送る深い余韻モードへ移行 | 自然なリバーブ減衰で静寂へ溶け込む |

---

## プロジェクトの3本柱

1. **インタラクティブ3D WebGLシネマティック作品（`web/`）**
   - Three.js + カスタムGLSLシェーダー（60,000+ GPU粒子、動的3Dポリゴン干渉シェル、UnrealBloomポストプロセス）
   - Web Audio APIによる完全同期プロシージャル音響エンジン
   - KaTeX数式オーバーレイ、幕ジャンプ、フリーカメラ切替（Director Mode / Free Orbit）、ブラウザ内WebM録画機能
2. **Google Colab 500 CCU ハイエンドGPU制作パイプライン（`colab/`）**
   - `01_gpu_vortex_simulation.ipynb`: PyTorch GPU（A100/L4）による100万粒子シミュレーション＆Marching Cubes 3Dメッシュ生成
   - `02_blender_cycles_cinematic.ipynb` + `blender_scene.py`: Headless Blender 4.x（Cycles OptiX GPU）による4K/1080p60 物理ベース3Dポリゴン＆ボリューメトリック映像レンダリング
   - `03_ai_soundtrack_and_mastering.ipynb`: AI音楽生成（MusicGen / Stable Audio）＋数式連動音響合成＋LaTeX数式合成による最終マスター動画出力
3. **ローカル・プロシージャル音響ジェネレーター（`scripts/generate_audio.py`）**
   - NumPy / SciPy により数式の時間発展（$S_{\text{local}}(t)$ と $I(X;Y)$）を音色・倍音・ステレオ定位・リバーブへ直接マッピングした60秒オリジナルサウンドトラック（`assets/audio/panta_rhei_ost.mp3`）を生成

---

## クイックスタート

### 1. ブラウザで3Dシネマティック作品を体験する
ローカルHTTPサーバーを起動して `web/` を開きます：

```bash
python3 -m http.server 8000
```
ブラウザで `http://localhost:8000/web/` にアクセスし、中央の **「体験を開始 / Play Experience」** をクリックしてください（Web Audio APIの音声再生が有効になります）。

- **Director Mode / Free Orbit**: シネマティック自動カメラとマウスでの自由な3D視点移動をいつでも切り替え可能
- **録画（Rec WebM）**: ブラウザ上からそのまま映像＋音声のWebM動画を書き出し可能

### 2. ローカルでオリジナルサウンドトラックを再生成する
```bash
python3 scripts/generate_audio.py
```
`assets/audio/panta_rhei_ost.wav` および `assets/audio/panta_rhei_ost.mp3` が生成されます。

### 3. Google Colab（500 CCU）で180秒 AI音楽・4K 60fpsマスター映像を制作する
以下のボタン／URLから直接 Google Colab を開けます（まずは **Phase 3** でAI音楽を生成・厳選し、出力された `master_ost.mp3` をWeb版右下の `🎛 Synth` ボタンから読み込むのが最短です）：

1. **Phase 3: AI音楽生成（180秒・3テイク厳選）＆最終合成**（約5〜10 CCU）
   - [![Open In Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/fukutake1207/PantarheiAndEntropy/blob/main/colab/03_ai_soundtrack_and_mastering.ipynb)
2. **Phase 1: GPU 150万粒子 散逸構造シミュレーション & `.ply` メッシュ生成**（約15 CCU）
   - [![Open In Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/fukutake1207/PantarheiAndEntropy/blob/main/colab/01_gpu_vortex_simulation.ipynb)
3. **Phase 2: Blender 4.2 Cycles (OptiX GPU) 4K 60fps レンダリング**（`PREVIEW_1080P_30FPS` ~10 CCU / `MASTER_4K_60FPS` ~140 CCU）
   - [![Open In Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/fukutake1207/PantarheiAndEntropy/blob/main/colab/02_blender_cycles_cinematic.ipynb)

詳細は [制作戦略ドキュメント（docs/PRODUCTION_STRATEGY.md）](docs/PRODUCTION_STRATEGY.md) を参照してください。
