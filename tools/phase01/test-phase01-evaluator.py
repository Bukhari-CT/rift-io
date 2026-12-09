"""Manifest boundary unit tests and optional output QA for the known calibration asset."""
import argparse
import hashlib
import json
from pathlib import Path
import struct
import tempfile
import unittest

import evaluate_asset as ev


class TestSourceManifest(unittest.TestCase):
    def test_valid_local_and_absent_image_refs(self):
        with tempfile.TemporaryDirectory() as p:
            root=Path(p)
            (root/"model.bin").write_bytes(b"calibration fixture")
            doc={"asset":{"version":"2.0"},"images":[{"uri":"missing.png"},{"uri":"data:image/png;base64,AA=="}, {"bufferView":7}], "buffers":[{"uri":"model.bin"}]}
            src=root/"a.gltf";src.write_text(json.dumps(doc))
            r=ev.source_manifest(src)
            self.assertEqual(r["sha256"], hashlib.sha256(src.read_bytes()).hexdigest())
            self.assertEqual([x["status"] for x in r["sidecars"]], ["missing","embedded","embedded","local"])
            self.assertEqual(r["declared"]["images"],3)

    def test_external_and_outside_references_are_declined(self):
        with tempfile.TemporaryDirectory() as p:
            root=Path(p)
            for uri in ["https://example.com/map.png", "/etc/hosts", "file:///etc/hosts", "D:/other/a.png", "../elsewhere.png", "%2e%2e/elsewhere.png"]:
                with self.subTest(uri=uri),self.assertRaises(ValueError):
                    ev.safe_ref(root,uri)
            (root/"sub").mkdir()
            self.assertEqual(ev.safe_ref(root,"../local.png",base=root/"sub"),root/"local.png")

    def test_truncated_glb_declined(self):
        with tempfile.TemporaryDirectory() as p:
            src=Path(p)/"a.glb";src.write_bytes(struct.pack("<4sIII4s",b"glTF",2,27,100,b"JSON")+b"{}")
            with self.assertRaises(ValueError):
                ev.source_manifest(src)

    def test_missing_geometry_is_distinct_from_missing_textures(self):
        with tempfile.TemporaryDirectory() as p:
            src=Path(p)/"a.gltf";src.write_text(json.dumps({"asset":{"version":"2.0"},"buffers":[{"uri":"missing.bin"}]}))
            with self.assertRaisesRegex(ValueError,"geometry buffer"):
                ev.source_manifest(src)


def verify_calibration_folder(folder):
    d=json.loads((folder/"inspection.json").read_text())
    assert d["source_unchanged"] and d["source"]["sha256"]==ev.PHASE0_CALIBRATION_SHA256
    assert d["role"]=="calibration" and d["decision"]=="calibration_only_never_a_candidate"
    orig=d["source"]["declared"];assert (orig["meshes"],orig["material_primitives"],orig["materials"])==(4,32,21),orig
    assert len(orig["animation_clips"])==19 and orig["skins"][0]["joints"]==20
    rest=d["imported_rest"]["summary"]
    assert (rest["mesh_objects"],rest["armatures"],rest["bones_total"],rest["rest_evaluated_triangles"])==(4,1,20,32692),rest
    assert 1.80<d["imported_rest"]["rest_bounds"]["dimensions_xyz"][2]<1.85
    p=d["renders"]["square_pixels"];digests=set()
    for k in ev.VIEWS:
        data=(folder/(k+".png")).read_bytes()
        assert data.startswith(b"\x89PNG\r\n\x1a\n"),k
        assert struct.unpack_from(">II",data,16)==(p,p),k
        digests.add(hashlib.sha256(data).hexdigest())
    assert len(digests)==4,"Expected four visually distinct renders"
    print("Calibration output verified: four same-size distinct views; counts, role and checksum match")


if __name__=="__main__":
    a=argparse.ArgumentParser()
    a.add_argument("--calibration-output",type=Path)
    opts,remaining=a.parse_known_args()
    if opts.calibration_output is not None:
        verify_calibration_folder(opts.calibration_output)
    unittest.main(argv=[__file__,*remaining])
