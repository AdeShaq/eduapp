import numpy as np
from PIL import Image
r=np.random.default_rng(2); a=np.asarray(Image.open('sign0.png').convert('RGBA')).astype('float32'); h,w=a.shape[:2]
def n(cy,cx): return np.asarray(Image.fromarray((r.random((h//cy+2,w//cx+2))*255).astype('uint8')).resize((w,h),3)).astype('float32')/255
dx=((n(40,40)-.5)*7).astype(int); dy=((n(40,40)-.5)*7).astype(int); y,x=np.mgrid[0:h,0:w]; al=a[np.clip(y+dy,0,h-1),np.clip(x+dx,0,w-1),3]/255
br=n(3,90)*.5+n(2,40)*.5; wear=n(4,5)*.4+n(90,90)*.6
al*=np.clip(1.1-.5*(br>.66)*(br-.4),0,1)*np.where(wear>.80,.25,1)
c=np.array([28,48,190])*(1-.25*(br-.5))[...,None]; Image.fromarray(np.dstack([np.clip(c,0,255),al*255]).astype('uint8')).save('sign.png')
