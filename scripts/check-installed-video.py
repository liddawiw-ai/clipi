"""Use a disposable email account to exercise the signed APK's normal viewer login and video decoder."""
import json
import os
import re
import secrets
import struct
import subprocess
import time
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

PACKAGE = 'com.walid.clipi'
config = json.loads(Path('google-services.json').read_text())
api_key = next(c['api_key'][0]['current_key'] for c in config['client']
               if c['client_info']['android_client_info']['package_name'] == PACKAGE)


def account(operation, data):
    endpoint = 'https://identitytoolkit.googleapis.com/v1/accounts:' + operation + '?key=' + api_key
    request = urllib.request.Request(endpoint, json.dumps(data).encode(), {'Content-Type': 'application/json'})
    with urllib.request.urlopen(request, timeout=25) as response:
        return json.load(response)


def adb(*args):
    return subprocess.check_output(['adb', *args], text=True, timeout=20).strip()


def nodes():
    adb('shell', 'uiautomator', 'dump', '/sdcard/clipi-video-ui.xml')
    return list(ET.fromstring(adb('shell', 'cat', '/sdcard/clipi-video-ui.xml')).iter('node'))


def bounds(node):
    return tuple(map(int, re.findall(r'-?\d+', node.attrib['bounds'])))


def control(predicate, scroll=False, timeout=55):
    until = time.monotonic() + timeout
    while time.monotonic() < until:
        tree = nodes()
        launcher_dialog=any("Pixel Launcher isn't responding" in n.get('text','') for n in tree)
        if launcher_dialog:
            close=next((n for n in tree if n.get('resource-id')=='android:id/aerr_close'),None)
            if close is not None:
                tap(close)
                adb('shell','am','start','-W','-n',PACKAGE+'/.MainActivity')
                continue
        for node in tree:
            if predicate(node) and bounds(node)[3] > bounds(node)[1]:
                return node
        if scroll:
            view = next((n for n in tree if n.get('scrollable') == 'true'), None)
            if view is not None:
                x1, y1, x2, y2 = bounds(view)
                x, h = str((x1+x2)//2), y2-y1
                start, end = y1+3*h//4, y1+h//3
                if scroll == 'up':
                    start, end = end, start
                adb('shell','input','swipe',x,str(start),x,str(end),'350')
        time.sleep(.3)
    print('Visible packages and view IDs:',sorted({(n.get('package',''),n.get('resource-id','')) for n in tree if n.get('package')}),flush=True)
    print('Process:',adb('shell','pidof',PACKAGE),flush=True)
    print('Visible controls:', [(n.get('text'),n.get('content-desc')) for n in tree if n.get('text') or n.get('content-desc')],flush=True)
    logs=adb('logcat','-d','-s','AndroidRuntime:E','MediaCodec:E','ExoPlayerImplInternal:E','ReactNativeJS:W')
    print('Player/system errors:',re.sub(r'https?://\S+','[URL]',logs[-5500:]),flush=True)
    raise AssertionError('Expected viewer control did not appear')


def label(text):
    choices=text if isinstance(text, tuple) else (text,)
    return lambda n: any(value.lower() in n.get(k,'').lower() for value in choices for k in ('text','content-desc','hint'))


def exact_label(*choices):
    def match(node):
        return any(node.get(key,'').strip(' ◎›\u200e\u200f,\n') in choices
                   for key in ('text','content-desc','hint'))
    return match


def tap(node):
    x1,y1,x2,y2=bounds(node)
    adb('shell','input','tap',str((x1+x2)//2),str((y1+y2)//2))


def type_field(label_text, value):
    field=control(lambda n:n.get('class')=='android.widget.EditText' and label(label_text)(n))
    tap(field)
    adb('shell','input','text',value)
    adb('shell','input','keyevent','KEYCODE_BACK')


def frame(exclude=None):
    def rendered(n):
        name=n.get('resource-id','')
        return bool(re.search(r'short-frame-[0-9a-f-]{36}$',name,re.I)) and name != exclude
    return control(rendered,timeout=90)


def preview_pixels(play):
    raw = subprocess.check_output(['adb','exec-out','screencap'],timeout=8)
    width, height, format = struct.unpack_from('<III',raw)
    assert format in (1,2), 'Expected RGBA or RGBX emulator surface'
    offset = len(raw)-width*height*4
    assert offset in (12,16), 'Unexpected Android screenshot header'
    _, top, _, _ = bounds(play)
    density = int(adb('shell','wm','density').split()[-1])/160
    y1,y2 = max(0,top-round(185*density)), min(height,top-round(60*density))
    assert y2>y1+45, 'Expected the entrance preview above its playback control'
    return [raw[p:p+3] for y in range(y1,y2,14) for x in range(width//5,width*4//5,14)
            for p in (offset+(y*width+x)*4,)]


def observe_entrance(play):
    before = preview_pixels(play)
    tap(play)
    frames = [before]
    for _ in range(5):
        frames.append(preview_pixels(play))
        time.sleep(.32)
    changes = []
    for first, second in zip(frames,frames[1:]):
        changed = sum(max(abs(a-b) for a,b in zip(left,right))>18 for left,right in zip(first,second))
        changes.append(changed/len(first))
    assert sum(fraction>.06 for fraction in changes)>=2, f'Ocean liner preview did not animate: {changes}'
    control(exact_label('تشغيل المؤثر','Play entrance'),timeout=15)
    print('Ocean liner preview rendered visibly different frames on the emulator.',flush=True)



def check_camera_filters():
    tap(control(exact_label('رفع فيديو', 'Upload video')))
    tap(control(exact_label('فلاتر الكاميرا', 'Camera filters')))
    studio_light=control(exact_label('إضاءة الاستوديو', 'Studio light'), timeout=60)
    tap(studio_light)
    expected = [
        ('مكياج وردي مضيء', 'Rosy glow makeup'),
        ('مكياج مخملي دافئ', 'Warm velvet makeup'),
        ('مكياج سهرة موف', 'Mauve evening makeup'),
        ('تنعيم البشرة', 'Skin smoothing'),
        ('ألوان سينمائية', 'Cinematic colors'),
        ('أرنب', 'Rabbit'),
        ('كلب', 'Dog'),
        ('قطة', 'Cat'),
        ('قرد', 'Monkey'),
    ]
    _, top, _, bottom = bounds(studio_light)
    y = str((top + bottom) // 2)
    controls = nodes()
    left, _, right, _ = bounds(controls[0])
    width = right - left
    start_x, end_x = left + 3 * width // 4, left + width // 4
    if exact_label('إضاءة الاستوديو')(studio_light):
        start_x, end_x = end_x, start_x
    for _ in range(10):
        expected = [labels for labels in expected
                    if not any(exact_label(*labels)(node) for node in controls)]
        if not expected:
            break
        adb('shell', 'input', 'swipe', str(start_x), y, str(end_x), y, '350')
        controls = nodes()
    assert not expected, f'Filter controls not found while scrolling: {expected}'
    tap(control(exact_label('التقاط صورة', 'Take photo'), timeout=60))
    tap(control(exact_label('تطبيق الفلتر', 'Apply filter'), timeout=50))
    add_music = exact_label('إضافة أغنية', 'Add a song', 'Add song')
    tap(control(add_music, timeout=50))
    control(exact_label('مكتبة الأغاني', 'Music library'), timeout=50)
    tap(control(exact_label('إغلاق', 'Close')))
    tap(control(exact_label('فلاتر الكاميرا', 'Camera filters')))
    control(exact_label('تطبيق الفلتر', 'Apply filter'), timeout=50)
    tap(control(exact_label('الرجوع', 'Back')))
    control(add_music)
    adb('shell', 'input', 'keyevent', 'KEYCODE_BACK')
    adb('shell', 'input', 'keyevent', 'KEYCODE_BACK')
    frame()
    print('Installed APK opened the filters, captured a filtered photo, reopened the editor, and returned to Shorts.', flush=True)


def login_and_play(email, password):
    adb('shell','am','force-stop',PACKAGE)
    adb('shell','am','start','-W','-n',PACKAGE+'/.MainActivity')
    control(lambda n:n.get('class')=='android.widget.EditText' and label(('البريد الإلكتروني','Email'))(n))
    type_field(('البريد الإلكتروني','Email'),email)
    type_field(('كلمة المرور','password'),password)
    tap(control(label(('أوافق على الشروط','I accept the terms')),True))
    tap(control(label(('تسجيل الدخول بالبريد','Sign in with email','Log in with email')),True))
    type_field(('اليوم','Day'),'01')
    type_field(('الشهر','Month'),'01')
    type_field(('السنة','Year'),str(time.gmtime().tm_year-17))
    tap(control(label(('متابعة التسجيل','Continue registration')),True))
    control(label(('لا يمكنك إنشاء حساب الآن','cannot create an account yet')))
    print('Installed APK refused registration for an under-18 date of birth',flush=True)
    year=control(lambda n:n.get('class')=='android.widget.EditText' and label(('السنة','Year'))(n))
    tap(year);adb('shell','input','keyevent','KEYCODE_MOVE_END')
    for _ in range(4):adb('shell','input','keyevent','KEYCODE_DEL')
    adb('shell','input','text','2000');adb('shell','input','keyevent','KEYCODE_BACK')
    tap(control(label(('متابعة التسجيل','Continue registration')),True))
    # Render real catalog clips through the signed Android app after registration.
    # The video IDs prove that the normal authenticated feed loaded on-device.
    first=frame()
    print('Decoded first visible catalog frame',first.get('resource-id'),bounds(first),flush=True)
    pid=adb('shell','pidof',PACKAGE)
    x1,y1,x2,y2=bounds(first)
    if (x2-x1)<80 or (y2-y1)<120:
        raise AssertionError('First decoded frame did not cover the video surface')
    seen={first.get('resource-id')}
    for _ in range(2):
        x,h=str((x1+x2)//2),y2-y1
        adb('shell','input','swipe',x,str(y1+4*h//5),x,str(y1+h//5),'325')
        current=control(lambda n:bool(re.search(r'short-frame-[0-9a-f-]{36}$',n.get('resource-id',''),re.I)) and n.get('resource-id') not in seen,timeout=75)
        seen.add(current.get('resource-id'))
        print('Decoded new clip after swipe',current.get('resource-id'),bounds(current),flush=True)
        assert pid and adb('shell','pidof',PACKAGE)==pid
        x1,y1,x2,y2=bounds(current)
        time.sleep(2)
    assert len(seen)==3
    print('Signed APK decoded first and next two video frames through the viewer flow in the same process.')
    if os.environ.get('CLIPI_VERIFY_CAMERA_FILTERS') == '1':
        check_camera_filters()
    steps = [
        ('open Account', exact_label('حسابي','My account','Profile','Account'), True, False),
        ('open Shop', exact_label('المتجر','Shop','Store'), True, True),
        ('open native previews', exact_label('معاينة المقتنيات ومؤثرات الدخول','Preview collectibles and entrances'), True, True),
        ('load the Emerald Crown frame', lambda n:n.get('resource-id','').endswith('royal-frame-ready-emerald-crown'), False, False),
        ('open the Entrances tab', exact_label('مؤثرات الدخول','Entrances'), True, False),
        ('choose the ocean liner', exact_label('الباخرة الملكية العملاقة','Royal ocean liner'), True, True),
    ]
    for description, predicate, click, scroll in steps:
        try:
            element = control(predicate, scroll=scroll, timeout=60)
            if click:
                tap(element)
        except Exception:
            print('::error::Android preview check could not ' + description, flush=True)
            raise
    try:
        observe_entrance(control(exact_label('تشغيل المؤثر','Play entrance'),scroll='up'))
    except Exception:
        print('::error::Android ocean liner preview did not show visibly changing frames',flush=True)
        raise
    print('Installed Android APK displayed the royal frame and animated the ocean liner entrance.',flush=True)
    tap(control(exact_label('VIP 3'),scroll=True))
    control(lambda n:n.get('resource-id','').endswith('royal-frame-ready-golden-phoenix'),scroll='up')
    print('Installed Android APK loaded the VIP 3 animated royal frame.',flush=True)




if __name__=='__main__':
    email='clipi-qa-'+secrets.token_hex(10)+'@example.invalid'
    password=secrets.token_hex(18)
    fixture=account('signUp',{'email':email,'password':password,'returnSecureToken':True})
    try:
        login_and_play(email,password)
    finally:
        account('delete',{'idToken':fixture['idToken']})
