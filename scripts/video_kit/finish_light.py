"""light.npy → light.webp (tone-shaped, 8 bit): the second step after classroom.py.  python3 finish_light.py OUT_DIR"""
import numpy as np, sys, os
from PIL import Image
import cv2
d=sys.argv[1]; a=np.load(f'{d}/light.npy').astype(np.float32)
a=np.maximum(a,0); K=4.0   # range kept: 0..K, square-root coded so shadows keep their detail
den=cv2.bilateralFilter(a,5,.25,1.6)
b=np.sqrt(np.clip(den/K,0,1)); Image.fromarray((b*255+.5).astype(np.uint8)).save(f'{d}/light.webp',quality=88,method=6); print('light.webp',os.path.getsize(f'{d}/light.webp')//1000,'KB')
