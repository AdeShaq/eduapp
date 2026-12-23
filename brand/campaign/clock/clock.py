import sys,os; HERE=os.path.dirname(os.path.abspath(__file__))+'/'
for p in(HERE+'../directions',HERE+'../round-2'): sys.path.insert(0,p)
from notice import *
import bmesh; HERE=os.path.dirname(os.path.abspath(__file__))+'/'
reset('#FFFFFF',.3); env(HERE+'lobby.exr',.55); S=bpy.context.scene
CX,CY=0,1.15; R=2.75; TOP=2.95   # clock centre, radius, height of its face above the mattress
def lathe(P,m,n=128,loc=(0,0,0),rot=None):
    V=[(r*math.cos(2*math.pi*i/n),r*math.sin(2*math.pi*i/n),z) for r,z in P for i in range(n)]; F=[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(len(P)-1) for i in range(n)]
    o=mesh(V,F,m,smooth=True); o.location=loc
    if rot: o.rotation_mode='QUATERNION'; o.rotation_quaternion=rot
    return o
def disc(r,z,m,n=128):
    o=mesh([(r*math.cos(2*math.pi*i/n),r*math.sin(2*math.pi*i/n),0) for i in range(n)],[tuple(range(n))],m); o.location=(CX,CY,z); l=o.data.uv_layers.new(name='uv')
    for k,lp in enumerate(o.data.loops): v=o.data.vertices[lp.vertex_index].co; l.data[k].uv=(v.x/r/2+.5,v.y/r/2+.5)
    return o
def rod(a,b,r,m):
    a,b=Vector(a),Vector(b); d=b-a; return lathe([(0,0),(r,0),(r,d.length),(0,d.length)],m,32,a,Vector((0,0,1)).rotation_difference(d))
# worn blue enamel and nickel
enamel=mat('#2140D8',.22,coat=.9,bump=.05,scale=6,vary=.18); chrome=mat('#D9D6CE',.14,metal=1,bump=.03,scale=9,vary=.12); black=mat('#141414',.35); 
z0=TOP-1.75
lathe([(R*.90,z0),(R*.985,z0+.12),(R,z0+.4),(R,TOP-.32),(R*1.0,TOP-.22)],enamel,loc=(CX,CY,0))
q=[(R*1.0,TOP-.24)]+[(R*.965+.12*math.cos(t),TOP-.12+.15*math.sin(t)) for t in [x*math.pi/14 for x in range(-3,17)]]+[(R*.905,TOP-.40)]
lathe(q,chrome,loc=(CX,CY,0))
dm=mat('#FFFFFF',.55); tex(dm,HERE+'dial.png',.55); disc(R*.915,TOP-.40,dm)
def hand(ang,L,w,tail,z,m):
    P=[(-w*.5,-tail),(w*.5,-tail),(w*.62,L*.72),(0,L),(-w*.62,L*.72)]; n=len(P); t=.035
    o=mesh([(x,y,0) for x,y in P]+[(x,y,t) for x,y in P],[tuple(range(n))[::-1],tuple(range(n,2*n))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],m); o.location=(CX,CY,z); o.rotation_euler=(0,0,-math.radians(ang)); b=o.modifiers.new('b','BEVEL'); b.width=.012
hand(210,1.38,.24,.34,TOP-.32,black); hand(0,2.08,.17,.4,TOP-.25,black); hand(210+0,1.05,.05,.1,TOP-.36,chrome); hand(252,2.2,.03,.55,TOP-.19,black)
lathe([(0,.10),(.12,.09),(.15,0)],chrome,48,(CX,CY,TOP-.2))
g=bpy.data.materials.new('glass'); g.use_nodes=True; nt=g.node_tree; p=nt.nodes['Principled BSDF']; 
tr=nt.nodes.new('ShaderNodeBsdfTransparent'); gl=nt.nodes.new('ShaderNodeBsdfGlossy'); gl.inputs['Roughness'].default_value=.03; fr=nt.nodes.new('ShaderNodeFresnel'); fr.inputs[0].default_value=1.42; mx=nt.nodes.new('ShaderNodeMixShader'); nt.links.new(fr.outputs[0],mx.inputs[0]); nt.links.new(tr.outputs[0],mx.inputs[1]); nt.links.new(gl.outputs[0],mx.inputs[2]); nt.links.new(mx.outputs[0],nt.nodes['Material Output'].inputs[0])
lathe([(R*.91*math.sin(t),TOP-.14+.26*math.cos(t)-.0) for t in [x*math.pi/2/24 for x in range(25)]],g,loc=(CX,CY,0))
# two bells, hammer, handle
zb=TOP-.95
for s in(-1,1):
    a=math.radians(90-s*31); d=Vector((math.cos(a),math.sin(a),0)); b=Vector((CX,CY,zb))+d*(R+.28); rot=Vector((0,0,1)).rotation_difference(d)
    prof=[(1.02,.0),(1.05,.03),(1.05,.10),(1.01,.13)]+[(1.0*math.cos(t),.13+.80*math.sin(t)) for t in [x*math.pi/2/22 for x in range(1,22)]]+[(0,.93)]
    lathe(prof,enamel,96,b,rot); lathe([(.98,.02),(.90,.35),(0,.80)],chrome,64,b,rot); rod(b-d*.5,b+d*.2,.09,chrome); lathe([(.0,.18),(.10,.16),(.14,.08),(.14,0)],chrome,40,b+d*.92,rot)
rod((CX,CY+R-.1,zb),(CX,CY+R+1.0,zb),.045,chrome); rod((CX-.3,CY+R+1.0,zb),(CX+.3,CY+R+1.0,zb),.14,chrome)
H=[(CX+1.02*math.cos(t),CY+R+1.12+.82*math.sin(t),zb) for t in [math.pi*x/28 for x in range(29)]]; H=[(CX+1.02,CY+R+.75,zb)]+H+[(CX-1.02,CY+R+.75,zb)]
c=bpy.data.curves.new('h','CURVE'); c.dimensions='3D'; c.bevel_depth=.075; c.bevel_resolution=8; sp=c.splines.new('POLY'); sp.points.add(len(H)-1)
for k,v in enumerate(H): sp.points[k].co=(*v,1)
add(bpy.data.objects.new('h',c),chrome)
# ---- cloth: a pillow that gives under the clock, and a wrapper pulled up over it
def linen(col,scale=1):
    m=mat(col,.85); t=m.node_tree; N=t.nodes; L=t.links; p=N['Principled BSDF']; p.inputs['Sheen Weight'].default_value=.25
    co=N.new('ShaderNodeTexCoord'); pr=None
    for prof in('X','Y'):
        w=N.new('ShaderNodeTexWave'); w.bands_direction=prof; w.inputs['Scale'].default_value=230*scale; w.inputs['Distortion'].default_value=1.2; L.new(co.outputs['UV'],w.inputs['Vector']); b=N.new('ShaderNodeBump'); b.inputs['Strength'].default_value=.25; b.inputs['Distance'].default_value=.008; L.new(w.outputs[1],b.inputs['Height'])
        if pr: L.new(pr.outputs[0],b.inputs['Normal'])
        pr=b
    L.new(pr.outputs[0],p.inputs['Normal']); return m
def grid(w,h,nx,ny,f,m):
    o=sheet(w,h,nx,ny,f,m); return o
def collider(o,th=.03):
    md=o.modifiers.new('c','COLLISION'); o.collision.thickness_outer=th; o.collision.cloth_friction=14; return o
prox=collider(lathe([(0,.3),(R*1.02,.3),(R*1.05,.6),(R*1.05,TOP+.0),(R*.95,TOP+.12),(0,TOP+.13)],None,72,(CX,CY,0))); prox.hide_render=True
pil_top=lambda o:[setattr(v.co,'y',4+(v.co.y-4)*1.5) for v in o.data.vertices if v.co.y>4]
mt=collider(box(0,0,-.5,26,26,1,linen('#E9E6DC',2)))
def cloth(o,q=7,mass=.25,bend=.35,press=None,shrink=0,selfc=True):
    md=o.modifiers.new('cl','CLOTH'); s=md.settings; s.quality=q; s.mass=mass; s.tension_stiffness=12; s.compression_stiffness=12; s.shear_stiffness=6; s.bending_stiffness=bend; s.air_damping=2; s.shrink_min=shrink
    if press: s.use_pressure=True; s.uniform_pressure_force=press
    md.collision_settings.distance_min=.03; md.collision_settings.use_self_collision=selfc; md.collision_settings.self_distance_min=.03; md.collision_settings.collision_quality=3; md.point_cache.frame_end=90; return md
# pillow: closed bag
bm=bmesh.new(); n,mn=90,66; W,Hh=12.4,8.4; vs={}
for side in(0,1):
    for j in range(mn+1):
        for i in range(n+1):
            edge=i in(0,n) or j in(0,mn)
            if side and edge: vs[1,i,j]=vs[0,i,j]; continue
            u,v=i/n,j/mn; vs[side,i,j]=bm.verts.new(((u-.5)*W,(v-.5)*Hh+2.6,.12+(.06 if side else 0)))
for side in(0,1):
    for j in range(mn):
        for i in range(n):
            f=[vs[side,i,j],vs[side,i+1,j],vs[side,i+1,j+1],vs[side,i,j+1]]; bm.faces.new(f if side else f[::-1])
me=bpy.data.meshes.new('pil'); bm.to_mesh(me); pil=add(bpy.data.objects.new('pil',me),pm:=linen('#F1EEE4'))
uv=me.uv_layers.new(name='uv')
N=pm.node_tree.nodes; L=pm.node_tree.links; p=N['Principled BSDF']; last=p.inputs['Normal'].links[0].from_node; co=N.new('ShaderNodeTexCoord')
for sc,ro,st,di in(((.10,.55,1),.5,.42,.20),((.42,.08,1),-.35,.34,.16)):
    mp=N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=sc; mp.inputs['Rotation'].default_value=(0,0,ro); L.new(co.outputs['Object'],mp.inputs[0]); n_=N.new('ShaderNodeTexNoise'); n_.inputs['Scale'].default_value=1.5; n_.inputs['Detail'].default_value=.6; n_.inputs['Distortion'].default_value=1.1; L.new(mp.outputs[0],n_.inputs['Vector'])
    ab=N.new('ShaderNodeMath'); ab.operation='SUBTRACT'; ab.inputs[1].default_value=.5; L.new(n_.outputs[0],ab.inputs[0]); a2=N.new('ShaderNodeMath'); a2.operation='ABSOLUTE'; L.new(ab.outputs[0],a2.inputs[0]); pw_=N.new('ShaderNodeMath'); pw_.operation='POWER'; pw_.inputs[1].default_value=.6; L.new(a2.outputs[0],pw_.inputs[0])
    b=N.new('ShaderNodeBump'); b.inputs['Strength'].default_value=st; b.inputs['Distance'].default_value=di; L.new(pw_.outputs[0],b.inputs['Height']); L.new(last.outputs[0],b.inputs['Normal']); last=b
L.new(last.outputs[0],p.inputs['Normal'])
for lp in me.loops: v=me.vertices[lp.vertex_index].co; uv.data[lp.index].uv=(v.x/12,v.y/12)
for f in me.polygons: f.use_smooth=True
clk=collider(lathe([(0,z0-.02),(R*.92,z0-.02),(R*1.03,z0+.25),(R*1.03,TOP+.5),(0,TOP+.5)],None,72,(CX,CY,0)),.04); clk.hide_render=True
wrapw,wraph=15,11.5
wm=linen('#2B45E0'); i=tex(wm,HERE+'adire.png',.85); 
rnd=random.Random(5); ph=[(rnd.uniform(.5,1.6),rnd.uniform(0,6.3),rnd.uniform(-.5,.5)) for _ in range(6)]
def wz(u,v): return TOP+.75+.12*sum(math.sin(u*15*a+b+v*9*c) for a,b,c in ph)/2
wr=grid(wrapw,wraph,190,146,wz,wm); wr.location=(.1,-5.55,0); wr.rotation_euler=(0,0,math.radians(-3)); collider(pil,.03)
cloth(pil,press=3.6,mass=.35,bend=.5,shrink=-.02,selfc=False); cloth(wr,mass=.35,bend=.10,shrink=-.13)
END=int(os.environ.get('END','55'))
SIM=HERE+'sim.npz'
if os.path.exists(SIM):
    d=np.load(SIM)
    for o,k in((pil,'p'),(wr,'w')): o.modifiers.clear(); o.data.vertices.foreach_set('co',d[k].ravel()); o.data.update()
else:
    for f in range(1,END+1): S.frame_set(f)
    dg=bpy.context.evaluated_depsgraph_get(); out={}
    for o,k in((pil,'p'),(wr,'w')):
        m=o.evaluated_get(dg).data; a=np.zeros(len(m.vertices)*3,'f4'); m.vertices.foreach_get('co',a); out[k]=a
    np.savez(SIM,**out)
    for o,k in((pil,'p'),(wr,'w')): o.modifiers.clear(); o.data.vertices.foreach_set('co',out[k]); o.data.update()
pil_top(pil)
if sys.argv[1]=='sim': sys.exit()
for o in(prox,clk): bpy.data.objects.remove(o)
for o in(pil,wr):
    s=o.modifiers.new('s','SOLIDIFY'); s.thickness=.05; s.offset=0; ss=o.modifiers.new('ss','SUBSURF'); ss.levels=0; ss.render_levels=1
# tape laid across the front of the clock, dropping over both sides
om=mat('#FF6A08',.5); tex(om,HERE+'tape.png',.5); om.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value=.15
TW,THh=7.0,7.0*560/2200; ty=-2.80; ang=math.radians(3.5); nx,ny=300,76
S.frame_set(1); dg=bpy.context.evaluated_depsgraph_get(); Z=np.zeros((ny+1,nx+1))
for b in range(ny+1):
    for a in range(nx+1):
        x=(a/nx-.5)*TW; y=(b/ny-.5)*THh; X=x*math.cos(ang)-y*math.sin(ang)+CX; Y=x*math.sin(ang)+y*math.cos(ang)+CY+ty
        h=S.ray_cast(dg,(X,Y,9),(0,0,-1)); Z[b,a]=h[1].z if h[0] else 0
def blur(A,k):
    g=np.exp(-(np.arange(-3*k,3*k+1)/k)**2/2); g/=g.sum()
    for ax in(0,1): A=np.apply_along_axis(lambda v:np.convolve(np.pad(v,3*k,mode='edge'),g,'valid'),ax,A)
    return A
D=blur(Z,14)
for _ in range(5): D=blur(np.maximum(D,Z+.03),7)
D=np.maximum(D,Z+.02); D=np.maximum(blur(D,3),Z+.03)+.03
tp=sheet(TW,THh,nx,ny,lambda u,v:float(D[int(round(v*ny)),int(round(u*nx))]),om); tp.location=(CX,CY+ty,0); tp.rotation_euler=(0,0,ang)
e=[random.Random(k).gauss(0,.035) for k in range(77)]
for v in tp.data.vertices:
    u=v.co.x/TW+.5; k=int((v.co.y/THh+.5)*76)
    if u>.985: v.co.x+=e[k]*1.5
    if u<.015: v.co.x+=e[76-k]*.8
s=tp.modifiers.new('s','SOLIDIFY'); s.thickness=.014
# low morning sun through a louvre window
light('SUN',(-9,5.5,6.0),(0,0,0),6.0,'#FFF1DE',angle=.6); bl=mat('#333333')
for k in range(-7,14): box(-10,1+k*1.42,7.2,.03,.62,16,bl,rot=(.0,0,0))
light('AREA',(6,-6,9),(0,0,0),220,'#CFDcFF',6)
for o in S.objects:
    if o.type=='MESH' and enamel.name in o.data.materials: o.visible_diffuse=False
cam((0,-4.1,23),(0,-.02,.8),62)
render(sys.argv[1],-.05,len(sys.argv)>2)
