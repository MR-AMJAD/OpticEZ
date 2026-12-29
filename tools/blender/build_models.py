"""OpticEZ bench parts, modelled in Blender and exported as one glTF binary.

Run with Blender 4.2 or newer:
    blender -b -P tools/blender/build_models.py
or with the bpy module (pip install bpy):
    python tools/blender/build_models.py

Writes src/models/opticez.glb, which tools/build.py embeds in the page. Each part is a top-level
node named as the 3D view asks for it (laserHead, postHolder, mountFront, ...), its meshes named by
material (black, steel, brass, grey, glass, mirror, laserBody, hole, label), so the page can give
them its own materials. Coordinates are the 3D view's own: metres, y up, and each part's origin
and axes are where the code places and turns it (so the export keeps them, export_yup=False).
"""
import math
from pathlib import Path

import bpy
import bmesh

OUT = Path(__file__).resolve().parents[2] / "src" / "models" / "opticez.glb"

# The kinematic mount's plates, as in src/ui/view3d.js.
PL, T, GAP = 0.038, 0.009, 0.003
BACK = -(T + GAP + T) + 0.003


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    return m


def mesh_object(name, bm, mat):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    me.materials.append(material(mat))
    ob["mat"] = mat
    return ob


def axis_rot(axis):
    """bmesh primitives stand along z; turn them to x, y or z (the 3D view's axes)."""
    from mathutils import Matrix
    return {"x": Matrix.Rotation(math.pi / 2, 4, "Y"), "y": Matrix.Rotation(-math.pi / 2, 4, "X"), "z": Matrix.Identity(4)}[axis]


def cyl(name, r, depth, at, mat, axis="z", segs=40, r2=None):
    from mathutils import Matrix, Vector
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segs, radius1=r, radius2=r if r2 is None else r2, depth=depth,
                          matrix=Matrix.Translation(Vector(at)) @ axis_rot(axis))
    return mesh_object(name, bm, mat)


def box(name, size, at, mat):
    from mathutils import Matrix, Vector
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Translation(Vector(at)) @ Matrix.Diagonal((*size, 1)))
    return mesh_object(name, bm, mat)


def bevel(ob, w, segs=2):
    m = ob.modifiers.new("bevel", "BEVEL")
    m.width, m.segments, m.limit_method = w, segs, "ANGLE"
    return ob


def cut(ob, tool):
    m = ob.modifiers.new("cut", "BOOLEAN")
    m.operation, m.object, m.solver = "DIFFERENCE", tool, "EXACT"
    tool.hide_render = tool.hide_viewport = True
    return ob


def finish(part, obs):
    """Apply the modifiers, join the meshes of each material and hang them under an empty."""
    root = bpy.data.objects.new(part, None)
    bpy.context.scene.collection.objects.link(root)
    by = {}
    for ob in obs:
        bpy.context.view_layer.objects.active = ob
        for m in list(ob.modifiers):
            bpy.ops.object.modifier_apply(modifier=m.name)
        by.setdefault(ob["mat"], []).append(ob)
    for mat, group in by.items():
        bpy.ops.object.select_all(action="DESELECT")
        for ob in group:
            ob.select_set(True)
        bpy.context.view_layer.objects.active = group[0]
        if len(group) > 1:
            bpy.ops.object.join()
        ob = bpy.context.view_layer.objects.active
        ob.name = ob.data.name = f"{part}_{mat}"
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35))
        ob.parent = root
    return root


def tools_gone():
    for ob in list(bpy.data.objects):
        if ob.hide_render and ob.type == "MESH":
            bpy.data.objects.remove(ob)


# ---------- Parts ----------
def post_holder():
    """Post holder on a base plate with two slots, and its thumbscrew. Origin on the table, on the post axis."""
    base = bevel(box("base", (0.04, 0.006, 0.07), (0, 0.003, 0), "black"), 0.0012)
    for z in (-0.024, 0.024):
        slot = box("slot", (0.0068, 0.02, 0.016), (0, 0.003, z), "black")
        bevel(slot, 0.0033, 6)
        cut(base, slot)
    holder = bevel(cyl("holder", 0.0127, 0.045, (0, 0.0225, 0), "black", "y", 48), 0.0008)
    bore = cyl("bore", 0.0066, 0.03, (0, 0.045, 0), "black", "y", 32)
    cut(holder, bore)
    screw = cyl("screw", 0.0018, 0.012, (0.016, 0.036, 0), "steel", "x", 20)
    head = bevel(cyl("head", 0.0042, 0.006, (0.0225, 0.036, 0), "black", "x", 24), 0.0006)
    washers = [cyl(f"sb{k}", 0.0049, 0.0012, (0, 0.0062, z), "steel", "y", 24) for k, z in enumerate((-0.024, 0.024))]
    caps = [cyl(f"sc{k}", 0.0037, 0.003, (0, 0.0083, z), "steel", "y", 24) for k, z in enumerate((-0.024, 0.024))]
    return finish("postHolder", [base, holder, screw, head] + washers + caps)


def mount_front():
    """Front plate of the kinematic mount, with the mirror bore and the retaining setscrew."""
    z = -T / 2 - 0.0015
    plate = bevel(box("plate", (PL, PL, T), (0, 0, z), "black"), 0.0009)
    cut(plate, cyl("bore", 0.0128, 0.02, (0, 0, z + 0.004), "black", "z", 64))
    lip = cyl("lip", 0.0128, 0.0015, (0, 0, z - T / 2 + 0.0012), "black", "z", 64)
    cut(lip, cyl("lipcut", 0.0112, 0.004, (0, 0, z - T / 2 + 0.0012), "black", "z", 64))
    set_screw = cyl("set", 0.0012, 0.004, (0, PL / 2 - 0.0012, z), "hole", "y", 12)
    return finish("mountFront", [plate, lip, set_screw])


def mount_back():
    """Back plate: a centre hole for a rear view of the mirror, chamfered edges, two tapped holes for the post."""
    plate = bevel(box("plate", (PL, PL, T), (0, 0, BACK), "black"), 0.0009)
    cut(plate, cyl("bore", 0.0085, 0.02, (0, 0, BACK), "black", "z", 48))
    tap = cyl("tap", 0.0017, 0.004, (0, -PL / 2 + 0.0015, BACK), "hole", "y", 16)
    return finish("mountBack", [plate, tap])


def laser_head():
    """A helium-neon laser head, the beam leaving at the origin along +x. 0.32 m long, 38 mm across."""
    tube = bevel(cyl("tube", 0.019, 0.3, (-0.17, 0, 0), "laserBody", "x", 64), 0.0025, 3)
    rings = [cyl(f"ring{k}", 0.0193, 0.004, (x, 0, 0), "grey", "x", 64) for k, x in enumerate((-0.04, -0.3))]
    label = cyl("label", 0.0192, 0.07, (-0.12, 0, 0), "label", "x", 64)
    cap = bevel(cyl("cap", 0.0175, 0.012, (-0.326, 0, 0), "black", "x", 48), 0.002)
    nose = bevel(cyl("nose", 0.012, 0.016, (-0.012, 0, 0), "steel", "x", 48, r2=0.009), 0.0006)
    cut(nose, cyl("ap", 0.0016, 0.03, (0, 0, 0), "steel", "x", 24))
    ap = cyl("aperture", 0.0016, 0.001, (-0.0045, 0, 0), "hole", "x", 24)
    # Power cable leaving the back end and dropping to the table.
    from mathutils import Vector
    curve = bpy.data.curves.new("cable", "CURVE")
    curve.dimensions, curve.bevel_depth, curve.bevel_resolution = "3D", 0.0028, 3
    sp = curve.splines.new("BEZIER")
    pts = [(-0.332, 0, 0), (-0.36, -0.02, 0.01), (-0.38, -0.095, 0.03)]
    sp.bezier_points.add(len(pts) - 1)
    for p, c in zip(sp.bezier_points, pts):
        p.co = Vector(c)
        p.handle_left_type = p.handle_right_type = "AUTO"
    cob = bpy.data.objects.new("cable", curve)
    bpy.context.scene.collection.objects.link(cob)
    bpy.context.view_layer.objects.active = cob
    cob.select_set(True)
    bpy.ops.object.convert(target="MESH")
    cob = bpy.context.view_layer.objects.active
    cob.data.materials.append(material("black"))
    cob["mat"] = "black"
    return finish("laserHead", [tube, label, cap, nose, ap, cob] + rings)


def iris_body():
    """Iris housing ring (outside 20 mm radius, local +z along the beam) with its lever and knob."""
    ring = bevel(cyl("ring", 0.02, 0.006, (0, 0, 0), "black", "z", 64), 0.0007)
    cut(ring, cyl("open", 0.0085, 0.02, (0, 0, 0), "black", "z", 48))
    face = cyl("face", 0.0195, 0.0004, (0, 0, 0.0031), "grey", "z", 64)
    cut(face, cyl("open2", 0.0108, 0.02, (0, 0, 0), "grey", "z", 48))
    a = math.pi / 4
    arm = box("arm", (0.0016, 0.012, 0.0016), (0.0195 * math.cos(a), 0.0195 * math.sin(a), 0.002), "brass")
    arm.rotation_euler = (0, 0, -a)
    ball = cyl("ball", 0.0019, 0.0032, (0.0236 * math.cos(a), 0.0236 * math.sin(a), 0.002), "black", "z", 20)
    return finish("irisBody", [ring, face, arm, ball])


def meter_head():
    """Photodiode power meter head: local +z towards the beam, the sensor at the front."""
    body = bevel(cyl("body", 0.02, 0.016, (0, 0, 0.004), "black", "z", 64), 0.0012)
    bezel = cyl("bezel", 0.0115, 0.0012, (0, 0, 0.0123), "grey", "z", 48)
    sensor = cyl("sensor", 0.005, 0.0006, (0, 0, 0.0131), "hole", "z", 32)
    ring = cyl("ring", 0.0202, 0.003, (0, 0, -0.001), "grey", "z", 64)
    plug = bevel(cyl("plug", 0.0045, 0.012, (0, 0.022, 0.0), "steel", "y", 24), 0.0005)
    return finish("meterHead", [body, bezel, sensor, ring, plug])


def camera_body():
    """Machine-vision camera: the beam comes in along +x at the origin, the body behind it."""
    body = bevel(box("body", (0.04, 0.03, 0.03), (0.02, 0, 0), "black"), 0.0015)
    fins = [box(f"fin{k}", (0.03, 0.0012, 0.026), (0.022, 0.0156, -0.0115 + 0.0046 * k), "black") for k in range(6)]
    for f in fins:
        f.rotation_euler = (math.pi / 2, 0, 0)
    mount = bevel(cyl("mount", 0.0125, 0.008, (-0.004, 0, 0), "grey", "x", 48), 0.0006)
    cut(mount, cyl("open", 0.009, 0.02, (-0.004, 0, 0), "grey", "x", 48))
    sensor = box("sensor", (0.0005, 0.0075, 0.009), (-0.0005, 0, 0), "hole")
    usb = box("usb", (0.002, 0.008, 0.011), (0.0405, 0.004, 0), "steel")
    return finish("cameraBody", [body, mount, sensor, usb])


def aom_body():
    """Acousto-optic modulator housing, centred, the beam along x; RF connector on top, heat sink fins."""
    body = bevel(box("body", (0.04, 0.022, 0.018), (0, 0, 0), "grey"), 0.001)
    for x in (-0.02, 0.02):
        cut(body, cyl("win", 0.003, 0.01, (x, 0, 0), "grey", "x", 24))
    fins = [box(f"f{k}", (0.0015, 0.006, 0.016), (-0.015 + 0.006 * k, 0.014, 0), "black") for k in range(6)]
    sma = cyl("sma", 0.0026, 0.008, (0.012, 0.0148, 0.006), "brass", "y", 6)
    pin = cyl("pin", 0.0014, 0.003, (0.012, 0.0198, 0.006), "brass", "y", 20)
    crystal = box("crystal", (0.012, 0.006, 0.006), (0, 0, 0), "glass")
    return finish("aomBody", [body, sma, pin, crystal] + fins)


def cube_mount():
    """Platform and clamp under a 20 mm cube; origin at the cube's centre."""
    plat = bevel(box("plat", (0.03, 0.004, 0.03), (0, -0.012, 0), "black"), 0.0007)
    clamp = bevel(box("clamp", (0.004, 0.006, 0.022), (0.0125, -0.007, 0), "black"), 0.0005)
    screw = cyl("screw", 0.0016, 0.006, (0.0125, -0.003, 0), "steel", "y", 16)
    return finish("cubeMount", [plat, clamp, screw])


def main():
    clear()
    for fn in (post_holder, mount_front, mount_back, laser_head, iris_body, meter_head, camera_body, aom_body, cube_mount):
        fn()
    tools_gone()
    OUT.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(OUT), export_format="GLB", export_yup=False, export_apply=True,
                              export_materials="PLACEHOLDER", export_normals=True)
    print(f"wrote {OUT} ({OUT.stat().st_size / 1024:.0f} KB)")


main()
