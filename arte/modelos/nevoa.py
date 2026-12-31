# Textura da névoa: nuvens escuras sem emenda, feitas por ruído periódico.
import numpy as np, sys
from PIL import Image
n=512; r=np.random.default_rng(7); f=np.fft.fftfreq(n)*n; k=np.hypot(*np.meshgrid(f,f)); k[0,0]=1
def ruido(e,s):
    z=np.fft.ifft2(np.fft.fft2(r.standard_normal((n,n)))*(k**-e)*np.exp(-(k/s)**2)).real
    return (z-z.min())/(z.max()-z.min())
a,b=ruido(1.9,60),ruido(1.6,90); t=np.clip(a*.75+np.abs(b-.5)*.9,0,1); t=(t-t.min())/(t.max()-t.min()); t=t**1.35
c0,c1=np.array([18,15,22.]),np.array([74,66,78.])
Image.fromarray((c0+(c1-c0)*t[...,None]).astype('uint8')).save(sys.argv[1],quality=74,method=6)
