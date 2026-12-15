"""Package the original crown animation and synthesize its original soundtrack."""
import argparse
from pathlib import Path
import subprocess
import wave

import numpy as np
from PIL import Image, ImageFilter

FPS=16
FRAMES=98
SAMPLE_RATE=48000
LENGTH=FRAMES/FPS

def soundtrack(path):
    times=np.arange(round(LENGTH*SAMPLE_RATE))/SAMPLE_RATE
    stereo=np.zeros((len(times),2))
    def tone(at,freq,amplitude,decay,pan,kind):
        t=times-at
        u=np.maximum(t,0)
        shape=(t>=0)*(1-np.exp(-u*(78 if kind=='bell' else 13)))*np.exp(-u*decay)
        harmonics=[(1,1),(2.003,.32),(3.02,.19),(4.151,.13),(6.32,.07)] if kind=='bell' else [(1,1),(2,.34),(3,.12),(4,.06)]
        body=sum(a*np.sin(2*np.pi*freq*f*u+(.04 if i else 0)) for i,(f,a) in enumerate(harmonics))
        wobble=1+.06*np.sin(2*np.pi*2.1*u)
        stereo[:,0]+=amplitude*shape*body*wobble*np.sqrt((1-pan)/2)
        stereo[:,1]+=amplitude*shape*body*wobble*np.sqrt((1+pan)/2)

    # A new C–E–G–A–D motif over a quiet C/G bed, synthesized without samples.
    for note in [(0.26,65.406,.21,.68,-.10,'warm'),(.45,98.,.15,.71,.17,'warm'),
                 (.66,523.251,.095,2.5,-.32,'bell'),(.88,659.255,.105,2.18,.24,'bell'),
                 (1.13,783.991,.111,1.89,-.16,'bell'),(1.49,880.,.13,1.6,.31,'bell'),
                 (1.91,130.813,.125,.83,-.05,'warm'),(1.94,392.,.105,1.32,.14,'bell'),
                 (2.05,587.33,.16,1.47,-.22,'bell'),(2.21,1046.502,.093,1.92,.28,'bell'),
                 (3.54,659.255,.07,1.73,-.26,'bell'),(3.78,783.991,.075,1.80,.26,'bell'),
                 (4.30,523.251,.07,1.49,.17,'bell')]:
        tone(*note)

    rng=np.random.default_rng(73)
    noise=rng.uniform(-1,1,len(times))
    tail=np.convolve(noise,np.ones(160)/160,mode='same')
    sweep=np.exp(-((times-1.88)/.60)**2)*.20
    stereo+=((tail*sweep)[:,None])*(np.array([.82,1]))
    for delay,gain in [(0.031,.13),(.049,.12),(.078,.068),(.114,.045)]:
        delay=int(delay*SAMPLE_RATE)
        stereo[delay:]+=stereo[:-delay,::-1].copy()*gain
    tail=np.clip((LENGTH-times)/.7,0,1)
    stereo=np.tanh(stereo*1.38)*tail[:,None]
    with wave.open(str(path),'wb') as handle:
        handle.setparams((2,2,SAMPLE_RATE,0,'NONE','not compressed'))
        handle.writeframes((stereo*32767).astype('<i2').tobytes())

def bloom(frame,i):
    out=frame.copy()
    alpha=frame.getchannel('A')
    rgba=np.asarray(frame)
    weight=rgba[...,3].astype(np.float32)/255
    hue=np.maximum(0,(rgba[...,1].astype(np.float32)-142)/113)*weight
    mask=Image.fromarray(np.uint8(np.clip(hue*198,0,255))).filter(ImageFilter.GaussianBlur(7))
    light=Image.new('RGBA',frame.size,(81,231,153,0))
    light.putalpha(mask.point(lambda a:round(a*(.95+.13*np.sin(i/13)))))
    light.alpha_composite(out)
    return light

def package(frames,output):
    output.mkdir(parents=True,exist_ok=True)
    stem=output/'royal-throne'
    wav=output/'crown-sound.wav'
    soundtrack(wav)
    subprocess.run(['ffmpeg','-v','error','-y','-i',str(wav),'-c:a','libmp3lame','-b:a','80k',str(stem)+'.mp3'],check=True)
    size=(264,368)
    pipe=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','528x368','-framerate','16',
        '-i','pipe:0','-i',str(wav),'-map','0:v','-map','1:a','-c:v','libx264','-crf','23','-preset','medium',
        '-pix_fmt','yuv420p','-threads','3','-c:a','aac','-b:a','96k','-movflags','+faststart',
        '-metadata','title=Clipi Emerald Crown — Original entrance',str(stem)+'.mp4'],stdin=subprocess.PIPE)
    anim=[]
    for i in range(FRAMES):
        frame=Image.open(frames/f'crown-{i+1:04d}.png').convert('RGBA')
        frame=bloom(frame,i)
        pixels=np.asarray(frame)
        packed=np.empty((size[1],size[0]*2,3),np.uint8)
        packed[:,:size[0]]=pixels[...,:3]
        packed[:,:size[0]][pixels[...,3]<4]=0
        packed[:,size[0]:]=pixels[...,3,None]
        pipe.stdin.write(packed.tobytes())
        anim.append(frame.resize((224,312),Image.Resampling.LANCZOS))
        if i==55:frame.save(str(stem)+'-still.webp',quality=83,alpha_quality=85,method=5)
    pipe.stdin.close()
    if pipe.wait()!=0:raise RuntimeError('FFmpeg failed')
    steps=np.diff(np.rint(np.arange(FRAMES+1)*1000/FPS)).astype(int).tolist()
    anim[0].save(str(stem)+'.webp',save_all=True,append_images=anim[1:],duration=steps,loop=1,quality=66,alpha_quality=72,method=4,kmin=6,kmax=12)
    wav.unlink()

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('frames',type=Path)
    p.add_argument('output',type=Path)
    args=p.parse_args()
    package(args.frames,args.output)
