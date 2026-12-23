from lib import *
reset('#C7D5FF',.55); random.seed(8)
g=mat('#2B45E0',.6,sss=.02); wl=mat('#ECECE9',.55,bump=.05,scale=60); fr=mat('#FAFAF7',.45); bl=mat('#2B45E0',.4,coat=.2); org=mat('#FF5B1F',.38,coat=.25); dk=mat('#121212',.6); roof=mat('#C9C9C4',.4,metal=.2); wd=mat('#7A4B2A',.55); gr=mat('#3355E8',.75,bump=.3,scale=30); lit=mat('#F7E3B8',.6); gl=mat('#1B2C99',.15,coat=.5)
box(0,0,-.5,6000,6000,1,g)
box(0,.2,.08,10.6,5,.16,wl,.06)
W,H,Dp=2.2,1.45,2.6; N,FL=4,4
def room(x,y,z,m,desks=True,front=True):
    t=.09
    box(x,y,z+t/2,W-.004,Dp,t,m,.02); box(x,y,z+H-t/2,W-.004,Dp,t,m,.02); box(x-W/2+.06,y,z+H/2,t,Dp-.012,H-.012,m,.02); box(x+W/2-.06,y,z+H/2,t,Dp-.012,H-.012,m,.02); box(x,y+Dp/2-.05,z+H/2,W,.1,H,m)
    box(x,y+Dp/2-.12,z+.86,1.2,.04,.5,dk,.01)
    for a in range(3):
        for b in range(2): box(x-.62+a*.62,y-.55+b*.75,z+.36,.44,.26,.05,wd,.012); box(x-.62+a*.62,y-.55+b*.75,z+.2,.36,.05,.3,wd)
x0=-(N-1)*W/2
for f in range(FL):
    for i in range(N):
        x=x0+i*W; z=.16+f*H
        if f==2 and i==3: 
            continue
        room(x,.4,z,wl)
        # railing on the balcony
        box(x,-1.25,z+.05,W,.7,.1,fr,.015); box(x,-1.57,z+.52,W,.05,.05,bl,.015)
        for k in range(9): box(x-W/2+.12+k*.245,-1.57,z+.3,.03,.03,.42,bl)
    for i in range(N+1): box(x0-W/2+i*W,-1.52,.16+f*H+H/2,.12,.12,H,fr,.02)
z=.16+2*H; x=x0+3*W
box(x,-1.25,z+.05,W,.7,.1,fr,.015)
room(x+W*.98,.4,z+.02,org)
text('PHY 211',x+W*1.48+.005,.35,z+H/2,.86,dk,rot=(math.pi/2,0,math.pi/2))
top=.16+FL*H; box(0,.1,top+.08,N*W+.6,4.1,.16,fr,.04)
for k in range(46): box(-4.6+k*.205,.1,top+.22,.1,4.0,.09,roof,.03)
box(x0-W/2+.9,-.2,top+.55,1.1,1.1,.75,bl,.1,5)
def person(x,y,z,m,s=1):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=16,radius=.13*s,location=(x,y,z+.62*s)); o=bpy.context.object; o.data.materials.append(mat(random.choice(['#5A3A28','#3E2719','#6E4630']),.5)); o.data.shade_smooth()
    bpy.ops.mesh.primitive_cone_add(vertices=32,radius1=.17*s,radius2=.09*s,depth=.5*s,location=(x,y,z+.25*s)); o=bpy.context.object; o.data.materials.append(m); o.data.shade_smooth(); b=o.modifiers.new('b','BEVEL'); b.width=.03
yl=[fr,dk,fr,mat('#8FA0F5',.5),fr,dk]
for i,(x1,y1) in enumerate([(-3.4,-3.3),(-3.0,-3.55),(-1.2,-3.0),(.7,-3.7),(1.05,-3.5),(2.5,-3.1),(4.9,-3.4),(5.3,-3.1),(5.2,-3.75)]): person(x1,y1,0,yl[i%6],1.15)
for x1,f in((-2.6,1),(.4,2),(2.8,2),(-1,3)): person(x1,-1.3,.16+f*H+.1,yl[(f+int(x1))%6],.95)
PL=mat('#8FA0F5',.5)
def palm(x,y,h):
    for k in range(9): 
        bpy.ops.mesh.primitive_cone_add(vertices=20,radius1=.15-.006*k,radius2=.12-.006*k,depth=h/9+.02,location=(x+.004*k*k,y,h/18+k*h/9)); bpy.context.object.data.materials.append(wl)
    for a in range(11):
        an=a*2*math.pi/11+.2; V=[];n=9
        for k in range(n):
            t=k/(n-1); r=1.35*t; zz=h+.38*math.sin(t*2.2)-.85*t*t; w=.17*math.sin(math.pi*min(1,t*.92+.08))+.01
            for s in(-1,0,1): V.append((x+.32+r*math.cos(an)-s*w*math.sin(an),y+r*math.sin(an)+s*w*math.cos(an),zz-(.08 if s else 0)))
        F=[(k*3+j,k*3+j+1,k*3+j+4,k*3+j+3) for k in range(n-1) for j in(0,1)]; o=mesh(V,F,PL); s=o.modifiers.new('s','SOLIDIFY'); s.thickness=.03
palm(-6.0,-1.6,4.2); palm(-5.6,2.2,5.4); palm(6.9,3.2,3.0)
light('SUN',(3,-10,10),(0,0,1),4.6,'#FFF0D8',angle=2.5); light('AREA',(10,-8,7),(1,0,3),700,'#E4EAFF',8)
cam((17,-19.5,16.5),(1.1,0,3.9),50,shift=(0,.085))
render(sys.argv[1],.1,len(sys.argv)>2)
