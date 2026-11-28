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

## 3幕構成ストーリーボード（全60秒・16:9）

| タイムコード | 幕 / タイトル | 映像演出（3D / 粒子 / ポリゴン） | 音響演出（プロシージャル / 空間音響） |
| :--- | :--- | :--- | :--- |
| **0:00 – 0:04** | **Prologue** | 漆黒の宇宙空間にタイトル「Panta rhei & Entropy」が浮かび、単一の量子ゆらぎが点滅する | 40Hz深宇宙サブベースドローン、広大な空間リバーブ |
| **0:04 – 0:20** | **Act I: 必然としての渦** | 60,000+粒子が3Dカールノイズから巨大なシアン色の散逸渦 $X$ へ自己組織化。外縁へ深紅のエントロピー粒子が放出される | バンドパスノイズが徐々に収束し、完全5度・オクターブの倍音へと結晶化 |
| **0:20 – 0:42** | **Act II: 奇跡としての出会い** | 黄金の渦 $Y$ が遠方から飛来し、$X$ と接近・交差。交差領域に光の多面体・共鳴リボンポリゴンが結晶化する | 時間膨張の静寂ドロップ → クリスタル・ハープ → XとYの2声対位法＋壮大なクレッシェンド |
| **0:42 – 0:56** | **Act III: 共鳴の痕跡** | $Y$ は宇宙の川へ霧散して去るが、$X$ の渦と軌道には黄金の共鳴フィラメントと光の波動が永続的に刻まれ続ける | $Y$ 声部がシマーリバーブへ溶け、$X$ の音色の中に $Y$ のモチーフが倍音として残響する |
| **0:56 – 1:00** | **Epilogue** | カメラがゆっくり引き、黄金の痕跡を宿した渦 $X$ と数式が宇宙に溶けて余韻を残す | 深い解決和音と静かなフェードアウト |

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

### 3. Google Colab（500 CCU）で4K/1080p60ハイエンド映像・AI音楽を制作する
詳細は [制作戦略ドキュメント（docs/PRODUCTION_STRATEGY.md）](docs/PRODUCTION_STRATEGY.md) を参照のうえ、`colab/` 配下のノートブックを順番にGoogle Colab（A100またはL4ランタイム推奨）で実行してください。
