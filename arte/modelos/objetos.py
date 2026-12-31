import os,sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
import mathutils, itertools
from mathutils import Vector, Matrix
from scipy.spatial import ConvexHull
F=(1+5**.5)/2; cic=lambda l:[p for a,b,c in l for p in ((a,b,c),(c,a,b),(b,c,a))]
VT={4:[(1,1,1),(1,-1,-1),(-1,1,-1),(-1,-1,1)],6:list(itertools.product((-1,1),repeat=3)),8:[(1,0,0),(-1,0,0),(0,1,0),(0,-1,0),(0,0,1),(0,0,-1)],
10:[(0,0,1),(0,0,-1)]+[(math.cos(i*math.pi/5),math.sin(i*math.pi/5),(-1 if i%2 else 1)*.10557) for i in range(10)],
12:list(itertools.product((-1,1),repeat=3))+cic([(0,a/F,b*F) for a in(-1,1) for b in(-1,1)]),20:cic([(0,a,b*F) for a in(-1,1) for b in(-1,1)])}
def faces(n):
    v=np.array(VT[n],float); v/=np.linalg.norm(v,axis=1).max(); h=ConvexHull(v); g={}
    for eq in h.equations:
        k=tuple(np.round(eq,3)); g.setdefault(k,eq)
    fs=[]
    for eq in g.values():
        nn=eq[:3]; idx=[i for i in range(len(v)) if abs(v[i]@nn+eq[3])<1e-4]; c=v[idx].mean(0); e1=v[idx[0]]-c; e1/=np.linalg.norm(e1); e2=np.cross(nn,e1); idx.sort(key=lambda i:math.atan2((v[i]-c)@e2,(v[i]-c)@e1)); up=e1
        if n==6: up=(v[idx[0]]+v[idx[1]])/2-c; up/=np.linalg.norm(up)
        if n==10: q=[i for i in idx if i<2][0]; up=v[q]-c; up/=np.linalg.norm(up)
        r=min(np.linalg.norm(np.cross(v[idx[(j+1)%len(idx)]]-v[idx[j]],c-v[idx[j]]))/np.linalg.norm(v[idx[(j+1)%len(idx)]]-v[idx[j]]) for j in range(len(idx))); fs.append((idx,nn,c,up,r))
    return v,fs
def material(nome,cor,rug=.2,metal=0,verniz=0,trans=0,sub=None,manchas=None,ior=1.5):
    m=bpy.data.materials.new(nome); m.use_nodes=True; nt=m.node_tree; p=nt.nodes['Principled BSDF']; p.inputs['Base Color'].default_value=(*cor,1); p.inputs['Roughness'].default_value=rug; p.inputs['Metallic'].default_value=metal; p.inputs['Coat Weight'].default_value=verniz; p.inputs['Coat Roughness'].default_value=.05; p.inputs['Transmission Weight'].default_value=trans; p.inputs['IOR'].default_value=ior
    if sub: p.inputs['Subsurface Weight'].default_value=sub[0]; p.inputs['Subsurface Radius'].default_value=sub[1]; p.inputs['Subsurface Scale'].default_value=sub[2]
    if manchas is not None:
        t=nt.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=2.1; t.inputs['Detail'].default_value=6; t.inputs['Distortion'].default_value=2.4; r=nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.38; r.color_ramp.elements[1].position=.66; r.color_ramp.elements[0].color=(*cor,1); r.color_ramp.elements[1].color=(*manchas,1); co=nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(co.outputs['Object'],t.inputs['Vector']); nt.links.new(t.outputs[0],r.inputs[0]); nt.links.new(r.outputs[0],p.inputs['Base Color'])
    return m
FT={}; FONTE='gotisch'  # letra dos números; temas.py troca
def dado(s,n,cor,manchas,R=1,num=None,pos=(0,0,0),face=None,giro=0,rot=None,ouro=None,cento=False):
    """Dado de resina marmorizada com números de latão. face = número que fica para cima."""
    v,fs=faces(n); me=bpy.data.meshes.new('d'); me.from_pydata([tuple(x) for x in v],[],[f[0] for f in fs]); me.update(); o=bpy.data.objects.new('d',me); s.collection.objects.link(o)
    b=o.modifiers.new('b','BEVEL'); b.width=.045 if n!=4 else .07; b.segments=4; b.limit_method='NONE'; b.harden_normals=True; me.shade_smooth() if hasattr(me,'shade_smooth') else None
    me.materials.append(material('res',cor,.24,0,.45,manchas=manchas)); ou=ouro or material('num',OURO,.25,1)
    rs=[str(i+1) for i in range(len(fs))]
    if n==10: rs=[str(i) for i in range(10)]
    if cento: rs=[f'{i}0' for i in range(10)]
    alvo=0
    if 'g' not in FT or FT.get('c')!=bpy.context.scene.as_pointer(): FT['g']=bpy.data.fonts.load(BASE+f'ft/{FONTE}.ttf'); FT['c']=bpy.context.scene.as_pointer()
    if face is not None:
        # o rótulo pedido vai para a face que o dado mostra (a de normal mais para +Z depois do giro)
        alvo=0; j=rs.index(face); rs[0],rs[j]=rs[j],rs[0]
    pai=o
    for i,(idx,nn,c,up,r) in enumerate(fs):
        up=np.array(up); di=np.cross(up,nn); M=np.eye(4); M[:3,0]=di; M[:3,1]=up; M[:3,2]=nn; M[:3,3]=c+nn*.001
        cu=bpy.data.curves.new('t','FONT'); cu.body=rs[i]; cu.font=FT['g']; cu.align_x='CENTER'; cu.align_y='CENTER'; cu.size=r*(1.62 if len(rs[i])<2 else 1.36)*(1.0 if n not in(4,) else .95); cu.extrude=.007; cu.bevel_depth=.004; cu.materials.append(ou); t=bpy.data.objects.new('t',cu); s.collection.objects.link(t); t.parent=pai; t.matrix_local=Matrix(M.tolist())
        if rs[i] in('6','9') and n>6:
            cb=bpy.data.meshes.new('u'); w=r*.24; y=-r*.62; cb.from_pydata([(-w,y,0),(w,y,0),(w,y+.05*r+.01,0),(-w,y+.05*r+.01,0),(-w,y,.012),(w,y,.012),(w,y+.05*r+.01,.012),(-w,y+.05*r+.01,.012)],[],[(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]); cb.materials.append(ou); q=bpy.data.objects.new('u',cb); s.collection.objects.link(q); q.parent=pai; q.matrix_local=Matrix(M.tolist())
    idx,nn,c,up,r=fs[alvo]; di=np.cross(up,nn); A=Matrix(np.array([di,up,nn]).tolist())  # leva a face para +Z com o número em pé
    pass
    B=(Matrix.Rotation(giro,3,'Z')@A)
    if rot: B=mathutils.Euler(rot).to_matrix()@B
    o.matrix_world=Matrix.Translation(pos)@B.to_4x4()@Matrix.Scale(R,4); bpy.context.view_layer.update()
    return o
def apoio(o):  # menor z do dado, para encostar na mesa
    return min((o.matrix_world@Vector(x.co)).z for x in o.data.vertices)
CORES={4:('#0f7a5a','#063f33','4'),6:('#efe3c8','#d3bf95','6'),8:('#f0a21c','#c26a08','8'),10:('#1d5f9e','#0b2f58','7'),12:('#2a2530','#5c4a3a','12'),20:('#c41a10','#6d0a08','20')}
def icone(n,cento=False):
    s=cena(192,192,96,.62); tam={4:1.62,6:1.86,8:1.78}.get(n,2.1); c=camera(s,tam,tam); c.location.y={4:.16}.get(n,0); sol(s,1.3); a,b,f=CORES[n]
    if cento: a,b,f='#7a1450','#3c0726','00'
    if cento: a,b='#6b2a14','#2f1009'
    ou=material('n2',hexc('#5b2a12'),.45,0) if n in(6,8) else material('n2',hexc('#ffdf95'),.35,.35)
    dado(s,n,hexc(a),hexc(b),1.0,face=f,rot=(.27,.19,0) if n!=4 else (.55,.2,0),ouro=ou,cento=cento); nome='d100' if cento else f'd{n}'; tirar(s,nome); return salvar(nome,192,86)
def logo():
    g=np.asarray(Image.open(BASE+'gl/logo.png').convert('L').resize((1232,532),Image.LANCZOS))/255; h,w=g.shape; D=dist(nd.gaussian_filter(g,1.5)); X,Y=malha(w,h)
    A=10.5; alfa=suave(D,-A-1.2,-A+1.2); rim=np.clip((D+A)/A,0,1); z=.24*np.sqrt(np.clip(1-(1-np.clip(rim*1.7,0,1))**2,0,1)); vale=suave(D,.7,3.5); z=z*(1-vale)+.10*vale; bo=np.clip((D-3.5)/24,0,1); z=z+vale*.26*np.sqrt(np.clip(1-(1-bo)**2,0,1)); fio=cordao(D,13,3)*vale; z=nd.gaussian_filter(z,1.2)
    sup=np.clip((Y/h+.5),0,1); base=hexc('#d3160b')*(1-sup[...,None])+hexc('#8e0a05')*sup[...,None]; cor=pinta(base,1-vale,OURO); met=1-vale; r=.24*(1-vale)+.2*vale
    s=cena(w,h,64,.55); camera(s,w/100,h/100); sol(s,1.35); s.cycles.max_bounces=4; relevo(s,z*1.55,cor,met,r,alfa,verniz=vale); tirar(s,'logo'); i=Image.open(OUT+'logo.png'); i=i.crop(i.getbbox()); i=i.resize((900,int(900*i.height/i.width)),Image.LANCZOS); i.save(OUT+'logo.png'); i.save(OUT+'logo.webp',quality=88,method=6); return os.path.getsize(OUT+'logo.webp'),i.size
def imgmat(nome,arq,rug=.6,metal=0,alfa=False,verniz=0,esc=None,bump=0):
    m=bpy.data.materials.new(nome); m.use_nodes=True; nt=m.node_tree; p=nt.nodes['Principled BSDF']; t=nt.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(arq); nt.links.new(t.outputs[0],p.inputs['Base Color']); p.inputs['Roughness'].default_value=rug; p.inputs['Metallic'].default_value=metal; p.inputs['Coat Weight'].default_value=verniz
    if alfa: nt.links.new(t.outputs[1],p.inputs['Alpha'])
    if esc: 
        c=nt.nodes.new('ShaderNodeTexCoord'); mp=nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(*esc,1); nt.links.new(c.outputs['UV'],mp.inputs[0]); nt.links.new(mp.outputs[0],t.inputs[0])
    if bump: bw=nt.nodes.new('ShaderNodeRGBToBW'); bu=nt.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value=bump; bu.inputs['Distance'].default_value=.05; nt.links.new(t.outputs[0],bw.inputs[0]); nt.links.new(bw.outputs[0],bu.inputs['Height']); nt.links.new(bu.outputs[0],p.inputs['Normal'])
    return m
def grade(s,lx,ly,nx,ny,fz,mat,pos=(0,0,0),giro=0):
    xs=np.linspace(-.5,.5,nx); ys=np.linspace(-.5,.5,ny); X,Y=np.meshgrid(xs,ys); Z=fz(X,Y); v=np.dstack([X*lx,Y*ly,Z]).reshape(-1,3); i=np.arange(nx*ny).reshape(ny,nx); q=np.dstack([i[:-1,:-1],i[:-1,1:],i[1:,1:],i[1:,:-1]]).reshape(-1,4); me=bpy.data.meshes.new('g'); me.from_pydata(v.tolist(),[],q.tolist()); uv=me.uv_layers.new(name='u'); U=np.dstack([X+.5,Y+.5]).reshape(-1,2)[q.ravel()]; uv.data.foreach_set('uv',U.astype(np.float32).ravel()); me.polygons.foreach_set('use_smooth',np.ones(len(q),bool)); me.materials.append(mat); o=bpy.data.objects.new('g',me); o.location=pos; o.rotation_euler=(0,0,giro); s.collection.objects.link(o); return o
def cilindro(s,r,h,mat,pos,topo=None,bev=.02,seg=96,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=h,vertices=seg,location=pos,rotation=rot); o=bpy.context.object; o.data.materials.append(mat); b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=3; b.limit_method='ANGLE'
    for p in o.data.polygons: p.use_smooth=abs(p.normal.z)<.5
    if topo:
        me=bpy.data.meshes.new('t'); n=seg; v=[(r*.985*math.cos(2*math.pi*i/n),r*.985*math.sin(2*math.pi*i/n),h/2+.002) for i in range(n)]; me.from_pydata(v,[],[list(range(n))]); uv=me.uv_layers.new(name='u'); 
        for i,l in enumerate(me.loops): uv.data[i].uv=(.5+.47*math.cos(2*math.pi*l.vertex_index/n),.5+.47*math.sin(2*math.pi*l.vertex_index/n))
        me.materials.append(topo); q=bpy.data.objects.new('t',me); s.collection.objects.link(q); q.parent=o
    return o
def figura(s,arq,alt,pos,giro=0):
    i=Image.open(arq); bb=i.getbbox(); i=i.crop(bb); t=BASE+'gl/_'+os.path.basename(arq); i.save(t); w=alt*i.width/i.height; fr=imgmat('f',t,.45,alfa=True,verniz=.4)
    for k in range(7):  # papelão grosso: folhas empilhadas
        me=bpy.data.meshes.new('f'); y=(k-3)*.014; me.from_pydata([(-w/2,y,0),(w/2,y,0),(w/2,y,alt),(-w/2,y,alt)],[],[(0,1,2,3)]); uv=me.uv_layers.new(name='u')
        for l,c in zip(me.loops,((0,0),(1,0),(1,1),(0,1))): uv.data[l.index].uv=c
        me.materials.append(fr); o=bpy.data.objects.new('f',me); o.location=(pos[0],pos[1],pos[2]); o.rotation_euler=(math.radians(-7),0,giro); s.collection.objects.link(o)
def heroi(nome,W,H,cam,mira,lente,am=48,tomba=0,mais=False):
    s=cena(W,H,am,.27,False); s.cycles.max_bounces=5
    c=bpy.data.cameras.new('c'); c.lens=lente; o=bpy.data.objects.new('c',c); o.location=cam; o.rotation_euler=((Vector(mira)-Vector(cam)).to_track_quat('-Z','Y').to_matrix()@Matrix.Rotation(tomba,3,'Z')).to_euler(); s.collection.objects.link(o); s.camera=o; c.dof.use_dof=True; c.dof.focus_distance=(Vector((0,-.6,.6))-Vector(cam)).length; c.dof.aperture_fstop=1.4; c.sensor_width=36
    sol(s,2.5,4,(-.70,-.12,.62),(1,.88,.70))
    bpy.data.images.load
    grade(s,48,48,2,2,lambda X,Y:X*0,imgmat('mesa',OUT+'mesa.png',.38,verniz=.25,esc=(4,4),bump=.5))
    rn=lambda X,Y:.02+.03*np.sin(X*7+1)*np.cos(Y*5)+.9*np.clip(X-.41,0,1)**1.35*5*(Y>-9)+.55*np.clip(-Y-.43,0,1)**1.3*6*np.clip(1-abs(X+.2)*1.2,0,1)
    grade(s,14,10,140,100,rn,imgmat('mapa',BASE+'gl/masmorra.png',.85),(.1,.3,.02),.10)
    def por(n,x,y,f,g,R,rot=None,cento=False):
        a,b,_=CORES[n]; ou=material('n2',hexc('#4a2010'),.45,0) if n==6 else None; d=dado(s,n,hexc(a),hexc(b),R,face=f,giro=g,pos=(0,0,0),rot=rot,ouro=ou); d.location=(x,y,.06-apoio(d)); return d
    por(20,.35,-3.05,'20',.12,1.05,(.80,-.06,0)); por(6,2.75,-2.5,'6',.6,.80); por(12,-2.05,-2.9,'12',-.3,.86); por(8,3.9,-4.0,'8',.4,.78); por(10,-3.75,-3.75,'7',-.5,.82); por(4,1.75,-4.55,None,.3,.80)
    figura(s,BASE+'gl/fig-guerreiro.png',2.7,(-2.35,.35,.27),.18); figura(s,BASE+'gl/fig-mago.png',2.9,(.35,1.0,.27),-.03); figura(s,BASE+'gl/fig-ladino.png',2.6,(2.9,.45,.27),-.22)
    lat=material('l',OURO,.25,1)
    for x,y in ((-2.35,.35),(.35,1.0),(2.9,.45)): cilindro(s,.86,.20,material('b',hexc('#7a130c'),.25,verniz=.8),(x,y,.17),bev=.05); cilindro(s,.90,.07,lat,(x,y,.10),bev=.03)
    mo=['espadas','magia','rugido','vitoria','sino']
    r=np.random.default_rng(2)
    for x,y,k in ((5.6,-1.3,4),(6.6,-2.2,2),(5.2,-2.5,1),(7.3,-1.0,3),(-6.2,-4.3,1)):
        for j in range(k): cilindro(s,.52,.13,lat,(x+r.normal(0,.05),y+r.normal(0,.05),.09+j*.135),imgmat('m',OUT+f'mo-{mo[(j+int(x*3))%5]}.png',.32,.85) if j==k-1 else None,.03,rot=(0,0,r.uniform(0,6)))
    # livro de couro com cantos de latão
    def livro(x,y,g,lx,ly,h,z0):
        bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z0+h/2),rotation=(0,0,g)); b=bpy.context.object; b.scale=(lx-.18,ly-.18,h*.8); b.data.materials.append(material('pg',hexc('#e8d6ae'),.9)); co=imgmat('co',OUT+'couro.png',.42,verniz=.2,esc=(3,3),bump=.35)
        for z in (z0+.06,z0+h-.06):
            bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z),rotation=(0,0,g)); b=bpy.context.object; b.scale=(lx,ly,.13); bpy.ops.object.transform_apply(scale=True,location=False,rotation=False); m=b.modifiers.new('b','BEVEL'); m.width=.04; m.segments=3; b.data.materials.append(co)
        Rz=Matrix.Rotation(g,4,'Z')
        for a,bb in ((-1,-1),(1,-1),(1,1),(-1,1)):
            p=Rz@Vector((a*(lx/2-.3),bb*(ly/2-.3),0)); bpy.ops.mesh.primitive_cube_add(size=1,location=(x+p.x,y+p.y,z0+h+.0),rotation=(0,0,g)); q=bpy.context.object; q.scale=(.66,.66,.05); bpy.ops.object.transform_apply(scale=True,location=False,rotation=False); m=q.modifiers.new('b','BEVEL'); m.width=.02; m.segments=2; q.data.materials.append(lat); bpy.ops.mesh.primitive_uv_sphere_add(radius=.13,location=(x+p.x,y+p.y,z0+h+.04)); bpy.context.object.data.materials.append(lat); bpy.ops.object.shade_smooth()
    livro(-7.6,3.2,.35,4.4,5.8,.85,0); livro(-7.4,3.4,.12,3.9,5.2,.7,.85)
    # vela
    cera=material('cera',hexc('#f3e6c4'),.45,sub=(.6,(1,.6,.3),.35)); cilindro(s,1.15,.16,lat,(6.6,3.6,.1),bev=.06); cilindro(s,.62,.35,lat,(6.6,3.6,.3),bev=.08); cilindro(s,.46,2.6,cera,(6.6,3.6,1.7),bev=.10); cilindro(s,.025,.28,material('p',(.01,.01,.01),.9),(6.6,3.6,3.1),bev=.001)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.16,location=(6.6,3.6,3.42)); fl=bpy.context.object; fl.scale=(.75,.75,2.1); fm=bpy.data.materials.new('fl'); fm.use_nodes=True; nt=fm.node_tree; nt.nodes.clear(); e=nt.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value=(1,.55,.16,1); e.inputs[1].default_value=9; ou=nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(e.outputs[0],ou.inputs[0]); fl.data.materials.append(fm)
    l=bpy.data.lights.new('v','POINT'); l.energy=900; l.color=(1,.6,.25); l.shadow_soft_size=.25; q=bpy.data.objects.new('v',l); q.location=(6.6,3.6,4.0); s.collection.objects.link(q)
    if mais:  # a cena em pé tem mais mesa à vista: ficha, lápis, mapa enrolado e mais dados
        cu=lambda X,Y:.03+.02*np.sin(X*6)+1.6*np.clip(X-.38,0,1)**1.4*np.clip(Y+.1,0,1)
        grade(s,6.6,8.8,60,80,cu,imgmat('fi',BASE+'gl/ficha.png',.8),(-2.3,-10.4,.03),.20); grade(s,6.6,8.8,60,80,cu,imgmat('fi2',BASE+'gl/ficha.png',.8),(-2.9,-10.7,.005),.06)
        ro=math.radians(90); g=-.95; cilindro(s,.17,5.2,material('la',hexc('#1f5f80'),.3,verniz=.6),(2.9,-7.6,.2),rot=(ro,0,g),bev=.02,seg=6); v=Vector((math.sin(g)*-1,math.cos(g),0)).normalized()
        bpy.ops.mesh.primitive_cone_add(radius1=.17,radius2=.02,depth=.62,location=(2.9+v.x*2.9,-7.6+v.y*2.9,.2),rotation=(-ro,0,g)); bpy.context.object.data.materials.append(material('po',hexc('#e3bd85'),.7)); cilindro(s,.175,.4,lat,(2.9-v.x*2.6,-7.6-v.y*2.6,.2),rot=(ro,0,g))
        for y,z,rr,l,h in ((8.3,.62,.62,10.5,'#e8d2a0'),(9.6,.52,.52,8.5,'#dcc08a')): cilindro(s,rr,l,material('rolo'+h,hexc(h),.85),(1.4,y,z),rot=(0,ro,.10 if h=='#e8d2a0' else -.05),bev=.03); cilindro(s,rr+.03,.55,material('fita',hexc('#8e0a05'),.5,verniz=.3),(1.4,y,z),rot=(0,ro,.10 if h=='#e8d2a0' else -.05),bev=.02)
        por(6,-1.7,6.3,'5',.9,.72); por(6,-.2,6.7,'3',.2,.72); por(20,3.3,6.2,'12',-.4,.85,(.80,-.06,0)); por(8,4.6,-9.8,'5',1.1,.78); por(10,5.7,-6.9,'3',.7,.82)
        for x,y,k in ((6.9,-10.9,3),(-7.6,-7.4,2),(-6.7,-8.0,1)):
            for j in range(k): cilindro(s,.52,.13,lat,(x+r.normal(0,.05),y+r.normal(0,.05),.09+j*.135),imgmat('m',OUT+f'mo-{mo[(j+k)%5]}.png',.32,.85) if j==k-1 else None,.03,rot=(0,0,r.uniform(0,6)))
    tirar(s,nome); i=Image.open(OUT+nome+'.png').convert('RGB'); i.save(OUT+nome+'.webp',quality=78,method=6); return os.path.getsize(OUT+nome+'.webp')//1024
if __name__=='__main__':
    for k in sys.argv[1:]:
        t=time.time(); r=logo() if k=='logo' else icone(10,True) if k=='d100' else icone(int(k[1:])) if k[0]=='d' and k[1:].isdigit() else heroi('capa-teste',800,560,(0,-13.5,11.5),(0,-.5,.7),42,24) if k=='teste' else heroi('capa-larga',1300,1500,(0,-12.5,19),(0,-1.2,.2),38,36,-.16,True) if k=='larga' else heroi('capa-teste',650,750,(0,-12.5,19),(0,-1.2,.2),38,10,-.16,True) if k=='teste2' else heroi('capa',1200,900,(0,-13.5,11.5),(0,-.45,.7),43,48)
        print(k,r,round(time.time()-t),'s',flush=True)
