import os,sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
N=800; P=60
def per(n,b=1.6,sem=0,lo=0,hi=1e9,ax=1,ay=1):  # ruído que se repete sem emenda; b = suavidade; ax/ay esticam
    r=np.random.default_rng(sem); f=np.fft.fft2(r.standard_normal((n,n))); fy=np.fft.fftfreq(n)[:,None]*n*ay; fx=np.fft.fftfreq(n)[None]*n*ax; k=np.hypot(fx,fy); k[0,0]=1; a=k**-b*(k>=lo)*(k<=hi); a[0,0]=0; z=np.real(np.fft.ifft2(f*a)); return z/z.std()
def tpt(n,pts):  # distâncias aos dois pontos mais próximos, com repetição
    from scipy.spatial import cKDTree
    al=np.vstack([pts+[i*n,j*n] for i in (-1,0,1) for j in (-1,0,1)]); Y,X=np.mgrid[0:n,0:n]; d,i=cKDTree(al).query(np.c_[X.ravel()+.5,Y.ravel()+.5],k=2); return d[:,0].reshape(n,n),d[:,1].reshape(n,n),(i[:,0]%len(pts)).reshape(n,n)
def mist(a,b,t): t=np.clip(t,0,1)[...,None]; return np.asarray(a)*(1-t)+np.asarray(b)*t
def foto(nome,z,cor,rug,met=None,q=80,am=20,luz=.5,sl=1.5,verniz=None,larg=N,n=N,sun=(-.55,.62,.62)):
    w=lambda a: np.pad(a,[(P,P),(P,P)]+[(0,0)]*(a.ndim-2),mode='wrap'); m=n+2*P; z=w(z); s=cena(m,m,am,luz,False); camera(s,m/100,m/100); sol(s,sl,8,sun); s.cycles.max_bounces=2; s.cycles.use_auto_tile=False
    relevo(s,z,w(cor),np.zeros((m,m)) if met is None else w(met),w(rug),np.ones((m,m)),verniz=None if verniz is None else w(verniz),ao_=False); tirar(s,nome)
    i=Image.open(OUT+nome+'.png').convert('RGB').crop((P,P,P+n,P+n)); i=i if larg==n else i.resize((larg,larg),Image.LANCZOS); i.save(OUT+nome+'.png'); i.save(OUT+nome+'.webp',quality=q,method=6); return os.path.getsize(OUT+nome+'.webp')//1024
def tabuas(n,larg,c1,c2,sem,junta=2.2,vert=True,comp=(300,520),nos=6):
    r=np.random.default_rng(sem); Y,X=np.mgrid[0:n,0:n]+.5; z=np.zeros((n,n)); cor=np.zeros((n,n,3)); k=n//larg; base=per(n,1.25,sem,ax=.5,ay=9); fino=per(n,.75,sem+1,lo=14,ax=.7,ay=26); onda=per(n,2.4,sem+2,ax=.8,ay=2.2)
    d=np.full((n,n),99.)
    for i in range(k):
        a,b=i*larg,(i+1)*larg; dx=np.minimum(np.abs(X-a),np.abs(X-b)); dx=np.where((X>=a)&(X<b),dx,99); off=r.integers(0,n); L=n/2 if comp is None else n/r.integers(1,3); yy=((Y+off)%n)%L; dy=np.minimum(yy,L-yy); idx=(((Y+off)%n)//L).astype(int); m=(X>=a)&(X<b)
        des=r.integers(0,n,4); tom=r.normal(0,.16,4); xx=(X-(a+b)/2)
        for j in range(int(round(n/L))):
            q=m&(idx==j); f=np.roll(base,(des[j],des[-1-j]),(0,1)); g=np.roll(fino,(des[j],des[j]),(0,1)); an=np.sin((xx*r.uniform(.13,.24)+np.roll(onda,des[j],0)*2.6+r.uniform(0,6)))  # anéis alongados
            t=.45+tom[j]+.13*f+.17*g+.15*an; cc=mist(c1,c2,t); cor[q]=cc[q]; z[q]=(.010*g-.010*an+r.normal(0,.012))[q]
        d=np.where(m,np.minimum(dx,dy),d)
    v=suave(d,junta*.35,junta*1.5); z=z+.10*(v-1)+.02*np.minimum(d,8)/8; cor=cor*(.30+.70*v)[...,None]; return z,cor,v,d
def mesa():
    z,c,v,d=tabuas(N,160,hexc('#a5683a'),hexc('#5d3218'),11); return foto('mesa',z*1.1,c,np.full((N,N),.40)+.06*per(N,1,5),verniz=np.full((N,N),.25),q=76)
def madeira():
    z,c,v,d=tabuas(N,100,hexc('#c08a54'),hexc('#7f5029'),21); X,Y=np.meshgrid(np.arange(N)+.5,np.arange(N)+.5); return foto('t-madeira',z*1.3,c,np.full((N,N),.6),q=74)
def papel():
    n=512; f=per(n,.35,1,lo=20); g=per(n,1.9,2); h=per(n,.9,3,lo=6); cor=mist(hexc('#fbf4e3'),hexc('#efe1c2'),.36+.17*g+.07*h); fib=np.zeros((n,n)); r=np.random.default_rng(4)
    for _ in range(150):
        x,y,a=r.uniform(0,n),r.uniform(0,n),r.uniform(0,6.28); cu=r.normal(0,.05)
        for t in range(r.integers(8,30)): a+=cu; x+=math.cos(a); y+=math.sin(a); fib[int(y)%n,int(x)%n]=1
    fib=nd.gaussian_filter(fib,.7,mode='wrap'); cor=mist(cor,hexc('#b99a63'),fib*.55); s=np.clip(cor,0,1); s=np.where(s<=.0031308,s*12.92,1.055*s**(1/2.4)-.055); s=s*(1+.012*f[...,None])
    i=Image.fromarray((np.clip(s,0,1)*255).astype(np.uint8)); i.save(OUT+'papel.png'); i.save(OUT+'papel.webp',quality=72,method=6); return os.path.getsize(OUT+'papel.webp')//1024
def pergaminho():
    n=N; g=per(n,2.0,12); g2=per(n,1.5,13); f=per(n,.7,14,lo=16); cor=mist(hexc('#f8e6bd'),hexc('#d9b477'),.34+.17*g+.10*g2+.05*f); man=np.clip(g2-1.25,0,1); cor=mist(cor,hexc('#a87b41'),man*.16); z=.0045*f+.03*g+.007*per(n,1.4,15,lo=8); Y,X=np.mgrid[0:n,0:n]+.5
    fib=np.clip(per(n,.9,17,lo=40)-1.1,0,1); cor=mist(cor,hexc('#8f6532'),fib*.35)
    return foto('t-pergaminho',z*1.1,cor,np.full((n,n),.85),q=74)
def pedra():
    n=N; r=np.random.default_rng(8); gr=10; pts=[]; jr=[]
    c=n/gr; livre=np.ones((gr,gr),bool); dono=np.zeros((gr,gr),int); k=0; tam={}
    for y in range(gr):
        for x in range(gr):
            if not livre[y,x]: continue
            w,h=[(1,1),(2,1),(1,2),(2,2)][r.choice(4,p=[.38,.24,.2,.18])]; w=min(w,gr-x); h=min(h,gr-y)
            while not livre[y:y+h,x:x+w].all():
                if w>1: w-=1
                else: h-=1
            livre[y:y+h,x:x+w]=False; tam[k]=(x*c,y*c,w*c,h*c); k+=1
    ox,oy=per(n,1.7,41)*2.2,per(n,1.7,42)*2.2; Y,X=np.mgrid[0:n,0:n]+.5; X=X+ox; Y=Y+oy; z=np.full((n,n),-.30); cor=np.ones((n,n,3))*hexc('#6a6354'); d=np.full((n,n),-9.); f=per(n,1.3,43); g=per(n,.5,44,lo=20); g3=per(n,1.0,48,lo=3)
    for q,(x,y,w,h) in tam.items():
        for i in (-n,0,n):
            for j in (-n,0,n):
                dd=-caixa_r(X-(x+w/2)-i,Y-(y+h/2)-j,w/2-2.6,h/2-2.6,7+r.uniform(0,4)); m=dd>0
                if m.any():
                    rr=np.random.default_rng(q); t=rr.normal(0,.17); in1,in2=rr.normal(0,.0007,2); z=np.where(m,.02+rr.normal(0,.04)+.17*np.sqrt(np.clip(1-np.clip(1-dd/9,0,1)**2,0,1))+(X-x-i)*in1+(Y-y-j)*in2,z); cc=mist(hexc('#c6c0b2'),hexc('#908a80'),.45+t+.17*f+.05*g); cc=mist(cc,hexc('#b09f7c'),rr.uniform(0,.5)); cor=np.where(m[...,None],cc,cor); d=np.maximum(d,dd)
    z=z+.009*g+.022*per(n,1.0,49,lo=6)+.035*f+.06*np.clip(g3,-3,-1.3); musgo=np.clip(per(n,1.6,45)-.7,0,1)*np.clip(1-d/9,0,1); cor=mist(cor,hexc('#5f7434'),musgo*1.1); z=z+.05*musgo*np.abs(per(n,.3,46,lo=40))
    return foto('t-pedra',z*1.25,cor,np.full((n,n),.8),q=70)
def areia():
    n=N; Y,X=np.mgrid[0:n,0:n]+.5; w=per(n,2.6,51)*17+per(n,1.7,52)*4; fa=(Y*13/n+X*3/n)*2*np.pi+w*.075*2*np.pi*.6; on=np.sin(fa); on=np.where(on>0,on**1.0,on*.7); am=.55+.45*np.clip(per(n,2.2,53)*.6+.3,0,1); g=per(n,.25,54,lo=60); f=per(n,2.0,55); z=.16*on*am+.022*g+.10*f; cor=mist(hexc('#eed09a'),hexc('#cf9f5c'),.42+.13*f-.20*on*am+.05*g); r=np.random.default_rng(5)
    for _ in range(70):
        x,y,a=r.uniform(0,n),r.uniform(0,n),r.uniform(1.6,6)**1.0; e=r.uniform(.6,1); th=r.uniform(0,3); dx=(X-x+n/2)%n-n/2; dy=(Y-y+n/2)%n-n/2; u=(dx*np.cos(th)+dy*np.sin(th))/a; v=(-dx*np.sin(th)+dy*np.cos(th))/(a*e); q=np.clip(1-u*u-v*v,0,1); z=z+np.sqrt(q)*a*.017; cor=np.where((q>0)[...,None],hexc(['#a98a62','#8c7354','#c9b189'][r.integers(3)]),cor)
    return foto('t-areia',z,cor,np.full((n,n),.95),q=66,sl=1.7)
def agua():
    n=N; r=np.random.default_rng(6); p=r.uniform(0,n,(80,2)); w1,w2=per(n,2.6,61)*16,per(n,2.6,62)*16
    from scipy.spatial import cKDTree
    al=np.vstack([p+[i*n,j*n] for i in (-1,0,1) for j in (-1,0,1)]); Y,X=np.mgrid[0:n,0:n]+.5; t=cKDTree(al); d,_=t.query(np.c_[(X+w1).ravel(),(Y+w2).ravel()],k=2); e=(d[:,1]-d[:,0]).reshape(n,n); c1=np.exp(-e/4.5); p2=r.uniform(0,n,(260,2)); al=np.vstack([p2+[i*n,j*n] for i in (-1,0,1) for j in (-1,0,1)]); d,_=cKDTree(al).query(np.c_[(X+w2).ravel(),(Y+w1).ravel()],k=2); c2=np.exp(-(d[:,1]-d[:,0]).reshape(n,n)/3.2)
    f=per(n,2.2,63); cor=mist(hexc('#2f8ba3'),hexc('#125066'),.5+.2*f); cor=mist(cor,hexc('#9fe0dd'),nd.gaussian_filter(c1,3.2,mode='wrap')*.62+nd.gaussian_filter(c2,2.6,mode='wrap')*.22); z=.16*per(n,3.0,64,lo=3)+.035*per(n,2.6,65,lo=12)
    return foto('t-agua',z*1.4,cor,np.full((n,n),.16),q=66,verniz=np.full((n,n),.6),sl=1.1)
def grama():
    n=N; m=n+2*P; s=cena(m,m,24,.55,False); s.cycles.max_bounces=3; camera(s,m/100,m/100); sol(s,1.5,8,(-.55,.62,.62)); r=np.random.default_rng(7); f=per(n,2.1,71); g=per(n,1.2,72,lo=5)
    k=90000; x=r.uniform(0,n,k); y=r.uniform(0,n,k); ff=f[y.astype(int),x.astype(int)]; gg=g[y.astype(int),x.astype(int)]
    # leque de folhas: cada folha é um triângulo dobrado
    ang=gg*1.4+ff*.8+r.normal(0,.85,k)+.6; L=r.uniform(9,21,k)*(1+.15*ff); W=r.uniform(1.0,1.9,k); H=r.uniform(.05,.17,k); V=[];C=[]
    tons=np.clip(.45+.17*ff+r.normal(0,.2,k),0,1); a,b,c=hexc('#9dbb52'),hexc('#4d7a2c'),hexc('#2f5a22'); cor=np.where((tons<.5)[:,None],a*(1-tons[:,None]*2)+b*tons[:,None]*2,b*(2-tons[:,None]*2)+c*(tons[:,None]*2-1))
    vs=[];cs=[]
    for i in (-1,0,1):
        for j in (-1,0,1):
            X=x+i*n; Y=y+j*n; q=(X>-P-25)&(X<n+P+25)&(Y>-P-25)&(Y<n+P+25); X,Y,A,l,w,h,cc=X[q]-n/2,n/2-Y[q],ang[q],L[q],W[q],H[q],cor[q]; dx,dy=np.cos(A),np.sin(A); nx,ny=-dy*w,dx*w
            p0=np.c_[X-nx,Y-ny,h*100*.05]; p1=np.c_[X+nx,Y+ny,h*100*.05]; mx,my=X+dx*l*.55,Y+dy*l*.55; p2=np.c_[mx+nx*.8,my+ny*.8,h*100]; p3=np.c_[mx-nx*.8,my-ny*.8,h*100]; p4=np.c_[X+dx*l,Y+dy*l,h*100*.72]
            vs.append(np.stack([p0,p1,p2,p3,p4],1)/100); cs.append(cc)
    V=np.concatenate(vs); cc=np.concatenate(cs); nb=len(V); v=V.reshape(-1,3).astype(np.float32); o=np.arange(nb)*5; faces=np.concatenate([np.c_[o,o+1,o+2],np.c_[o,o+2,o+3],np.c_[o+3,o+2,o+4]]); me=bpy.data.meshes.new('g'); me.vertices.add(len(v)); me.vertices.foreach_set('co',v.ravel()); me.loops.add(len(faces)*3); me.loops.foreach_set('vertex_index',faces.ravel().astype(np.int32)); me.polygons.add(len(faces)); me.polygons.foreach_set('loop_start',np.arange(0,len(faces)*3,3,dtype=np.int32)); me.update(calc_edges=True)
    ca=me.color_attributes.new('c','FLOAT_COLOR','POINT'); c4=np.ones((nb*5,4),np.float32); c4[:,:3]=np.repeat(cc,5,0)*np.tile(np.array([.55,.55,1,1,1.25]),nb)[:,None]; ca.data.foreach_set('color',c4.ravel()); mt=bpy.data.materials.new('g'); mt.use_nodes=True; nt=mt.node_tree; at=nt.nodes.new('ShaderNodeVertexColor'); at.layer_name='c'; pb=nt.nodes['Principled BSDF']; nt.links.new(at.outputs[0],pb.inputs['Base Color']); pb.inputs['Roughness'].default_value=.55; me.materials.append(mt); s.collection.objects.link(bpy.data.objects.new('g',me))
    w=np.pad(mist(hexc('#3d5a26'),hexc('#2d441c'),.5+.2*f),[(P,P),(P,P),(0,0)],mode='wrap'); relevo(s,np.zeros((m,m)),w,np.zeros((m,m)),np.ones((m,m)),np.ones((m,m)))
    # florzinhas e pedras
    fl=[]; Yg,Xg=np.mgrid[0:m,0:m]
    tirar(s,'t-grama'); i=Image.open(OUT+'t-grama.png').convert('RGB').crop((P,P,P+n,P+n)); i.save(OUT+'t-grama.png'); i.save(OUT+'t-grama.webp',quality=62,method=6); return os.path.getsize(OUT+'t-grama.webp')//1024
def couro():
    n=512; r=np.random.default_rng(9); p=r.uniform(0,n,(5200,2)); d1,d2,i=tpt(n,p); e=d2-d1; z=.055*np.clip(e/3.2,0,1)**.6+.02*per(n,1.5,91); cor=mist(hexc('#6b2f1c'),hexc('#3f1a0f'),.42+.18*per(n,1.9,92)-.25*(np.clip(e/3,0,1)-.6)); return foto('couro',z,cor,np.full((n,n),.42),q=66,n=n,larg=n,verniz=np.full((n,n),.12))
def ladrilho():  # piso de saguão antigo: octógonos claros, um por casa, e quadradinhos pretos nos encontros
    n=N; c=80; Y,X=np.mgrid[0:n,0:n]+.5; r=np.random.default_rng(14); u=(X%c)-c/2; v=(Y%c)-c/2; oc=np.maximum(np.maximum(np.abs(u),np.abs(v))-(c/2-1.5),(np.abs(u)+np.abs(v)-(c-15.5))*.7071); ux=((X+c/2)%c)-c/2; vy=((Y+c/2)%c)-c/2; qd=(np.abs(ux)+np.abs(vy)-13.2)*.7071
    i=(X//c).astype(int); j=(Y//c).astype(int); i2=((X+c/2)//c).astype(int)%10; j2=((Y+c/2)//c).astype(int)%10; tom=r.normal(0,.16,(10,10)); inc=r.normal(0,.0009,(2,10,10)); alt=r.normal(0,.012,(10,10)); f=per(n,1.6,91); g=per(n,.6,92,lo=24); m=per(n,2.1,93)
    claro=mist(hexc('#d9cfb9'),hexc('#b3a78e'),.42+tom[j,i]+.14*f+.05*g); preto=mist(hexc('#2e2a27'),hexc('#171514'),.5+.2*f); junta=hexc('#6d6455'); cor=np.ones((n,n,3))*junta; z=np.full((n,n),-.07); a=suave(-oc,0,1.6); b=suave(-qd,0,1.6)
    cor=pinta(cor,a,claro); cor=pinta(cor,b,preto); z=z+(a+b)*.07+a*(u*inc[0][j,i]+v*inc[1][j,i]+alt[j,i])+b*alt[j2,i2]*.8; suj=np.clip(m-.55,0,1)*.5; cor=mist(cor,hexc('#4f4638'),suj*(1-.5*b))
    tr=np.abs(per(n,1.45,94)); racha=np.clip(1-tr/.010,0,1)*(per(n,2.2,95)>.9)*a; z=z-.05*racha; cor=mist(cor,hexc('#3a3329'),racha*.8); return foto('t-ladrilho',z,cor,.34+.10*np.clip(m,0,2)+.03*g,q=68,verniz=(a+b)*.25)
def concreto():
    n=N; f=per(n,1.8,101); g=per(n,.6,102,lo=12); h=per(n,1.3,103); cor=mist(hexc('#9a9892'),hexc('#5d5d5a'),.48+.16*f+.07*g+.06*h); z=.012*g+.05*f+.012*h; r=np.random.default_rng(6); Y,X=np.mgrid[0:n,0:n]+.5
    for _ in range(260):
        x,y,a=r.uniform(0,n),r.uniform(0,n),r.uniform(1.2,3.6); dx=(X-x+n/2)%n-n/2; dy=(Y-y+n/2)%n-n/2; q=np.clip(1-(dx*dx+dy*dy)/a**2,0,1); z=z-.05*np.sqrt(q); cor=mist(cor,hexc('#3b3b39'),q*.6)
    for eixo in (X,Y): d=np.abs(((eixo)%(n/2))-1.5); jn=np.clip(1-np.minimum(d,n/2-d)/2.6,0,1); z=z-.10*jn; cor=mist(cor,hexc('#2c2c2b'),jn*.85)
    man=np.clip(per(n,2.0,104)-.75,0,1); cor=mist(cor,hexc('#34322f'),man*.42); fer=np.clip(per(n,1.9,105)-1.35,0,1); cor=mist(cor,hexc('#7a4a2c'),fer*.5)
    tr=np.abs(per(n,1.5,106)); racha=np.clip(1-tr/.012,0,1)*(per(n,2.4,107)>.75); z=z-.10*racha; cor=mist(cor,hexc('#1f1f1e'),racha*.9); return foto('t-concreto',z*1.1,cor,np.full((n,n),.85),q=66)
def asfalto():
    n=N; r=np.random.default_rng(12); p=r.uniform(0,n,(26000,2)); d1,d2,i=tpt(n,p); e=d2-d1; tom=r.random(26000)[i]; f=per(n,1.9,111); cor=mist(hexc('#55565a'),hexc('#1f2022'),.55+.12*f+(tom-.5)*.5); cl=(tom>.93)[...,None]; cor=np.where(cl,cor*1.7,cor); z=.05*np.clip(e/2.2,0,1)**.6+.03*(tom-.5)+.05*f
    man=np.clip(per(n,2.2,112)-.9,0,1); cor=mist(cor,hexc('#121214'),man*.6); tr=np.abs(per(n,1.5,113)); racha=np.clip(1-tr/.014,0,1)*(per(n,2.4,114)>.55); z=z-.14*racha; cor=mist(cor,hexc('#0c0c0d'),racha); rem=per(n,2.6,115)>1.35; b=nd.gaussian_filter(rem.astype(float),2,mode='wrap'); cor=mist(cor,hexc('#1b1b1d'),b*.55)
    return foto('t-asfalto',z,cor,.72-.25*man,q=62)
T={'mesa':mesa,'papel':papel,'couro':couro,'t-madeira':madeira,'t-pergaminho':pergaminho,'t-pedra':pedra,'t-areia':areia,'t-agua':agua,'t-grama':grama,'t-ladrilho':ladrilho,'t-concreto':concreto,'t-asfalto':asfalto}
if __name__=='__main__':
    for k in sys.argv[1:] or T: t=time.time(); print(k,T[k](),'KB',round(time.time()-t),'s',flush=True)
