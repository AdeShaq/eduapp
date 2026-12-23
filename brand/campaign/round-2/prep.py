import numpy as np
from PIL import Image, ImageFilter
rng=np.random.default_rng(5)
def noise(h,w,c): 
    a=(rng.random((max(2,h//c),max(2,w//c)))*255).astype('uint8'); return np.asarray(Image.fromarray(a).resize((w,h),3)).astype('float32')/255
im=Image.open('notice0.png').convert('RGB').filter(ImageFilter.GaussianBlur(1.1)); a=np.asarray(im).astype('float32')/255; h,w=a.shape[:2]
dark=1-a.min(2); blue=(a[...,2]-a[...,0]>.15)
# photocopier: toner is uneven, drops out in specks, and the drum leaves dust and a faint streak
t=.88+.12*noise(h,w,260); sp=noise(h,w,3)*.6+noise(h,w,7)*.4; ton=np.where(sp>.86,.6,1)*t
ton=np.where(blue,1,ton); paper=np.array([.93,.925,.895]); fib=(noise(h,w,2)-.5)*.035+(noise(h,w,420)-.5)*.05
out=paper+fib[...,None]; k=np.clip(dark*ton,0,1)[...,None]
out=np.where(blue[...,None],out*(1-k)+a*k*.95+out*0, out*(1-k)+np.array([.075,.073,.07])*k)
d=rng.random((h,w)); du=np.asarray(Image.fromarray(((d>.99996)*255).astype('uint8')).filter(ImageFilter.MaxFilter(3))).astype('float32')/255; out*=1-.6*du[...,None]
for x,o in((1630,.05),(1637,.08),(412,.035)): out[:,x:x+3]*=1-o
Image.fromarray((np.clip(out,0,1)*255).astype('uint8')).save('notice.png')
# crumple: many small folds, two real ones from being carried in a bag
H,W=1131,800; yy,xx=np.mgrid[0:H,0:W]/W; z=np.zeros((H,W))
for i in range(70):
    th=rng.random()*np.pi; cx,cy=rng.random()*1,rng.random()*1.41; d=(xx-cx)*np.cos(th)+(yy-cy)*np.sin(th); al=(xx-cx)*-np.sin(th)+(yy-cy)*np.cos(th); L=.08+.35*rng.random(); m=np.exp(-(al/L)**2)*np.exp(-np.abs(d)/(.03+.12*rng.random())); z+=rng.choice((-1,1))*m*(.3+.7*rng.random())
z*=.32
for d,s in((xx-.52,1),(yy-.735,-1)): z+=s*1.5*np.exp(-np.abs(d)/.045)
z+=(noise(H,W,220)-.5)*2.2
z=np.asarray(Image.fromarray(((z-z.min())/(np.ptp(z))*65535).astype('int32').astype('uint16')).convert('I;16')) if 0 else z
np.save('crease.npy',z.astype('float32'))
s=np.asarray(Image.open('strip.png').convert('RGB')).astype('float32')/255; hh,ww=s.shape[:2]; s=s*(1+((noise(hh,ww,2)-.5)*.10+(noise(hh,ww,60)-.5)*.06)[...,None]); 
ink=s.max(2)<.35; dry=(noise(hh,ww,3)>.86)&ink; s[dry]=s[dry]*.4+np.array([1,.36,.12])*.35; Image.fromarray((np.clip(s,0,1)*255).astype('uint8')).save('strip2.png')
