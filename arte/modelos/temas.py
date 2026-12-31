# Peças dos outros visuais da mesa. Uso: python temas.py anos20|sombrio [peças]. Mesmas medidas da fantasia, para o CSS servir aos três.
import os,sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import lib, objetos, texturas
from botoes import *
from texturas import per,mist,foto,tabuas,tpt
TEMA=sys.argv[1] if len(sys.argv)>1 else 'anos20'
for m in (lib,sys.modules['botoes'],objetos,texturas): m.OUT=BASE+f'out-{TEMA}/'
OUT=lib.OUT; os.makedirs(OUT,exist_ok=True)

# ---------------- anos 1920: laca preta, celuloide, esmalte verde e ouro velho ----------------
VELHO=hexc('#dfc083'); NIQUEL=hexc('#cfcdc6'); LACA=hexc('#191512'); CELUL=hexc('#f6ecd2'); VERDE=hexc('#0e5443'); BORDO=hexc('#8a1a1c')
def tecla(fundo,aro=NIQUEL,css=48,aba=3.0,fio=None):  # tecla de máquina de escrever: disco sob vidro, aro de níquel
    ra=css/2-2
    def f(R,X,Y,n):
        d=R-ra; alfa=1-suave(d,-.15,.2); z=.11*cordao(R,ra-aba/2,aba/2); v=suave(-d,aba*.96,aba*1.12); z=z*(1-v)+v*(.045-.028*np.sqrt(np.clip(1-(R/(ra-aba))**2,0,1))); m=1-v
        cor=pinta(np.ones((n,n,3))*fundo,m,aro); met=m.copy(); r=.42*(1-m)+m*(.16+.04*ruido(n,n,24,1))
        if fio is not None: mm=np.clip(cordao(R,ra-aba-2.2,.45)*1.6,0,1); cor=pinta(cor,mm,fio); met=np.maximum(met,mm*.8)
        return z,cor,met,r,alfa,v
    return f
def baquelite(R,X,Y,n):  # botão de volume: baquelite canelada com tampa dourada
    th=np.arctan2(Y,X); ra=16-.55*(.5+.5*np.cos(th*22))*suave(R,11,14); d=R-ra; alfa=1-suave(d,-.15,.2); z=.16*borda(d,4.5); c=suave(-(R-7.6),-.2,.3); z=z*(1-c)+c*(.17+.05*np.sqrt(np.clip(1-(R/8)**2,0,1))); z=z-.03*cordao(R,8.4,.6); cor=pinta(np.ones((n,n,3))*hexc('#2a1712'),c,VELHO); return z,cor,c,.2+.05*c,alfa,1-c
def disco(R,X,Y,n):  # disco de telefone de 1920, com o d20 na etiqueta do meio
    d=R-38; alfa=1-suave(d,-.2,.25); z=.05+.10*cordao(R,36.2,1.8); esm=suave(-(R-34.2),0,.5); z=z*(1-esm)+esm*(.085+.02*borda(R-34.2,2)); cor=pinta(np.ones((n,n,3))*VELHO,esm,LACA); met=1-esm; ver=esm.copy(); r=.2*np.ones((n,n))
    furos=np.zeros((n,n)); aros=np.zeros((n,n))
    for k in range(10):
        a=math.radians(38+k*31.5); q=np.hypot(X-25.4*math.cos(a),Y-25.4*math.sin(a)); furos=np.maximum(furos,1-suave(q,5.0,5.25)); aros=np.maximum(aros,cordao(q,5.75,.65))
    z=z*(1-furos)+furos*.012; cor=pinta(cor,furos,CELUL); r=r*(1-furos)+.5*furos; ver=ver*(1-furos); ar=np.clip(aros*1.6,0,1); z=z+.03*aros; cor=pinta(cor,ar,VELHO); met=np.maximum(met,ar)
    c=1-suave(R,16.4,16.7); z=z*(1-c)+c*.10+.05*cordao(R,16.6,1.1); ca=np.clip(cordao(R,16.6,1.1)*1.6,0,1); cor=pinta(cor,c,hexc('#a01f1d')); met=met*(1-c); cor=pinta(cor,ca,VELHO); met=np.maximum(met,ca); ver=np.maximum(ver*(1-c),c)
    g=glifo('d20',int(26*E),n); D=dist(nd.gaussian_filter(g,.8))/E; mg=suave(D,-.05,.18); z=z+.030*mg; cor=pinta(cor,mg,hexc('#f4dda6')); r=r*(1-mg)+.34*mg; ver=ver*(1-mg)
    # trava do dedo
    al,bl=X*math.cos(math.radians(8))+Y*math.sin(math.radians(8)),-X*math.sin(math.radians(8))+Y*math.cos(math.radians(8)); t=caixa_r(al-29.5,bl,7.2,1.7,1.6); mt=1-suave(t,-.12,.15); z=z*(1-mt)+mt*(.17+.05*np.clip(1+t/1.7,-1,0)*-1); cor=pinta(cor,mt,NIQUEL); met=met*(1-mt)+mt; r=r*(1-mt)+.16*mt; ver=ver*(1-mt)
    return z,cor,met,r,alfa,ver
def anel_deco(vez):
    def f(R,X,Y,n):
        th=np.arctan2(Y,X); ex,inn=29.0,23.2; q=np.abs(((th/(np.pi/2)+.5)%1)-.5)*(np.pi/2)*R  # distância até o eixo mais próximo
        lb=np.where(vez,1,.6); ponta=(q<2.6*(1+(ex-R)*.10))&(R<ex+(6.6 if vez else 2.6))&(R>inn); degr=(q<5.0)&(R<ex+(3.6 if vez else 1.4))&(R>inn); corpo=(R<ex)&(R>inn); mk=(corpo|ponta|degr).astype(float); D=dist(nd.gaussian_filter(mk,1.2))/E; alfa=suave(D,-.12,.18)
        z=.04+.05*np.clip(D/.8,0,1); z=z+.045*cordao(R,28.0,.9)*corpo+.045*cordao(R,24.2,.8)*corpo; esm=suave(R,25.3,25.5)*(1-suave(R,26.7,26.9)); z=z-.02*esm
        raio=.5+.5*np.cos(th*(48 if vez else 36)); linhas=esm*(raio>.80); cor=np.ones((n,n,3))*VELHO; cor=pinta(cor,esm*(1-linhas),hexc('#0b3d31') if vez else LACA); met=1-esm*(1-linhas); r=.2+.05*ruido(n,n,24,2); v=esm*(1-linhas)
        if vez:
            for a in (0,math.pi/2,math.pi,-math.pi/2):
                gx,gy=29.6*math.cos(a),29.6*math.sin(a); u=(X-gx)*math.cos(a)+(Y-gy)*math.sin(a); w=-(X-gx)*math.sin(a)+(Y-gy)*math.cos(a); k=np.maximum(np.abs(u)-3.6,np.abs(w)-1.9); g=1-suave(k,-.1,.1); z=z*(1-g)+g*(.10+.06*np.clip(-k/1.2,0,1)); cor=pinta(cor,g,hexc('#0c8a63')); met=met*(1-g); r=r*(1-g)+.06*g; v=np.maximum(v,g)
        return z,cor,met,r,alfa,v
    return f
def corda20():  # friso de leques
    w,h=24*E,10*E; X,Y=malha(w,h); X=X/E; Y=Y/E; xm=((X/12+.5)%1-.5)*12; base=4.0; z=.03+.05*cordao(np.abs(Y),4.3,.6)*(np.abs(Y)>3); R=np.hypot(xm,Y-3.4)
    for r0 in (1.6,3.3,5.0): z=np.maximum(z,.03+.055*cordao(R,r0,.62)*(Y<3.4)*(R<6))
    xs=((X/12)%1-.5)*12; R2=np.hypot(xs,Y+3.4); z=np.maximum(z,.03+.045*cordao(R2,1.5,.6)*(Y>-3.4)); alfa=1-suave(np.abs(Y)-4.7,-.1,.15); fundo=suave(-(z-.045),-.012,.006); cor=pinta(np.ones((h,w,3))*VELHO,fundo,LACA)
    s=cena(72,30,96,.5); camera(s,w/100,h/100); sol(s,1.15); relevo(s,z*E/3,cor,1-fundo,np.full((h,w),.24),alfa,lw=w/100,lh=h/100); tirar(s,'corda'); return salvar('corda',72)
def moldura20():  # laca preta em degraus, com cantoneiras de letreiro
    L=200; n=L*E//2; e=E/2; X,Y=malha(n,n); X=X/e; Y=Y/e; d=caixa_d(X,Y,99,99,5); A=22; alfa=(1-suave(d,-.3,.3))*(1-suave(-d,A-.3,A+.3)); t=np.clip(-d/A,0,1)
    z=np.interp(t,[0,.03,.17,.19,.42,.44,.66,.68,.9,1],[0,.20,.20,.15,.15,.10,.10,.15,.15,.02])*1.35; cor=np.ones((n,n,3))*LACA; met=np.zeros((n,n)); r=np.full((n,n),.16); ver=np.ones((n,n))
    for c,l in ((3.9,.75),(9.4,.75),(A-2.3,1.7)): f=cordao(-d,c,l); m=np.clip(f*2,0,1); z=z+f*.09; cor=pinta(cor,m,VELHO); met=np.maximum(met,m); ver=ver*(1-m)
    ax,ay=99-np.abs(X),99-np.abs(Y); q=np.maximum(ax,ay); s1=np.minimum(ax,ay); lim=np.select([s1<5.5,s1<10.5,s1<15.5],[44,36,28],20); cq=(q<lim)&(d<-.4)&(-d<A-.2); D=dist(cq)/e; mc=suave(D,-.2,.4); th=np.arctan2(ay,ax); Rk=np.hypot(ax,ay); raio=np.cos(th*28); zc=.27+.05*np.clip(D/1.4,0,1)+.035*np.clip(raio,-.2,1)*(Rk>12)*suave(D,2.0,2.6)
    for px,py,rr in ((8.5,8.5,5.2),): k=np.hypot(ax-px,ay-py); zc=zc+.11*np.sqrt(np.clip(1-(k/rr)**2,0,1))-.03*cordao(k,rr+1.1,.8)
    z=z*(1-mc)+zc*mc; cor=pinta(cor,mc,VELHO); esc=mc*suave(D,2.0,2.4)*(raio<-.35)*(Rk>12); cor=pinta(cor,esc,hexc('#6b5128')); met=np.maximum(met,mc); r=r*(1-mc)+(.22+.05*ruido(n,n,30,9))*mc; ver=ver*(1-mc)
    s=cena(L*2,L*2,96,.5); camera(s,n/100,n/100); sol(s,1.15); relevo(s,z*e/3*1.6,cor,met,r,alfa,verniz=ver); tirar(s,'moldura'); return salvar('moldura',L*2,86)
def vinil(nome,css=68):  # disco de 78 rotações com a figura no selo
    def f(R,X,Y,n):
        ra=css/2-2; d=R-ra; alfa=1-suave(d,-.15,.2); lab=1-suave(R,20.6,20.9); z=.05*borda(d,.8)+.02; sul=.5+.5*np.cos(R*2*np.pi/.95); z=z+.007*sul*(R>22)*(R<ra-1.4)-.01*cordao(R,25.8,.45); z=z*(1-lab)+lab*.075
        cor=pinta(np.ones((n,n,3))*hexc('#1a1614'),lab,hexc('#8f1d1d')); r=np.where(lab>.5,.5,.20+.06*sul); met=np.zeros((n,n)); fl=np.clip(cordao(R,19.2,.5)*1.6,0,1); cor=pinta(cor,fl,VELHO)
        g=glifo(nome,int(29*E),n); D=dist(nd.gaussian_filter(g,.9))/E; m=suave(D,-.08,.15); z=z+.02*m; cor=pinta(cor,m,hexc('#f3dca4')); met=np.maximum(met,m*.35); return z,cor,met,r,alfa,(1-lab)*.9
    return redonda('mo-'+nome,css,css/2,f,luz=.6,sl=1.3)
def emblema_de(nome,glf,cor,rug=.25,metal=1,css=46,esc=.92):
    def f(R,X,Y,n):
        g=glifo(glf,int(n*esc),n); D=dist(nd.gaussian_filter(g,1.2))/E; alfa=suave(D,-.12,.16); z=.13*np.clip(D/1.5,0,1)**.62; z=nd.gaussian_filter(z,.9); return z,np.ones((n,n,3))*cor,np.full((n,n),float(metal)),rug+.05*ruido(n,n,30,1),alfa,np.zeros((n,n))
    return redonda('ic-'+nome,css,css/2,f)
def espinha():  # parquete em espinha de peixe, para a escrivaninha
    n=800; B=100; T=50; r=np.random.default_rng(3); Y,X=np.mgrid[0:n,0:n]+.5; k=(X//B).astype(int); xl=X-k*B; lado=np.where(k%2==0,1,-1); u=(Y+lado*(xl-B/2))%n; j=(u//T).astype(int); ul=u-j*T
    f=per(n,1.3,31,ax=.6,ay=9); g=per(n,.75,32,lo=14,ax=.8,ay=26); des=r.integers(0,n,(8,16)); tom=r.normal(0,.2,(8,16)); iu=(u+des[k%8,j%16]).astype(int)%n; ix=(xl*2+des[(k+3)%8,j%16]).astype(int)%n
    a=f[iu,ix]; b=g[iu,ix]; an=np.sin(ul*.42+a*1.6+des[k%8,j%16]); t=.46+tom[k%8,j%16]+.12*a+.14*b+.10*an; cor=mist(hexc('#7a4a30'),hexc('#2f170e'),t); d=np.minimum(np.minimum(xl,B-xl),np.minimum(ul,T-ul)*.72); v=suave(d,.6,2.4); z=.008*b-.006*an+.07*(v-1)+r.normal(0,.010,(8,16))[k%8,j%16]+.015*np.minimum(d,6)/6; cor=cor*(.32+.68*v)[...,None]
    return foto('mesa',z*1.1,cor,np.full((n,n),.30)+.05*per(n,1,5),verniz=np.full((n,n),.45),q=76,luz=.42,sl=1.3)
def papel_de(c1,c2,fibra,forca,sem=1,extra=None):
    n=512; f=per(n,.35,sem,lo=20); g=per(n,1.9,sem+1); h=per(n,.9,sem+2,lo=6); cor=mist(c1,c2,.36+.17*g+.07*h); fib=np.zeros((n,n)); r=np.random.default_rng(sem+3)
    for _ in range(170):
        x,y,a=r.uniform(0,n),r.uniform(0,n),r.uniform(0,6.28); cu=r.normal(0,.05)
        for t in range(r.integers(6,24)): a+=cu; x+=math.cos(a); y+=math.sin(a); fib[int(y)%n,int(x)%n]=1
    fib=nd.gaussian_filter(fib,.7,mode='wrap'); cor=mist(cor,fibra,fib*forca)
    if extra is not None: cor=extra(cor,n)
    s=np.clip(cor,0,1); s=np.where(s<=.0031308,s*12.92,1.055*s**(1/2.4)-.055); s=s*(1+.014*f[...,None]); i=Image.fromarray((np.clip(s,0,1)*255).astype(np.uint8)); i.save(OUT+'papel.png'); return 0
def couro_de(c1,c2,grao=5200,rug=.42,alto=.055,ver=.12):
    n=512; r=np.random.default_rng(9); p=r.uniform(0,n,(grao,2)); d1,d2,i=tpt(n,p); e=d2-d1; z=alto*np.clip(e/3.2,0,1)**.6+.02*per(n,1.5,91); cor=mist(c1,c2,.42+.18*per(n,1.9,92)-.25*(np.clip(e/3,0,1)-.6)); return foto('couro',z,cor,np.full((n,n),rug),q=66,n=n,larg=n,verniz=np.full((n,n),ver))
def dado_de(n,a,b,f,num,fonte,rug=.35,metal=.35,cento=False):
    objetos.FONTE=fonte; objetos.FT.clear(); s=cena(192,192,96,.62); tam={4:1.62,6:1.86,8:1.78}.get(n,2.1); c=camera(s,tam,tam); c.location.y={4:.16}.get(n,0); sol(s,1.3)
    objetos.dado(s,n,hexc(a),hexc(b),1.0,face=f,rot=(.27,.19,0) if n!=4 else (.55,.2,0),ouro=objetos.material('n2',hexc(num),rug,metal),cento=cento); nome='d100' if cento else f'd{n}'; tirar(s,nome); return salvar(nome,192,86)

ANOS20={
 'bt-forte':lambda:botao('bt-forte',VERDE,.24,aro=VELHO,aro_px=2.6,forma='d',raio=6,filete=VELHO),
 'bt-dano':lambda:botao('bt-dano',BORDO,.24,aro=VELHO,aro_px=2.6,forma='d',raio=6,filete=VELHO),
 'bt-claro':lambda:botao('bt-claro',CELUL,.42,aro=VELHO,aro_px=1.6,forma='d',raio=6,verniz=.35,filete=hexc('#a8905a'),luz=(.56,1.3)),
 'bt-escuro':lambda:botao('bt-escuro',LACA,.22,aro=VELHO,aro_px=1.8,forma='d',raio=6,verniz=.9,filete=VELHO,luz=(.5,1.15)),
 'bt-ouro':lambda:botao('bt-ouro',hexc('#e6c06a'),.34,aro=VELHO,aro_px=2.2,forma='d',raio=6,verniz=.3,metal_f=.5,filete=hexc('#8a6a2c'),luz=(.6,1.35)),
 'pino':lambda:redonda('pino',48,22,tecla(CELUL,fio=hexc('#b59a62')),.56,1.3), 'pino-forte':lambda:redonda('pino-forte',48,22,tecla(VERDE,fio=VELHO)), 'pino-escuro':lambda:redonda('pino-escuro',48,22,tecla(LACA,fio=hexc('#8f7a50'))),
 'puxador':lambda:redonda('puxador',36,16,baquelite), 'anel':lambda:redonda('anel',64,30,anel_deco(False)), 'anel-vez':lambda:redonda('anel-vez',72,30,anel_deco(True)), 'selo':lambda:redonda('selo',84,38,disco),
 'corda':corda20,'moldura':moldura20,'mesa':espinha,'papel':lambda:papel_de(hexc('#f5ecd6'),hexc('#e2d4b1'),hexc('#8c7a52'),.5,11),'couro':lambda:couro_de(hexc('#2c3b33'),hexc('#131c18')),
 **{'ic-'+k:(lambda k=k,g=g:emblema_de(k,g,VELHO)) for k,g in (('mesa','mesa'),('chat','telefone'),('ficha','pasta'),('escudo','lupa'),('som','gramofone'))},
 **{'mo-'+k:(lambda k=k:vinil(k)) for k in ('espadas','porta','trovao','tambores','moedas','magia','rugido','sino','passos','vitoria')},
 **{('d100' if c else f'd{n}'):(lambda n=n,a=a,b=b,f=f,num=num,c=c:dado_de(n,a,b,f,num,'limelight',cento=c)) for n,a,b,f,num,c in ((4,'#0f6a4f','#07352a','4','#f3dca4',0),(6,'#f3e8cd','#d9c79c','6','#2a1a12',0),(8,'#b5651d','#5a2c0c','8','#fbe6b4',0),(10,'#1c1917','#3a322b','7','#e9cd8c',0),(12,'#33506b','#172a3c','12','#f3dca4',0),(20,'#8a1a1c','#430a0c','20','#f3dca4',0),(10,'#5b4433','#2c1e15','00','#f3dca4',1))},
}

# ---------------- sombrio: equipamento de gravação, borracha, metal escovado e LED vermelho ----------------
CHUMBO=hexc('#5a5e64'); PRETO=hexc('#141518'); GRAFITE=hexc('#393d43'); VERM=hexc('#c4121a'); OSSO=hexc('#e9e4d8'); FITA=hexc('#f4bd0e')
def borracha(fundo,css=48,ver=.0,rug=.62):  # tecla redonda de filmadora
    ra=css/2-2
    def f(R,X,Y,n):
        d=R-ra; alfa=1-suave(d,-.15,.2); m=1-suave(-d,3.0,3.3); z=.07*borda(d,1.4)*m; z=z-.05*cordao(R,ra-3.6,.6); t=suave(-(R-(ra-4.1)),0,2.4); z=z+(1-m)*t*(.10+.03*np.sqrt(np.clip(1-(R/ra)**2,0,1))); cor=pinta(np.ones((n,n,3))*fundo,m,CHUMBO); esc=np.clip(cordao(R,ra-3.6,.7)*1.3,0,1); cor=pinta(cor,esc,hexc('#060607')); return z,cor,m*(1-esc),rug*(1-m)+.34*m+.05*ruido(n,n,8,2),alfa,np.full((n,n),float(ver))*(1-m)
    return f
def fader(R,X,Y,n):  # botão de volume serrilhado, com o risco branco
    th=np.arctan2(Y,X); ra=16-.5*(np.cos(th*30)>.1)*suave(R,12,13.4); d=R-ra; alfa=1-suave(d,-.15,.2); z=.17*borda(d,2.4); c=1-suave(R,11.6,12); z=z-.03*c+.02*cordao(R,12.0,.6); cor=np.ones((n,n,3))*hexc('#2a2c30'); cor=pinta(cor,c,hexc('#3b3e44')); ri=(1-suave(np.abs(X),.95,1.15))*(Y<-2.5)*(R<11); cor=pinta(cor,ri,OSSO); return z,cor,c*.6*(1-ri),.42+.05*ruido(n,n,10,1),alfa,np.zeros((n,n))
def gravar(R,X,Y,n):  # o botão vermelho de gravar, com o d20 gravado
    th=np.arctan2(Y,X); ra=38-.7*(np.cos(th*44)>.2)*suave(R,33.6,35); d=R-ra; alfa=1-suave(d,-.2,.25); z=.13*borda(d,2.4); col=1-suave(-(R-32.6),0,.4); z=z*col+(1-col)*.03; led=np.clip(cordao(R,31.0,1.0)*1.5,0,1); cor=pinta(np.ones((n,n,3))*PRETO,col,CHUMBO); met=col.copy(); r=.36+.05*ruido(n,n,14,1); cor=pinta(cor,led,hexc('#ff3b30')); z=z+.02*led
    c=1-suave(R,28.9,29.3); dome=.06+.17*np.sqrt(np.clip(1-(R/33)**2,0,1)); z=z*(1-c)+c*dome*suave(-(R-29.3),0,1.6); cor=pinta(cor,c,VERM); met=met*(1-c); r=r*(1-c)+.22*c; v=c.copy()
    g=glifo('d20',int(38*E),n); D=dist(nd.gaussian_filter(g,.8))/E; mg=suave(D,-.05,.2)*c; z=z-.022*mg; cor=pinta(cor,mg,hexc('#fff1e6')); r=r*(1-mg)+.5*mg; v=v*(1-mg); return z,cor,met,r,alfa,v
def lente(vez):
    def f(R,X,Y,n):
        ex,inn=(30.6 if vez else 29.4),23.2; th=np.arctan2(Y,X); me=(ex+inn)/2; l=(ex-inn)/2; ser=.45*(np.cos(th*60)>.1)*suave(R,ex-2.2,ex-1.6); d=np.abs(R-me)-l+ser*(R>me); alfa=1-suave(d,-.15,.2); z=.05+.05*suave(-(R-(ex-2.4)),0,.6)+.03*cordao(R,inn+.8,.8); cor=np.ones((n,n,3))*hexc('#24262a'); met=np.full((n,n),.7); r=.38+.05*ruido(n,n,12,2); v=np.zeros((n,n))
        k=24; te=np.abs(((th*k/(2*np.pi)+.5)%1-.5)*(2*np.pi*me/k)); gr=(te<.36)*(np.abs(R-(inn+2.7))<np.where(np.abs(((th*6/(2*np.pi)+.5)%1-.5))<.09,1.2,.65)); cor=pinta(cor,nd.gaussian_filter(gr.astype(float),1),OSSO)
        q=np.hypot(X,Y+(ex-2.0)) if not vez else None
        if vez: g=np.clip(cordao(R,ex-2.4,1.5)*1.7,0,1); z=z+.05*cordao(R,ex-2.4,1.5); cor=pinta(cor,g,hexc('#ff2a22')); met=met*(1-g); r=r*(1-g)+.12*g; v=g
        else: g=1-suave(q,1.0,1.25); cor=pinta(cor,g,hexc('#ff2a22')); met=met*(1-g); z=z+.05*g
        return z,cor,met,r,alfa,v
    return f
def corda00():  # tira de borracha canelada com fio vermelho
    w,h=24*E,10*E; X,Y=malha(w,h); X=X/E; Y=Y/E; z=.02+.055*np.sqrt(np.clip(np.cos(X*2*np.pi/3),0,1))*(np.abs(Y)<2.7); z=np.maximum(z,.075*cordao(np.abs(Y),3.9,.8)*(np.abs(Y)>3)); cor=np.ones((h,w,3))*hexc('#1b1c1f'); f=((np.abs(Y)>3.1)).astype(float); cor=pinta(cor,f,CHUMBO); ve=np.clip(cordao(Y,-3.9,.8)*1.5,0,1); cor=pinta(cor,ve,VERM); alfa=1-suave(np.abs(Y)-4.7,-.1,.15)
    s=cena(72,30,96,.5); camera(s,w/100,h/100); sol(s,1.15); relevo(s,z*E/3,cor,f*(1-ve),np.full((h,w),.42),alfa,lw=w/100,lh=h/100); tirar(s,'corda'); return salvar('corda',72)
def parafuso(ax,ay,px,py,rr,giro):
    k=np.hypot(ax-px,ay-py); m=1-suave(k,rr-.2,rr+.1); u=(ax-px)*math.cos(giro)+(ay-py)*math.sin(giro); w=-(ax-px)*math.sin(giro)+(ay-py)*math.cos(giro); fe=((np.abs(u)<rr*.16)&(np.abs(w)<rr*.62))|((np.abs(w)<rr*.16)&(np.abs(u)<rr*.62)); return m,.05*np.sqrt(np.clip(1-(k/(rr*1.25))**2,0,1))-.06*nd.gaussian_filter(fe.astype(float),1.2),cordao(k,rr+.7,.7)
def moldura00():  # carcaça de monitor: plástico preto, rampa até o vidro, parafuso em cada canto
    L=200; n=L*E//2; e=E/2; X,Y=malha(n,n); X=X/e; Y=Y/e; d=caixa_r(X,Y,99,99,8); A=22; alfa=(1-suave(d,-.3,.3))*(1-suave(-d,A-.3,A+.3)); t=np.clip(-d/A,0,1); z=np.interp(t,[0,.05,.1,.52,.56,.6,.95,1],[0,.15,.19,.19,.15,.17,.03,.0])*1.35+.003*per(n,.4,71,lo=60); cor=mist(hexc('#2b2d31'),hexc('#1c1d20'),suave(t,.5,.62)); met=np.zeros((n,n)); r=np.where(t<.55,.55,.3); ver=np.zeros((n,n))
    fv=np.clip(cordao(-d,A-1.0,.8)*1.6,0,1); cor=pinta(cor,fv,hexc('#74787f')); met=np.maximum(met,fv); ax,ay=99-np.abs(X),99-np.abs(Y); m,zz,aro=parafuso(ax,ay,9.5,9.5,4.3,.5); z=z*(1-m)+m*(.22+zz*1.6)-.05*aro; cor=pinta(cor,m,hexc('#8b8f96')); cor=pinta(cor,np.clip(aro,0,1)*(1-m)*.8,hexc('#0b0b0c')); met=np.maximum(met,m); r=r*(1-m)+.32*m
    s=cena(L*2,L*2,96,.5); camera(s,n/100,n/100); sol(s,1.15); relevo(s,z*e/3*1.6,cor,met,r,alfa,verniz=ver); tirar(s,'moldura'); return salvar('moldura',L*2,86)
def almofada(nome,css=68):  # pad de borracha de sampler com a figura acesa
    def f(R,X,Y,n):
        d=caixa_r(X,Y,css/2-3,css/2-3,6); alfa=1-suave(d,-.15,.2); z=.05*borda(d,1.0); t=suave(-d,2.4,5.0); z=z-.03*cordao(-d,2.2,.6)+.12*t; cor=pinta(np.ones((n,n,3))*hexc('#26282c'),t,hexc('#3a3d42')); g=glifo(nome,int(38*E),n); D=dist(nd.gaussian_filter(g,.9))/E; m=suave(D,-.08,.15); z=z-.02*m; cor=pinta(cor,m,hexc('#ff4a3a')); return z,cor,np.zeros((n,n)),.60-.25*m+.05*ruido(n,n,9,len(nome)),alfa,.4*m
    return redonda('mo-'+nome,css,css/2,f,luz=.6,sl=1.3)
def aco():  # tampo de metal escovado, riscado e manchado
    n=800; r=np.random.default_rng(2); esc=per(n,.55,81,lo=6,ax=.35,ay=22); g=per(n,1.9,82); h=per(n,1.3,83); cor=mist(hexc('#4a4e54'),hexc('#24262a'),.5+.16*g+.09*esc); z=.006*esc+.05*per(n,3,84); ris=Image.new('L',(n*3,n*3)); from PIL import ImageDraw; dr=ImageDraw.Draw(ris)
    for _ in range(90):
        x,y=r.uniform(0,n,2); a=r.normal(0,.5) if r.random()<.6 else r.uniform(0,3.1); c=r.uniform(20,190); cu=r.normal(0,.0016); p=[(x,y)]
        for t in range(24): a+=cu*c/24*8; x+=math.cos(a)*c/24; y+=math.sin(a)*c/24; p.append((x,y))
        for i in (0,1,2):
            for j in (0,1,2): dr.line([(q[0]+i*n,q[1]+j*n) for q in p],fill=int(r.uniform(60,230)),width=1 if r.random()<.8 else 2)
    ri=np.asarray(ris)[n:2*n,n:2*n]/255.; ri=nd.gaussian_filter(ri,.55); z=z-.035*ri; cor=mist(cor,hexc('#a3a7ad'),ri*.55); fer=np.clip(h-1.25,0,1)*np.clip(per(n,.8,85,lo=8)+.6,0,1); cor=mist(cor,hexc('#5b3420'),fer*.55); met=np.clip(1-fer*1.3,0,1)*.75
    return foto('mesa',z*1.1,cor,.46+.05*esc*.4+.25*np.clip(fer,0,1),met=met,q=74,luz=.5,sl=1.2)
def papel00():
    def malha_(cor,n):  # quadriculado apagado de base de corte
        y,x=np.mgrid[0:n,0:n]; g=((x%32==0)|(y%32==0)).astype(float)*.30+((x%128==0)|(y%128==0)).astype(float)*.35; return mist(cor,hexc('#4d5259'),np.clip(g,0,.6))
    return papel_de(hexc('#212327'),hexc('#191b1e'),hexc('#3a3e44'),.45,21,malha_)
SOMBRIO={
 'bt-forte':lambda:botao('bt-forte',VERM,.22,aro=CHUMBO,aro_px=2.4,forma='r',raio=8,verniz=1,arq=.03,aro_rug=.36),
 'bt-claro':lambda:botao('bt-claro',GRAFITE,.6,aro=hexc('#7b8088'),aro_px=1.3,forma='r',raio=7,verniz=0,luz=(.5,1.15),aro_rug=.4),
 'bt-escuro':lambda:botao('bt-escuro',PRETO,.4,aro=CHUMBO,aro_px=2.0,forma='r',raio=7,verniz=.25,aro_rug=.38),
 'bt-ouro':lambda:botao('bt-ouro',FITA,.42,aro=hexc('#3a3d42'),aro_px=2.2,forma='r',raio=7,verniz=.35,luz=(.56,1.25),aro_rug=.4),
 'bt-verde':lambda:botao('bt-verde',hexc('#1d7a3c'),.24,aro=CHUMBO,aro_px=2.4,forma='r',raio=8,verniz=1,arq=.03,aro_rug=.36),
 'pino':lambda:redonda('pino',48,22,borracha(hexc('#4a4e55')),.52,1.2), 'pino-forte':lambda:redonda('pino-forte',48,22,borracha(VERM,ver=.9,rug=.3)), 'pino-escuro':lambda:redonda('pino-escuro',48,22,borracha(hexc('#1d1f22'))),
 'puxador':lambda:redonda('puxador',36,16,fader), 'anel':lambda:redonda('anel',64,30,lente(False)), 'anel-vez':lambda:redonda('anel-vez',72,30,lente(True)), 'selo':lambda:redonda('selo',84,38,gravar),
 'corda':corda00,'moldura':moldura00,'mesa':aco,'papel':papel00,'couro':lambda:couro_de(hexc('#2a2c30'),hexc('#141517'),grao=9000,rug=.5,alto=.05,ver=0),
 **{'ic-'+k:(lambda k=k,g=g:emblema_de(k,g,hexc('#c9ccd1'),.34)) for k,g in (('mesa','planta'),('chat','celular'),('ficha','cracha'),('escudo','lanterna'),('som','fone'))},
 **{'mo-'+k:(lambda k=k:almofada(k)) for k in ('espadas','porta','trovao','tambores','moedas','magia','rugido','sino','passos','vitoria')},
 **{('d100' if c else f'd{n}'):(lambda n=n,a=a,b=b,f=f,num=num,c=c:dado_de(n,a,b,f,num,'estencil',.5,0,cento=c)) for n,a,b,f,num,c in ((4,'#2b2e33','#121316','4','#ff4a3a',0),(6,'#d8d4c8','#b4ae9e','6','#16171a',0),(8,'#2b2e33','#121316','8','#f4f0e6',0),(10,'#4c5259','#23262a','7','#f4f0e6',0),(12,'#17181a','#33363b','12','#ff4a3a',0),(20,'#b0121a','#4a0508','20','#fff1e6',0),(10,'#17181a','#33363b','00','#f4bd0e',1))},
}
PECAS={'anos20':ANOS20,'sombrio':SOMBRIO}[TEMA]
if __name__=='__main__':
    for k in sys.argv[2:] or PECAS: t=time.time(); print(TEMA,k,PECAS[k](),round(time.time()-t),'s',flush=True)
