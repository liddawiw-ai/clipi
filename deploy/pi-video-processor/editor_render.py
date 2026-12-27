"""Declarative Clipi editor renderer. All inputs are private uploaded bytes.
No user-supplied commands, paths, URLs or FFmpeg filter expressions."""
from pathlib import Path
import json
import math
import os
import random
import shutil
import subprocess
import time
import unicodedata
import wave
from array import array
from PIL import Image, ImageDraw, ImageFont, features

WIDTH, HEIGHT = 720, 1280
FORMATS = "mov,mp4,m4a,3gp,3g2,mj2,matroska,webm,avi,mpeg,mpegts,flv,ogg,asf,mxf,rm,mp3,wav,aac,flac"
VIDEO_FILTERS = {
    "normal": "", "cinematic": ",eq=contrast=1.10:saturation=0.86:brightness=-0.025,colorbalance=rs=0.025:bs=-0.025",
    "warm": ",colorbalance=rs=0.07:bs=-0.07", "cool": ",colorbalance=rs=-0.045:bs=0.075",
    "mono": ",hue=s=0", "vivid": ",eq=saturation=1.35:contrast=1.06",
}
SCALE = ("scale=w='trunc(min(min(720,iw),min(1280,ih)*dar)/2)*2':"
         "h='trunc(min(min(1280,ih),min(720,iw)/dar)/2)*2',setsar=1,"
         "pad=720:1280:(ow-iw)/2:(oh-ih)/2:color=black,fps=30,format=yuv420p")
VIDEO_ENCODER = ["-c:v", "libx264", "-threads", "2", "-preset", "veryfast", "-pix_fmt", "yuv420p",
                 "-b:v", "1000k", "-maxrate", "1200k", "-bufsize", "2400k"]
AUDIO_ENCODER = ["-c:a", "aac", "-b:a", "96k", "-ac", "2", "-ar", "48000"]
LOCAL_ENV = {"PATH": os.defpath, "LANG": "C.UTF-8"}


def number(value):
    # All numbers were bounded by the Worker; still reject nonfinite data.
    if not isinstance(value, (int, float)) or not math.isfinite(value):
        raise ValueError("Invalid timeline number")
    return f"{value:.6f}"


def probe(path):
    result = subprocess.run(["ffprobe", "-v", "error", "-protocol_whitelist", "file", "-format_whitelist", FORMATS,
        "-show_entries", "format=duration:stream=codec_type,width,height", "-of", "json", str(path)],
        cwd=path.parent, env=LOCAL_ENV, capture_output=True, check=True, timeout=30)
    data = json.loads(result.stdout)
    duration = float(data["format"]["duration"])
    if not math.isfinite(duration) or not 0 < duration <= 86400:
        raise ValueError("Unknown or unsafe source duration")
    streams = data.get("streams", [])
    videos = [s for s in streams if s.get("codec_type") == "video"]
    if any(not 0 < s.get("width", 0) <= 8192 or not 0 < s.get("height", 0) <= 8192 or s.get("width",0)*s.get("height",0)>36_000_000 for s in videos):
        raise ValueError("Unsafe source dimensions")
    return {"duration":duration,"video":bool(videos),"audio":any(s.get("codec_type")=="audio" for s in streams)}


def split_bundle(bundle, sources, directory):
    if sum(s["size"] for s in sources) != bundle.stat().st_size:
        raise ValueError("Original source boundaries do not match")
    if shutil.disk_usage(directory).free < bundle.stat().st_size + 128*1024*1024:
        raise OSError("Insufficient scratch storage")
    paths = []
    with bundle.open("rb") as original:
        for idx, source in enumerate(sources):
            filename = directory / f"source-{idx}.media"
            remaining = source["size"]
            with filename.open("wb") as target:
                while remaining:
                    chunk = original.read(min(1024*1024, remaining))
                    if not chunk:
                        raise ValueError("Truncated source")
                    target.write(chunk)
                    remaining -= len(chunk)
            paths.append(filename)
        if original.read(1):
            raise ValueError("Unexpected source bytes")
    return paths


def choose_font(text, name, pixels):
    if not features.check("raqm"):
        raise RuntimeError("Bidirectional text shaping is unavailable")
    # Script-aware open fonts, all installed in the encoder image.
    unicode_points=[ord(c) for c in text]
    scripts=[
        (lambda n:0x0600<=n<=0x08ff or 0xfb50<=n<=0xfdff or 0xfe70<=n<=0xfeff, "NotoSansArabic"),
        (lambda n:0x0900<=n<=0x097f, "NotoSansDevanagari"),
        (lambda n:0x0980<=n<=0x09ff, "NotoSansBengali"),
        (lambda n:0x0b80<=n<=0x0bff, "NotoSansTamil"),
        (lambda n:0x0e00<=n<=0x0e7f, "NotoSansThai"),
        (lambda n:0x0590<=n<=0x05ff, "NotoSansHebrew"),
    ]
    weight="Bold" if name=="bold" else "Regular"
    candidates=[]
    for contains,family in scripts:
        if any(contains(n) for n in unicode_points):
            candidates += [f"/usr/share/fonts/truetype/noto/{family}-{weight}.ttf",f"/usr/share/fonts/truetype/noto/{family}-Regular.ttf"]
            break
    if any(0x2e80<=n<=0x9fff or 0xac00<=n<=0xd7af for n in unicode_points):
        candidates.append("/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc")
    family="NotoSerif" if name=="serif" else "NotoSans"
    candidates += [f"/usr/share/fonts/truetype/noto/{family}-{weight}.ttf",
                   "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"]
    for path in candidates:
        if Path(path).is_file():
            return ImageFont.truetype(path,pixels,layout_engine=ImageFont.Layout.RAQM)
    raise RuntimeError("No authorized font available")


def pixel_bounds(bbox):
    # Pillow/RAQM can report fractional extents (multiline centering, overhangs).
    # Round the *edges* outward, not the width alone: retain every covered pixel,
    # including negative glyph bearings, and always allocate integral dimensions.
    if len(bbox) != 4 or not all(math.isfinite(v) for v in bbox) or bbox[2] < bbox[0] or bbox[3] < bbox[1]:
        raise ValueError("Invalid text bounds")
    return math.floor(bbox[0]), math.floor(bbox[1]), math.ceil(bbox[2]), math.ceil(bbox[3])


def text_image(text, style, target):
    # RAQM shapes Arabic, RTL and other complex scripts; users never control font paths.
    pixels=max(18,round(WIDTH*style["size"]))
    font=choose_font(text,style["font"],pixels)
    direction=next(("rtl" if unicodedata.bidirectional(c) in ("R","AL") else "ltr"
                    for c in text if unicodedata.bidirectional(c) in ("L","R","AL")),"ltr")
    pad=8
    canvas=Image.new("RGBA",(WIDTH,HEIGHT),(0,0,0,0));draw=ImageDraw.Draw(canvas)
    # Preserve explicit lines and wrap to the safe display width without splitting
    # grapheme shaping into individually drawn letters.
    lines=[]
    for paragraph in text.splitlines() or [text]:
        current=""
        for word in paragraph.split(" "):
            trial=(current+" "+word).strip()
            if current and draw.textlength(trial,font=font,direction=direction)>WIDTH-4*pad:
                lines.append(current);current=word
            else:current=trial
        lines.append(current)
    wrapped="\n".join(lines)
    # Long unbroken text is safely reduced rather than clipped off the cover.
    while True:
        bbox=pixel_bounds(draw.multiline_textbbox((0,0),wrapped,font=font,spacing=5,align="center",direction=direction,stroke_width=2))
        if bbox[2]-bbox[0]<=WIDTH-2*pad and bbox[3]-bbox[1]<=HEIGHT-2*pad:
            break
        if pixels<=12:
            raise ValueError("Text layout exceeds the video")
        pixels-=1;font=choose_font(text,style["font"],pixels)
    w=bbox[2]-bbox[0]+2*pad;h=bbox[3]-bbox[1]+2*pad
    if not 1<=w<=WIDTH or not 1<=h<=HEIGHT:
        raise ValueError("Text image exceeds the video")
    image=Image.new("RGBA",(w,h),(0,0,0,0))
    ImageDraw.Draw(image).multiline_text((pad-bbox[0],pad-bbox[1]),wrapped,font=font,
        fill=style["color"],stroke_width=2,stroke_fill=(0,0,0,180),spacing=5,align="center",direction=direction)
    image.save(target)
    return image.size


def sticker_image(kind, size, target):
    n=max(36,round(WIDTH*size));image=Image.new("RGBA",(n,n),(0,0,0,0));draw=ImageDraw.Draw(image)
    def pts(values):return [(round(x*n),round(y*n)) for x,y in values]
    if kind in ("star","sparkle"):
        count=5 if kind=="star" else 4
        vertices=[]
        for i in range(count*2):
            r=.47 if i%2==0 else (.2 if kind=="star" else .10)
            angle=-math.pi/2+i*math.pi/count
            vertices.append((.5+r*math.cos(angle),.5+r*math.sin(angle)))
        draw.polygon(pts(vertices),fill="#ffd657",outline="#fff3aa",width=max(1,n//30))
    elif kind=="heart":
        vertices=[]
        for i in range(100):
            t=2*math.pi*i/100;x=16*math.sin(t)**3;y=13*math.cos(t)-5*math.cos(2*t)-2*math.cos(3*t)-math.cos(4*t)
            vertices.append((.5+x/37,.5-y/38))
        draw.polygon(pts(vertices),fill="#e74476",outline="#ffacc5",width=max(1,n//35))
    elif kind=="crown":
        draw.polygon(pts([(0.08,.26),(.30,.53),(.5,.12),(.70,.53),(.92,.26),(.80,.83),(.20,.83)]),fill="#eab83d",outline="#fff2a6",width=max(1,n//28))
        draw.rectangle((round(.2*n),round(.8*n),round(.8*n),round(.9*n)),fill="#ffdc70")
    else:
        raise ValueError("Unknown sticker")
    image.save(target)
    return image.size


def make_effect(kind,path):
    # Original, non-musical synthesized sound design. No external audio source.
    rate=48000;seconds={"whoosh":.75,"chime":.65,"impact":.5}[kind];rng=random.Random(2718)
    samples=array("h");last=0
    for i in range(int(seconds*rate)):
        t=i/rate;noise=rng.uniform(-1,1)
        if kind=="whoosh":
            last=.92*last+.08*noise;v=last*math.sin(math.pi*t/seconds)**2*.8
        elif kind=="impact":
            v=(.55*noise+.35*math.sin(2*math.pi*(65*t-24*t*t)))*math.exp(-9*t)
        else:
            # A brief percussive resonance, not a melody.
            v=.28*math.sin(2*math.pi*880*t)*math.exp(-12*t)+.12*noise*math.exp(-28*t)
        samples.append(max(-32767,min(32767,round(v*28000))))
    if os.sys.byteorder!="little":samples.byteswap()
    with wave.open(str(path),"wb") as f:f.setnchannels(1);f.setsampwidth(2);f.setframerate(rate);f.writeframes(samples.tobytes())


def overlay_position(style,size):
    w,h=size
    return max(0,min(WIDTH-w,round(style["x"]*WIDTH-w/2))),max(0,min(HEIGHT-h,round(style["y"]*HEIGHT-h/2)))


def render_edit(bundle, sources, manifest, output, poster, ffmpeg, progress):
    root=output.parent
    deadline=time.monotonic()+3600
    def bounded_ffmpeg(args,cwd,**kwargs):
        return ffmpeg(args,cwd,timeout=deadline-time.monotonic(),**kwargs)
    paths=split_bundle(bundle,sources,root)
    info=[probe(path) for path in paths]
    for source,actual in zip(sources,info):
        if not actual[source["kind"]]:
            raise ValueError("Source media kind differs from declared kind")
    duration=sum((s["out"]-s["in"])/s["speed"] for s in manifest["segments"])
    if not 0.05<=duration<=180:
        raise ValueError("Timeline duration exceeds limit")
    normalized=[]
    for i, segment in enumerate(manifest["segments"]):
        source=segment["source"];start=segment["in"];end=segment["out"];speed=segment["speed"]
        if end>info[source]["duration"]+.10:
            raise ValueError("Trim exceeds actual video")
        length=(end-start)/speed
        dst=root/f"segment-{i}.mp4";normalized.append(dst)
        args=["-protocol_whitelist","file","-format_whitelist",FORMATS,"-ss",number(start),"-t",number(end-start),"-i",str(paths[source])]
        if not info[source]["audio"]:
            args += ["-f","lavfi","-i","anullsrc=r=48000:cl=stereo"]
        video=SCALE+VIDEO_FILTERS[segment["filter"]]+f",setpts=(PTS-STARTPTS)/{number(speed)}"
        if segment["effect"]=="vignette":video+=",vignette=PI/5"
        if segment["effect"]=="fade":video+=f",fade=t=in:st=0:d={number(min(.35,length/3))}"
        audio=f"atempo={number(speed)},volume={number(segment['volume'])},aresample=48000,apad"
        args += ["-filter_threads","2","-map","0:V:0","-map","0:a:0" if info[source]["audio"] else "1:a:0",
                 "-vf",video,"-af",audio,"-t",number(length),"-map_metadata","-1","-map_chapters","-1",
                 *VIDEO_ENCODER,*AUDIO_ENCODER,str(dst)]
        bounded_ffmpeg(args,root)
    concat=root/"timeline.txt"
    concat.write_text("".join(f"file '{p.name}'\n" for p in normalized),encoding="ascii")
    args=["-protocol_whitelist","file","-f","concat","-safe","1","-i",str(concat)]
    filters=[];video="[0:v]";audio_inputs=["[0:a]"];input_index=1
    for i,overlay in enumerate(manifest["overlays"]):
        path=root/f"overlay-{i}.png"
        size=text_image(overlay["text"],overlay,path) if overlay["kind"]=="text" else sticker_image(overlay["sticker"],overlay["size"],path)
        x,y=overlay_position(overlay,size)
        args += ["-loop","1","-framerate","30","-i",str(path)]
        label=f"[v{i}]"
        filters.append(f"{video}[{input_index}:v]overlay={x}:{y}:enable='between(t,{number(overlay['start'])},{number(overlay['end'])})':eof_action=pass{label}")
        video=label;input_index+=1
    for i,audio in enumerate(manifest["audio"]):
        if audio["kind"]=="sfx":
            path=root/f"sfx-{i}.wav";make_effect(audio["effect"],path)
            args += ["-i",str(path)]
        else:
            source=audio["source"];path=paths[source]
            if audio["out"]>info[source]["duration"]+.10:raise ValueError("Audio trim exceeds actual source")
            args += ["-protocol_whitelist","file","-format_whitelist",FORMATS,"-ss",number(audio["in"]),"-t",number(audio["out"]-audio["in"]),"-i",str(path)]
        label=f"[a{i}]";delay=round(audio["at"]*1000)
        filters.append(f"[{input_index}:a:0]aresample=48000,volume={number(audio['volume'])},adelay={delay}:all=1{label}")
        audio_inputs.append(label);input_index+=1
    if len(audio_inputs)>1:
        filters.append("".join(audio_inputs)+f"amix=inputs={len(audio_inputs)}:duration=first:dropout_transition=0:normalize=0,alimiter=limit=0.95[aout]")
        audio="[aout]"
    else: audio="0:a:0"
    if filters:args += ["-filter_complex_threads","2","-filter_complex",";".join(filters)]
    args += ["-map",video if video!="[0:v]" else "0:v:0","-map",audio,"-t",number(duration),
             "-map_metadata","-1","-map_chapters","-1",*VIDEO_ENCODER,*AUDIO_ENCODER,"-movflags","+faststart",str(output)]
    bounded_ffmpeg(args,root,progress=progress,duration=duration)
    cover=manifest["cover"]
    at=max(0,min(cover["time"],duration-1/30))
    cover_args=["-protocol_whitelist","file","-ss",number(at),"-i",str(output)]
    if cover["title"].strip():
        path=root/"cover-title.png";size=text_image(cover["title"],cover,path);x,y=overlay_position(cover,size)
        cover_args+=["-i",str(path),"-filter_complex",f"[0:v][1:v]overlay={x}:{y},scale=360:640[cover]","-map","[cover]"]
    else:cover_args+=["-map","0:V:0","-vf","scale=360:640"]
    bounded_ffmpeg([*cover_args,"-frames:v","1","-q:v","4","-update","1",str(poster)],root)
    if not output.stat().st_size or not poster.stat().st_size:
        raise ValueError("Editor produced empty media")
