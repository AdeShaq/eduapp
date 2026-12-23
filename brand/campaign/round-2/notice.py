import os; HERE=os.path.join(os.path.dirname(os.path.abspath(__file__)),'')
import sys; sys.path.insert(0,HERE+'../directions')
from lib import *; import numpy as np, bpy
def tex(m,path,rough=.8,bump=None,trans=0):
    t=m.node_tree; p=t.nodes['Principled BSDF']; i=t.nodes.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(path); t.links.new(i.outputs[0],p.inputs['Base Color']); p.inputs['Roughness'].default_value=rough; return i
def sheet(w,h,nx,ny,fz,m):
    V=[];F=[];U=[]
    for j in range(ny+1):
        for i in range(nx+1):
            u,v=i/nx,j/ny; V.append(((u-.5)*w,(v-.5)*h,fz(u,v))); U.append((u,v))
    for j in range(ny):
        for i in range(nx): a=j*(nx+1)+i; F.append((a,a+1,a+nx+2,a+nx+1))
    o=mesh(V,F,m,smooth=True); l=o.data.uv_layers.new(name='uv')
    for k,lp in enumerate(o.data.loops): l.data[k].uv=U[lp.vertex_index]
    return o
def env(path,s,rot=0):
    w=bpy.context.scene.world.node_tree; e=w.nodes.new('ShaderNodeTexEnvironment'); e.image=bpy.data.images.load(path); b=[n for n in w.nodes if n.type=='BACKGROUND'][0]; b.inputs[1].default_value=s; mp=w.nodes.new('ShaderNodeMapping'); co=w.nodes.new('ShaderNodeTexCoord'); mp.inputs['Rotation'].default_value=rot if rot else (0,0,0); w.links.new(co.outputs['Generated'],mp.inputs[0]); w.links.new(mp.outputs[0],e.inputs[0]); w.links.new(e.outputs[0],b.inputs[0])
def wall(c,w,h):
    # roller-painted cement: trowel waves, roller stipple, a few chips down to grey
    m=mat(c,.42); t=m.node_tree; N=t.nodes; L=t.links; p=N['Principled BSDF']; co=N.new('ShaderNodeTexCoord')
    def no(s,d=6,sc=None):
        n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=s; n.inputs['Detail'].default_value=d
        if sc: mp=N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=sc; L.new(co.outputs['Object'],mp.inputs[0]); L.new(mp.outputs[0],n.inputs['Vector'])
        else: L.new(co.outputs['Object'],n.inputs['Vector'])
        return n
    def ramp(n,a,b,ca,cb): r=N.new('ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].position,e[1].position=a,b; e[0].color,e[1].color=lin(ca),lin(cb); L.new(n.outputs[0],r.inputs[0]); return r
    chip=ramp(no(1.7,14),.675,.688,'#000000','#FFFFFF'); tone=ramp(no(.35,8),.3,.7,'#2239C4','#2F4AE8')
    mx=N.new('ShaderNodeMixRGB'); L.new(chip.outputs[0],mx.inputs[0]); L.new(tone.outputs[0],mx.inputs[1]); mx.inputs[2].default_value=lin('#A7A49A'); L.new(mx.outputs[0],p.inputs['Base Color'])
    prev=None
    for n,s,d in((no(.8,3),.5,.25),(no(26,3),.35,.03),(no(5,8,(1,.12,1)),.25,.05),(chip,-.0,.05)):
        b=N.new('ShaderNodeBump'); b.inputs['Strength'].default_value=abs(s) or .6; b.inputs['Distance'].default_value=d; b.invert=(s==0); L.new(n.outputs[0],b.inputs['Height'])
        if prev: L.new(prev.outputs[0],b.inputs['Normal'])
        prev=b
    L.new(prev.outputs[0],p.inputs['Normal']); return box(0,0,-.5,w,h,1,m)
if __name__=='__main__':
    reset('#FFFFFF',.3); env(HERE+'lobby.exr',.4); wall('#2B45E0',40,40)
    Z=np.load(HERE+'crease.npy'); H,W=Z.shape
    pm=mat('#FFFFFF',.8); tex(pm,HERE+'notice.png',.72); pw,ph=8.7,8.7*1.414
    fz=lambda u,v: max(.03,.16+float(Z[min(H-1,int((1-v)*(H-1))),min(W-1,int(u*(W-1)))])*.075+.42*max(0,(u-.86)/.14)**2*max(0,(.3-v)/.3)**1.2+.05*math.sin(u*3.1))
    o=sheet(pw,ph,420,590,fz,pm); o.location=(-.35,-1.42,0); o.rotation_euler=(0,0,math.radians(-2.6)); s=o.modifiers.new('s','SOLIDIFY'); s.thickness=.012
    om=mat('#FF4E10',.55); tex(om,HERE+'strip2.png',.5); sw,sh=5.2,2.08
    rnd=np.random.default_rng(3); e=[float(x) for x in rnd.normal(0,.035,60)]
    st=sheet(sw,sh,240,96,lambda u,v:.5+.55*max(0,(u-.72)/.28)**2.2+.10*max(0,(.10-u)/.1)**2+.03*math.sin(u*9+v*2),om)
    for vtx in st.data.vertices: # torn right edge
        u=vtx.co.x/sw+.5
        if u>.97: vtx.co.x+=e[int((vtx.co.y/sh+.5)*59)]*1.4+.05*math.sin(vtx.co.y*7)
    st.location=(1.75,-2.3,0); st.rotation_euler=(0,0,math.radians(3)); s=st.modifiers.new('s','SOLIDIFY'); s.thickness=.015
    tm=mat('#D8C592',.6,bump=.3,scale=60)
    for tx,ty,ta in((-4.15,4.45,38),(3.55,4.85,-47)):
        tp=sheet(2.0,.72,60,8,lambda u,v:.30+.03*math.sin(u*14)-.12*abs(u-.5),tm); tp.location=(tx,ty,0); tp.rotation_euler=(0,0,math.radians(ta))
    light('SUN',(-9,7,6.2),(0,0,0),5.2,'#FFF6E8',angle=.9)
    # window bars out of frame
    bm=mat('#222222'); 
    for k in(-1,0,1,2): box(-9+0,3+k*5.2,7.5,.5,.42,14,bm)
    cam((.6,-3.2,24),(0,0,0),68)
    c=bpy.context.scene.camera; c.rotation_euler=(math.radians(7.6),0,0); c.location=(0,-3.2,24)
    render(sys.argv[1],-.05,len(sys.argv)>2)
