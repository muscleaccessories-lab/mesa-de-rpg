# Ícone do site: o selo de cera sobre a madeira da mesa. Uso: python icone.py (depois de final.py)
import os
from PIL import Image
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','')
m=Image.open(R+'arte/mesa.webp').convert('RGB').crop((40,60,400,420)).resize((360,360),Image.LANCZOS); s=Image.open(R+'arte/selo.webp').convert('RGBA').resize((352,352),Image.LANCZOS); m.paste(s,(4,6),s); m.resize((180,180),Image.LANCZOS).save(R+'icone.png',optimize=True)
