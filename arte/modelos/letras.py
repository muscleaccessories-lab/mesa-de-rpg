# Letras dos outros visuais: a mesma fonte livre (OFL), em corpo menor, para caber no lugar da letra da fantasia sem mudar o CSS.
# Uso: python letras.py pasta-dos-pacotes-@fontsource. Fonte modificada muda de nome, como a licença pede.
import sys,os
from fontTools.ttLib import TTFont
F=sys.argv[1]; D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../fontes/')
for pacote,peso,nome,arq,k in (('limelight',400,'Tavola Letreiro','letreiro-1920',.80),('gupter',400,'Tavola Jornal','jornal-400',1),('gupter',700,'Tavola Jornal Forte','jornal-700',1),('big-shoulders-stencil-display',800,'Tavola Estencil','estencil-800',.88),('barlow-semi-condensed',500,'Tavola Etiqueta','etiqueta-500',.94),('barlow-semi-condensed',700,'Tavola Etiqueta Forte','etiqueta-700',.94),('vt323',400,'Tavola Visor','visor-400',1.12)):
    f=TTFont(f'{F}/{pacote}/files/{pacote}-latin-{peso}-normal.woff2'); f['head'].unitsPerEm=round(f['head'].unitsPerEm/k)
    for n in f['name'].names:
        if n.nameID in (1,3,4,16): n.string=nome
        if n.nameID==6: n.string=nome.replace(' ','')
    for t in ('fpgm','prep','cvt ','gasp','hdmx','LTSH','VDMX'):
        if t in f: del f[t]
    if 'glyf' in f:
        for g in f['glyf'].glyphs.values():
            g.expand(f['glyf'])
            if hasattr(g,'program'): g.removeHinting()
    f.flavor='woff2'; f.save(D+arq+'.woff2'); print(arq,os.path.getsize(D+arq+'.woff2'))
