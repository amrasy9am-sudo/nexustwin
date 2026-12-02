"""NexusTwin test rig — procedural Blender model.
Usage: python3 rig.py <mode> <out>
mode: hero | twin_normal | twin_alert | floor | glb
"""
import bpy, bmesh, math, sys
from mathutils import Vector

mode = sys.argv[1] if len(sys.argv) > 1 else "hero"
out = sys.argv[2] if len(sys.argv) > 2 else "/tmp/out.png"

bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene

# ---------------- materials ----------------
def mat(name, color, metal=0.0, rough=0.5, emit=None, emit_str=0.0, transmit=0.0, alpha=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    if transmit:
        b.inputs["Transmission Weight"].default_value = transmit
        b.inputs["IOR"].default_value = 1.49
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1)
        b.inputs["Emission Strength"].default_value = emit_str
    if alpha < 1:
        b.inputs["Alpha"].default_value = alpha
    return m

alert = mode == "twin_alert"
M = {
    "base": mat("base_anodised", (0.035, 0.04, 0.05), 0.85, 0.38),
    "steel": mat("brushed_steel", (0.62, 0.64, 0.67), 1.0, 0.28),
    "alu": mat("aluminium", (0.80, 0.81, 0.83), 1.0, 0.22),
    "cast": mat("cast_housing", (0.10, 0.11, 0.13), 0.6, 0.45),
    "hot": mat("cast_hot", (0.55, 0.01, 0.005), 0.2, 0.4, emit=(1.0, 0.02, 0.0), emit_str=1.6) if alert else None,
    "rubber": mat("rubber", (0.015, 0.015, 0.017), 0.0, 0.85),
    "pcb": mat("pcb", (0.02, 0.10, 0.14), 0.0, 0.45),
    "chip": mat("chip", (0.02, 0.02, 0.025), 0.0, 0.3),
    "encl": mat("enclosure", (0.06, 0.065, 0.075), 0.1, 0.5),
    "led": mat("led_cyan", (0.1, 0.9, 1.0), 0.0, 0.3, emit=(0.1, 0.85, 1.0), emit_str=12),
    "led_red": mat("led_red", (1, 0.1, 0.05), 0.0, 0.3, emit=(1, 0.1, 0.05), emit_str=14),
    "red": mat("estop_red", (0.75, 0.03, 0.03), 0.0, 0.35),
    "yellow": mat("estop_yellow", (0.95, 0.75, 0.05), 0.0, 0.4),
    "guard": mat("acrylic_guard", (0.75, 0.9, 1.0), 0.0, 0.05, alpha=0.12),
    "copper": mat("copper", (0.85, 0.45, 0.25), 1.0, 0.3),
    "flywheel": mat("flywheel", (0.80, 0.81, 0.83), 1.0, 0.22),
    "brass": mat("brass_bolt", (0.85, 0.7, 0.3), 1.0, 0.25),
    "white": mat("label_white", (0.85, 0.87, 0.9), 0.0, 0.6),
}

root = bpy.data.objects.new("NexusTwin_Rig", None)
scn.collection.objects.link(root)

def finish(o, name, m, parent=root, smooth=True):
    o.name = name
    if o.data is not None: o.data.name = name
    o.data.materials.clear()
    o.data.materials.append(m)
    if smooth:
        for p in o.data.polygons:
            p.use_smooth = True
        mod = o.modifiers.new("ws", "WEIGHTED_NORMAL") if False else None
    o.parent = parent
    return o

def box(name, size, loc, m, bevel=0.0015):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.active_object
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if bevel:
        b = o.modifiers.new("bevel", "BEVEL"); b.width = bevel; b.segments = 3
    return finish(o, name, m, smooth=False)

def cyl(name, r, depth, loc, m, axis="Z", verts=64, bevel=0.0):
    rot = {"X": (0, math.pi / 2, 0), "Y": (math.pi / 2, 0, 0), "Z": (0, 0, 0)}[axis]
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=depth, location=loc, rotation=rot, vertices=verts)
    o = bpy.context.active_object
    if bevel:
        b = o.modifiers.new("bevel", "BEVEL"); b.width = bevel; b.segments = 3; b.limit_method = "ANGLE"
    o = finish(o, name, m)
    bpy.ops.object.shade_auto_smooth() if hasattr(bpy.ops.object, "shade_auto_smooth") else None
    return o

# ---------------- geometry (metres) ----------------
H = 0.012  # base thickness
box("base_plate", (0.42, 0.26, H), (0, 0, H / 2 + 0.012), M["base"], bevel=0.003)
for i, (x, y) in enumerate([(-0.19, -0.11), (0.19, -0.11), (-0.19, 0.11), (0.19, 0.11)]):
    cyl(f"rubber_foot_{i+1}", 0.012, 0.012, (x, y, 0.006), M["rubber"], verts=32)
top = H + 0.012

# rail slots (decor)


# motor + mount
MZ = top + 0.045  # shaft centre height
box("motor_mount", (0.07, 0.075, 0.006), (-0.10, 0, top + 0.003), M["steel"])
box("motor_mount_upright", (0.006, 0.075, 0.075), (-0.062, 0, top + 0.0375), M["steel"])
cyl("motor_body", 0.0225, 0.066, (-0.10, 0, MZ), M["steel"], axis="X", bevel=0.002)
for k in range(3):  # band rings
    cyl(f"motor_band_{k}", 0.0231, 0.003, (-0.122 + k * 0.022, 0, MZ), M["base"], axis="X")
cyl("motor_endcap_rear", 0.02, 0.008, (-0.137, 0, MZ), M["base"], axis="X")
cyl("motor_terminal_a", 0.0025, 0.006, (-0.143, 0.008, MZ + 0.006), M["copper"], axis="X", verts=16)
cyl("motor_terminal_b", 0.0025, 0.006, (-0.143, -0.008, MZ + 0.006), M["copper"], axis="X", verts=16)
for k, (dy, dz) in enumerate([(0.014, 0.014), (-0.014, -0.014), (0.014, -0.014), (-0.014, 0.014)]):
    cyl(f"mount_screw_{k+1}", 0.0022, 0.004, (-0.058, dy, MZ + dz), M["brass"], axis="X", verts=16)

# shaft + coupling
cyl("shaft", 0.004, 0.19, (0.01, 0, MZ), M["alu"], axis="X", verts=32)
cyl("coupling", 0.009, 0.024, (-0.045, 0, MZ), M["alu"], axis="X", bevel=0.001)
for k in range(2):
    cyl(f"coupling_screw_{k+1}", 0.0018, 0.004, (-0.052 + k * 0.014, 0, MZ + 0.009), M["chip"], axis="Z", verts=12)

# pillow-block bearing
def pillow(name, x):
    C = M["hot"] if (alert and name.endswith("_a")) else M["cast"]
    box(name + "_base", (0.018, 0.07, 0.012), (x, 0, top + 0.006), C)
    box(name + "_pedestal", (0.018, 0.036, 0.03), (x, 0, top + 0.024), C)
    cyl(name + "_housing", 0.016, 0.02, (x, 0, MZ), C, axis="X", bevel=0.0015)
    cyl(name + "_race", 0.0075, 0.021, (x, 0, MZ), M["steel"], axis="X")
    for s in (-1, 1):
        cyl(name + f"_bolt_{'l' if s < 0 else 'r'}", 0.003, 0.006, (x, s * 0.027, top + 0.014), M["steel"], verts=6)
pillow("bearing_block_a", 0.0)
pillow("bearing_block_b", 0.07)

# flywheel with holes (boolean)
FX = 0.118
bpy.ops.mesh.primitive_cylinder_add(radius=0.055, depth=0.009, location=(FX, 0, MZ), rotation=(0, math.pi / 2, 0), vertices=128)
fw = bpy.context.active_object
cutters = []
for k in range(8):
    a = k * math.pi / 4
    bpy.ops.mesh.primitive_cylinder_add(radius=0.0035, depth=0.03, location=(FX, 0.04 * math.cos(a), MZ + 0.04 * math.sin(a)), rotation=(0, math.pi / 2, 0), vertices=24)
    cutters.append(bpy.context.active_object)
for k in range(4):
    a = k * math.pi / 2 + math.pi / 4
    bpy.ops.mesh.primitive_cylinder_add(radius=0.011, depth=0.03, location=(FX, 0.022 * math.cos(a), MZ + 0.022 * math.sin(a)), rotation=(0, math.pi / 2, 0), vertices=48)
    cutters.append(bpy.context.active_object)
for c in cutters:
    mod = fw.modifiers.new("hole", "BOOLEAN"); mod.object = c; mod.operation = "DIFFERENCE"
bpy.context.view_layer.objects.active = fw
for mname in [m.name for m in fw.modifiers]:
    bpy.ops.object.modifier_apply(modifier=mname)
for c in cutters:
    bpy.data.objects.remove(c, do_unlink=True)
bv = fw.modifiers.new("bevel", "BEVEL"); bv.width = 0.0008; bv.segments = 2; bv.limit_method = "ANGLE"
finish(fw, "flywheel", M["flywheel"])
cyl("flywheel_hub", 0.012, 0.018, (FX, 0, MZ), M["steel"], axis="X", bevel=0.001)
cyl("imbalance_mass", 0.0032, 0.016, (FX, 0.0, MZ + 0.04), M["brass"], axis="X", verts=6)
cyl("rpm_magnet", 0.003, 0.002, (FX + 0.0055, 0, MZ - 0.046), M["chip"], axis="X", verts=16)

# RPM sensor bracket (hall / IR)
box("sensor_rpm_bracket", (0.004, 0.02, 0.012), (FX + 0.016, 0, top + 0.006), M["steel"])
box("sensor_rpm", (0.006, 0.014, 0.008), (FX + 0.012, 0, top + 0.016), M["pcb"])

# accelerometer on bearing A housing top
box("sensor_accel", (0.018, 0.022, 0.003), (0.0, 0, MZ + 0.0175), M["pcb"])
box("sensor_accel_chip", (0.005, 0.005, 0.0012), (0.0, 0, MZ + 0.0195), M["chip"], bevel=0)
# temperature probe on motor body
cyl("sensor_temp_probe", 0.003, 0.03, (-0.10, 0.0, MZ + 0.024), M["steel"], axis="X", verts=16)

# ESP32 sensor node enclosure
NX, NY = 0.01, -0.085
box("esp32_node_enclosure", (0.09, 0.055, 0.03), (NX, NY, top + 0.015), M["encl"], bevel=0.003)
box("esp32_node_lid_inset", (0.07, 0.035, 0.002), (NX, NY, top + 0.0305), M["base"], bevel=0.0008)
box("esp32_node_led_strip", (0.05, 0.002, 0.003), (NX, NY - 0.0278, top + 0.022), M["led"], bevel=0)
cyl("esp32_status_led", 0.002, 0.002, (NX + 0.03, NY + 0.0, top + 0.0315), M["led_red"] if alert else M["led"], verts=16)
box("ina219_module", (0.026, 0.02, 0.003), (-0.08, -0.085, top + 0.0015), M["pcb"])
box("ina219_chip", (0.006, 0.004, 0.0012), (-0.08, -0.085, top + 0.0035), M["chip"], bevel=0)
box("power_terminal", (0.02, 0.03, 0.014), (-0.17, -0.085, top + 0.007), M["chip"])
box("label_plate", (0.06, 0.018, 0.001), (0.15, -0.105, top + 0.0005), M["white"], bevel=0)

# E-stop
cyl("estop_base", 0.016, 0.016, (-0.17, 0.085, top + 0.008), M["yellow"], bevel=0.002)
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.014, location=(-0.17, 0.085, top + 0.018), segments=48, ring_count=24)
o = bpy.context.active_object; o.scale = (1, 1, 0.55); bpy.ops.object.transform_apply(scale=True)
finish(o, "estop_button", M["red"])

# guard (acrylic) over flywheel
for k, dx in enumerate((-0.016, 0.016)):
    box(f"guard_panel_{k+1}", (0.002, 0.135, 0.125), (FX + dx, 0, top + 0.0625), M["guard"], bevel=0.0006)
box("guard_top", (0.034, 0.135, 0.002), (FX, 0, top + 0.126), M["guard"], bevel=0.0006)
for k, (dy, dz) in enumerate([(-0.0665, 0.125), (0.0665, 0.125), (-0.0665, 0.003), (0.0665, 0.003)]):
    box(f"guard_rod_{k+1}", (0.034, 0.003, 0.003), (FX, dy, top + dz), M["base"], bevel=0.0005)

# cables (bezier)
def cable(name, pts, r=0.0018, m=None):
    cu = bpy.data.curves.new(name, "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = r; cu.bevel_resolution = 4
    sp = cu.splines.new("BEZIER"); sp.bezier_points.add(len(pts) - 1)
    for bp, p in zip(sp.bezier_points, pts):
        bp.co = p; bp.handle_left_type = bp.handle_right_type = "AUTO"
    o = bpy.data.objects.new(name, cu); scn.collection.objects.link(o)
    o.data.materials.append(m or M["rubber"]); o.parent = root
    return o
cable("cable_accel", [(NX - 0.02, NY + 0.025, top + 0.02), (NX - 0.02, -0.03, top + 0.01), (0.0, -0.02, MZ + 0.01), (0.0, -0.008, MZ + 0.0175)])
cable("cable_temp", [(NX - 0.04, NY + 0.025, top + 0.02), (-0.06, -0.05, top + 0.02), (-0.09, -0.025, MZ + 0.02), (-0.095, -0.004, MZ + 0.024)])
cable("cable_rpm", [(NX + 0.045, NY + 0.01, top + 0.012), (0.09, -0.06, top + 0.004), (FX + 0.012, -0.02, top + 0.006), (FX + 0.012, -0.007, top + 0.016)])
cable("cable_power_pos", [(-0.17, -0.07, top + 0.012), (-0.16, -0.03, top + 0.01), (-0.15, 0.0, MZ), (-0.143, 0.008, MZ + 0.006)], r=0.002, m=M["red"])
cable("cable_power_neg", [(-0.165, -0.07, top + 0.012), (-0.155, -0.035, top + 0.008), (-0.148, -0.01, MZ), (-0.143, -0.008, MZ + 0.006)], r=0.002)

# ---------------- export glb ----------------
if mode == "glb":
    for o in bpy.data.objects:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", use_selection=False, export_apply=True)
    sys.exit(0)

# ---------------- floor mode: duplicate rigs on pedestals ----------------
if mode == "floor":
    rig_objs = [o for o in bpy.data.objects if o.parent == root]
    ped = mat("pedestal", (0.05, 0.055, 0.065), 0.3, 0.5)
    states = ["ok"] * 6
    glowc = {"ok": (0.1, 0.85, 1.0), "warn": (1.0, 0.65, 0.05), "alert": (1.0, 0.1, 0.05)}
    positions = [(-0.9 + c * 0.9, -0.55 + r * 1.1) for r in range(2) for c in range(3)]
    for i, ((px, py), st) in enumerate(zip(positions, states)):
        if i == 0:
            target = root
        else:
            target = bpy.data.objects.new(f"rig_{i}", None); scn.collection.objects.link(target)
            for o in rig_objs:
                d = o.copy(); d.data = o.data.copy() if o.type != "EMPTY" else None
                scn.collection.objects.link(d); d.parent = target
        target.location = (px, py, 0.12)
        target.scale = (1.4, 1.4, 1.4)
        bpy.ops.mesh.primitive_cube_add(size=1, location=(px, py, 0.06))
        p = bpy.context.active_object; p.scale = (0.66, 0.44, 0.12)
        p.data.materials.append(ped)
        bpy.ops.mesh.primitive_cube_add(size=1, location=(px, py, 0.001))
        g = bpy.context.active_object; g.scale = (0.74, 0.52, 0.002)
        gm = mat(f"glow_{i}", glowc[st], 0, 0.5, emit=glowc[st], emit_str=4 if st != "ok" else 1.6)
        g.data.materials.append(gm)
    # floor + grid
    bpy.ops.mesh.primitive_plane_add(size=8, location=(0, 0, -0.001))
    fl = bpy.context.active_object; fl.data.materials.append(mat("floor", (0.012, 0.014, 0.02), 0.2, 0.35))
    gridm = mat("grid", (0.1, 0.5, 0.7), 0, 0.5, emit=(0.08, 0.45, 0.65), emit_str=0.5)
    for k in range(-16, 17):
        for axis in ("x", "y"):
            bpy.ops.mesh.primitive_cube_add(size=1, location=(k * 0.25, 0, 0) if axis == "x" else (0, k * 0.25, 0))
            l = bpy.context.active_object
            l.scale = (0.003, 8, 0.0005) if axis == "x" else (8, 0.003, 0.0005)
            l.data.materials.append(gridm)

# ---------------- world / lights / camera ----------------
world = bpy.data.worlds.new("w"); scn.world = world; world.use_nodes = True
bg = world.node_tree.nodes["Background"]
bg.inputs["Color"].default_value = (0.006, 0.008, 0.012, 1); bg.inputs["Strength"].default_value = 1.0

def area(name, loc, target, energy, size, color=(1, 1, 1)):
    l = bpy.data.lights.new(name, "AREA"); l.energy = energy; l.size = size; l.color = color
    o = bpy.data.objects.new(name, l); scn.collection.objects.link(o); o.location = loc
    d = Vector(target) - Vector(loc); o.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    return o

S = 6 if mode == "floor" else 1
area("key", (0.5 * S, -0.6 * S, 0.7 * S), (0, 0, 0.05), 60 * (1 if S == 1 else S * 2.2), 0.5 * S)
area("fill", (-0.7 * S, -0.3 * S, 0.4 * S), (0, 0, 0.05), 18 * (1 if S == 1 else S * 2.2), 0.8 * S, (0.7, 0.85, 1.0))
area("rim", (-0.2 * S, 0.7 * S, 0.5 * S), (0, 0, 0.05), 45 * (1 if S == 1 else S * 2.2), 0.4 * S, (0.4, 0.8, 1.0))
area("top", (0, 0, 0.9 * S), (0, 0, 0), 15 * (1 if S == 1 else S * 2.2), 1.0 * S)

if mode not in ("floor",):
    # backdrop / ground
    bpy.ops.mesh.primitive_plane_add(size=6, location=(0, 0, 0))
    gp = bpy.context.active_object
    gp.data.materials.append(mat("ground", (0.01, 0.012, 0.016), 0.3, 0.32))

cam_d = bpy.data.cameras.new("cam"); cam = bpy.data.objects.new("cam", cam_d); scn.collection.objects.link(cam)
scn.camera = cam
if mode == "floor":
    cam.location = (2.6, -2.9, 2.3); tgt = (0, 0.0, 0.1); cam_d.lens = 38
elif mode.startswith("twin"):
    cam.location = (0.42, -0.50, 0.34); tgt = (-0.005, 0, 0.045); cam_d.lens = 52
else:
    cam.location = (0.44, -0.46, 0.27); tgt = (-0.01, 0, 0.05); cam_d.lens = 50
cam.rotation_euler = (Vector(tgt) - cam.location).to_track_quat("-Z", "Y").to_euler()
cam_d.dof.use_dof = mode == "hero"
cam_d.dof.focus_distance = (Vector(tgt) - cam.location).length; cam_d.dof.aperture_fstop = 5.6

# ---------------- render ----------------
scn.render.engine = "CYCLES"
scn.cycles.device = "CPU"
scn.cycles.samples = 96 if mode != "floor" else 64
scn.cycles.use_denoising = True
try:
    scn.cycles.denoiser = "OPENIMAGEDENOISE"
except Exception:
    pass
scn.render.resolution_x, scn.render.resolution_y = (1800, 1100)
scn.render.film_transparent = mode.startswith("twin") or mode == "floor"
if scn.render.film_transparent:
    for o in bpy.data.objects:
        if o.name.startswith("Plane") and mode.startswith("twin"):
            o.hide_render = True
scn.view_settings.view_transform = "AgX"
scn.view_settings.look = "AgX - Punchy" if "AgX - Punchy" in [l for l in ["AgX - Punchy"]] else "None"
scn.render.image_settings.file_format = "PNG"
scn.render.image_settings.color_mode = "RGBA"
pct = int(sys.argv[3]) if len(sys.argv) > 3 else 100
scn.render.resolution_percentage = pct
if pct < 100: scn.cycles.samples = 16
scn.render.filepath = out
bpy.ops.render.render(write_still=True)
print("DONE", out)
