# Shared parts for the campaign scenes: materials, boxes, bars, text, camera, light and the render settings.
import bpy, math, os, random, sys
from mathutils import Vector
F=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','assets','')
def lin(h):
    h=h.lstrip('#'); f=lambda v:(v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4); return tuple(f(int(h[i:i+2],16)/255) for i in(0,2,4))+(1,)
def reset(world='#FFFFFF',ws=.4):
    bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene; w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True
    n=w.node_tree.nodes; b=n.get('Background') or n.new('ShaderNodeBackground'); b.inputs[0].default_value=lin(world); b.inputs[1].default_value=ws
    if not w.node_tree.links: 
        o=n.get('World Output') or n.new('ShaderNodeOutputWorld'); w.node_tree.links.new(b.outputs[0],o.inputs[0])
    return s
def mat(c,r=.5,coat=0,sss=0,bump=0,scale=40,vary=0,metal=0,name=None):
    m=bpy.data.materials.new(name or c); m.use_nodes=True; t=m.node_tree; p=t.nodes.get('Principled BSDF')
    i=p.inputs; i['Base Color'].default_value=lin(c); i['Roughness'].default_value=r; i['Metallic'].default_value=metal
    i['Coat Weight'].default_value=coat; i['Coat Roughness'].default_value=.08; i['Subsurface Weight'].default_value=sss; i['Subsurface Scale'].default_value=.02
    if bump or vary:
        co=t.nodes.new('ShaderNodeTexCoord'); no=t.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=scale; no.inputs['Detail'].default_value=8; t.links.new(co.outputs['Object'],no.inputs['Vector'])
        if bump:
            b=t.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value=bump; b.inputs['Distance'].default_value=.01; t.links.new(no.outputs[0],b.inputs['Height']); t.links.new(b.outputs[0],p.inputs['Normal'])
        if vary:
            n2=t.nodes.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=scale*.04; n2.inputs['Detail'].default_value=10; t.links.new(co.outputs['Object'],n2.inputs['Vector'])
            r2=t.nodes.new('ShaderNodeValToRGB'); r2.color_ramp.elements[0].position=.3; r2.color_ramp.elements[1].position=.7
            a=lin(c); r2.color_ramp.elements[0].color=tuple(v*(1-vary) for v in a[:3])+(1,); r2.color_ramp.elements[1].color=a; t.links.new(n2.outputs[0],r2.inputs[0]); t.links.new(r2.outputs[0],p.inputs['Base Color'])
    return m
def add(o,m=None,par=None):
    bpy.context.scene.collection.objects.link(o)
    if m: o.data.materials.append(m)
    if par: o.parent=par
    return o
def mesh(v,f,m=None,par=None,smooth=False):
    d=bpy.data.meshes.new('m'); d.from_pydata(v,[],f); d.update()
    if smooth:
        for p in d.polygons: p.use_smooth=True
    return add(bpy.data.objects.new('o',d),m,par)
def box(x,y,z,w,d,h,m,bev=.0,seg=3,par=None,rot=None):
    w/=2;d/=2;h/=2; v=[(a*w,b*d,c*h) for a in(-1,1) for b in(-1,1) for c in(-1,1)]
    o=mesh(v,[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],m,par); o.location=(x,y,z)
    if rot: o.rotation_euler=rot
    if bev: b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=seg
    for p in o.data.polygons: p.use_smooth=bool(bev)
    if bev: o.modifiers.new('n','WEIGHTED_NORMAL')
    return o
def rr(w,h,r,n=12):
    P=[]
    for cx,cy,a in((w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)):
        for i in range(n+1): t=math.radians(a+90*i/n); P.append((cx+r*math.cos(t),cy+r*math.sin(t)))
    return P
def pill(x,y,z,w,h,t,r,m,bev=.03):
    P=rr(w,h,r); n=len(P); v=[(a,b,0) for a,b in P]+[(a,b,t) for a,b in P]
    o=mesh(v,[tuple(range(n))[::-1],tuple(range(n,2*n))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],m); o.location=(x,y,z)
    if bev: b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=5; b.limit_method='ANGLE'; b.angle_limit=math.radians(40); o.modifiers.new('n','WEIGHTED_NORMAL')
    for p in o.data.polygons: p.use_smooth=True
    return o
def text(s,x,y,z,size,m,font='BarlowCondensed-Bold.ttf',ext=.002,align='CENTER',rot=(0,0,0)):
    c=bpy.data.curves.new('t','FONT'); c.body=s; c.size=size; c.extrude=ext; c.align_x=align; c.align_y='CENTER'; c.font=bpy.data.fonts.load(F+font,check_existing=True)
    o=add(bpy.data.objects.new('t',c),m); o.location=(x,y,z); o.rotation_euler=rot; return o
def cam(eye,look,lens,focus=None,f=None,shift=(0,0)):
    c=bpy.data.cameras.new('c'); o=add(bpy.data.objects.new('c',c)); o.location=eye; o.rotation_euler=(Vector(look)-Vector(eye)).to_track_quat('-Z','Y').to_euler(); c.lens=lens; c.shift_x,c.shift_y=shift; c.sensor_width=36
    if f: c.dof.use_dof=True; c.dof.focus_distance=(Vector(focus)-Vector(eye)).length; c.dof.aperture_fstop=f
    bpy.context.scene.camera=o
def light(kind,loc,look,power,col='#FFFFFF',size=1,angle=.5):
    l=bpy.data.lights.new('l',kind); l.energy=power; l.color=lin(col)[:3]; o=add(bpy.data.objects.new('l',l)); o.location=loc; o.rotation_euler=(Vector(look)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    if kind=='AREA': l.size=size
    if kind=='SUN': l.angle=math.radians(angle)
def render(out,exp=0,final=False):
    s=bpy.context.scene; s.render.engine='CYCLES'; c=s.cycles; c.samples=80 if final else 40; c.use_denoising=True; c.max_bounces=6; c.use_adaptive_sampling=True
    s.render.resolution_x=1080; s.render.resolution_y=1350; s.render.resolution_percentage=100 if final else 45
    s.view_settings.view_transform='Khronos PBR Neutral'; s.view_settings.exposure=exp; s.render.filepath=out; s.render.image_settings.file_format='PNG'; bpy.ops.render.render(write_still=True)
