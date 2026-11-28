"""
Headless Blender 4.x (Cycles OptiX GPU) 用 4K / 1080p 60fps シネマティックレンダラー
180秒シンフォニック版：
  - --skip_existing による中断再開対応（CCUの無駄遣いを防止）
  - Blender コンポジター（Fog Glow + 周辺光学色収差 + AgX）
  - 36本の3D情報フィラメント、Singularity Spark、18個の孤独なミニ渦、排熱プルーム、エピローグ下半分構図
  - --ply_dir 指定時は Phase 1 の Marching Cubes 3D干渉メッシュを取り込み可能
"""

import argparse
import glob
import math
import os
import random
import sys

import bpy
from mathutils import Vector


def parse_args():
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1 :]
    else:
        argv = []
    parser = argparse.ArgumentParser(description="Panta rhei & Entropy Blender Renderer")
    parser.add_argument("--output_dir", type=str, default="./renders/frames")
    parser.add_argument("--ply_dir", type=str, default="")
    parser.add_argument("--samples", type=int, default=48)
    parser.add_argument("--fps", type=int, default=60)
    parser.add_argument("--duration", type=float, default=180.0)
    parser.add_argument("--start_frame", type=int, default=1)
    parser.add_argument("--end_frame", type=int, default=0)
    parser.add_argument("--res_x", type=int, default=1920)
    parser.add_argument("--res_y", type=int, default=1080)
    parser.add_argument("--skip_existing", action="store_true")
    return parser.parse_args(argv)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_cycles_optix(samples: int, res_x: int, res_y: int, fps: int, skip_existing: bool):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 8
    scene.cycles.volume_bounces = 2

    prefs = bpy.context.preferences.addons["cycles"].preferences
    for backend in ("OPTIX", "CUDA"):
        try:
            prefs.compute_device_type = backend
            prefs.get_devices()
            for dev in prefs.devices:
                dev.use = True
            scene.cycles.device = "GPU"
            break
        except Exception:
            continue

    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    scene.render.fps = fps
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.use_overwrite = not skip_existing
    scene.render.use_placeholder = False
    scene.view_settings.view_transform = "AgX"


def setup_compositor():
    """映画的な Fog Glow（ブルーム）＋繊細な周辺光学色収差を構築"""
    scene = bpy.context.scene
    scene.use_nodes = True
    tree = scene.node_tree
    nodes = tree.nodes
    links = tree.links
    nodes.clear()

    rl = nodes.new("CompositorNodeRLayers")
    glare = nodes.new("CompositorNodeGlare")
    glare.glare_type = "FOG_GLOW"
    glare.quality = "HIGH"
    glare.threshold = 0.85
    glare.size = 7
    glare.mix = -0.35

    lens = nodes.new("CompositorNodeLensdist")
    lens.inputs["Distortion"].default_value = 0.0
    lens.inputs["Dispersion"].default_value = 0.008

    comp = nodes.new("CompositorNodeComposite")
    links.new(rl.outputs["Image"], glare.inputs["Image"])
    links.new(glare.outputs["Image"], lens.inputs["Image"])
    links.new(lens.outputs["Image"], comp.inputs["Image"])


def setup_world():
    world = bpy.data.worlds.new("CosmicWorld")
    bpy.context.scene.world = world
    world.use_nodes = True
    nodes = world.node_tree.nodes
    links = world.node_tree.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputWorld")
    bg = nodes.new("ShaderNodeBackground")
    bg.inputs["Color"].default_value = (0.003, 0.006, 0.015, 1.0)
    bg.inputs["Strength"].default_value = 1.0
    links.new(bg.outputs["Background"], out.inputs["Surface"])


def make_emissive_mat(name: str, color, strength: float):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")
    em = nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*color, 1.0)
    em.inputs["Strength"].default_value = strength
    links.new(em.outputs["Emission"], out.inputs["Surface"])
    return mat


def make_interference_manifold_mat(name: str):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    mix = nodes.new("ShaderNodeMixShader")
    transp = nodes.new("ShaderNodeBsdfTransparent")
    em = nodes.new("ShaderNodeEmission")
    lw = nodes.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.25

    em.inputs["Color"].default_value = (0.45, 0.88, 1.0, 1.0)
    em.inputs["Strength"].default_value = 3.2

    links.new(lw.outputs["Facing"], mix.inputs["Fac"])
    links.new(transp.outputs["BSDF"], mix.inputs[1])
    links.new(em.outputs["Emission"], mix.inputs[2])
    links.new(mix.outputs["Shader"], out.inputs["Surface"])
    return mat


def create_spiral_ribbon(name: str, mat, turns: float, max_r: float, bevel: float = 0.03, sign: float = 1.0):
    curve_data = bpy.data.curves.new(name=name, type="CURVE")
    curve_data.dimensions = "3D"
    curve_data.bevel_depth = bevel
    curve_data.bevel_resolution = 4

    spline = curve_data.splines.new("NURBS")
    n_pts = 160
    spline.points.add(n_pts - 1)
    for i in range(n_pts):
        u = i / (n_pts - 1)
        theta = sign * u * turns * 2.0 * math.pi
        r = 0.45 + (u ** 0.85) * max_r
        z = math.sin(u * math.pi * 3.5) * 0.72 * (1.0 - u * 0.35)
        spline.points[i].co = (math.cos(theta) * r, math.sin(theta) * r, z, 1.0)
    spline.use_endpoint_u = True

    obj = bpy.data.objects.new(name, curve_data)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    return obj


def create_filament_bundle(mat_filament, count: int = 24):
    """Act II の X <-> Y 情報共鳴シルクフィラメント束"""
    root = bpy.data.objects.new("InfoFilaments_Root", None)
    bpy.context.collection.objects.link(root)
    rng = random.Random(1207)
    for idx in range(count):
        curve = bpy.data.curves.new(name=f"Filament_{idx}", type="CURVE")
        curve.dimensions = "3D"
        curve.bevel_depth = 0.015
        curve.bevel_resolution = 3
        spline = curve.splines.new("BEZIER")
        spline.bezier_points.add(1)

        ang = (idx / count) * 2.0 * math.pi
        r_a = 1.5 + rng.random() * 2.2
        arch = 1.8 + rng.random() * 2.4
        p0 = spline.bezier_points[0]
        p0.co = (math.cos(ang) * r_a, math.sin(ang) * r_a, (rng.random() - 0.5) * 1.2)
        p0.handle_right_type = "FREE"
        p0.handle_right = (math.cos(ang + 0.8) * arch, math.sin(ang + 0.8) * arch, arch * 0.7)

        p1 = spline.bezier_points[1]
        p1.co = (-math.cos(ang) * r_a, -math.sin(ang) * r_a, (rng.random() - 0.5) * 1.2)
        p1.handle_left_type = "FREE"
        p1.handle_left = (-math.cos(ang + 0.8) * arch, -math.sin(ang + 0.8) * arch, -arch * 0.7)

        obj = bpy.data.objects.new(f"Filament_{idx}", curve)
        bpy.context.collection.objects.link(obj)
        obj.data.materials.append(mat_filament)
        obj.parent = root
    return root


def build_scene(total_frames: int, fps: int, ply_dir: str = ""):
    setup_world()
    setup_compositor()

    mat_cyan = make_emissive_mat("MatCyanVortex", (0.14, 0.72, 1.0), 4.8)
    mat_gold = make_emissive_mat("MatGoldVortex", (1.0, 0.74, 0.20), 5.6)
    mat_crimson = make_emissive_mat("MatEntropyPlume", (0.95, 0.25, 0.42), 3.0)
    mat_spark = make_emissive_mat("MatSingularitySpark", (1.0, 0.94, 0.78), 22.0)
    mat_manifold = make_interference_manifold_mat("MatInterferenceManifold")

    # 渦 X（必然としての渦）
    vortex_x = bpy.data.objects.new("VortexX_Root", None)
    bpy.context.collection.objects.link(vortex_x)
    for arm in range(8):
        rib = create_spiral_ribbon(f"VortexX_Arm_{arm}", mat_cyan, turns=3.4, max_r=7.2, bevel=0.024, sign=1.0)
        rib.parent = vortex_x
        rib.rotation_z = arm * (2.0 * math.pi / 8.0)

    # 排熱プルーム（d_e S / dt < 0）
    plume_root = bpy.data.objects.new("EntropyPlume_Root", None)
    bpy.context.collection.objects.link(plume_root)
    for arm in range(4):
        p_rib = create_spiral_ribbon(f"Plume_{arm}", mat_crimson, turns=1.6, max_r=12.0, bevel=0.015, sign=1.0)
        p_rib.parent = plume_root
        p_rib.rotation_z = arm * (2.0 * math.pi / 4.0) + 0.4

    # 渦 Y（奇跡としての出会い）
    vortex_y = bpy.data.objects.new("VortexY_Root", None)
    bpy.context.collection.objects.link(vortex_y)
    for arm in range(5):
        rib = create_spiral_ribbon(f"VortexY_Arm_{arm}", mat_gold, turns=2.8, max_r=5.6, bevel=0.024, sign=-1.0)
        rib.parent = vortex_y
        rib.rotation_z = arm * (2.0 * math.pi / 5.0)
    vortex_y.rotation_x = 0.52

    # 18個の孤独な他者のミニ渦（宇宙俯瞰用）
    mini_root = bpy.data.objects.new("OtherVortices_Root", None)
    bpy.context.collection.objects.link(mini_root)
    rng = random.Random(42)
    for i in range(18):
        rad = 20.0 + rng.random() * 44.0
        ang = rng.random() * 2.0 * math.pi
        z_off = (rng.random() - 0.5) * 24.0
        m_rib = create_spiral_ribbon(f"MiniVortex_{i}", mat_cyan, turns=1.8, max_r=1.8, bevel=0.016, sign=1.0)
        m_rib.location = (math.cos(ang) * rad, math.sin(ang) * rad, z_off)
        m_rib.parent = mini_root

    # Singularity Spark（出会いの原点・消滅の残火）
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=0.22, location=(0, 0, 0))
    spark = bpy.context.active_object
    spark.name = "SingularitySpark"
    spark.data.materials.append(mat_spark)

    # Act II 有機的干渉波動マニフォールド
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=64, radius=2.4, location=(0, 0, 0))
    manifold = bpy.context.active_object
    manifold.name = "InterferenceManifold"
    manifold.data.materials.append(mat_manifold)
    wave_mod = manifold.modifiers.new(name="InterferenceWave", type="WAVE")
    wave_mod.height = 0.42
    wave_mod.width = 1.35
    wave_mod.speed = 0.25

    # Phase 1 で生成した Marching Cubes .ply メッシュがあれば中央に配置
    if ply_dir and os.path.isdir(ply_dir):
        ply_files = sorted(glob.glob(os.path.join(ply_dir, "*.ply")))
        if ply_files:
            mid_ply = ply_files[len(ply_files) // 2]
            try:
                bpy.ops.wm.ply_import(filepath=mid_ply)
                ply_obj = bpy.context.active_object
                ply_obj.name = "SimulatedInterferenceMesh"
                ply_obj.data.materials.append(mat_manifold)
                ply_obj.scale = (0.35, 0.35, 0.35)
            except Exception as exc:
                print("PLY import skipped:", exc)

    # 24本の情報共鳴シルクフィラメント
    filaments_root = create_filament_bundle(mat_gold, count=24)

    # Act III X内部に織り込まれる黄金の共鳴螺旋
    trace_root = bpy.data.objects.new("TraceSpirals_Root", None)
    bpy.context.collection.objects.link(trace_root)
    for arm in range(8):
        t_rib = create_spiral_ribbon(f"TraceSpiral_{arm}", mat_gold, turns=3.2, max_r=6.8, bevel=0.016, sign=1.0)
        t_rib.parent = trace_root
        t_rib.rotation_z = arm * (2.0 * math.pi / 8.0) + 0.25

    cam_target = bpy.data.objects.new("CamTarget", None)
    bpy.context.collection.objects.link(cam_target)

    cam_data = bpy.data.cameras.new("CinemaCam")
    cam_data.lens = 36.0
    cam_data.dof.use_dof = True
    cam_data.dof.focus_object = cam_target
    cam_data.dof.aperture_fstop = 2.8

    cam = bpy.data.objects.new("CinemaCam", cam_data)
    bpy.context.collection.objects.link(cam)
    track = cam.constraints.new(type="TRACK_TO")
    track.target = cam_target
    track.track_axis = "TRACK_NEGATIVE_Z"
    track.up_axis = "UP_Y"
    bpy.context.scene.camera = cam

    for f in range(1, total_frames + 1, 12):
        t = (f - 1) / fps
        vortex_x.rotation_z = t * 0.42
        x_scale = min(1.0, max(0.05, (t - 10.0) / 30.0))
        vortex_x.scale = (x_scale,) * 3
        vortex_x.keyframe_insert(data_path="rotation_z", frame=f)
        vortex_x.keyframe_insert(data_path="scale", frame=f)

        plume_root.rotation_z = t * 0.22
        plume_root.scale = (x_scale,) * 3
        plume_root.keyframe_insert(data_path="rotation_z", frame=f)
        plume_root.keyframe_insert(data_path="scale", frame=f)

        if t < 56.0:
            y_pos = Vector((28.0, -12.0, 5.5))
            y_scale = 0.02
        elif t < 118.0:
            u = min(1.0, (t - 60.0) / 24.0)
            b_r = 4.5
            y_pos = Vector((
                28.0 * (1.0 - u) + math.cos(t * 0.28) * b_r * u,
                -12.0 * (1.0 - u) + math.sin(t * 0.28) * b_r * u,
                5.5 * (1.0 - u),
            ))
            y_scale = 1.0
        else:
            u = min(1.0, (t - 118.0) / 22.0)
            y_pos = Vector((28.0 * u, 12.0 * u, 6.0 * u))
            y_scale = max(0.01, 1.0 - u)

        vortex_y.location = y_pos
        vortex_y.rotation_z = -t * 0.52
        vortex_y.scale = (y_scale,) * 3
        vortex_y.keyframe_insert(data_path="location", frame=f)
        vortex_y.keyframe_insert(data_path="rotation_z", frame=f)
        vortex_y.keyframe_insert(data_path="scale", frame=f)

        # 点 -> 広がり -> 収縮・消滅
        rel_expand = max(0.0, min(1.0, (t - 74.0) / 28.0))
        rel_contract = max(0.0, min(1.0, (t - 108.0) / 20.0))
        rel_size = rel_expand * (1.0 - rel_contract)

        spark_s = max(0.01, math.exp(-((t - 75.5) / 2.6) ** 2) + 0.7 * math.exp(-((t - 125.5) / 2.8) ** 2))
        spark.location = y_pos * 0.5
        spark.scale = (spark_s,) * 3
        spark.keyframe_insert(data_path="location", frame=f)
        spark.keyframe_insert(data_path="scale", frame=f)

        manifold.location = y_pos * 0.5
        manifold.scale = (0.02 + rel_size * 1.25,) * 3
        manifold.rotation_euler = (t * 0.22, t * 0.32, 0.0)
        manifold.keyframe_insert(data_path="location", frame=f)
        manifold.keyframe_insert(data_path="scale", frame=f)
        manifold.keyframe_insert(data_path="rotation_euler", frame=f)

        filaments_root.location = y_pos * 0.5
        filaments_root.scale = (0.01 + rel_size,) * 3
        filaments_root.rotation_z = t * 0.18
        filaments_root.keyframe_insert(data_path="location", frame=f)
        filaments_root.keyframe_insert(data_path="scale", frame=f)
        filaments_root.keyframe_insert(data_path="rotation_z", frame=f)

        tr = max(0.01, min(1.0, (t - 96.0) / 36.0))
        trace_root.scale = (tr, tr, tr)
        trace_root.rotation_z = t * 0.42
        trace_root.keyframe_insert(data_path="scale", frame=f)
        trace_root.keyframe_insert(data_path="rotation_z", frame=f)

        # 宇宙俯瞰 (54-72s) -> 点へのダイブ (72-82s) -> エピローグ下半分構図
        if 54.0 <= t < 72.0:
            dist = 20.0 + min(1.0, (t - 54.0) / 10.0) * 50.0
            target_z = 0.0
        elif 72.0 <= t < 82.0:
            dist = 70.0 - ((t - 72.0) / 10.0) * 54.0
            target_z = 0.9
        else:
            dist = 18.0 - 2.5 * rel_size + max(0.0, (t - 136.0) * 0.32)
            epi = max(0.0, min(1.0, (t - 166.0) / 10.0))
            target_z = 0.9 + 2.5 * epi

        ang = t * 0.07
        cam.location = (math.sin(ang) * dist, -math.cos(ang) * dist, 7.5 + dist * 0.25)
        cam_target.location = (0.0, 0.0, target_z)
        cam.keyframe_insert(data_path="location", frame=f)
        cam_target.keyframe_insert(data_path="location", frame=f)


def main():
    args = parse_args()
    os.makedirs(args.output_dir, exist_ok=True)
    total_frames = int(args.duration * args.fps)
    end_frame = args.end_frame if args.end_frame > 0 else total_frames

    clear_scene()
    setup_cycles_optix(args.samples, args.res_x, args.res_y, args.fps, args.skip_existing)
    build_scene(total_frames, args.fps, args.ply_dir)

    scene = bpy.context.scene
    scene.frame_start = args.start_frame
    scene.frame_end = end_frame
    scene.render.filepath = os.path.join(args.output_dir, "frame_")
    bpy.ops.render.render(animation=True)


if __name__ == "__main__":
    main()
