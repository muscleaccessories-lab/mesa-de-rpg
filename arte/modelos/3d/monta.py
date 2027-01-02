# Junta os modelos CC0 da KayKit num pacote só: cor por vértice no lugar de textura, papel de cada cor (pele, cabelo, roupa), ossos e movimentos.
# Uso: python3 -I monta.py <pasta dos pacotes> <pasta de saída>
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import gl; from gl import *; import gzip
gl.K=K=sys.argv[1].rstrip('/')+'/'; SAI=sys.argv[2]
OSSOS=['root','hips','spine','chest','upperarm.l','lowerarm.l','wrist.l','hand.l','handslot.l','upperarm.r','lowerarm.r','wrist.r','hand.r','handslot.r','head','upperleg.l','lowerleg.l','foot.l','toes.l','upperleg.r','lowerleg.r','foot.r','toes.r']
class Pac:
    def __init__(s): s.cab={'malhas':{}}; s.d=bytearray()
    def por(s,a):
        while len(s.d)%4: s.d.append(0)
        o=len(s.d); s.d+=a.tobytes(); return o
    def malha(s,nome,P,N,C,I,extra=None,J=None,W=None):
        cols=[np.round(P,5),np.round(N,2),C.astype(float)]+([J.astype(float),np.round(W,2)] if J is not None else [])
        _,pri,inv=np.unique(np.concatenate(cols,1),axis=0,return_index=True,return_inverse=True); inv=inv.reshape(-1); I=inv[I]; I=I[(I[:,0]!=I[:,1])&(I[:,1]!=I[:,2])&(I[:,0]!=I[:,2])]
        P,N,C=P[pri],N[pri],C[pri]; mi,ma=P.min(0),P.max(0); e=np.maximum(ma-mi,1e-6)
        assert len(P)<65536
        m={'n':len(P),'i':I.size,'min':[round(float(v),5) for v in mi],'tam':[round(float(v),5) for v in e],'p':s.por(np.round((P-mi)/e*65535).astype('<u2')),'nr':s.por(np.round(np.clip(N,-1,1)*127).astype('i1')),'c':s.por(C.astype('u1')),'x':s.por(I.astype('<u2'))}
        if J is not None: w=np.round(W*255).astype(int); w[np.arange(len(w)),w.argmax(1)]+=255-w.sum(1); m['j']=s.por(J[pri].astype('u1')); m['w']=s.por(w[pri].astype('u1'))
        if extra: m.update(extra)
        s.cab['malhas'][nome]=m
    def salva(s,f):
        c=json.dumps(s.cab,separators=(',',':')).encode(); c+=b' '*((4-(len(c)+4)%4)%4); b=struct.pack('<I',len(c))+c+bytes(s.d); z=gzip.compress(b,9,mtime=0); open(f,'wb').write(z); print(f,len(b)//1024,'KB ->',len(z)//1024,'KB',len(s.cab['malhas']),'malhas',sum(m['i']//3 for m in s.cab['malhas'].values()),'tri')
def mat(nd):
    M=np.eye(4)
    if 'matrix' in nd: return np.array(nd['matrix']).reshape(4,4).T
    x,y,z,w=nd.get('rotation',[0,0,0,1]); R=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]]); M[:3,:3]=R*np.array(nd.get('scale',[1,1,1])); M[:3,3]=nd.get('translation',[0,0,0]); return M
def junta(g,nds,papel=lambda n,c:0,mats=None):
    img=g.img(); Ps,Ns,Cs,Is,Js,Ws,Cel=[],[],[],[],[],[],[]; o=0
    for k,nd in enumerate(nds):
        M=mats[k] if mats else np.eye(4)
        for p in g.prims(nd):
            uv=p['TEXCOORD_0']; ce=cel(uv[p['idx']].mean(1)); P=p['POSITION']@M[:3,:3].T+M[:3,3]; N=p['NORMAL'].astype(float)@np.linalg.inv(M[:3,:3]); N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-6)
            f=p['idx'].reshape(-1); cs=cor(img,uv)[f]; pa=np.repeat([papel(nd['name'],c) for c in ce],3)
            Ps.append(P[f]);Ns.append(N[f]);Cs.append(np.concatenate([cs,pa[:,None]],1));Is.append(np.arange(len(f)).reshape(-1,3)+o);Cel.append(ce);o+=len(f)
            if 'JOINTS_0' in p: Js.append(p['JOINTS_0'][f]);Ws.append(p['WEIGHTS_0'][f].astype(float))
    return [np.concatenate(x) for x in (Ps,Ns,Cs,Is)]+[np.concatenate(Js) if Js else None,np.concatenate(Ws) if Ws else None,np.concatenate(Cel)]
def filtra(r,m):
    f=np.repeat(m,3); return [r[0][f],r[1][f],r[2][f],np.arange(f.sum()).reshape(-1,3)]+[x[f] if x is not None else None for x in r[4:6]]
def pedacos(P):  # componentes ligados de uma sopa de triângulos
    _,inv=np.unique(np.round(P,4),axis=0,return_inverse=True); inv=inv.reshape(-1,3); pai=list(range(inv.max()+1))
    def ac(a):
        while pai[a]!=a: pai[a]=pai[pai[a]]; a=pai[a]
        return a
    for a,b,c in inv: pai[ac(a)]=ac(b); pai[ac(b)]=ac(c)
    return np.array([ac(a) for a,_,_ in inv])
# ---------- gente ----------
ger=Pac(); AV=K+'kaykit-character-pack-adventures-1.0/addons/kaykit_character_pack_adventures/Characters/gltf/'; SK=K+'kaykit-character-pack-skeletons-1.0/addons/kaykit_character_pack_skeletons/Characters/gltf/'
PELE,CAB,C1,C2,LUZ,METAL,COURO=1,2,3,4,5,6,7
PAP={'Knight':{0:PELE,1:CAB,10:C1,3:METAL,11:C2,6:COURO,17:COURO},'Barbarian':{0:PELE,1:CAB,27:PELE,10:C1,3:METAL,17:COURO},'Mage':{0:PELE,1:CAB,27:PELE,10:C1,11:C1,12:C2,5:C2,3:METAL,23:COURO,17:COURO},'Rogue':{0:PELE,1:CAB,10:C1,11:C1,3:METAL,5:COURO,23:COURO,17:COURO,25:COURO},'Skeleton':{22:C1,5:C1,37:LUZ,3:METAL}}
def remap(g,J): nm=[g.j['nodes'][i]['name'] for i in g.j['skins'][0]['joints']]; t=np.array([OSSOS.index(n) if n in OSSOS else 0 for n in nm]); return t[J]
osso={}
for arq in ['Knight','Barbarian','Mage','Rogue','Rogue_Hooded']+['Skeleton_'+x for x in ('Minion','Warrior','Mage','Rogue')]:
    g=G((SK if 'Skel' in arq else AV)+arq+'.glb'); t=PAP['Skeleton' if 'Skel' in arq else arq.split('_')[0]]; nd={n['name']:n for n in g.j['nodes']}; pai={g.j['nodes'][c]['name']:n['name'] for n in g.j['nodes'] for c in n.get('children',[])}
    ap={'Knight':'knight','Barbarian':'barbaro','Mage':'mago','Rogue':'ladino','Rogue_Hooded':'capuz'}.get(arq) or {'Minion':'esq','Warrior':'esqg','Mage':'esqm','Rogue':'esql'}[arq.split('_')[1]]
    ex=lambda *ks:[n for n in nd.values() if 'mesh' in n and 'skin' in n and any(k in n['name'] for k in ks)]
    def pele(nome,lst,f=None,cima=None):
        r=junta(g,lst,lambda n,c:(cima or {}).get(c,t.get(c,0)))
        if f is not None: r=filtra(r,f(r))
        ger.malha(nome,*r[:4],None,remap(g,r[4]),r[5])
    if arq!='Rogue_Hooded':
        pele(ap+'_corpo',ex('_Body','_Arm','_Leg'))
        if 'Skel' in arq and ex('_Cloak'): pele(ap+'_manta',ex('_Cloak'))
    if 'Skel' in arq: pele(ap+'_cabeca',ex('_Head','_Skull','_Jaw','_Eyes'))
    else:
        h=ex('_Head'); r=junta(g,h,lambda n,c:t.get(c,0)); ce=r[6]; cc=pedacos(r[0]); rot=np.array(['']*len(ce),dtype='U9')
        for c in np.unique(cc):
            m=cc==c; q=r[0][np.repeat(m,3)]; k=np.bincount(ce[m]).argmax()
            print('   ',arq,'comp',m.sum(),'cel',k,'min',q.min(0).round(2),'max',q.max(0).round(2))
        if arq=='Barbarian':
            pele('cabeca',h,lambda r:np.array([not(ce[i]==1 and (cc==cc[i]).sum()>60) for i in range(len(ce))])); pele('barba',h,lambda r:np.array([ce[i]==1 and (cc==cc[i]).sum()>60 for i in range(len(ce))]))
        elif arq=='Rogue_Hooded': pele('cabeca_capuz',h)
        else: pele('cabelo_'+ap,h,lambda r:np.array([ce[i]==1 and (cc==cc[i]).sum()>60 for i in range(len(ce))]))
    for n in nd.values():
        if 'mesh' in n and 'skin' not in n and arq!='Rogue_Hooded':
            b=pai[n['name']]; 
            if 'Offhand' in n['name']: continue
            if 'Hat' in n['name'] and arq=='Mage': n=n
            r=junta(g,[n],lambda nn,c:t.get(c,0) if any(x in nn for x in('Cape','Hat','Helmet','Hood','Shield')) else 0,[mat(n)]); ger.malha(n['name'].lower(),*r[:4],{'osso':OSSOS.index(b) if b in OSSOS else b})
    if arq=='Skeleton_Minion':
        S=g; ix={n['name']:i for i,n in enumerate(g.j['nodes'])}; ib=g.acc(g.j['skins'][0]['inverseBindMatrices']).reshape(-1,16); nm=[g.j['nodes'][i]['name'] for i in g.j['skins'][0]['joints']]
        ger.cab['ossos']=[{'n':o.replace('.','_'),'pai':OSSOS.index(pai[o]) if pai.get(o) in OSSOS else -1} for o in OSSOS]
        ger.cab['inv']=[[round(float(v),6) for v in ib[nm.index(o)]] for o in OSSOS]
        MOV={'parado':'Idle','solto':'Unarmed_Idle','pronto':'2H_Melee_Idle','anda':'Walking_A','corre':'Running_A','corta':'1H_Melee_Attack_Chop','corta2':'2H_Melee_Attack_Chop','gira':'2H_Melee_Attack_Spin','soco':'Unarmed_Melee_Attack_Punch_A','atira':'1H_Ranged_Shoot','atira2':'2H_Ranged_Shoot','magia':'Spellcast_Shoot','ergue':'Spellcast_Raise','apanha':'Hit_A','cai':'Death_A','vibra':'Cheer','defende':'Block','nasce':'Spawn_Ground','usa':'Use_Item'}
        ger.cab['mov']={}
        for k,a in MOV.items():
            an=next(x for x in g.j['animations'] if x['name']==a); ch={}
            for c in an['channels']:
                n=g.j['nodes'][c['target']['node']]['name']; sm=an['samplers'][c['sampler']]; ch[(n,c['target']['path'])]=(g.acc(sm['input'])[:,0],g.acc(sm['output']).astype(float))
            dur=max(float(v[0][-1]) for v in ch.values()); fps=15; q=max(2,int(round(dur*fps))+1); T=np.linspace(0,dur,q)
            R=np.zeros((q,len(OSSOS),4)); H=np.zeros((q,len(OSSOS),3))
            for b,o in enumerate(OSSOS):
                base=g.j['nodes'][ix[o]]
                for path,dst,dflt in(('rotation',R,[0,0,0,1]),('translation',H,[0,0,0])):
                    if (o,path) in ch:
                        t0,v=ch[(o,path)]; i=np.clip(np.searchsorted(t0,T,side='right')-1,0,len(t0)-2) if len(t0)>1 else np.zeros(q,int); i2=np.minimum(i+1,len(t0)-1); f=np.clip((T-t0[i])/np.maximum(t0[i2]-t0[i],1e-6),0,1)[:,None]; A,B=v[i],v[i2].copy()
                        if path=='rotation': B[(A*B).sum(1)<0]*=-1
                        z=A+(B-A)*f; 
                        if path=='rotation': z/=np.linalg.norm(z,axis=1,keepdims=True)
                        dst[:,b]=z
                    else: dst[:,b]=base.get(path,dflt)
            move=[b for b in range(len(OSSOS)) if np.ptp(H[:,b],0).max()>1e-3]
            ger.cab['mov'][k]={'q':q,'dur':round(dur,3),'r':ger.por(np.round(R*32767).astype('<i2')),'t':ger.por((H[:,move]).astype('<f4')),'tb':move}
        ger.cab['pos']=[[round(float(v),5) for v in g.j['nodes'][ix[o]].get('translation',[0,0,0])] for o in OSSOS]; ger.cab['rot']=[[round(float(v),6) for v in g.j['nodes'][ix[o]].get('rotation',[0,0,0,1])] for o in OSSOS]
        g2=g
for n in ['shield_round','shield_square','quiver','dagger','staff','arrow','spellbook_closed']:
    f=glob.glob(K+'kaykit-character-pack-adventures-1.0/addons/*/Assets/gltf/'+n+'.gltf')[0]; g=G(f); l=[x for x in g.j['nodes'] if 'mesh' in x]; r=junta(g,l,mats=[mat(x) for x in l]); ger.malha('solto_'+n,*r[:4],None)
ger.salva(SAI+'/gente.mesa')
# ---------- cenário ----------
cen=Pac(); D='''wall wall_corner wall_Tsplit wall_crossing wall_endcap wall_doorway wall_cracked wall_broken wall_archedwindow_gated wall_window_closed wall_arched wall_gated wall_shelves pillar pillar_decorated column torch_mounted torch_lit candle_triple candle_lit candle_thin_lit barrel_large barrel_small barrel_small_stack keg keg_decorated box_large box_small box_stacked crates_stacked chest chest_gold trunk_large_A trunk_medium_A table_long table_long_decorated_A table_long_tablecloth_decorated_A table_medium table_medium_decorated_A table_medium_broken table_small table_small_decorated_A table_small_decorated_B chair stool bed_decorated bed_floor shelf_large shelves shelf_small_candles banner_red banner_patternA_red banner_shield_red banner_triple_red banner_thin_red rubble_large rubble_half coin_stack_large coin_stack_medium sword_shield sword_shield_gold barrier stairs stairs_wide floor_tile_big_grate floor_tile_big_spikes floor_tile_grate bottle_A_green bottle_B_brown plate_stack plate_food_A'''.split()
F='''armchair armchair_pillows couch couch_pillows table_low table_medium_long cabinet_medium_decorated cabinet_small_decorated cabinet_medium shelf_A_big shelf_B_large_decorated shelf_B_small_decorated lamp_standing lamp_table rug_oval_A rug_rectangle_A rug_rectangle_B rug_rectangle_stripes_A pictureframe_large_A pictureframe_large_B pictureframe_medium pictureframe_small_A bed_double_A bed_single_A chair_A chair_B chair_C book_set book_single cactus_medium_A'''.split()
H='''gravestone gravemarker_A gravemarker_B grave_A grave_B grave_A_destroyed crypt shrine_candles coffin coffin_decorated tree_dead_large tree_dead_large_decorated tree_dead_medium tree_dead_small tree_pine_orange_large tree_pine_orange_medium tree_pine_yellow_large tree_pine_yellow_medium tree_pine_orange_small fence fence_broken fence_gate fence_pillar fence_seperate arch arch_gate lantern_standing lantern_hanging post_lantern post_skull skull skull_candle ribcage bone_A bone_B bone_C pumpkin_orange_jackolantern pumpkin_orange bench path_A path_B path_C path_D floor_dirt_grave'''.split()
for pac,l,pre in(('dungeon-remastered',D,''),('furniture-bits',F,'m_'),('halloween-bits',H,'c_')):
    base=glob.glob(K+f'kaykit-{pac}-1.0/addons/*/Assets/gltf')[0]
    for n in l:
        f=next((x for x in (f'{base}/{n}.gltf.glb',f'{base}/{n}.glb',f'{base}/{n}.gltf') if os.path.exists(x)),None)
        if not f: print('FALTA',n); continue
        g=G(f); ns=g.j['nodes']; W={}; PC={'':{27:5},'m_':{21:5},'c_':{32:5,10:8,14:8,1:5} if 'pine' in n else {32:5,1:5}}[pre]
        def anda(i,M): W[i]=M@mat(ns[i]); [anda(c,W[i]) for c in ns[i].get('children',[])]
        for i in g.j['scenes'][g.j.get('scene',0)]['nodes']: anda(i,np.eye(4))
        ii=[i for i in W if 'mesh' in ns[i]]; r=junta(g,[ns[i] for i in ii],lambda nn,c:PC.get(c,0),[W[i] for i in ii]); cen.malha(pre+n,*r[:4])
cen.salva(SAI+'/cenario.mesa')
