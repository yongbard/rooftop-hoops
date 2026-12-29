# 얼굴 그림을 한 장에 모은다(칸은 heads.py 의 CELL). python src/tools/faces.py {data/vroid/tex} {출력 폴더}
import sys, glob, numpy as np
from PIL import Image
src, out = sys.argv[1:]
one = lambda d, n: Image.open(glob.glob(f'{src}/{d}/*_{n}.png')[0]).convert('RGBA')
for k, d, s in (('m', 'Base_Male', 'M00'), ('f', 'Base_Female', 'F00')):
    A = Image.new('RGBA', (1024, 1152))
    for n, (x, y, w, h) in dict(Face_00=(0, 0, 768, 768), FaceMouth_00=(768, 0, 256, 256), EyeWhite_00=(768, 256, 256, 128), EyeIris_00=(0, 768, 512, 256), FaceBrow_00=(512, 768, 512, 128), FaceEyelash_00=(512, 896, 512, 128), FaceEyeline_00=(0, 1024, 512, 128), EyeHighlight_00=(512, 1024, 512, 128)).items():
        im = one(d, f'{s}_000_00_{n}')
        if 'Iris' in n: a = np.array(im); v = a[..., :3].max(-1); a[..., :3] = v[..., None]; im = Image.fromarray(a) # 색은 선수마다 입힌다
        if n in ('Face_00', 'FaceMouth_00', 'EyeWhite_00'): im.putalpha(255)
        if n == 'Face_00': a = np.array(im)[..., :3]; print(k, '목 쪽 살색', a[1000:, 480:544].mean((0, 1)), '볼', a[620:660, 250:300].mean((0, 1)))
        A.paste(im.resize((w, h), Image.LANCZOS), (x, y))
    A.save(f'{out}/face_{k}.webp', quality=90, exact=True)
h = np.array(one('Sakurada_Fumiriya', 'F00_000_Hair_00_01').convert('L').resize((256, 512), Image.LANCZOS)).astype(float); h = 150 + (h - h.min()) / (h.max() - h.min()) * 105; Image.fromarray(h.astype('u1')).save(f'{out}/hair.webp', quality=88)
