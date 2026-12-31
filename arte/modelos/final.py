# Sombra de contato e tamanho final das peças. Uso: python final.py destino [pasta dos rascunhos]; sem a pasta, usa os da fantasia
import sys,os
from PIL import Image,ImageFilter
D=sys.argv[1]; os.makedirs(D,exist_ok=True); O=os.path.join(os.path.dirname(os.path.abspath(__file__)),'trabalho',sys.argv[2] if len(sys.argv)>2 else 'out',''); tot=0; PARCIAL=len(sys.argv)>2
def sombra(i,pad,dy,bl,op,cor=(30,12,2)):
    c=Image.new('RGBA',(i.width+2*pad,i.height+2*pad)); a=Image.new('L',c.size); a.paste(i.getchannel('A'),(pad,pad+dy)); a=a.filter(ImageFilter.GaussianBlur(bl)).point(lambda v:int(v*op)); s=Image.new('RGBA',c.size,cor+(0,)); s.putalpha(a); s.alpha_composite(i,(pad,pad)); return s
def por(nome,pad=0,dy=0,bl=0,op=0,q=88,lado=None):
    global tot
    if PARCIAL and not os.path.exists(O+nome+'.png'): return
    i=Image.open(O+nome+'.png').convert('RGBA')
    if pad: i=sombra(i,pad,dy,bl,op)
    if lado: i=i.resize((lado,int(lado*i.height/i.width)),Image.LANCZOS)
    i.save(D+nome+'.webp',quality=q,method=6,alpha_quality=90); t=os.path.getsize(D+nome+'.webp'); tot+=t; print(nome,i.size,t)
for n in 'bt-forte bt-claro bt-escuro bt-verde bt-ouro'.split()+(['bt-dano'] if PARCIAL else []): por(n,12,6,5,.5)
for n in 'pino pino-forte pino-escuro'.split(): por(n,12,6,5,.5)
por('puxador',9,5,4,.5); por('selo',14,8,7,.55); por('anel',6,4,4,.5); por('anel-vez',6,4,4,.5); por('corda'); por('moldura',q=90); por('cantos',q=88)
for n in 'mesa chat ficha escudo som'.split(): por('ic-'+n,6,4,3,.6)
for n in 'espadas porta trovao tambores moedas magia rugido sino passos vitoria'.split(): por('mo-'+n,8,5,5,.5)
for n in 'd4 d6 d8 d10 d12 d20 d100'.split(): por(n,14,10,8,.42)
por('logo',24,12,9,.6,q=88,lado=820)
for n,q in (('mesa',74),('papel',72),('couro',66),('t-pergaminho',72),('t-pedra',68),('t-grama',60),('t-areia',64),('t-agua',64),('t-madeira',72),('t-ladrilho',66),('t-concreto',64),('t-asfalto',58),('capa',80),('capa-larga',78)):
    if not os.path.exists(O+n+'.png'): PARCIAL or print('FALTA',n); continue
    i=Image.open(O+n+'.png').convert('RGB'); i.save(D+n+'.webp',quality=q,method=6); t=os.path.getsize(D+n+'.webp'); tot+=t; print(n,i.size,t)
print('total KB',tot//1024)
