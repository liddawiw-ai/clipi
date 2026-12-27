"""Regression fixture for actual Pillow/RAQM raster dimensions and full FFmpeg."""
import math
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch
from PIL import Image, ImageDraw
from editor_render import WIDTH, HEIGHT, text_image, pixel_bounds, overlay_position, render_edit
from processor import ffmpeg, Processor

ARABIC = "الحلقة الأولى — هذا نص طويل\nمشاهدة جديدة مع Clipi 🎬 2026"
WIDE = "مرحبا بالعالم، هذا عنوان طويل جدًا من أجل تجربة الأحرف الكبيرة والمتداخلة — Clipi 2026"
STYLE = {"font": "bold", "size": .12, "color": "#FFFFFF", "x": .01, "y": .99}

class RasterTest(unittest.TestCase):
    def test_round_edges_and_reject_invalid(self):
        self.assertEqual(pixel_bounds((-2.25, -.01, 4.01, 7.9)), (-3, -1, 5, 8))
        for bbox in [(0,0,float('nan'),1),(0,0,float('inf'),1),(2,0,1,1)]:
            with self.assertRaises(ValueError):
                pixel_bounds(bbox)

    def test_real_multilingual_unicode_and_fractional_bbox(self):
        original = ImageDraw.ImageDraw.multiline_textbbox
        def fractional(draw, *args, **kwargs):
            l,t,r,b=original(draw,*args,**kwargs)
            return (l-.25,t-.75,r+.125,b+.5)
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory)
            for i,text in enumerate([ARABIC,WIDE,"English 2026 🎬\nA different length line","日本語の字幕\nClips 2026","नमस्ते दुनिया\nClipi","שלום עולם\n2026","مرحبا\n"+("ك"*80)]):
                for force in (False,True):
                    with patch.object(ImageDraw.ImageDraw,"multiline_textbbox",fractional if force else original):
                        target=root/f"{i}-{force}.png"
                        w,h=text_image(text,STYLE,target)
                    self.assertIs(type(w),int);self.assertIs(type(h),int)
                    self.assertTrue(0<w<=WIDTH and 0<h<=HEIGHT)
                    with Image.open(target) as image:
                        self.assertEqual(image.size,(w,h))
                        box=image.getchannel("A").getbbox()
                        self.assertIsNotNone(box)
                        self.assertTrue(box[0]>0 and box[1]>0 and box[2]<w and box[3]<h)
                    x,y=overlay_position(STYLE,(w,h))
                    self.assertIs(type(x),int);self.assertIs(type(y),int)
                    self.assertTrue(0<=x<=WIDTH-w and 0<=y<=HEIGHT-h)

    def test_full_video_and_cover_ffmpeg(self):
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory);source=root/"bundle.mp4"
            subprocess.run(["ffmpeg","-hide_banner","-loglevel","error","-y","-f","lavfi","-i","color=c=navy:s=320x568:r=30:d=2","-c:v","libx264","-pix_fmt","yuv420p",str(source)],check=True)
            dst=root/"render.mp4";poster=root/"poster.jpg"
            manifest={"version":1,"segments":[{"source":0,"in":0,"out":1.5,"speed":1,"volume":0,"filter":"normal","effect":"none"}],
                      "overlays":[{"kind":"text","text":ARABIC,"start":0,"end":1.4,**STYLE},{"kind":"text","text":"English 🎬\nمرحبا بالعالم","start":.2,"end":1.4,**STYLE,"x":.6,"y":.4}],
                      "audio":[],"cover":{"time":.8,"title":WIDE,"font":"sans","color":"#FFFF00","x":.5,"y":.8,"size":.10}}
            progress=[]
            render_edit(source,[{"kind":"video","size":source.stat().st_size,"duration":2}],manifest,dst,poster,ffmpeg,progress.append)
            self.assertGreater(dst.stat().st_size,1000)
            with Image.open(poster) as image:self.assertEqual(image.size,(360,640))
            self.assertTrue(progress)

    def test_failed_once_job_acknowledged_without_traceback_or_private_error(self):
        p=Processor("http://localhost", "fixture_token")
        job={"id":"fixture-job","lease":"fixture-lease"}
        with patch.object(p,"process",side_effect=TypeError("private text")),patch.object(p,"json",side_effect=[{"job":job},{}]) as call:
            self.assertEqual(p.run(None,True),1)
            self.assertEqual(call.call_args_list[-1].args,("fixture-job/failed",))
            self.assertEqual(call.call_args_list[-1].kwargs,{"lease":"fixture-lease"})

if __name__ == "__main__":
    unittest.main(verbosity=2)
