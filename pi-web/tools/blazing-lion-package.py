"""Animate the original Clipi lion artwork and synthesize its sound without samples."""
import argparse
from pathlib import Path
import subprocess
import wave

import numpy as np
from scipy.interpolate import RBFInterpolator
from scipy.ndimage import map_coordinates
from PIL import Image, ImageDraw, ImageFilter

FPS = 24
FRAMES = 132
SIZE = (360, 384)
RATE = 48000


def clamp(value):
    return min(1, max(0, value))


def soundtrack(path):
    seconds = np.arange(FRAMES * RATE // FPS) / RATE
    rng = np.random.default_rng(129)
    noise = rng.normal(0, 1, len(seconds))
    low = np.convolve(noise, np.ones(85) / 85, mode='same')
    rasp = np.convolve(noise, np.ones(9) / 9, mode='same') - low
    roar_time = np.maximum(0, seconds - 2.65)
    roar_env = np.minimum(1, roar_time * 9) * np.exp(-roar_time * 1.45)
    pitch = 48 * roar_time + 22 * (1 - np.exp(-2 * roar_time))
    growl = sum(np.sin(2 * np.pi * pitch * h) / h for h in range(1, 8))
    roar = (.34 * growl + .86 * rasp + 1.8 * low) * roar_env
    roar *= .75 + .25 * np.sin(2 * np.pi * 21 * roar_time)
    gust = low * np.exp(-((seconds - 1.91) /.42)**2) * .65
    bass = np.zeros_like(seconds)
    for onset, frequency, strength in ((.43, 50, .12), (.83, 52, .15), (1.23, 49, .2), (2.30, 42, .44), (2.43, 57, .16)):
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


# Landmarks measured on the 768 × 512 original. Fixed edges keep the transparent
# margin stable while the paws, shoulders, tail, head and lower jaw move separately.
HEAD = [(91,49),(119,43),(153,53),(183,50),(243,57),(114,157),(195,143),(256,126)]
JAW = [(113,126),(139,128),(144,143),(109,144),(127,108)]
TORSO = [(273,173),(336,153),(405,181),(475,192),(519,222),(455,283),(390,308),(268,283)]
LEGS = [
    [(143,315),(137,380),(119,438),(95,484)],
    [(333,265),(347,350),(330,425),(321,482)],
    [(451,305),(478,383),(450,439),(425,471)],
    [(527,258),(570,343),(603,408),(625,472)],
]
TAIL = [(552,251),(605,292),(657,314),(690,286),(708,249),(690,222)]
EDGES = [(x,y) for x in (0,384,767) for y in (0,511)] + [(0,255),(767,255)]
REST = np.array(HEAD+JAW+TORSO+sum(LEGS,[])+TAIL+EDGES,dtype=float)
GRID_Y, GRID_X = np.mgrid[0:260,0:390].astype(float)
GRID = np.column_stack((GRID_X.ravel()/389,GRID_Y.ravel()/259))
COARSE_Y, COARSE_X = np.mgrid[0:260:48j,0:390:64j]
COARSE = np.column_stack((COARSE_X.ravel()/389,COARSE_Y.ravel()/259))
UPSAMPLE = np.array((GRID_Y*47/259, GRID_X*63/389))


def ease(value):
    value = clamp(value)
    return value * value * (3-2*value)


def pose(sprite, seconds):
    crouch=ease((seconds-1.14)/.33)*(1-ease((seconds-1.53)/.21))
    airborne=ease((seconds-1.50)/.27)*(1-ease((seconds-2.12)/.21))
    impact=np.exp(-((seconds-2.36)/.13)**2)
    walk=(1-ease((seconds-1.18)/.30))*ease(seconds/.27)
    roar=ease((seconds-2.54)/.22)*(1-ease((seconds-3.93)/.48))
    y_head=-19*roar+17*crouch+10*impact+4*np.sin(seconds*11)*walk
    turn=(.09*walk*np.sin(seconds*10) + .11*roar - .10*crouch)
    center=np.array((216,103))
    rotation=np.array(((np.cos(turn),-np.sin(turn)),(np.sin(turn),np.cos(turn))))
    head=(np.array(HEAD)-center) @ rotation.T + center + (-13*roar,y_head)
    jaw=(np.array(JAW)-center) @ rotation.T + center + (-13*roar,y_head)
    mouth=clamp(roar*(.95+.05*np.sin(seconds*34))+.22*airborne)
    jaw += (7*(1-mouth),-36*(1-mouth))
    torso=np.array(TORSO)+np.array((0,20*crouch+13*impact))
    legs=[]
    for leg, phase, leap in zip(LEGS,(0,2.85,3.6,.85),(-58,-75,51,70)):
        wave=seconds*11+phase
        swing=np.sin(wave)
        lifted=max(0,np.cos(wave))
        reach=walk*(40*swing) + airborne*leap
        lift=walk*(30*lifted)+airborne*(13 if leap<0 else 32)
        # The knee moves ahead of the paw, while the planted paw holds during the crouch.
        legs.extend(np.array(leg)+np.array([
            (0,15*crouch+8*impact),
            (.29*reach,16*crouch-.42*lift),
            (.66*reach,4*crouch-lift),
            (reach,-lift),
        ]))
    tail=np.array(TAIL,dtype=float)
    for i,point in enumerate(tail):
        amount=i/(len(tail)-1)
        point += (amount*19*np.sin(seconds*7-i*.27), amount*(-30*airborne+20*np.sin(seconds*8-i*.32)))
    moved=np.vstack((head,jaw,torso,legs,tail,EDGES))
    norm=np.array((767,511))
    field=RBFInterpolator(moved/norm,(REST-moved)/norm,smoothing=.00022)(COARSE)
    dx,dy=[map_coordinates(field[:,i].reshape(48,64),UPSAMPLE,order=1) for i in range(2)]
    source=(GRID_Y*511/259+dy*511, GRID_X*767/389+dx*767)
    values=np.stack([map_coordinates(sprite[:,:,i],source,order=1) for i in range(4)],axis=-1)
    return Image.fromarray(values.astype(np.uint8),'RGBA')


def make_frame(sprite, embers, index):
    seconds = index / FPS
    vanishing = clamp((5.36-seconds)/.64)
    visible = min(ease(seconds/.30), vanishing)
    running = ease(seconds/1.40)
    jump = ease((seconds-1.52)/.79)
    airborne = np.sin(np.pi*clamp((seconds-1.52)/.79))
    impact = np.exp(-((seconds-2.37)/.13)**2)
    roar = ease((seconds-2.58)/.27)*(1-ease((seconds-4.08)/.56))
    width = round(187 + 53*running + 105*jump + 6*roar)
    height = round(width*512/768)
    x = round(167 - 78*running - 81*jump + 3*np.sin(seconds*11)*impact)
    y = round(285-height - 78*airborne + 9*impact)
    layer = pose(sprite,seconds).resize((width,height),Image.Resampling.LANCZOS)
    layer.putalpha(layer.getchannel('A').point(lambda a: round(a*visible)))
    canvas = Image.new('RGBA', SIZE)
    glow = Image.new('RGBA', SIZE)
    draw = ImageDraw.Draw(glow)
    flare = max(impact,roar*.72)
    draw.ellipse((max(11,x+8),270,min(350,x+width),303),fill=(240,65,10,round(139*flare*visible)))
    glow = glow.filter(ImageFilter.GaussianBlur(18))
    canvas.alpha_composite(glow)
    canvas.alpha_composite(layer,(x,y))
    sparks = Image.new('RGBA', SIZE)
    draw = ImageDraw.Draw(sparks)
    for born, start_x, sideways, velocity, radius in embers:
        age = seconds-born
        if 0 <= age < 1.2:
            opacity = round(237 * (1-age/1.2) * min(1,age*19) * vanishing)
            px = start_x + sideways*age + 7*np.sin(age*8 + born*9)
            py = 292 - velocity*age - 22*age**2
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
    sprite = np.asarray(sprite)
    recorded.mkdir(parents=True,exist_ok=True)
    cinema.mkdir(parents=True,exist_ok=True)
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
        frames.append(frame.resize((315, 336), Image.Resampling.LANCZOS))
        if index == 73:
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
