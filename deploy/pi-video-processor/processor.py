"""Clipi Pi background encoder. Run with Python 3 and FFmpeg on a server."""
import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import time
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

INPUT_FORMATS = "mov,mp4,m4a,3gp,3g2,mj2,matroska,webm,avi,mpeg,mpegts,flv,ogg,asf,mxf,rm"
SCALE = (
    "scale=w='trunc(min(min(720,iw),min(1280,ih)*dar)/2)*2':"
    "h='trunc(min(min(1280,ih),min(720,iw)/dar)/2)*2',setsar=1"
)
FILTER = SCALE + ",fps='if(gt(source_fps,0),min(source_fps,30),30)'"
PROCESS_TIMEOUT = 3600


def ffmpeg(args, cwd):
    # Keep service credentials out of the encoder's environment.
    subprocess.run(
        ["ffmpeg", "-hide_banner", "-loglevel", "error", "-nostdin", "-y", *args],
        cwd=cwd,
        env={"PATH": os.defpath, "LANG": "C"},
        check=True,
        timeout=PROCESS_TIMEOUT,
    )


def encode(source, output, poster):
    sandbox = ["-protocol_whitelist", "file"]
    ffmpeg([
        *sandbox, "-format_whitelist", INPUT_FORMATS, "-i", str(source),
        "-map", "0:V:0", "-map", "0:a:0?", "-map_metadata", "-1", "-map_chapters", "-1",
        "-filter_threads", "2", "-vf", FILTER, "-c:v", "libx264", "-threads", "2",
        "-pix_fmt", "yuv420p", "-preset", "veryfast", "-b:v", "1000k",
        "-maxrate", "1200k", "-bufsize", "2400k",
        "-c:a", "aac", "-b:a", "96k", "-ac", "2", "-movflags", "+faststart",
        str(output),
    ], output.parent)
    ffmpeg([
        *sandbox, "-i", str(output), "-map", "0:V:0", "-frames:v", "1",
        "-vf", "scale=w='min(360,iw)':h='min(640,ih)':force_original_aspect_ratio=decrease",
        "-q:v", "4", "-update", "1", str(poster),
    ], output.parent)
    if not output.stat().st_size or not poster.stat().st_size:
        raise ValueError("Encoder produced an empty asset")


class Processor:
    def __init__(self, origin, token):
        self.url = origin.rstrip("/") + "/internal/pi-short-processing/"
        self.token = token

    def request(self, path, method="POST", data=None, lease=None, headers=None):
        request_headers = {"Authorization": "Bearer " + self.token, **(headers or {})}
        if lease:
            request_headers["X-Clipi-Job-Lease"] = lease
        if isinstance(data, dict):
            request_headers["Content-Type"] = "application/json"
            data = json.dumps(data).encode()
        if method == "POST" and data is None:
            data = b""
        for attempt in range(3):
            try:
                return urlopen(Request(
                    self.url + path, data=data, method=method, headers=request_headers,
                ), timeout=45)
            except HTTPError as error:
                if error.code not in {429, 500, 502, 503, 504} or attempt == 2:
                    error.close()
                    raise
                error.close()
            except (URLError, TimeoutError):
                if attempt == 2:
                    raise
            time.sleep(2 ** attempt)

    def json(self, path, **options):
        with self.request(path, **options) as response:
            return json.load(response)

    def process(self, job, workdir):
        base, lease = job["id"] + "/", job["lease"]
        with tempfile.TemporaryDirectory(dir=workdir, prefix="pi-short-") as directory:
            source = Path(directory) / "original"
            output = Path(directory) / "display.mp4"
            poster = Path(directory) / "poster.jpg"
            if shutil.disk_usage(directory).free < job["size"]:
                raise OSError("Insufficient disk for original")
            with self.request(base + "source", method="GET", lease=lease) as response, source.open("wb") as target:
                shutil.copyfileobj(response, target, length=1024 * 1024)
            if source.stat().st_size != job["size"]:
                raise ValueError("Incomplete original")
            started = time.monotonic()
            encode(source, output, poster)
            elapsed = time.monotonic() - started
            size = output.stat().st_size
            self.json(base + "output", lease=lease)
            parts = []
            with output.open("rb") as stream:
                while chunk := stream.read(job["partSize"]):
                    headers = {"X-Clipi-Output-Size": str(size), "Content-Type": "application/octet-stream"}
                    part = self.json(base + "part/" + str(len(parts) + 1), lease=lease,
                                     method="PUT", data=chunk, headers=headers)
                    parts.append(part)
            self.json(base + "poster", lease=lease, method="PUT", data=poster.read_bytes())
            self.json(base + "publish", lease=lease, data={"size": size, "parts": parts})
            print(f"Ready {job['id']}: {job['size']} -> {size} bytes, encode + poster {elapsed:.2f}s", flush=True)

    def run(self, workdir, once):
        while True:
            try:
                job = self.json("claim")["job"]
                if job:
                    try:
                        self.process(job, workdir)
                    except Exception as error:
                        print(f"Failed {job['id']}: {type(error).__name__}", flush=True)
                        self.json(job["id"] + "/failed", lease=job["lease"])
                        if once:
                            raise
                if once:
                    return
                if not job:
                    time.sleep(10)
            except (URLError, TimeoutError) as error:
                if once:
                    raise
                print(f"Processor API unavailable: {type(error).__name__}", flush=True)
                time.sleep(20)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--once", action="store_true", help="Process at most one queued job")
    parser.add_argument("--workdir", default=None, help="Writable scratch directory on a volume")
    parser.add_argument("--encode", nargs=3, metavar=("SOURCE", "MP4", "POSTER"),
                        help="Exercise the production encoder using local files")
    args = parser.parse_args()
    if args.encode:
        encode(*(Path(path).resolve() for path in args.encode))
        return
    Processor(os.environ["CLIPI_PI_ORIGIN"], os.environ["PI_SHORTS_PROCESSOR_TOKEN"]).run(
        args.workdir, args.once,
    )


if __name__ == "__main__":
    main()
