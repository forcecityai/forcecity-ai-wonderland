from pathlib import Path
import base64,json,mimetypes,re,hashlib
ROOT=Path(__file__).resolve().parent
def encoded(data): return base64.b64encode(data).decode('ascii')
def safe_json(obj): return json.dumps(obj,ensure_ascii=True,separators=(',',':')).replace('<','\\u003c')
def build():
    registry=json.loads((ROOT/'experiences.json').read_text(encoding='utf-8'))
    bridge=(ROOT/'src/bridge.js').read_text(encoding='utf-8')
    payload={}
    for item in registry:
        if item['id'] in payload: raise ValueError('duplicate id')
        raw=(ROOT/'experiences'/item['file']).read_text(encoding='utf-8')
        pattern=re.compile(r'<head(?:\s[^>]*)?>',re.IGNORECASE)
        if not pattern.search(raw): raise ValueError('Missing head '+item['file'])
        html=pattern.sub(lambda m:m.group()+'<script>'+bridge+'</script>',raw,count=1)
        payload[item['id']]=encoded(html.encode('utf-8'))
        item['sha256']=hashlib.sha256(raw.encode('utf-8')).hexdigest()
        if item['id']=='life':item['sprite']=re.search(r'"fish": "([^"]+)',raw)[1]
        if 'cover' in item:
            p=ROOT/'covers'/item['cover']; item['coverData']='data:'+mimetypes.guess_type(p.name)[0]+';base64,'+encoded(p.read_bytes())
    html=(ROOT/'src/portal.html').read_text(encoding='utf-8')
    for name,v in {'CSS':(ROOT/'src/portal.css').read_text(encoding='utf-8'),'JS':(ROOT/'src/portal.js').read_text(encoding='utf-8')+'\n'+(ROOT/'src/media.js').read_text(encoding='utf-8'),'REGISTRY':safe_json(registry),'PAYLOAD':safe_json(payload)}.items(): html=html.replace('/* '+name+' */',v)
    (ROOT/'index.html').write_text(html,encoding='utf-8')
    print('Built',len(registry),'experiences;',len(html.encode('utf-8')),'bytes')
if __name__=='__main__':build()
