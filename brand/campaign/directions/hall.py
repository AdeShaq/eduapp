from lib import *
reset('#BFD2FF',.35)
fl=mat('#A9A69D',.38,vary=.35,scale=30,bump=.05); wall=mat('#EFECE2',.85,vary=.12,scale=12,bump=.12); low=mat('#2B45E0',.45,vary=.12,scale=14)
wht=mat('#EDEDEA',.36,sss=.05); org=mat('#FF5B1F',.34,sss=.03)
def chair():
    # moulded plastic chair: one curved shell with slots in the back, arms and four splayed legs
    NU,V=16,[]; prof=[(-.235,.425),(-.225,.44),(-.17,.445),(-.08,.437),(.02,.43),(.11,.428),(.17,.44),(.2,.475),(.215,.53),(.228,.59),(.241,.65),(.254,.71),(.266,.77),(.274,.81),(.284,.825)]
    for j,(y,z) in enumerate(prof):
        for i in range(NU+1):
            u=i/NU*2-1; half=.215 if j<7 else .215+.012*(j-7)/7
            top=-.03*u*u*max(0,(j-9)/5); wrap=-.045*u*u*(1 if j>7 else 0) ; dish=.012*u*u if j<7 else 0
            V.append((u*half,y+wrap,z+dish+top))
    F=[]
    for j in range(len(prof)-1):
        for i in range(NU):
            if 8<=j<=11 and i in(2,4,6,9,11,13): continue
            a=j*(NU+1)+i; F.append((a,a+1,a+NU+2,a+NU+1))
    o=mesh(V,F,None,smooth=True); s=o.modifiers.new('s','SOLIDIFY'); s.thickness=.009; q=o.modifiers.new('q','SUBSURF'); q.levels=q.render_levels=2
    parts=[o]
    def tube(pts,w,t):
        c=bpy.data.curves.new('c','CURVE'); c.dimensions='3D'; sp=c.splines.new('BEZIER'); sp.bezier_points.add(len(pts)-1)
        for b,p in zip(sp.bezier_points,pts): b.co=p; b.handle_left_type=b.handle_right_type='AUTO'
        pr=bpy.data.curves.new('p','CURVE'); pr.dimensions='2D'; ps=pr.splines.new('POLY'); R=rr(w,t,t*.45,4); ps.points.add(len(R)-1)
        for a,b in zip(ps.points,R): a.co=(b[0],b[1],0,1)
        ps.use_cyclic_u=True; po=add(bpy.data.objects.new('p',pr)); po.hide_render=True; c.bevel_mode='OBJECT'; c.bevel_object=po; c.use_fill_caps=True; c.resolution_u=10; parts.append(add(bpy.data.objects.new('c',c)))
    for sx in(-1,1):
        tube([(sx*.225,.2,.66),(sx*.268,.08,.655),(sx*.275,-.12,.645),(sx*.268,-.215,.6),(sx*.262,-.235,.42),(sx*.275,-.262,0)],.05,.022)
        tube([(sx*.2,.18,.44),(sx*.232,.225,.25),(sx*.255,.275,0)],.05,.024)
        box(sx*.232,-.02,.42,.022,.42,.035,None,.008); parts.append(bpy.context.scene.collection.objects[-1])
    bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); V=[];F=[]
    for p in parts:
        e=p.evaluated_get(dg); m=e.to_mesh(); k=len(V); V+=[tuple(p.matrix_world@v.co) for v in m.vertices]; F+=[tuple(k+i for i in q.vertices) for q in m.polygons]; e.to_mesh_clear()
    for p in parts: bpy.data.objects.remove(p)
    d=bpy.data.meshes.new('chair'); d.from_pydata(V,[],F); d.update(); d.shade_smooth(); d.set_sharp_from_angle(angle=math.radians(38)); return d
D=chair(); D.materials.append(wht); O=D.copy(); O.materials.clear(); O.materials.append(org); random.seed(4)
X=[-2.1,-1.4,-.7,0,.7,1.4,2.1]
for r in range(7):
    for i,x in enumerate(X):
        o=add(bpy.data.objects.new('ch',O if (r==0 and i==4) else D)); o.location=(x+random.uniform(-.02,.02),r*.95+random.uniform(-.02,.02),0); o.rotation_euler=(0,0,random.uniform(-.05,.05))
        if r==0 and i==4: o.location=(1.3,-.95,0); o.rotation_euler=(0,0,-.5)
box(0,3,-.05,14,18,.1,fl); box(0,7.6,2.5,14,.2,5,wall); box(0,7.48,.55,14,.05,1.1,low); box(-5,3,.5,.2,18,1,low)
# louvre windows on the left throw the light
for k in range(6):
    y=-3.2+k*2.1; box(-5,y+1.62,2.4,.2,.55,2.9,wall)
    for j in range(15): box(-5,y+.4,1.12+j*.17,.13,1.9,.012,wall,rot=(0,.55,0))
box(-5,3,4.4,.2,18,1.4,wall); box(5.4,3,2.5,.2,18,5,wall); box(0,3,5,14,18,.1,wall)
light('SUN',(-9,-2,7.4),(0,2.4,0),11,'#FFE6BE',angle=.6); light('AREA',(0,-3,4.6),(0,2,0),330,'#F2F4FF',6)
light('AREA',(0,1,2.2),(0,1.2,5),160,'#FFFFFF',6)
cam((.75,-5.0,2.3),(.98,1.5,1.62),31,(1.1,-.98,.5),5)
render(sys.argv[1],.38,len(sys.argv)>2)
