"""
Headless Blender 4.x (Cycles OptiX GPU) 用 3Dシネマティックシーン生成＆レンダリングスクリプト
深化コンセプト版：
  - 単純なIcoSphere/TorusRingを廃し、波面ディスプレイスメント付き干渉シェルと多条対数螺旋リボン群を構築
  - Act I -> II の宇宙スケール俯瞰＆時間膨張ダイブ・カメラ軌道に対応
"""

import argparse
import math
import os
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
    parser.add_argument("--samples", type=int, default=64)
    parser.add_argument("--fps", type=int, default=60)
    parser.add_argument("--duration", type=float, default=180.0)
    parser.add_argument("--start_frame", type=int, default=1)
    parser.add_argument("--end_frame", type=int, default=0)
    parser.add_argument("--res_x", type=int, default=1920)
    parser.add_argument("--res_y", type=int, default=1080)
    return parser.parse_args(argv)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_cycles_optix(samples: int, res_x: int, res_y: int, fps: int):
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
    scene.view_settings.view_transform = "AgX"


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
    """Fresnel縁発光＋薄膜干渉風の有機的透過マテリアル"""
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
    lw.inputs["Blend"].default_value = 0.28

    em.inputs["Color"].default_value = (0.45, 0.88, 1.0, 1.0)
    em.inputs["Strength"].default_value = 4.5

    links.new(lw.outputs["Facing"], mix.inputs["Fac"])
    links.new(transp.outputs["BSDF"], mix.inputs[1])
    links.new(em.outputs["Emission"], mix.inputs[2])
    links.new(mix.outputs["Shader"], out.inputs["Surface"])
    return mat


def create_spiral_ribbon(name: str, mat, turns: float, max_r: float, bevel: float = 0.032, sign: float = 1.0):
    curve_data = bpy.data.curves.new(name=name, type="CURVE")
    curve_data.dimensions = "3D"
    curve_data.bevel_depth = bevel
    curve_data.bevel_resolution = 4

    spline = curve_data.splines.new("NURBS")
    n_pts = 180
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


def build_scene(total_frames: int, fps: int):
    setup_world()

    mat_cyan = make_emissive_mat("MatCyanVortex", (0.14, 0.72, 1.0), 5.5)
    mat_gold = make_emissive_mat("MatGoldVortex", (1.0, 0.74, 0.20), 6.5)
    mat_manifold = make_interference_manifold_mat("MatInterferenceManifold")

    # 渦 X（必然としての渦：6本の対数螺旋リボン）
    vortex_x = bpy.data.objects.new("VortexX_Root", None)
    bpy.context.collection.objects.link(vortex_x)
    for arm in range(6):
        rib = create_spiral_ribbon(f"VortexX_Arm_{arm}", mat_cyan, turns=3.4, max_r=7.2, bevel=0.028, sign=1.0)
        rib.parent = vortex_x
        rib.rotation_z = arm * (2.0 * math.pi / 6.0)

    # 渦 Y（奇跡としての出会い）
    vortex_y = bpy.data.objects.new("VortexY_Root", None)
    bpy.context.collection.objects.link(vortex_y)
    for arm in range(4):
        rib = create_spiral_ribbon(f"VortexY_Arm_{arm}", mat_gold, turns=2.8, max_r=5.6, bevel=0.026, sign=-1.0)
        rib.parent = vortex_y
        rib.rotation_z = arm * (2.0 * math.pi / 4.0)
    vortex_y.rotation_x = 0.52

    # Act II 有機的干渉波動マニフォールド（球にWaveモディファイアで波打つ光膜を形成）
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=64, radius=2.3, location=(0, 0, 0))
    manifold = bpy.context.active_object
    manifold.name = "InterferenceManifold"
    manifold.data.materials.append(mat_manifold)
    wave_mod = manifold.modifiers.new(name="InterferenceWave", type="WAVE")
    wave_mod.height = 0.42
    wave_mod.width = 1.35
    wave_mod.speed = 0.25

    # Act III Xの内部に織り込まれる黄金の共鳴螺旋リボン群（単純な輪ではなく対数螺旋）
    trace_root = bpy.data.objects.new("TraceSpirals_Root", None)
    bpy.context.collection.objects.link(trace_root)
    for arm in range(6):
        t_rib = create_spiral_ribbon(f"TraceSpiral_{arm}", mat_gold, turns=3.0, max_r=6.8, bevel=0.018, sign=1.0)
        t_rib.parent = trace_root
        t_rib.rotation_z = arm * (2.0 * math.pi / 6.0) + 0.25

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
        vortex_x.scale = (min(1.0, t / 12.0),) * 3
        vortex_x.keyframe_insert(data_path="rotation_z", frame=f)
        vortex_x.keyframe_insert(data_path="scale", frame=f)

        if t < 56.0:
            y_pos = Vector((28.0, -12.0, 5.5))
            y_scale = 0.05
        elif t < 118.0:
            u = min(1.0, (t - 60.0) / 24.0)
            y_pos = Vector((28.0 * (1.0 - u) + math.cos(t * 0.28) * 3.8 * u, -12.0 * (1.0 - u) + math.sin(t * 0.28) * 3.8 * u, 5.5 * (1.0 - u)))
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
        manifold.scale = (0.04 + rel_size * 1.35,) * 3
        manifold.rotation_euler = (t * 0.22, t * 0.32, 0.0)
        manifold.keyframe_insert(data_path="scale", frame=f)
        manifold.keyframe_insert(data_path="rotation_euler", frame=f)

        tr = max(0.01, min(1.0, (t - 96.0) / 36.0))
        trace_root.scale = (tr, tr, tr)
        trace_root.rotation_z = t * 0.42
        trace_root.keyframe_insert(data_path="scale", frame=f)
        trace_root.keyframe_insert(data_path="rotation_z", frame=f)

        # 宇宙スケール俯瞰 (54-72s) -> 点へのダイブ (72-82s)
        if 54.0 <= t < 72.0:
            dist = 20.0 + min(1.0, (t - 54.0) / 10.0) * 46.0
        elif 72.0 <= t < 82.0:
            dist = 66.0 - ((t - 72.0) / 10.0) * 51.0
        else:
            dist = 18.0 - 3.0 * rel_size + max(0.0, (t - 136.0) * 0.35)

        ang = t * 0.07
        cam.location = (math.sin(ang) * dist, -math.cos(ang) * dist, 7.5 + dist * 0.25)
        cam.keyframe_insert(data_path="location", frame=f)


def main():
    args = parse_args()
    os.makedirs(args.output_dir, exist_ok=True)
    total_frames = int(args.duration * args.fps)
    end_frame = args.end_frame if args.end_frame > 0 else total_frames

    clear_scene()
    setup_cycles_optix(args.samples, args.res_x, args.res_y, args.fps)
    build_scene(total_frames, args.fps)

    scene = bpy.context.scene
    scene.frame_start = args.start_frame
    scene.frame_end = end_frame
    scene.render.filepath = os.path.join(args.output_dir, "frame_")
    bpy.ops.render.render(animation=True)


if __name__ == "__main__":
    main()
