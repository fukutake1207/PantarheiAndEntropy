"""
Headless Blender 4.x (Cycles OptiX GPU) 用 3Dシネマティックシーン生成＆レンダリングスクリプト
Panta rhei & Entropy — 1920x1080 60fps (全3600フレーム)
実行例:
  blender -b -P colab/blender_scene.py -- --output_dir /content/drive/MyDrive/PantaRhei/renders --samples 64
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
    parser.add_argument("--duration", type=float, default=60.0)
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
    bg.inputs["Color"].default_value = (0.004, 0.007, 0.018, 1.0)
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


def make_glass_resonance_mat(name: str):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (0.4, 0.85, 1.0, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.08
        bsdf.inputs["IOR"].default_value = 1.45
        if "Transmission Weight" in bsdf.inputs:
            bsdf.inputs["Transmission Weight"].default_value = 0.88
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (1.0, 0.78, 0.25, 1.0)
            bsdf.inputs["Emission Strength"].default_value = 1.2
    return mat


def create_spiral_ribbon(name: str, mat, turns: float, max_r: float, sign: float = 1.0):
    curve_data = bpy.data.curves.new(name=name, type="CURVE")
    curve_data.dimensions = "3D"
    curve_data.bevel_depth = 0.045
    curve_data.bevel_resolution = 4

    spline = curve_data.splines.new("NURBS")
    n_pts = 160
    spline.points.add(n_pts - 1)
    for i in range(n_pts):
        u = i / (n_pts - 1)
        theta = sign * u * turns * 2.0 * math.pi
        r = 0.4 + u * max_r
        z = math.sin(u * math.pi * 3.0) * 0.65 * (1.0 - u * 0.4)
        spline.points[i].co = (math.cos(theta) * r, math.sin(theta) * r, z, 1.0)
    spline.use_endpoint_u = True

    obj = bpy.data.objects.new(name, curve_data)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    return obj


def build_scene(total_frames: int, fps: int):
    setup_world()

    mat_cyan = make_emissive_mat("MatCyanVortex", (0.15, 0.72, 1.0), 6.5)
    mat_gold = make_emissive_mat("MatGoldVortex", (1.0, 0.72, 0.18), 7.5)
    mat_glass = make_glass_resonance_mat("MatResonanceGlass")

    # 渦 X（必然としての渦）
    vortex_x = bpy.data.objects.new("VortexX_Root", None)
    bpy.context.collection.objects.link(vortex_x)
    for arm in range(3):
        rib = create_spiral_ribbon(f"VortexX_Arm_{arm}", mat_cyan, turns=3.2, max_r=6.8, sign=1.0)
        rib.parent = vortex_x
        rib.rotation_z = arm * (2.0 * math.pi / 3.0)

    # 渦 Y（奇跡としての出会い）
    vortex_y = bpy.data.objects.new("VortexY_Root", None)
    bpy.context.collection.objects.link(vortex_y)
    for arm in range(2):
        rib = create_spiral_ribbon(f"VortexY_Arm_{arm}", mat_gold, turns=2.6, max_r=5.2, sign=-1.0)
        rib.parent = vortex_y
        rib.rotation_z = arm * math.pi
    vortex_y.rotation_x = 0.48

    # Act II 干渉ポリゴン（正二十面体結晶）
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1.8, location=(0, 0, 0))
    ico = bpy.context.active_object
    ico.name = "ResonanceCrystal"
    ico.data.materials.append(mat_glass)

    # Act III 共鳴の痕跡リング
    bpy.ops.mesh.primitive_torus_add(major_radius=3.8, minor_radius=0.04, location=(0, 0, 0))
    trace_ring = bpy.context.active_object
    trace_ring.name = "TraceRing"
    trace_ring.data.materials.append(mat_gold)

    # カメラとターゲット
    cam_target = bpy.data.objects.new("CamTarget", None)
    bpy.context.collection.objects.link(cam_target)

    cam_data = bpy.data.cameras.new("CinemaCam")
    cam_data.lens = 38.0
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

    # キーフレームアニメーション
    for f in range(1, total_frames + 1, 12):
        t = (f - 1) / fps
        vortex_x.rotation_z = t * 0.45
        vortex_x.scale = (min(1.0, t / 12.0),) * 3
        vortex_x.keyframe_insert(data_path="rotation_z", frame=f)
        vortex_x.keyframe_insert(data_path="scale", frame=f)

        # Yの接近と離脱
        if t < 16.0:
            y_pos = Vector((22.0, -10.0, 5.0))
            y_scale = 0.05
        elif t < 38.0:
            u = (t - 16.0) / 22.0
            y_pos = Vector((22.0 * (1.0 - u), -10.0 * (1.0 - u), 5.0 * (1.0 - u)))
            y_scale = 1.0
        else:
            u = (t - 38.0) / 22.0
            y_pos = Vector((-24.0 * u, 12.0 * u, 6.0 * u))
            y_scale = max(0.01, 1.0 - u)

        vortex_y.location = y_pos
        vortex_y.rotation_z = -t * 0.55
        vortex_y.scale = (y_scale,) * 3
        vortex_y.keyframe_insert(data_path="location", frame=f)
        vortex_y.keyframe_insert(data_path="rotation_z", frame=f)
        vortex_y.keyframe_insert(data_path="scale", frame=f)

        # 干渉結晶
        enc = max(0.0, math.sin(max(0.0, min(1.0, (t - 20.0) / 22.0)) * math.pi))
        ico.scale = (0.01 + enc * 1.25,) * 3
        ico.rotation_euler = (t * 0.3, t * 0.45, 0.0)
        ico.keyframe_insert(data_path="scale", frame=f)
        ico.keyframe_insert(data_path="rotation_euler", frame=f)

        # 痕跡リング
        tr = max(0.01, min(1.0, (t - 34.0) / 10.0))
        trace_ring.scale = (tr, tr, tr)
        trace_ring.rotation_z = t * 0.25
        trace_ring.keyframe_insert(data_path="scale", frame=f)
        trace_ring.keyframe_insert(data_path="rotation_z", frame=f)

        # カメラ軌道
        ang = t * 0.07
        dist = 20.0 - 5.0 * enc + max(0.0, (t - 42.0) * 0.35)
        cam.location = (math.sin(ang) * dist, -math.cos(ang) * dist, 7.5 + math.sin(t * 0.1) * 2.5)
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
