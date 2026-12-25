# 3D intro: two buildings moved by video/out/motion.json, which comes from the site's own solver.
# Usage: blender -b -P video/src/intro_blender.py -- [first frame] [last frame] [step]
import json
import math
import os
import sys
import traceback

import bpy

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "video", "out")
SWAY = 30  # drawn this many times larger than life; the video label says so
SERIOUS = 0.015  # drift that gets the full warning color, as on the site
SHAPE = 12  # slices per story, so columns bend smoothly
W, D = 7.0, 5.0  # m, building width and depth
CALM, WARN, INK = (205, 220, 224), (200, 58, 22), (18, 48, 58)


def linear(rgb):
    return tuple((c / 255 / 12.92) if c / 255 <= 0.04045 else ((c / 255 + 0.055) / 1.055) ** 2.4 for c in rgb) + (1,)


def material(name, rgb):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    shader = m.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = linear(rgb)
    shader.inputs["Roughness"].default_value = 0.8
    return m, shader.inputs["Base Color"]


def box(name, x, y, z, w, d, h, mat, slices=1):
    """A box whose middle bottom is at x, y, z, cut into slices along its height."""
    ring = [(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)]
    verts = [(x + a, y + b, z + h * s / slices) for s in range(slices + 1) for a, b in ring]
    faces = [(3, 2, 1, 0), tuple(4 * slices + i for i in range(4))]
    for s in range(slices):
        for i in range(4):
            j = (i + 1) % 4
            faces.append((4 * s + i, 4 * s + j, 4 * s + 4 + j, 4 * s + 4 + i))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.materials.append(mat)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


def bend(obj, z0, height, lower, upper):
    """Moves the bottom with the floor below and the top with the floor above, in the S shape of a column fixed at both ends."""
    obj.shape_key_add(name="rest")
    keys = [obj.shape_key_add(name="lower"), obj.shape_key_add(name="upper")]
    for i, v in enumerate(obj.data.vertices):
        t = min(1, max(0, (v.co.z - z0) / height))
        up = t * t * (3 - 2 * t)
        keys[0].data[i].co.x += 1 - up
        keys[1].data[i].co.x += up
    for key, sway in zip(keys, (lower, upper)):
        key.slider_min, key.slider_max = -10, 10
        for f, x in enumerate(sway):
            key.value = x * SWAY
            key.keyframe_insert("value", frame=f)


def building(cx, sway, height, soft, ink):
    still = [0.0] * len(sway)
    floors = [still] + [[row[i] for row in sway] for i in range(3)]
    box("base", cx, 0, -0.1, W + 0.5, D + 0.5, 0.22, ink)
    for s in range(3):
        lower, upper, z = floors[s], floors[s + 1], s * height + 0.12
        paint, color = material(f"story {cx} {s}", CALM)
        worst = 0
        for f, (a, b) in enumerate(zip(lower, upper)):
            worst = max(worst, abs(b - a) / height)
            t = min(1, worst / SERIOUS)
            color.default_value = linear([c + (w - c) * t for c, w in zip(CALM, WARN)])
            color.keyframe_insert("default_value", frame=f)
        open_floor = soft and s == 0
        parts = []
        if open_floor:  # only the back wall is left
            parts.append(box("wall", cx, D / 2 - 0.15, z, W - 0.2, 0.15, height, paint, SHAPE))
        else:
            parts.append(box("walls", cx, 0, z, W - 0.2, D - 0.2, height, paint, SHAPE))
            for k in range(3):
                parts.append(box("window", cx + (k - 1) * W / 3, -D / 2 + 0.08, z + 0.95, 1.1, 0.06, 1.15, ink, SHAPE))
        thick = 0.2 if open_floor else 0.3
        for x in ([-1, 0, 1] if open_floor else [-1, -1 / 3, 1 / 3, 1]):
            for y in (-1, 1):
                parts.append(box("column", cx + x * (W / 2 - 0.1), y * (D / 2 - 0.05), z, thick, thick, height, paint if open_floor and y < 0 else ink, SHAPE))
        for p in parts:
            bend(p, z, height, lower, upper)
        slab = box("floor", cx, 0, z + height - 0.12, W + 0.35, D + 0.35, 0.24, ink)
        for f, x in enumerate(upper):
            slab.location.x = x * SWAY
            slab.keyframe_insert("location", index=0, frame=f)


def car(x, y, paint, ink):
    box("car", x, y, 0.42, 2.5, 1.25, 0.42, paint)
    box("cabin", x - 0.1, y, 0.84, 1.35, 1.1, 0.38, ink)
    for dx in (-0.8, 0.8):
        for dy in (-0.55, 0.55):
            bpy.ops.mesh.primitive_cylinder_add(radius=0.27, depth=0.2, location=(x + dx, y + dy, 0.4), rotation=(math.pi / 2, 0, 0))
            bpy.context.object.data.materials.append(ink)


def main():
    args = [int(a) for a in sys.argv[sys.argv.index("--") + 1 :]] if "--" in sys.argv else []
    with open(os.path.join(OUT, "motion.json")) as f:
        motion = json.load(f)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    ink, _ = material("ink", INK)
    steel, _ = material("steel", (91, 127, 140))
    ground, _ = material("ground", (227, 235, 234))
    box("ground", 0, 0, -0.3, 300, 300, 0.2, ground)
    h = motion["storyHeightM"]
    building(-5.6, motion["regular"], h, False, ink)
    building(5.6, motion["soft"], h, True, ink)
    car(5.6 - 1.7, -0.7, steel, ink)
    car(5.6 + 1.7, -0.7, steel, ink)

    font = bpy.data.fonts.load(os.path.join(os.environ["WINDIR"], "Fonts", "arialbd.ttf"))
    for x, words in ((-5.6, "Walls on the first floor"), (5.6, "Parking on the first floor")):
        text = bpy.data.curves.new(words, "FONT")
        text.body, text.font, text.size, text.align_x = words, font, 0.62, "CENTER"
        text.materials.append(ink)
        obj = bpy.data.objects.new(words, text)
        obj.location, obj.rotation_euler = (x, -D / 2 - 2.3, 0.0), (math.radians(60), 0, 0)
        scene.collection.objects.link(obj)

    world = bpy.data.worlds.new("sky")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = linear((245, 248, 247))
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.95
    scene.world = world
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    sun.data.energy, sun.data.angle, sun.rotation_euler = 1.2, 0.15, (math.radians(48), 0, math.radians(28))
    scene.collection.objects.link(sun)

    pivot = bpy.data.objects.new("pivot", None)
    pivot.location = (0, 0, 4.0)
    camera = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
    camera.parent, camera.location, camera.rotation_euler = pivot, (0, -33, 4.6), (math.radians(83), 0, 0)
    camera.data.lens = 42
    scene.collection.objects.link(pivot)
    scene.collection.objects.link(camera)
    scene.camera = camera
    last = len(motion["soft"]) - 1
    for f in range(last + 1):  # a slow turn from left to right
        t = f / last
        pivot.rotation_euler.z = math.radians(-13 + 26 * t * t * (3 - 2 * t))
        pivot.keyframe_insert("rotation_euler", index=2, frame=f)

    scene.render.engine = "BLENDER_EEVEE"
    scene.eevee.taa_render_samples = 16
    scene.view_settings.view_transform = "Standard"
    scene.render.resolution_x, scene.render.resolution_y, scene.render.fps = 1920, 1080, motion["fps"]
    scene.render.image_settings.file_format = "JPEG"
    scene.render.image_settings.quality = 97
    scene.frame_start = args[0] if args else 0
    scene.frame_end = args[1] if len(args) > 1 else last
    scene.frame_step = args[2] if len(args) > 2 else 1
    scene.render.filepath = os.path.join(OUT, "intro", "####")
    bpy.ops.render.render(animation=True)


os.makedirs(os.path.join(OUT, "intro"), exist_ok=True)
log = os.path.join(OUT, "intro", "log.txt")
try:
    main()
    result = "done"
except Exception:
    result = traceback.format_exc()
with open(log, "w") as f:
    f.write(result)
