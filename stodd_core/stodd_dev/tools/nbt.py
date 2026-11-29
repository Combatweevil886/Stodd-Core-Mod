"""Minimal NBT (structure template) reader/writer."""
import gzip, struct, io
END,BYTE,SHORT,INT,LONG,FLOAT,DOUBLE,BARR,STR,LIST,COMP,IARR,LARR=range(13)
class Tag:
    def __init__(s,t,v): s.t=t; s.v=v
def _rs(f):
    n=struct.unpack('>H',f.read(2))[0]; return f.read(n).decode('utf-8')
def _rp(f,t):
    if t==BYTE: return struct.unpack('>b',f.read(1))[0]
    if t==SHORT: return struct.unpack('>h',f.read(2))[0]
    if t==INT: return struct.unpack('>i',f.read(4))[0]
    if t==LONG: return struct.unpack('>q',f.read(8))[0]
    if t==FLOAT: return struct.unpack('>f',f.read(4))[0]
    if t==DOUBLE: return struct.unpack('>d',f.read(8))[0]
    if t==BARR: n=struct.unpack('>i',f.read(4))[0]; return f.read(n)
    if t==STR: return _rs(f)
    if t==LIST:
        et=f.read(1)[0]; n=struct.unpack('>i',f.read(4))[0]; return (et,[_rp(f,et) for _ in range(n)])
    if t==COMP:
        d={}
        while True:
            tt=f.read(1)[0]
            if tt==END: return d
            k=_rs(f); d[k]=Tag(tt,_rp(f,tt))
    if t==IARR: n=struct.unpack('>i',f.read(4))[0]; return list(struct.unpack('>%di'%n,f.read(4*n)))
    if t==LARR: n=struct.unpack('>i',f.read(4))[0]; return list(struct.unpack('>%dq'%n,f.read(8*n)))
def read(path):
    f=io.BytesIO(gzip.open(path).read()); t=f.read(1)[0]; _rs(f); return _rp(f,t)
def plain(v):
    if isinstance(v,Tag): return plain(v.v)
    if isinstance(v,dict): return {k:plain(x) for k,x in v.items()}
    if isinstance(v,tuple): return [plain(x) for x in v[1]]
    return v
def _ws(f,s): b=s.encode('utf-8'); f.write(struct.pack('>H',len(b))); f.write(b)
def _wp(f,t,v):
    if t==BYTE: f.write(struct.pack('>b',v))
    elif t==SHORT: f.write(struct.pack('>h',v))
    elif t==INT: f.write(struct.pack('>i',v))
    elif t==LONG: f.write(struct.pack('>q',v))
    elif t==FLOAT: f.write(struct.pack('>f',v))
    elif t==DOUBLE: f.write(struct.pack('>d',v))
    elif t==STR: _ws(f,v)
    elif t==LIST:
        et,items=v; f.write(bytes([et])); f.write(struct.pack('>i',len(items)))
        for x in items: _wp(f,et,x)
    elif t==COMP:
        for k,tag in v.items(): f.write(bytes([tag.t])); _ws(f,k); _wp(f,tag.t,tag.v)
        f.write(bytes([END]))
    elif t==IARR: f.write(struct.pack('>i',len(v))); f.write(struct.pack('>%di'%len(v),*v))
def write(path, comp):
    f=io.BytesIO(); f.write(bytes([COMP])); _ws(f,''); _wp(f,COMP,comp)
    gzip.open(path,'wb').write(f.getvalue())
