import os; HERE=os.path.join(os.path.dirname(os.path.abspath(__file__)),'')
import sys; sys.path.insert(0,HERE+'../directions')
from notice import *
src=open(HERE+'../directions/hall.py').read(); chair_src=src[src.index('def chair():'):src.index('D=chair()')]
reset('#FFFFFF',.3); env(HERE+'lobby.exr',.5); exec(chair_src)
def stained(c,c2,rough,seed,stipple=.25):
    m=mat(c,rough); t=m.node_tree; N=t.nodes; L=t.links; p=N['Principled BSDF']; co=N.new('ShaderNodeTexCoord')
    def no(s,d=8,sc=(1,1,1)):
        n=N.new('ShaderNodeTexNoise'); mp=N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=sc; mp.inputs['Location'].default_value=(seed,seed,seed); L.new(co.outputs['Object'],mp.inputs[0]); L.new(mp.outputs[0],n.inputs['Vector']); n.inputs['Scale'].default_value=s; n.inputs['Detail'].default_value=d; return n
    r=N.new('ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].position,e[1].position=.36,.60; e[0].color,e[1].color=lin(c2),lin(c); L.new(no(.9,12,(1.6,1,.5)).outputs[0],r.inputs[0]); L.new(r.outputs[0],p.inputs['Base Color'])
    pr=None
    for n,s,d in((no(1.6,4),.6,.06),(no(60,3),stipple,.006),(no(9,8),.25,.012)):
        b=N.new('ShaderNodeBump'); b.inputs['Strength'].default_value=s; b.inputs['Distance'].default_value=d; L.new(n.outputs[0],b.inputs['Height']); 
        if pr: L.new(pr.outputs[0],b.inputs['Normal'])
        pr=b
    L.new(pr.outputs[0],p.inputs['Normal']); return m
def terrazzo():
    m=mat('#B9B3A4',.22); t=m.node_tree; N=t.nodes; L=t.links; p=N['Principled BSDF']; co=N.new('ShaderNodeTexCoord'); v=N.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value=38; L.new(co.outputs['Object'],v.inputs['Vector'])
    sep=N.new('ShaderNodeSeparateColor'); L.new(v.outputs['Color'],sep.inputs[0]); r=N.new('ShaderNodeValToRGB'); r.color_ramp.interpolation='CONSTANT'; e=r.color_ramp.elements; e[0].color=lin('#E8E2D2'); e[1].position=.35; e[1].color=lin('#8C8577')
    for q,c in((.55,'#D3C7AF'),(.75,'#4E4A43'),(.86,'#A8674A')): z=e.new(q); z.color=lin(c)
    L.new(sep.outputs[0],r.inputs[0]); d=N.new('ShaderNodeValToRGB'); d.color_ramp.elements[0].position=.33; d.color_ramp.elements[1].position=.42; L.new(v.outputs['Distance'],d.inputs[0]); mx=N.new('ShaderNodeMixRGB'); L.new(d.outputs[0],mx.inputs[0]); L.new(r.outputs[0],mx.inputs[1]); mx.inputs[2].default_value=lin('#AFA898'); 
    n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=1.3; n.inputs['Detail'].default_value=10; L.new(co.outputs['Object'],n.inputs['Vector']); g=N.new('ShaderNodeValToRGB'); g.color_ramp.elements[0].position=.35; g.color_ramp.elements[1].position=.7; g.color_ramp.elements[0].color=(.5,.47,.42,1); L.new(n.outputs[0],g.inputs[0]); m2=N.new('ShaderNodeMixRGB'); m2.blend_type='MULTIPLY'; m2.inputs[0].default_value=1; L.new(mx.outputs[0],m2.inputs[1]); L.new(g.outputs[0],m2.inputs[2]); L.new(m2.outputs[0],p.inputs['Base Color'])
    rr_=N.new('ShaderNodeMapRange'); rr_.inputs['To Min'].default_value=.16; rr_.inputs['To Max'].default_value=.55; L.new(n.outputs[0],rr_.inputs[0]); L.new(rr_.outputs[0],p.inputs['Roughness']); return m
box(0,2,-.05,16,16,.1,terrazzo())
for k in range(-4,5): box(k*1.2,2,.0008,.008,16,.002,mat('#6E5A34',.3,metal=1))
for k in range(-3,7): box(0,k*1.2-.3,.0008,16,.008,.002,mat('#6E5A34',.3,metal=1))
YW=5.2; box(0,YW+.1,3,16,.2,14,stained('#E9E5DA','#CFC6B2',.8,3)); box(0,YW-.01,.62,16,.05,1.24,stained('#2B45E0','#1E33B4',.35,9)); box(0,YW-.03,1.25,16,.03,.03,mat('#1A2456',.4)); box(0,YW-.05,.06,16,.06,.12,mat('#3A2A1E',.5))
# the painted sign
sm=mat('#1C30BE',.5); i=tex(sm,HERE+'sign.png',.5); sm.node_tree.links.new(i.outputs[1],sm.node_tree.nodes['Principled BSDF'].inputs['Alpha'])
sg=sheet(5.55,5.55*1100/2600,2,2,lambda u,v:0,sm); sg.rotation_euler=(math.pi/2,0,0); sg.location=(-.02,YW-.004,3.25)
D=chair(); w=stained('#EDECE7','#D5D0C2',.38,5,.05); D.materials.append(w); O=D.copy(); O.materials.clear(); O.materials.append(stained('#FF5410','#EA460C',.34,7,.05)); random.seed(12)
for r in range(5):
    for i in range(-4,5):
        if r==0 and i in(1,): continue
        o=add(bpy.data.objects.new('ch',D)); o.location=(i*.68+.1+random.uniform(-.04,.04),.55+r*.86+random.uniform(-.05,.05),0); o.rotation_euler=(0,0,math.pi+random.uniform(-.1,.1))
o=add(bpy.data.objects.new('ch',O)); o.location=(.72,-1.25,0); o.rotation_euler=(0,0,math.pi-.62)
# louvre blinds between the sun and the room
bm=mat('#555555')
for j in range(40): box(-6.5,2,.2+j*.17,.16,18,.012,bm,rot=(0,.75,0))
for k in range(8): box(-6.5,-6+k*2.3,3.4,.12,.34,7,bm)
light('SUN',(-10,-5.2,5.6),(0,3,1.6),6.2,'#FFF1DA',angle=.55); light('AREA',(3.5,-5,4),(0,3,1.2),130,'#DDE7FF',4)
cam((-.05,-5.6,1.5),(-.02,5,1.5),50,(.72,-1.25,.6),5.6)
render(sys.argv[1],.1,len(sys.argv)>2)
