"""Prepare an editable Blender scene from the exported GLB.
blender -b --factory-startup --python-exit-code 1 -P blender.py -- in.glb out.blend [preview.png]
"""
import math
from pathlib import Path
import sys

import bpy
from mathutils import Vector

if not bpy.app.background:
    raise RuntimeError("Run in a separate background process")
source, output, *preview = (Path(p).resolve() for p in sys.argv[sys.argv.index("--") + 1:])
if source.suffix != ".glb" or output.suffix != ".blend":
    raise ValueError("Expected a source GLB and a destination blend file")
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(source))
scene = bpy.context.scene
scene.name = "中央藝文公園（華山大草原遊戲場）"
scene.unit_settings.system = "METRIC"
scene.unit_settings.scale_length = 1
meshes = [obj for obj in scene.objects if obj.type == "MESH"]
if not meshes:
    raise RuntimeError("No meshes were imported")
triangles = 0
for obj in meshes:
    mesh = obj.data
    if mesh.validate(verbose=False):
        raise RuntimeError("Invalid mesh: " + obj.name)
    if not mesh.materials:
        raise RuntimeError("Missing material on " + obj.name)
    mesh.calc_loop_triangles()
    triangles += len(mesh.loop_triangles)
    if not all(math.isfinite(x) for p in obj.bound_box for x in p):
        raise RuntimeError("Invalid bounds on " + obj.name)

for image in bpy.data.images:
    if image.source == "FILE" and not image.packed_file:
        image.pack()
    if image.source == "FILE" and not image.packed_file:
        raise RuntimeError("Missing image " + image.name)
print("GEOMETRY", len(meshes), "meshes", triangles, "triangles",
      len(bpy.data.materials), "materials", len(bpy.data.images), "images", flush=True)

groups = [
    ("01 雙塔、網橋與滑梯", ("Chimney", "Tube slide", "Climbing cage", "Suspended", "Cage supports", "Terrazzo", "Stone steps")),
    ("02 雙道滑索", ("Zipline", "Tape")),
    ("03 沙坑、遮陽帆與沖洗區", ("Boardwalk", "Sand", "Shade sails", "Mosaic wash")),
    ("04 鞦韆", ("Swing",)),
    ("05 拱洞與鐵軌鋪面", ("Railway", "Tunnel", "Rail pattern")),
    ("06 地坪與園區設施", ("Ground", "Raised path", "Tables", "Interpretive", "Garden", "Boulders")),
    ("07 植栽", ("Clipped", "Playground trees", "Tree belt")),
    ("08 周邊示意", ("City", "Distant", "Path end")),
    ("09 攝影機與日光", ()),
]
collections = []
for name, prefixes in groups:
    group = bpy.data.collections.new(name)
    scene.collection.children.link(group)
    collections.append(group)
    for obj in meshes:
        if obj.name.startswith(prefixes):
            for old in list(obj.users_collection):
                old.objects.unlink(obj)
            group.objects.link(obj)
for obj in meshes:
    if not any(c in collections for c in obj.users_collection):
        raise RuntimeError("Ungrouped object: " + obj.name)
for group in list(bpy.data.collections):
    if not group.objects and not group.children and group not in collections:
        bpy.data.collections.remove(group)

def camera(name, position, target, fov):
    data = bpy.data.cameras.new(name)
    obj = bpy.data.objects.new(name, data)
    collections[-1].objects.link(obj)
    obj.location = position
    obj.rotation_euler = (Vector(target) - Vector(position)).to_track_quat("-Z", "Y").to_euler()
    data.sensor_fit = "HORIZONTAL"
    data.lens = data.sensor_width * 9 / (32 * math.tan(math.radians(fov) * .5))
    data.clip_start, data.clip_end = .045, 270
    return obj

scene.camera = camera("01 雙塔", [6.8, -9.94, 3.33], [4.22, 7.18, 2.91], 41.5)
camera("02 網橋", [-4.08, 21.08, 2.78], [4.3, 10.68, 4.29], 43)
camera("03 滑索", [-12.17, 18.29, 1.69], [-15.67, 25.03, 2.62], 54)
camera("04 沙坑", [6.74, -5.14, 1.68], [-2.6, -6.61, 1.54], 56)
camera("05 鞦韆", [7.84, -18.58, 1.6], [8.21, -23.76, 1.23], 58)
camera("06 拱洞", [10.02, -9.41, 1.51], [16.76, -8.13, 1.12], 53)
camera("07 鳥瞰", [-23.6, -28.8, 44.3], [0, 0, 1.28], 57)
light = bpy.data.lights.new("日光", "SUN")
light.energy = 1.31
light.angle = math.radians(12.7)
light.color = (1, .926, .852)
sun = bpy.data.objects.new("日光", light)
collections[-1].objects.link(sun)
sun.location = (17, -24, 43)
sun.rotation_euler = (-sun.location).to_track_quat("-Z", "Y").to_euler()

world = bpy.data.worlds.new("陰天")
if world.node_tree is None:
    world.use_nodes = True
scene.world = world
nodes, links = world.node_tree.nodes, world.node_tree.links
bg = next(n for n in nodes if n.type == "BACKGROUND")
# Use the same procedural cloud layer as the browser. Keep the soft sky
# bright for indirect light without blowing out the visible horizon.
image = bpy.data.images.load(str(Path(__file__).resolve().parents[1] / "assets" / "daylight.webp"))
image.pack()
image.filepath_raw = "//daylight.webp"
image.packed_files[0].filepath = image.filepath
sky = nodes.new("ShaderNodeTexEnvironment")
sky.location = (-520, 250)
sky.image = image
links.new(sky.outputs["Color"], bg.inputs["Color"])
rays = nodes.new("ShaderNodeLightPath")
rays.location = (-750, -140)
gain = nodes.new("ShaderNodeMath")
gain.location = (-435, -110)
gain.operation = "MULTIPLY_ADD"
gain.inputs[1].default_value = -.69
gain.inputs[2].default_value = 1.58
links.new(rays.outputs["Is Camera Ray"], gain.inputs[0])
links.new(gain.outputs[0], bg.inputs["Strength"])

# A small amount of distance haze separates the towers from the tree
# belt. This is a removable compositor effect, not baked into the model.
if hasattr(scene, "compositor_effects"):
    scene.view_layers[0].use_pass_mist = True
    mist = world.mist_settings
    mist.start, mist.depth, mist.falloff = 5, 80, "QUADRATIC"
    tree = bpy.data.node_groups.new("遠景薄霧", "CompositorNodeTree")
    tree.interface.new_socket(name="Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    scene.compositor_effects.new("遠景薄霧").node_group = tree
    layers = tree.nodes.new("CompositorNodeRLayers")
    layers.scene = scene
    strength = tree.nodes.new("ShaderNodeMath")
    strength.operation = "MULTIPLY"
    strength.inputs[1].default_value = .23
    tint = tree.nodes.new("ShaderNodeMix")
    tint.data_type = "RGBA"
    colors = [s for s in tint.inputs if s.type == "RGBA"]
    colors[1].default_value = (.635, .7, .773, 1)
    out = tree.nodes.new("NodeGroupOutput")
    layers.location, strength.location = (-715, 0), (-420, 120)
    tint.location, out.location = (-200, 35), (55, 35)
    tree.links.new(layers.outputs["Mist"], strength.inputs[0])
    tree.links.new(strength.outputs[0], tint.inputs[0])
    tree.links.new(layers.outputs["Image"], colors[0])
    tree.links.new(next(o for o in tint.outputs if o.type == "RGBA"), out.inputs["Image"])

scene.render.engine = "CYCLES"
scene.cycles.samples = 40
scene.cycles.max_bounces = 5
scene.cycles.transparent_max_bounces = 20
scene.cycles.use_denoising = True
scene.render.resolution_x, scene.render.resolution_y = 1920, 1080
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.filepath = "//render.png"
scene.render.use_stamp_filename = False
scene.view_settings.view_transform = "Standard"
scene.view_settings.exposure = 0
scene.view_settings.gamma = 1.095
bpy.ops.object.select_all(action="DESELECT")

info = bpy.data.texts.new("模型說明")
info.write("""中央藝文公園（華山大草原遊戲場）

以影片視角和市府資料建立的遊戲場示意模型。場內採公尺單位，未經現場測量。
隧道後段、遮蔽區、樹木和周邊建物為近似。滑索黃帶反映拍攝時所見，
不能據此判斷開放狀況。場內沒有私人影像、人物、音訊或告示原稿。

大綱檢視依區域分組。攝影機與日光放在第九個集合。
按數字鍵盤 0 查看主攝影機，F12 渲染。編輯時可隱藏周邊示意或植栽集合。
色彩與材質使用內嵌貼圖和頂點色。所有網格都可編輯。
環境光使用打包的程序雲層貼圖。可在合成器關閉「遠景薄霧」。

放電去哪裡 / ammosu  ·  CC BY 4.0
https://github.com/ammosu/fangdian-taiwan
""")
for screen in bpy.data.screens:
    # The default Shading workspace stores the OS Documents directory,
    # even for a self-contained scene. Keep its file browser relative.
    for area in screen.areas:
        for space in area.spaces:
            if space.type == "FILE_BROWSER" and space.params:
                # A shorter assignment alone leaves the old tail in the
                # serialized fixed-length field.
                space.params.directory = b"/" * len(space.params.directory)
                space.params.directory = b"//"
    if not screen.name.startswith("Layout"):
        continue
    for area in screen.areas:
        if area.type == "VIEW_3D":
            space = area.spaces.active
            space.clip_start, space.clip_end = .05, 305
            space.region_3d.view_perspective = "CAMERA"
            space.region_3d.view_camera_zoom = 0
            space.shading.type = "MATERIAL"
            space.overlay.show_overlays = False

bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(output), compress=True)
if preview:
    scene.cycles.samples = 6
    scene.render.resolution_percentage = 50
    scene.render.filepath = str(preview[0])
    bpy.ops.render.render(write_still=True)
