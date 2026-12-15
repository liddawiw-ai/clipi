"""Animate the original Clipi lion artwork and synthesize its sound without samples."""
import argparse
from pathlib import Path
import subprocess
import wave

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

FPS = 16
FRAMES = 88
SIZE = (336, 352)
RATE = 48000


def clamp(value):
    return min(1, max(0, value))


def soundtrack(path):
    seconds = np.arange(FRAMES * RATE // FPS) / RATE
    rng = np.random.default_rng(129)
    noise = rng.normal(0, 1, len(seconds))
    low = np.convolve(noise, np.ones(85) / 85, mode='same')
    rasp = np.convolve(noise, np.ones(9) / 9, mode='same') - low
    roar_time = np.maximum(0, seconds - 1.72)
    roar_env = np.minimum(1, roar_time * 9) * np.exp(-roar_time * 1.6)
    pitch = 65 * roar_time + 16 * (1 - np.exp(-2 * roar_time))
    growl = sum(np.sin(2 * np.pi * pitch * h) / h for h in range(1, 8))
    roar = (.34 * growl + .86 * rasp + 1.8 * low) * roar_env
    roar *= .75 + .25 * np.sin(2 * np.pi * 21 * roar_time)
    gust = low * np.exp(-((seconds - 1.42) /.65)**2) * .65
    bass = np.zeros_like(seconds)
    for onset, frequency, strength in ((.64, 49, .2), (1.64, 45, .32), (2.26, 58, .12)):
        beat = np.maximum(0, seconds - onset)
        bass += strength * np.sin(2*np.pi*(frequency*beat + 3*(1-np.exp(-6*beat)))) * np.minimum(1, beat*45) * np.exp(-beat*6)
    dry = np.tanh(roar + gust + bass)
    stereo = np.column_stack((dry * .94, dry))
    for delay, gain in ((1632, .12), (3264, .09), (5400, .045)):
        stereo[delay:] += stereo[:-delay, ::-1].copy() * gain
    stereo *= np.clip((FRAMES/FPS-seconds)*2, 0, 1)[:, None]
    with wave.open(str(path), 'wb') as audio:
        audio.setparams((2, 2, RATE, 0, 'NONE', 'not compressed'))
        audio.writeframes((stereo * 30000).astype('<i2').tobytes())


def make_frame(sprite, embers, index):
    seconds = index / FPS
    approach = 1 - (1 - clamp((seconds-.2) / 1.6))**3
    vanish = clamp((5.35-seconds) / .65)
    visible = min(clamp((seconds-.05)*3.5), vanish)
    recoil = np.exp(-((seconds-1.86)/.16)**2)
    width = round(154 + 161 * approach + 8 * recoil + 2 * np.sin(seconds*5))
    height = round(width * sprite.height / sprite.width)
    x = round(116 - (width-154)*.71 + 5*np.sin(seconds*3) * (1-approach))
    y = round(243-height + 7*np.sin(seconds*13) * (1-approach) - 4*recoil)
    layer = sprite.resize((width, height), Image.Resampling.LANCZOS)
    layer.putalpha(layer.getchannel('A').point(lambda a: round(a * visible)))
    canvas = Image.new('RGBA', SIZE)
    glow = Image.new('RGBA', SIZE)
    draw = ImageDraw.Draw(glow)
    flare = np.exp(-((seconds-1.83)/.42)**2)
    draw.ellipse((38, 198, 311, 263), fill=(249, 70, 8, round(110*flare*visible)))
    glow = glow.filter(ImageFilter.GaussianBlur(27))
    canvas.alpha_composite(glow)
    canvas.alpha_composite(layer, (x, y))
    sparks = Image.new('RGBA', SIZE)
    draw = ImageDraw.Draw(sparks)
    for born, start_x, sideways, velocity, radius in embers:
        age = seconds-born
        if 0 <= age < 1.2:
            opacity = round(237 * (1-age/1.2) * min(1,age*19) * vanish)
            px = start_x + sideways*age + 7*np.sin(age*8 + born*9)
            py = 247 - velocity*age - 22*age**2
            draw.line((px-sideways*.047, py+velocity*.047, px, py), fill=(255, 100, 20, opacity), width=radius*2)
            draw.ellipse((px-radius/2, py-radius/2, px+radius/2, py+radius/2), fill=(255, 215, 114, opacity))
    canvas.alpha_composite(sparks.filter(ImageFilter.GaussianBlur(3)))
    canvas.alpha_composite(sparks)
    return canvas


def video(path, wav, width):
    return subprocess.Popen([
        'ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{width}x{SIZE[1]}','-framerate',str(FPS),
        '-i','pipe:0','-i',str(wav),'-c:v','libx264','-crf','24','-pix_fmt','yuv420p','-threads','2',
        '-c:a','aac','-b:a','96k','-movflags','+faststart','-metadata','title=Clipi Blazing Lion',str(path)
    ], stdin=subprocess.PIPE)


def package(art, recorded, cinema):
    sprite = Image.open(art).convert('RGBA')
    alpha = sprite.getchannel('A').point(lambda a: max(0, round((a-20)*255/235)))
    sprite.putalpha(alpha)
    sprite = sprite.crop(alpha.getbbox())
    stem = recorded / 'royal-fire-tiger'
    wav = recorded / 'blazing-lion.wav'
    soundtrack(wav)
    subprocess.run(['ffmpeg','-v','error','-y','-i',str(wav),'-c:a','libmp3lame','-b:a','80k',str(stem)+'.mp3'],check=True)
    transparent = video(str(stem)+'.mp4', wav, SIZE[0]*2)
    legacy = video(cinema / 'royal-fire-tiger.mp4', wav, SIZE[0])
    rng = np.random.default_rng(381)
    embers = [(rng.uniform(.14, 3.99), rng.uniform(46, 290), rng.uniform(-69, 67),
               rng.uniform(43, 155), int(rng.integers(1, 3))) for _ in range(156)]
    frames = []
    for index in range(FRAMES):
        frame = make_frame(sprite, embers, index)
        pixels = np.asarray(frame)
        packed = np.empty((SIZE[1], SIZE[0]*2, 3), np.uint8)
        packed[:,:SIZE[0]] = pixels[:,:,:3]
        packed[:,SIZE[0]:] = pixels[:,:,3,None]
        transparent.stdin.write(packed.tobytes())
        composite = Image.new('RGBA', SIZE, (31, 26, 29, 255))
        composite.alpha_composite(frame)
        legacy.stdin.write(composite.convert('RGB').tobytes())
        frames.append(frame.resize((288, 302), Image.Resampling.LANCZOS))
        if index == 34:
            frame.save(str(stem)+'-still.webp', quality=85, method=5)
    for process in (transparent, legacy):
        process.stdin.close()
        if process.wait() != 0:
            raise RuntimeError('Video packaging failed')
    durations = np.diff(np.rint(np.arange(FRAMES+1)*1000/FPS)).astype(int).tolist()
    frames[0].save(str(stem)+'.webp', save_all=True, append_images=frames[1:], duration=durations,
                   loop=1, quality=61, alpha_quality=73, method=4, kmin=6, kmax=12)
    wav.unlink()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('art', type=Path)
    parser.add_argument('recorded', type=Path)
    parser.add_argument('cinema', type=Path)
    args = parser.parse_args()
    package(args.art, args.recorded, args.cinema)
