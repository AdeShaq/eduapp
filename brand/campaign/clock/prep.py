import numpy as np
from PIL import Image
r=np.random.default_rng(4)
def n(h,w,c): return np.asarray(Image.fromarray((r.random((h//c+2,w//c+2))*255).astype('uint8')).resize((w,h),3)).astype('float32')/255
s=np.asarray(Image.open('tape0.png').convert('RGB')).astype('float32')/255;h,w=s.shape[:2]
ink=s.max(2)<.4; s*=(1+((n(h,w,2)-.5)*.10+(n(h,w,70)-.5)*.07+(np.sin(np.arange(w)*.9)*.012)[None])[...,None]); d=(n(h,w,3)>.87)&ink; s[d]=s[d]*.4+np.array([1,.42,.05])*.35
Image.fromarray((s.clip(0,1)*255).astype('uint8')).save('tape.png')
