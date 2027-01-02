import json,struct,glob,os,base64,io
import numpy as np
from PIL import Image
K=''
CT={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32}; NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
class G:
    def __init__(s,f):
        b=open(f,'rb').read(); s.dir=os.path.dirname(f)
        if b[:4]==b'glTF':
            n=struct.unpack('<I',b[12:16])[0]; s.j=json.loads(b[20:20+n]); s.buf=[b[28+n:]]
        else:
            s.j=json.loads(b); s.buf=[open(os.path.join(s.dir,x['uri']),'rb').read() for x in s.j['buffers']]
    def acc(s,i):
        a=s.j['accessors'][i]; v=s.j['bufferViews'][a['bufferView']]; t=np.dtype(CT[a['componentType']]); n=NC[a['type']]; o=v.get('byteOffset',0)+a.get('byteOffset',0); st=v.get('byteStride',0); B=s.buf[v['buffer']]
        if st and st!=t.itemsize*n: r=np.stack([np.frombuffer(B,t,n,o+k*st) for k in range(a['count'])])
        else: r=np.frombuffer(B,t,a['count']*n,o).reshape(-1,n)
        if a.get('normalized'): r=r.astype(np.float32)/np.iinfo(t).max
        return r
    def img(s):
        i=s.j['images'][0]
        if 'bufferView' in i:
            v=s.j['bufferViews'][i['bufferView']]; o=v.get('byteOffset',0); d=s.buf[v['buffer']][o:o+v['byteLength']]; return np.asarray(Image.open(io.BytesIO(d)).convert('RGB'))
        return np.asarray(Image.open(os.path.join(s.dir,i['uri'])).convert('RGB'))
    def prims(s,nd):
        for p in s.j['meshes'][nd['mesh']]['primitives']:
            A=p['attributes']; r={k:s.acc(v) for k,v in A.items()}; r['idx']=s.acc(p['indices']).reshape(-1,3).astype(int); yield r
def cor(img,uv):
    h,w=img.shape[:2]; x=np.clip((uv[:,0]%1)*w,0,w-1).astype(int); y=np.clip((uv[:,1]%1)*h,0,h-1).astype(int); return img[y,x]
def cel(uv): return (np.clip((uv[:,0]%1)*8,0,7).astype(int)+10*np.clip((uv[:,1]%1)*4,0,3).astype(int))
