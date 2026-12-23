from lib import *
reset('#DDE6FF',.45)
bd=mat('#ECECE9',.55,bump=.06,scale=90,vary=.03); blue=mat('#2B45E0',.28,coat=.5); org=mat('#FF5B1F',.28,coat=.5); ink=mat('#121212',.5); W=mat('#FFFFFF',.45); desk=mat('#5E3A20',.42,vary=.55,scale=22,bump=.06); hole=mat('#C9C9C4',.7)
S=1.0; hrs=['8','9','10','11','12','1','2','3','4']; days=['Mon','Tue','Wed','Thu','Fri']
b=box(3.75,-1.85,-.25,11.7,7.0,.5,bd,.1,5); b.modifiers.remove(b.modifiers['n']); [setattr(p,'use_smooth',False) for p in b.data.polygons]
X=lambda i:i*1.0; Y=lambda d:-d*1.0
for i,h in enumerate(hrs): text(h,X(i)+.12,.95,.003,.46,ink)
for d,n in enumerate(days): text(n,-.85,Y(d),.003,.36,ink)
def slot(i,d,n):
    c=pill(X(i)+(n-1)/2+.02,Y(d),-.13,n-.1,.7,.4,.25,hole,0); c.hide_render=True; m=b.modifiers.new('cut','BOOLEAN'); m.object=c; m.operation='DIFFERENCE'; m.solver='EXACT'
def bar(i,d,n,m,t=None,z=-.125):
    pill(X(i)+(n-1)/2+.02,Y(d),z,n-.15,.65,.42,.23,m,.05)
    if t: text(t,X(i)+(n-1)/2+.02,Y(d)-.01,z+.421,.36,W if m is blue else ink)
for i,d,n,t in((0,0,2,'MTH 203'),(3,0,2,'CHM 201'),(6,0,2,'GST 211'),(1,1,2,'CSC 201'),(5,1,3,'BIO 205'),(0,2,1,None),(4,2,2,'STA 201'),(1,3,3,'PHY 251'),(5,3,2,'MTH 205'),(0,4,2,'GST 211'),(3,4,2,'CSC 201')): slot(i,d,n); bar(i,d,n,blue,t)
slot(2,2,2); o=2
bar(6,2,2,org,'PHY 211',.0)
dk=box(4,-2,-.85,60,60,.7,desk)
for n in list(desk.node_tree.nodes):
    if n.type=='TEX_NOISE':
        mp=desk.node_tree.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(.12,2.2,1); src=n.inputs['Vector'].links[0].from_socket; desk.node_tree.links.new(src,mp.inputs[0]); desk.node_tree.links.new(mp.outputs[0],n.inputs['Vector'])
# pencil
light('SUN',(-7,5,6),(3,-2,0),5.2,'#FFE9C8',angle=1.2); light('AREA',(9,-9,8),(4,-2,0),500,'#DCE6FF',7)
cam((2.5,-11.2,9.6),(3.35,-1.0,.0),40,(6.2,-2.2,.3),1.6,(0,.05))
render(sys.argv[1],.1,len(sys.argv)>2)
