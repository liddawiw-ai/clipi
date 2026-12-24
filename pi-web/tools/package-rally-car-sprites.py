"""Compress six original transparent Blender frames to game-ready embedded WebP.
Usage: python tools/package-rally-car-sprites.py /path/to/rally-render
"""
import base64,io,json,sys
from pathlib import Path
from PIL import Image
source=Path(sys.argv[1]) if len(sys.argv)>1 else Path('rally-render')
urls=[]
for i in range(6):
    im=Image.open(source/f'car-{i}.png').convert('RGBA')
    box=im.getchannel('A').getbbox()
    if not box or min(box[0],box[1],im.width-box[2],im.height-box[3])<2:
        raise ValueError(f'Car {i} is clipped at the render edge')
    im=im.crop(box)
    im=im.resize((270,round(im.height*270/im.width)),Image.Resampling.LANCZOS)
    for quality in (87,84,81,78,75):
        buf=io.BytesIO();im.save(buf,format='WEBP',quality=quality,method=6)
        if len(buf.getvalue())<=16000:break
    payload=buf.getvalue()
    print(i,im.size,'WebP',len(payload),'bytes')
    urls.append('data:image/webp;base64,'+base64.b64encode(payload).decode('ascii'))
Path('moon-rally-car-sprites.mjs').write_text('// Six original sculpted glossy sports-rally 3D vehicles rendered locally.\n// Each livery is an independent physically lit alpha WebP. No external vehicle assets.\nexport const CAR_SPRITES='+json.dumps(urls,separators=(',',':'))+';\n')
