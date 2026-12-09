#!/usr/bin/env python3
"""Read-only Blender inspection and calibrated four-view rendering for Phase 01 assets."""
import argparse
from collections import Counter
from hashlib import sha256
import json
import math
from pathlib import Path, PureWindowsPath
import shlex
import struct
import sys
from urllib.parse import unquote, urlsplit

FORMATS = {".glb", ".gltf", ".fbx", ".obj"}
PHASE0_CALIBRATION_SHA256 = "8efe16a57b12f56f375ff8cac6b1b89bf0fbe3e7531eeb265c7b302cc2a86323"
VIEWS = {"front": (0., -1., 0.), "side": (1., 0., 0.), "back": (0., 1., 0.), "three-quarter": (.698, -.716, .12)}
WARNING = "The evaluator inspects data and renders rest geometry. It does not prove license, authored view orientation, usable animation, gameplay performance, or visual acceptance."


def arguments(argv):
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--input", type=Path, required=True)
    p.add_argument("--out", type=Path, required=True, help="Fresh QA directory; outside the RIFT repo and source package")
    p.add_argument("--id", required=True, help="Candidate ID used in the report, e.g. RIFT-C01")
    p.add_argument("--role", choices=("candidate", "calibration"), required=True)
    p.add_argument("--face-yaw", type=float, default=0., help="Camera-only correction in degrees to the imported Blender front convention")
    p.add_argument("--size", type=int, default=600)
    p.add_argument("--samples", type=int, default=16)
    p.add_argument("--engine", choices=("cycles", "workbench"), default="cycles")
    p.add_argument("--inspect-only", action="store_true")
    a = p.parse_args(argv)
    if not 240 <= a.size <= 1800 or not 1 <= a.samples <= 128:
        p.error("--size must be 240–1800 and --samples 1–128")
    if not math.isfinite(a.face_yaw):
        p.error("--face-yaw must be finite")
    return a


def checksum(path):
    h = sha256()
    with open(path, "rb") as f:
        for b in iter(lambda: f.read(2**20), b""):
            h.update(b)
    return h.hexdigest()


def inside(root, p):
    return p == root or root in p.parents


def safe_ref(root, relative, base=None):
    """Resolve local asset sidecars inside one package; do not fetch external URI paths."""
    s = unquote(relative)
    if not s or "\0" in s or s.startswith(("//", "/")) or PureWindowsPath(s).drive or urlsplit(s).scheme:
        raise ValueError(f"External asset reference not permitted: {relative!r}")
    path = ((base or root) / s.replace("\\", "/")).resolve()
    if not inside(root, path):
        raise ValueError(f"Sidecar escapes the package folder: {relative!r}")
    return path


def gltf_doc(source):
    if source.suffix.lower() == ".gltf":
        return json.loads(source.read_text(encoding="utf-8-sig"))
    with source.open("rb") as f:
        raw = f.read(20)
        if len(raw) != 20:
            raise ValueError("Truncated GLB header")
        magic, version, size, length, tag = struct.unpack("<4sIII4s", raw)
        if (magic, version, size, tag) != (b"glTF", 2, source.stat().st_size, b"JSON") or length > size - 20:
            raise ValueError("Not a locally complete GLB 2.0")
        return json.loads(f.read(length))


def source_manifest(source):
    ext = source.suffix.lower()
    if ext not in FORMATS:
        raise ValueError(f"Unsupported input {ext}; choose GLB, glTF, FBX or OBJ.")
    basic = {"format": ext.lstrip("."), "name": source.name, "bytes": source.stat().st_size, "sha256": checksum(source)}
    references = []
    if ext in (".glb", ".gltf"):
        d = gltf_doc(source)
        for typ in ["images", "buffers"]:
            for i, entry in enumerate(d.get(typ, [])):
                uri = entry.get("uri")
                if not uri or uri.startswith("data:"):
                    references.append({"kind": typ, "index": i, "status": "embedded", "name": entry.get("name")})
                else:
                    path = safe_ref(source.parent, uri)
                    references.append({"kind": typ, "index": i, "status": "local" if path.is_file() else "missing", "path": path.relative_to(source.parent).as_posix(), "bytes": path.stat().st_size if path.is_file() else None, "sha256": checksum(path) if path.is_file() else None})
                    if typ == "buffers" and not path.is_file():
                        raise ValueError(f"Missing required external glTF geometry buffer {uri!r}")
        gl_asset = d.get("asset", {})
        basic["declared"] = {
            "generator": gl_asset.get("generator"), "copyright_not_verified": gl_asset.get("copyright"),
            "scenes": len(d.get("scenes", [])), "nodes":len(d.get("nodes", [])),
            "meshes":len(d.get("meshes", [])), "material_primitives":sum(len(x.get("primitives", [])) for x in d.get("meshes", [])),
            "materials":len(d.get("materials", [])), "textures":len(d.get("textures", [])),
            "images":len(d.get("images", [])), "skins":[{"name":s.get("name"), "joints":len(s.get("joints", []))} for s in d.get("skins", [])],
            "animation_clips":[{"name":x.get("name"),"channels":len(x.get("channels", []))} for x in d.get("animations", [])],
            "extensions_used":d.get("extensionsUsed", []), "extensions_required":d.get("extensionsRequired", []),
        }
    elif ext == ".obj":
        # Blender itself resolves the OBJ. Inspect MTL paths in advance. Textures in
        # OBJ/MTL filenames containing spaces must be quoted and local.
        for line in source.read_text(encoding="utf-8-sig", errors="replace").splitlines():
            tokens = shlex.split(line, comments=True)
            if not tokens or tokens[0].lower() != "mtllib":
                continue
            for name in tokens[1:]:
                mtl = safe_ref(source.parent, name)
                references.append({"kind":"material_library","path":mtl.relative_to(source.parent).as_posix(),"status":"local" if mtl.is_file() else "missing"})
                if not mtl.is_file():
                    continue
                for row in mtl.read_text(encoding="utf-8-sig", errors="replace").splitlines():
                    words = shlex.split(row, comments=True)
                    if not words or not words[0].lower().startswith(("map_", "bump", "disp", "decal", "refl", "norm")) or len(words)<2:
                        continue
                    tex = safe_ref(source.parent, words[-1],base=mtl.parent)
                    references.append({"kind":words[0],"path":tex.relative_to(source.parent).as_posix(),"status":"local" if tex.is_file() else "missing"})
    basic["sidecars"] = references
    return basic


def material_node_records(material):
    result = []
    if not material.use_nodes or material.node_tree is None:
        return result
    for node in material.node_tree.nodes:
        if node.type != "TEX_IMAGE":
            continue
        img = node.image
        consumers = sorted({f"{link.to_node.name}.{link.to_socket.name}" for sock in node.outputs for link in sock.links})
        result.append({"node":node.name,"image":img.name if img is not None else None,"consumer_sockets":consumers})
    return result


def principled_record(material):
    if not material.use_nodes or material.node_tree is None:
        return []
    keys = ("Base Color", "Metallic", "Roughness", "IOR", "Alpha", "Normal", "Emission Color", "Emission Strength")
    out=[]
    for node in material.node_tree.nodes:
        if node.type != "BSDF_PRINCIPLED":
            continue
        r={}
        for key in keys:
            sock=node.inputs.get(key)
            if sock is None:
                continue
            raw=sock.default_value
            default=float(raw) if isinstance(raw,(float,int)) else list(raw)
            r[key]={"default":default,"linked_from":sorted(f"{l.from_node.name}.{l.from_socket.name}" for l in sock.links)}
        out.append({"node":node.name,"sockets":r})
    return out


def texture_record(image, source, bpy):
    was_packed = bool(image.packed_file or len(image.packed_files))
    named = image.filepath_raw or image.filepath or None
    path = None
    if named and image.source not in ("GENERATED", "VIEWER"):
        # Blender hides the original filepath for embedded glTF images or marks them //.
        path = Path(bpy.path.abspath(named, start=str(source.parent))).resolve()
    allowed = path is not None and inside(source.parent, path)
    exists = bool(allowed and path.is_file())
    status = "packed" if was_packed else ("generated" if image.source == "GENERATED" else ("local" if exists else ("outside_package" if path and not allowed else "missing")))
    # Query image.size only for files the evaluator is allowed to inspect; lazy paths may load here.
    dim = list(image.size) if status in ("packed", "generated", "local") else [0, 0]
    if status == "local" and (not dim or not all(dim)):
        status = "unreadable"
    return {"name":image.name, "status":status, "source_kind":image.source, "width":dim[0], "height":dim[1],
            "color_space":image.colorspace_settings.name,
            "path":path.relative_to(source.parent).as_posix() if path and allowed else None,
            "external_reference_name":Path(named).name if path and not allowed and named else None,
            "bytes":path.stat().st_size if exists else None}


def blender_record(source, scene, meshes, bpy):
    from mathutils import Vector
    info=[]; evaluated_min=Vector((math.inf,)*3); evaluated_max=Vector((-math.inf,)*3)
    deps = bpy.context.evaluated_depsgraph_get()
    for obj in meshes:
        ev = obj.evaluated_get(deps)
        em = ev.to_mesh()
        try:
            if len(em.vertices):
                for corner in ev.bound_box:
                    p = ev.matrix_world @ Vector(corner)
                    for k in range(3):
                        evaluated_min[k] = min(evaluated_min[k], p[k]); evaluated_max[k] = max(evaluated_max[k], p[k])
            obj.data.calc_loop_triangles(); em.calc_loop_triangles()
            info.append({"object":obj.name,"data":obj.data.name,"source_vertices":len(obj.data.vertices),
                         "source_faces":len(obj.data.polygons),"source_triangles":len(obj.data.loop_triangles),
                         "rest_evaluated_vertices":len(em.vertices),"rest_evaluated_triangles":len(em.loop_triangles),
                         "material_slots":[s.material.name if s.material else None for s in obj.material_slots],
                         "uv_layers":[u.name for u in obj.data.uv_layers], "vertex_groups":len(obj.vertex_groups),"armature_modifiers":[m.object.name if m.object else None for m in obj.modifiers if m.type=="ARMATURE"],
                         "shape_keys":len(obj.data.shape_keys.key_blocks) if obj.data.shape_keys else 0,
                         "imported_scale":list(obj.scale),"non_uniform_object_scale":max(obj.scale)-min(obj.scale)>1e-5})
        finally:ev.to_mesh_clear()
    if not all(math.isfinite(float(x)) for x in (*evaluated_min, *evaluated_max)):
        raise ValueError("Input has no inspectable mesh vertices")
    used = sorted({s.material for o in meshes for s in o.material_slots if s.material is not None}, key=lambda m:m.name)
    materials = [
        {"name":m.name,"node_material":m.use_nodes,"image_nodes":material_node_records(m),"principled_nodes":principled_record(m),"base_viewport_color":list(m.diffuse_color)}
        for m in used
    ]
    image_names={x["image"] for m in materials for x in m["image_nodes"] if x["image"]}
    im_by_name={im.name:im for im in bpy.data.images}
    images=[texture_record(im_by_name[n],source,bpy) for n in sorted(image_names)]
    rigs=[]
    for a in [o for o in scene.objects if o.type=="ARMATURE"]:
        d=a.animation_data
        rigs.append({"name":a.name,"bones":len(a.data.bones),"deforming_bones":sum(b.use_deform for b in a.data.bones),"root_bones":[b.name for b in a.data.bones if b.parent is None],
                     "bone_names":[b.name for b in a.data.bones],"active_action_on_import":d.action.name if d and d.action else None,
                     "nla_tracks":[{"name":t.name,"actions":[s.action.name for s in t.strips if s.action]} for t in d.nla_tracks] if d else [],
                     "driven_mesh_objects":sum(a.name in o["armature_modifiers"] for o in info)})
    src_tot={field:sum(o[field] for o in info) for field in ("source_vertices","source_faces","source_triangles","rest_evaluated_vertices","rest_evaluated_triangles")}
    mx=evaluated_max-evaluated_min
    images_per_status = dict(Counter(x["status"] for x in images))
    summary={"mesh_objects":len(info),"materials_used":len(materials),"referenced_images":len(images),"images_by_status":images_per_status,"armatures":len(rigs),"bones_total":sum(r["bones"] for r in rigs),**src_tot}
    all_actions=[{"name":a.name,"frame_start":float(a.frame_range[0]),"frame_end":float(a.frame_range[1])} for a in sorted(bpy.data.actions,key=lambda x:x.name)]
    return {"summary":summary,"meshes":info,"materials":materials,"images":images,"rigs":rigs,"imported_actions":all_actions,
            "rest_bounds":{"min":list(evaluated_min),"max":list(evaluated_max),"dimensions_xyz":list(mx),"unit":"Blender units after import, not an assumed meter scale; source may carry its own unit convention",
                           "bounds_quality":"World-space union of transformed evaluated object bounds. Exact for axis-aligned object bounds, conservative for rotated loose geometry."}}, evaluated_min, evaluated_max


def import_asset(path, bpy):
    ext=path.suffix.lower()
    if ext in (".glb", ".gltf"):
        bpy.ops.import_scene.gltf(filepath=str(path))
    elif ext == ".fbx":
        bpy.ops.import_scene.fbx(filepath=str(path), use_image_search=False)
    else:
        bpy.ops.wm.obj_import(filepath=str(path))
    scene=bpy.context.scene
    for o in list(scene.objects):
        if o.type in ("LIGHT", "CAMERA"):
            bpy.data.objects.remove(o,do_unlink=True)
    original_animation={}
    for o in scene.objects:
        data=o.animation_data
        if data:
            if data.action:
                original_animation[o.name]=data.action.name
                data.action=None
            for tr in data.nla_tracks: tr.mute=True
        if o.type=="ARMATURE":
            o.data.pose_position="REST"
    bpy.context.view_layer.update()
    return scene,original_animation


def render_views(args, scene, minp, maxp, bpy):
    from mathutils import Vector, Matrix
    center=(minp+maxp)/2
    dims=maxp-minp
    size=max(float(v) for v in dims)
    if size<1e-6:
        raise ValueError("Cannot frame a degenerate mesh")
    yaw=math.radians(args.face_yaw)
    spin=Matrix.Rotation(yaw,3,"Z")
    scene.render.engine="CYCLES" if args.engine=="cycles" else "BLENDER_WORKBENCH"
    if args.engine=="cycles":
        scene.cycles.device="CPU";scene.cycles.samples=args.samples
        # CPU baseline avoids GPU-availability assumptions; no denoising addon needed.
        scene.cycles.use_denoising=False
        scene.view_settings.view_transform="AgX"
        world=bpy.data.worlds.new("Neutral slate backdrop")
        world.use_nodes=True
        world.node_tree.nodes.get("Background").inputs[0].default_value=(.14,.16,.20,1)
        world.node_tree.nodes.get("Background").inputs[1].default_value=.30
        scene.world=world
        # Neutral exposure and identical studio lighting relative to each camera.
        lights=[]
        for label,angle,cl,relative_power,soft_size in (
            ("Key",(-.8,-1.5,1.35),(1.0,.97,.92),95,1.25),
            ("Fill",(1.4,-.55,.65),(.91,.96,1.),55,1.5),
            ("Rim",(.85,1.1,1.1),(.92,.97,1.),104,1.0)):
            d=bpy.data.lights.new(label,"AREA");d.color=cl;d.energy=relative_power*size**2;d.shape="DISK";d.size=soft_size*size
            obj=bpy.data.objects.new(label,d);scene.collection.objects.link(obj);lights.append((obj,Vector(angle)))
    else:
        s=scene.display.shading;s.light="STUDIO";s.color_type="MATERIAL";s.show_shadows=True;s.show_cavity=True
        s.background_type="WORLD";s.cavity_type="BOTH"
        scene.world=bpy.data.worlds.new("Neutral gray");scene.world.color=(.12,.14,.17)
    scene.render.resolution_x=args.size;scene.render.resolution_y=args.size
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format="PNG";scene.render.image_settings.color_mode="RGB"
    scene.render.film_transparent=False
    camera_data=bpy.data.cameras.new("Calibrated orthographic");camera_data.type="ORTHO"
    camera_data.clip_start=max(size*.001,1e-5);camera_data.clip_end=max(size*30,1.)
    # Fixed common scale across all views: vertical height or horizontal bounding diagonal.
    camera_data.ortho_scale=1.20*max(dims.z,math.hypot(dims.x,dims.y))
    camera=bpy.data.objects.new("Calibrated orthographic",camera_data);scene.collection.objects.link(camera)
    scene.camera=camera
    for name,v in VIEWS.items():
        axis=spin@Vector(v)
        camera.location=center+axis*size*3.20
        camera.rotation_euler=(center-camera.location).to_track_quat("-Z","Y").to_euler()
        if args.engine=="cycles":
            z=math.atan2(axis.x,-axis.y); light_spin=Matrix.Rotation(z,3,"Z")
            for light,a in lights:
                light.location=center+light_spin@a*size
                light.rotation_euler=(center-light.location).to_track_quat("-Z","Y").to_euler()
        scene.render.filepath=str(args.out / (name+".png"))
        bpy.ops.render.render(write_still=True)
    return {"engine":args.engine,"square_pixels":args.size,"cycles_cpu_samples":args.samples if args.engine=="cycles" else None,
            "camera_type":"orthographic","common_ortho_span_blender_units":camera_data.ortho_scale,
            "target":list(center),"face_yaw_degrees":args.face_yaw,"views":{k:k+".png" for k in VIEWS}}


def run(args):
    import bpy
    source=args.input.expanduser().resolve(strict=True);args.out=args.out.expanduser().resolve()
    if not source.is_file():raise ValueError("Input must be a local file")
    code_repo=Path(__file__).resolve().parents[2]
    if inside(code_repo,args.out) or inside(source.parent,args.out):
        raise ValueError("Output must be outside both the RIFT source repository and the input package folder")
    if args.out.exists() and (not args.out.is_dir() or any(args.out.iterdir())):raise ValueError("Choose a fresh or empty output directory")
    fingerprint=source_manifest(source)
    if fingerprint["sha256"]==PHASE0_CALIBRATION_SHA256 and args.role!="calibration":
        raise ValueError("Phase 0 RECON is a calibration-only asset, never a candidate")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene,previous=import_asset(source,bpy)
    # glTF importer can create hidden Icosphere custom bone handles. Those are
    # not source geometry and should not affect physical size, counts or framing.
    custom_shapes={p.custom_shape for o in scene.objects if o.type=="ARMATURE" for p in o.pose.bones if p.custom_shape}
    helpers=sorted(o.name for o in custom_shapes)
    meshes=[o for o in scene.objects if o.type=="MESH" and o not in custom_shapes]
    info,lo,hi=blender_record(source,scene,meshes,bpy)
    info["excluded_blender_custom_bone_shapes"]=helpers
    for rig in info["rigs"]:
        rig["active_action_on_import"]=previous.get(rig["name"])
    args.out.mkdir(parents=True,exist_ok=True)
    metadata={"report_version":1,"asset_id":args.id,"role":args.role,
              "decision":"calibration_only_never_a_candidate" if args.role=="calibration" else "pending_visual_and_license_review",
              "scope_warning":WARNING,"blender_version":bpy.app.version_string,"source":fingerprint,
              "imported_rest":info,"renders":None}
    if not args.inspect_only:
        if any(im["status"]=="outside_package" for im in info["images"]):
            metadata["render_blocker"]="Referenced textures were outside the candidate package. Move only authorized sidecars into the package and retry in a fresh output folder."
        else:
            metadata["renders"]=render_views(args,scene,lo,hi,bpy)
    metadata["source_unchanged"] = checksum(source)==fingerprint["sha256"]
    if not metadata["source_unchanged"]:raise RuntimeError("Source bytes changed during evaluation")
    dest=args.out/"inspection.json"
    dest.write_text(json.dumps(metadata,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
    print("PHASE01_INSPECTION",str(dest),json.dumps(info["summary"]))
    return 0


if __name__=="__main__":
    try:
        if "--" not in sys.argv:raise ValueError("Pass Blender script arguments after --")
        raise SystemExit(run(arguments(sys.argv[sys.argv.index("--")+1:])))
    except Exception as e:
        print("PHASE01_ERROR",type(e).__name__,str(e),file=sys.stderr)
        raise
