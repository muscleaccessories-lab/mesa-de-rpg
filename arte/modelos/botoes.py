import os,sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
# 1 px de tela = 6 px do relevo; a foto sai em 3 px por px de tela
E=6
def botao(nome,fundo,rug_f,aro=LATAO,aro_px=3.2,raio=7,lado=56,forma='c',verniz=1,arq=.0,metal_f=0,cravo=False,filete=None,sem=1,tex=None,luz=(.5,1.15),aro_rug=.24):
    n=lado*E; X,Y=malha(n,n); d={'c':caixa_c,'d':caixa_d,'r':caixa_r}[forma](X,Y,n/2-2*E,n/2-2*E,raio*E)
    alfa=1-suave(d,-1,1.2); w=aro_px*E
    z=borda(d,w*.5)*.10                                             # aro
    z=np.where(d<-w*.5,.10-.0*d,z); vale=suave(-d,w*.95,w*1.25)
    z=z*(1-vale)+vale*.035
    miolo=suave(-d,w*1.25,w*1.25+5*E); z=z+vale*miolo*(.055+arq)        # miolo abaulado
    cor=np.ones((n,n,3))*fundo; r=np.full((n,n),rug_f); met=np.full((n,n),float(metal_f))
    if tex is not None: cor,z,r=tex(X,Y,cor,z,r,vale)
    m=1-vale; cor=pinta(cor,m,aro); met=met*(1-m)+m; r=r*(1-m)+m*(aro_rug+.05*ruido(n,n,30,sem))
    if filete is not None:
        f=cordao(-d,w*1.25+3.4*E,.55*E); z=z+f*.018; mm=np.clip(f*1.5,0,1); cor=pinta(cor,mm,filete); met=met*(1-mm)+mm; r=r*(1-mm)+.26*mm
    if cravo:  # um cravo de latão em cada canto recortado
        k=n/2-2*E-1.1*E; rr=np.hypot(np.abs(X)-k,np.abs(Y)-k); c=np.sqrt(np.clip(1-(rr/(2.9*E))**2,0,1)); mc=suave(-rr,-2.95*E,-2.7*E); z=np.maximum(z*(1-mc),c*.17); alfa=np.maximum(alfa,mc); cor=pinta(cor,mc,aro); met=np.maximum(met,mc); r=r*(1-mc)+.2*mc; vale=vale*(1-mc)
    z=z+.0016*ruido(n,n,60,sem+3)*m
    s=cena(lado*3,lado*3,96,luz[0]); camera(s,n/100,n/100); sol(s,luz[1])
    relevo(s,z*E/3,cor,met,r,alfa,verniz=np.full((n,n),float(verniz))*vale); tirar(s,nome); return salvar(nome,lado*3)

OURO=hexc('#f0b954'); OURO2=hexc('#cf963a')
def redonda(nome,css,raio,perfil,luz=.5,sl=1.15,am=96,q=88):
    """Peça redonda. perfil(R,X,Y,n) devolve z,cor,metal,rug,alfa,verniz com R em px de tela."""
    n=css*E; X,Y=malha(n,n); R=np.hypot(X,Y)/E; z,cor,met,r,alfa,v=perfil(R,X/E,Y/E,n); s=cena(css*3,css*3,am,luz); camera(s,n/100,n/100); sol(s,sl)
    relevo(s,z*E/3,cor,met,r,alfa,verniz=v); tirar(s,nome); return salvar(nome,css*3,q)
def botaozinho(fundo,aro,css=48,rug=.4,verniz=.4,serr=0):
    ra=css/2-2
    def f(R,X,Y,n):
        d=R-ra; alfa=1-suave(d,-.15,.2); a=2.6; z=borda(d,a*.5)*.10; v=suave(-d,a*.95,a*1.3); z=z*(1-v)+v*.03
        if serr: z=z+(1-v)*.012*np.cos(np.arctan2(Y,X)*serr)*suave(-d,.2,1)
        mi=suave(-d,a*1.3,a*1.3+7); z=z+v*mi*.075; m=1-v; cor=pinta(np.ones((n,n,3))*fundo,m,aro); met=m.copy(); r=np.full((n,n),rug)*(1-m)+m*.24
        fl=cordao(-d,a*1.3+2.6,.5); z=z+fl*.014; mm=np.clip(fl*1.4,0,1); cor=pinta(cor,mm,aro); met=np.maximum(met,mm); r=r*(1-mm)+.25*mm
        return z,cor,met,r,alfa,np.full((n,n),float(verniz))*v
    return f
def anel(gemas):
    def f(R,X,Y,n):
        ex,inn=29.4,23.2; me=(ex+inn)/2; l=(ex-inn)/2; d=np.abs(R-me)-l; alfa=1-suave(d,-.15,.2); th=np.arctan2(Y,X)
        z=.05+.05*cordao(R,ex-1.1,1.1)+.05*cordao(R,inn+.9,.9)
        k=48; te=((th*k/(2*np.pi)+.5)%1-.5)*(2*np.pi*me/k); c=np.sqrt(np.clip(1-(te**2+(R-me)**2)/1.55**2,0,1)); z=z+.085*c*(np.abs(R-me)<1.6)
        cor=np.ones((n,n,3))*OURO; met=np.ones((n,n)); r=.22+.05*ruido(n,n,24,2); v=np.zeros((n,n))
        for a in gemas:
            gx,gy=me*np.cos(a),me*np.sin(a); q=np.hypot(X-gx,Y-gy); b=1-suave(q,4.0,4.3); z=np.where(b>0,z*(1-b)+b*(.09+.05*cordao(q,3.6,.7)),z); g=1-suave(q,2.9,3.1); z=z+g*.12*np.sqrt(np.clip(1-(q/3.2)**2,0,1)); cor=pinta(cor,g,hexc('#c00d12')); met=met*(1-g); r=r*(1-g)+.08*g; v=np.maximum(v,g); alfa=np.maximum(alfa,b)
        return z,cor,met,r,alfa,v
    return f
def selo(R,X,Y,n):
    th=np.arctan2(Y,X); on=0
    for k,a,f in ((3,.9,.4),(5,.8,1.9),(8,.55,.7),(13,.3,2.6),(21,.14,1.1)): on=on+a*np.cos(k*th+f)
    ra=36.5+on*1.15; d=R-ra; alfa=1-suave(d,-.2,.25); z=.16*np.clip(1-np.clip(1+d/6.5,0,1)**2.4,0,1)**.55
    dc=R-28.2; fundo=suave(-dc,0,1.8); z=z*(1-fundo)+fundo*.065; z=z+.03*cordao(R,29.6,1.5)+.022*cordao(R,25.4,.55)
    g=glifo('d20',int(42*E),n); D=dist(g)/E; z=z+.050*np.clip(D/1.15,0,1)**.7*(D>0); z=z+.006*ruido(n,n,70,5)+.0025*ruido(n,n,16,6)
    cor=np.ones((n,n,3))*hexc('#c2160f'); return z,cor,np.zeros((n,n)),.30+.06*ruido(n,n,40,3),alfa,np.full((n,n),.5)
def emblema(nome,css=46,cor0=None,esc=.92):
    def f(R,X,Y,n):
        g=glifo(nome,int(n*esc),n); D=dist(nd.gaussian_filter(g,1.2))/E; alfa=suave(D,-.12,.16); z=.13*np.clip(D/1.9,0,1)**.62; z=nd.gaussian_filter(z,.9)
        return z,np.ones((n,n,3))*(OURO if cor0 is None else cor0),np.ones((n,n)),.25+.05*ruido(n,n,30,1),alfa,np.zeros((n,n))
    return redonda('ic-'+nome,css,css/2,f)
def moeda(nome,css=68):
    def f(R,X,Y,n):
        th=np.arctan2(Y,X); ra=css/2-2; d=R-ra; alfa=1-suave(d,-.15,.2); z=.06*borda(d,1.0)+.045*cordao(R,ra-1.7,1.6)
        k=60; me=ra-4.9; te=((th*k/(2*np.pi)+.5)%1-.5)*(2*np.pi*me/k); z=z+.04*np.sqrt(np.clip(1-(te**2+(R-me)**2)/1.15**2,0,1))
        campo=suave(ra-7-R,0,1.2); z=z-.012*campo; g=glifo(nome,int(35*E),n); D=dist(nd.gaussian_filter(g,1.0))/E; z=z+.085*np.clip(D/1.5,0,1)**.65*(D>0); z=nd.gaussian_filter(z,.8)+.0016*ruido(n,n,26,len(nome))
        cor=np.ones((n,n,3))*hexc('#e2ab4c'); cor=pinta(cor,campo*(1-suave(D,-.35,.1)),hexc('#8a3a1c')); r=.30+.07*ruido(n,n,28,4); r=np.where(D>0,r-.05,r+.06*campo); return z,cor,np.ones((n,n)),r,alfa,np.zeros((n,n))
    return redonda('mo-'+nome,css,css/2,f)
def corda():  # fio de contas de latão que se repete na horizontal
    w,h=24*E,10*E; X,Y=malha(w,h); X=X/E; Y=Y/E; xm=((X/6+.5)%1-.5)*6; z=.10*np.sqrt(np.clip(1-(xm**2+Y**2)/2.65**2,0,1)); z=np.maximum(z,.05*np.sqrt(np.clip(1-(Y/1.5)**2,0,1))*(np.abs(xm)>2.2)); z=np.maximum(z,.028+.03*cordao(np.abs(Y),4.0,.8)*(np.abs(Y)>3)); alfa=1-suave(np.abs(Y)-4.7,-.1,.15)
    s=cena(72,30,96,.5); camera(s,w/100,h/100); sol(s,1.15); relevo(s,z*E/3,np.ones((h,w,3))*OURO2,np.ones((h,w)),np.full((h,w),.27),alfa,lw=w/100,lh=h/100); tirar(s,'corda'); return salvar('corda',72)
def moldura_madeira():
    L=200; n=L*E//2; e=E/2; X,Y=malha(n,n); X=X/e; Y=Y/e; d=caixa_r(X,Y,99,99,5); A=22; alfa=(1-suave(d,-.3,.3))*(1-suave(-d,A-.3,A+.3))
    t=np.clip(-d/A,0,1); perfil=np.interp(t,[0,.05,.12,.16,.3,.5,.66,.72,.78,.9,1],[0,.13,.16,.11,.15,.165,.13,.075,.10,.085,.02]); z=perfil*1.6
    along=np.where(np.abs(X)>np.abs(Y),Y,X); acr=np.where(np.abs(X)>np.abs(Y),X,Y); ang=ruido(n,n,200,7)*4
    veio=nd.gaussian_filter1d(np.random.default_rng(3).standard_normal(1400),1.4); veio2=nd.gaussian_filter1d(np.random.default_rng(4).standard_normal(1400),7); ix=((acr+ang*.35)*4+700).clip(0,1399).astype(int); vv=veio[ix]*1.2+veio2[ix]*2.2
    c1,c2=hexc('#9a5a30'),hexc('#54290f'); m=np.clip(.45+.28*vv,0,1)[...,None]; cor=c1*(1-m)+c2*m; met=np.zeros((n,n)); r=.42+.08*np.clip(vv,-1,1); ver=np.full((n,n),.35); z=z+.004*vv
    fil=cordao(-d,A-2.2,1.7); mf=np.clip(fil*2,0,1); z=np.maximum(z,.24+fil*.10*(fil>0)) if False else z+fil*.14; cor=pinta(cor,mf,OURO); met=mf.copy(); r=r*(1-mf)+.24*mf
    # cantoneiras de latão com voluta e cravo
    ax,ay=99-np.abs(X),99-np.abs(Y); q=np.maximum(ax,ay); s1=np.minimum(ax,ay); lim=40-9*np.cos(np.clip(s1/A,0,1)*np.pi*2)*.5-6*(s1/A); cq=(q<lim)&(d<-.4)&(-d<A-.2); D=dist(cq)/e; mc=suave(D,-.2,.4); zc=.27+.05*np.clip(D/2.2,0,1)**.6+.03*cordao(D,3.4,.9)
    for px,py,rr in ((11,11,4.2),(31,11,2.4),(11,31,2.4)):
        k=np.hypot(ax-px,ay-py); zc=zc+.13*np.sqrt(np.clip(1-(k/rr)**2,0,1))-.03*cordao(k,rr+1.1,.8)
    z=z*(1-mc)+zc*mc; cor=pinta(cor,mc,OURO); met=np.maximum(met,mc); r=r*(1-mc)+(.25+.05*ruido(n,n,30,9))*mc; ver=ver*(1-mc)
    s=cena(L*2,L*2,96,.5); camera(s,n/100,n/100); sol(s,1.15); relevo(s,z*e/3*1.6,cor,met,r,alfa,verniz=ver); tirar(s,'moldura'); return salvar('moldura',L*2,86)
def cantos():  # trilho duplo de latão com florão nos cantos, para as janelas
    L=120; n=L*E; X,Y=malha(n,n); X=X/E; Y=Y/E; H=59; d=caixa_r(X,Y,H,H,3); z=.085*cordao(-d,2.0,1.7)+.05*cordao(-d,5.6,.75); a=(-d>.2)&(-d<3.8)|(np.abs(-d-5.6)<.8); 
    ax,ay=H-np.abs(X),H-np.abs(Y); a=a.astype(float); g=np.zeros((n,n))
    for px,py,rr,t in ((9.5,9.5,7.2,1.5),(19.5,8.2,4.1,1.2),(8.2,19.5,4.1,1.2),(26.5,7.4,2.0,2.0),(7.4,26.5,2.0,2.0),(9.5,9.5,2.7,2.7)):
        k=np.hypot(ax-px,ay-py); f=cordao(k,rr,t) if rr!=t else np.sqrt(np.clip(1-(k/rr)**2,0,1)); g=np.maximum(g,f)
    z=np.maximum(z,.10*g); a=np.maximum(a,(g>.12).astype(float)); a=nd.gaussian_filter(a,1.1); s=cena(L*3,L*3,96,.5); camera(s,n/100,n/100); sol(s,1.15); relevo(s,z*E/3,np.ones((n,n,3))*OURO,np.ones((n,n)),.24+.04*ruido(n,n,30,9),a); tirar(s,'cantos'); return salvar('cantos',L*3)
PECAS={
 'bt-forte':lambda:botao('bt-forte',hexc('#c41309'),.28,aro=OURO,filete=OURO),
 'bt-claro':lambda:botao('bt-claro',hexc('#fff4d9'),.5,aro=OURO,aro_px=1.8,verniz=.25,filete=hexc('#e2bd7a'),luz=(.56,1.32)),
 'bt-escuro':lambda:botao('bt-escuro',hexc('#54230e'),.42,aro=OURO,aro_px=2,verniz=.4,filete=hexc('#d9a24a'),luz=(.5,1.2)),
 'bt-ouro':lambda:botao('bt-ouro',hexc('#ffc545'),.38,aro=OURO,aro_px=2.4,verniz=.5,metal_f=.25,filete=OURO,luz=(.56,1.3)),
 'bt-verde':lambda:botao('bt-verde',hexc('#1d6a45'),.28,aro=OURO,filete=OURO),
 'pino':lambda:redonda('pino',48,22,botaozinho(hexc('#fff4d9'),OURO),.56,1.3),
 'pino-forte':lambda:redonda('pino-forte',48,22,botaozinho(hexc('#c41309'),OURO,rug=.28,verniz=1)),
 'pino-escuro':lambda:redonda('pino-escuro',48,22,botaozinho(hexc('#54230e'),OURO)),
 'puxador':lambda:redonda('puxador',36,16,botaozinho(OURO,OURO,css=36,serr=28)),
 'anel':lambda:redonda('anel',64,30,anel([])),
 'anel-vez':lambda:redonda('anel-vez',72,30,anel([0,math.pi/2,math.pi,-math.pi/2])),
 'selo':lambda:redonda('selo',84,38,selo),
 'corda':corda,'moldura':moldura_madeira,'cantos':cantos,
 **{'ic-'+k:(lambda k=k:emblema(k)) for k in ('mesa','chat','ficha','escudo','som')},
 **{'mo-'+k:(lambda k=k:moeda(k)) for k in ('espadas','porta','trovao','tambores','moedas','magia','rugido','sino','passos','vitoria')},
}
if __name__=='__main__':
    for k in sys.argv[1:] or PECAS: print(k,PECAS[k](),flush=True)
