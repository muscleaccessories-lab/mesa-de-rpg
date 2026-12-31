# Peças da tela: cada peça é um relevo (altura por ponto) com material por ponto, fotografado de cima no Blender.
import bpy, numpy as np, os, math, time
from PIL import Image
from scipy import ndimage as nd
BASE=os.path.join(os.path.dirname(os.path.abspath(__file__)),'trabalho',''); OUT=BASE+'out/'  # rascunhos ficam em trabalho/, fora do repositório
for _d in ('out','gl','ft'): os.makedirs(BASE+_d,exist_ok=True)
lin=lambda c: np.where(np.asarray(c,float)<=.04045,np.asarray(c,float)/12.92,((np.asarray(c,float)+.055)/1.055)**2.4)
hexc=lambda h: lin([int(h[i:i+2],16)/255 for i in (1,3,5)])

def ceu(forte=1.0):
    """Estúdio: janela grande no alto à esquerda, rebatedor à direita e faixas para o metal ter o que refletir."""
    H,W=256,512; y,x=np.mgrid[0:H,0:W]; el=(y/H-.5)*180; az=(x/W-.5)*360
    im=np.zeros((H,W,4),np.float32); base=.16+.34*np.clip((el+5)/95,0,1)
    im[...,0]=base*1.02; im[...,1]=base*.97; im[...,2]=base*.92; im[...,3]=1
    def caixa(a,e,la,le,c,s=6):
        da=np.abs((az-a+180)%360-180); m=1/(1+np.exp((da-la)/s))*1/(1+np.exp((np.abs(el-e)-le)/(s*.6)))
        for i in range(3): im[...,i]+=m*c[i]
    caixa(135,48,38,16,(7,6.6,6)); caixa(-30,38,22,9,(1.7,1.8,2.0)); caixa(-120,22,14,30,(1.1,1.0,.9),4); caixa(60,16,8,30,(.9,.85,.8),3)
    im[...,:3]*=forte
    b=bpy.data.images.new('ceu',W,H,float_buffer=True,alpha=True); b.pixels.foreach_set(im.ravel()); b.update(); return b

def cena(w,h,amostras=96,forte=1.0,transparente=True):
    bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene
    s.render.engine='CYCLES'; s.cycles.samples=amostras; s.cycles.use_denoising=True; s.cycles.max_bounces=6
    s.render.resolution_x=w; s.render.resolution_y=h; s.render.resolution_percentage=100
    s.render.film_transparent=transparente; s.render.image_settings.file_format='PNG'; s.render.image_settings.color_mode='RGBA'
    s.view_settings.view_transform='Standard'; s.view_settings.look='None'
    wd=bpy.data.worlds.new('w'); s.world=wd; wd.use_nodes=True; nt=wd.node_tree; nt.nodes.clear()
    e=nt.nodes.new('ShaderNodeTexEnvironment'); e.image=ceu(forte); bg=nt.nodes.new('ShaderNodeBackground'); o=nt.nodes.new('ShaderNodeOutputWorld')
    nt.links.new(e.outputs[0],bg.inputs[0]); nt.links.new(bg.outputs[0],o.inputs[0])
    return s
def camera(s,larg,alt):
    c=bpy.data.cameras.new('c'); c.type='ORTHO'; c.ortho_scale=max(larg,alt); c.clip_end=100; o=bpy.data.objects.new('c',c); o.location=(0,0,20); s.collection.objects.link(o); s.camera=o; return o
def sol(s,f=2.2,ang=12,dire=(-.55,.62,.8),cor=(1,.96,.9)):
    l=bpy.data.lights.new('l','SUN'); l.energy=f; l.angle=math.radians(ang); l.color=cor; o=bpy.data.objects.new('l',l); import mathutils
    o.rotation_euler=mathutils.Vector(dire).to_track_quat('Z','Y').to_euler(); s.collection.objects.link(o)

def imagem(nome,a,cor=False):
    a=np.asarray(a,np.float32)
    if a.ndim==2: a=np.dstack([a]*3)
    h,w=a.shape[:2]; b=np.ones((h,w,4),np.float32); b[...,:3]=a[...,:3]
    i=bpy.data.images.new(nome,w,h,float_buffer=True); i.colorspace_settings.name='Non-Color'; i.pixels.foreach_set(b[::-1].ravel()); i.update(); return i

def relevo(s,z,cor,metal,rug,alfa,brilho=None,sub=None,luzp=None,lw=None,lh=None,verniz=None,ao_=True):
    """z em unidades de cena; a peça ocupa lw x lh, centrada. Fora do alfa a peça não existe."""
    h,w=z.shape; lw=lw or w/100; lh=lh or h/100
    xs=np.linspace(-lw/2,lw/2,w); ys=np.linspace(lh/2,-lh/2,h); X,Y=np.meshgrid(xs,ys)
    v=np.dstack([X,Y,z]).reshape(-1,3).astype(np.float32); idx=np.arange(w*h).reshape(h,w)
    q=np.dstack([idx[1:,:-1],idx[1:,1:],idx[:-1,1:],idx[:-1,:-1]]).reshape(-1,4)
    viva=(alfa>0.002); viva=nd.binary_dilation(viva,iterations=2); kv=(viva[1:,:-1]|viva[1:,1:]|viva[:-1,1:]|viva[:-1,:-1]).ravel(); q=q[kv]
    m=bpy.data.meshes.new('m'); m.vertices.add(len(v)); m.vertices.foreach_set('co',v.ravel()); n=len(q)
    m.loops.add(n*4); m.loops.foreach_set('vertex_index',q.ravel().astype(np.int32)); m.polygons.add(n); m.polygons.foreach_set('loop_start',np.arange(0,n*4,4,dtype=np.int32)); 
    uv=m.uv_layers.new(name='u'); U=np.dstack([(X/lw+.5),(Y/lh+.5)]).reshape(-1,2)[q.ravel()]; uv.data.foreach_set('uv',U.astype(np.float32).ravel()); m.update(calc_edges=True); m.validate()
    m.polygons.foreach_set('use_smooth',np.ones(len(m.polygons),dtype=bool))
    mt=bpy.data.materials.new('mt'); mt.use_nodes=True; nt=mt.node_tree; p=nt.nodes['Principled BSDF']
    def tex(nome,a):
        t=nt.nodes.new('ShaderNodeTexImage'); t.image=imagem(nome,a); t.interpolation='Linear'; t.extension='EXTEND'; return t.outputs[0]
    # sujeira nos cantos: escurece onde o relevo se fecha
    ao=nt.nodes.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value=.16; ao.samples=12
    mr=nt.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value=.35; mr.inputs[2].default_value=.95; mr.inputs[3].default_value=.30; mr.inputs[4].default_value=1; 
    if ao_: nt.links.new(ao.outputs['AO'],mr.inputs[0])
    else: mr.inputs[0].default_value=1
    mx=nt.nodes.new('ShaderNodeVectorMath'); mx.operation='SCALE'; nt.links.new(tex('cor',cor),mx.inputs[0]); nt.links.new(mr.outputs[0],mx.inputs['Scale']); nt.links.new(mx.outputs[0],p.inputs['Base Color'])
    nt.links.new(tex('metal',metal),p.inputs['Metallic']); nt.links.new(tex('rug',rug),p.inputs['Roughness']); nt.links.new(tex('alfa',np.clip(alfa,0,1)),p.inputs['Alpha'])
    if verniz is not None: nt.links.new(tex('verniz',verniz),p.inputs['Coat Weight']); p.inputs['Coat Roughness'].default_value=.08
    if sub: p.inputs['Subsurface Weight'].default_value=sub[0]; p.inputs['Subsurface Radius'].default_value=sub[1]; p.inputs['Subsurface Scale'].default_value=sub[2]
    m.materials.append(mt); o=bpy.data.objects.new('o',m); s.collection.objects.link(o); return o
def tirar(s,nome):
    s.render.filepath=OUT+nome+'.png'; bpy.ops.render.render(write_still=True)

# ---- formas ----
def malha(w,h): return np.meshgrid(np.arange(w)+.5-w/2,np.arange(h)+.5-h/2)
def caixa_r(X,Y,lx,ly,r):  # distância com sinal até um retângulo de cantos redondos (negativo dentro)
    qx=np.abs(X)-lx+r; qy=np.abs(Y)-ly+r; return np.hypot(np.maximum(qx,0),np.maximum(qy,0))+np.minimum(np.maximum(qx,qy),0)-r
def caixa_c(X,Y,lx,ly,r):  # cantos cortados para dentro, como etiqueta antiga
    d=np.maximum(np.abs(X)-lx,np.abs(Y)-ly); c=r-np.hypot(np.abs(X)-lx,np.abs(Y)-ly); return np.maximum(d,c)
def caixa_d(X,Y,lx,ly,r):  # cantos em degraus, como letreiro de cinema antigo
    ax,ay=np.abs(X)-lx,np.abs(Y)-ly; return np.maximum.reduce([ax,ay,np.minimum(ax+r,ay+r*.45),np.minimum(ax+r*.45,ay+r)])
suave=lambda d,a,b: (lambda t:t*t*(3-2*t))(np.clip((d-a)/(b-a),0,1))
borda=lambda d,l: np.sqrt(np.clip(1-np.clip(1+d/l,0,1)**2,0,1))  # quarto de círculo: 0 na beira, 1 depois de l para dentro
cordao=lambda d,c,l: np.sqrt(np.clip(1-((d-c)/l)**2,0,1))      # filete meia-cana centrado em c
def ruido(w,h,esc,sem=0,oit=4,per=False):
    r=np.random.default_rng(sem); s=np.zeros((h,w)); t=0
    for o in range(oit):
        e=max(1,esc/2**o); gh,gw=max(2,int(h/e)+3),max(2,int(w/e)+3); g=r.standard_normal((gh,gw)); s+=nd.zoom(g,((h+2*e)/gh+.01,(w+2*e)/gw+.01),order=3,mode='nearest')[:h,:w]/2**o; t+=1/2**o
    return s/t
def glifo(nome,lado,larg):  # máscara do glifo, com lado final `lado` px centrada numa tela larg x larg
    i=Image.open(BASE+f'gl/{nome}.png').convert('L').resize((lado,lado),Image.LANCZOS); a=np.zeros((larg,larg)); o=(larg-lado)//2; a[o:o+lado,o:o+lado]=np.asarray(i)/255; return a
def dist(m): return nd.distance_transform_edt(m>.5)-nd.distance_transform_edt(m<=.5)
def pinta(base,mascara,c):
    m=np.clip(mascara,0,1)[...,None]; return base*(1-m)+np.asarray(c)*m
LATAO=hexc('#d9a441'); LATAO2=hexc('#b27a2a'); PRATA=hexc('#c9ccd2')
def salvar(nome,larg,q=88):
    i=Image.open(OUT+nome+'.png').convert('RGBA'); i.thumbnail((larg,larg*4),Image.LANCZOS); i.save(OUT+nome+'.webp',quality=q,method=6,alpha_quality=92); return os.path.getsize(OUT+nome+'.webp')
OURO=hexc('#f0b954'); OURO2=hexc('#cf963a')
