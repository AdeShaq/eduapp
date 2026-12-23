import sys,numpy as np
from PIL import Image,ImageFilter
r=np.random.default_rng(1)
for n in 'nh':
    im=Image.open(f'{n}{sys.argv[1]}.png').convert('RGB').resize((1080,1350),1); a=np.asarray(im).astype('float32')/255
    a*=np.array([.985,1.0,1.045]) # cool the warm cast a little
    gl=np.asarray(Image.fromarray((np.clip(a,0,1)*255).astype('uint8')).resize((270,337)).filter(ImageFilter.GaussianBlur(9)).resize((1080,1350),3)).astype('float32')/255; a=a+.05*gl*gl
    a=np.clip(a,0,1); a=a+.10*(a-.5)*(1-abs(2*a-1)); g=r.normal(0,1,(1350,1080)); g=np.asarray(Image.fromarray(((g*30)+128).clip(0,255).astype('uint8')).filter(ImageFilter.GaussianBlur(.7))).astype('float32')/128-1
    a+=g[...,None]*.06*(1-.5*a); Image.fromarray((np.clip(a,0,1)*255).astype('uint8')).save(f'{n}G.jpg',quality=94)
