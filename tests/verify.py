from pathlib import Path
import re,json,base64,hashlib
ROOT=Path(__file__).resolve().parents[1]
html=(ROOT/'index.html').read_text(encoding='utf-8')
registry=json.loads(re.search(r'<script id="registry" type="application/json">(.*?)</script>',html,re.S)[1])
payload=json.loads(re.search(r'<script id="payload" type="application/json">(.*?)</script>',html,re.S)[1])
bridge=(ROOT/'src/bridge.js').read_text(encoding='utf-8')
assert len(registry)==len(payload)==len(set(x['id'] for x in registry))
for item in registry:
    raw=(ROOT/'experiences'/item['file']).read_text(encoding='utf-8')
    encoded=base64.b64decode(payload[item['id']]).decode('utf-8')
    assert encoded.replace('<script>'+bridge+'</script>','',1)==raw
    assert hashlib.sha256(raw.encode()).hexdigest()==item['sha256']
    assert '<title>' in raw.lower()
    if 'cover' in item:assert base64.b64decode(item['coverData'].split(',',1)[1])==(ROOT/'covers'/item['cover']).read_bytes()
    print('PASS',item['name'],item['version'])
assert '<iframe' not in html.split('<script id="registry"')[0]
assert 'camera; microphone; autoplay; fullscreen' in html
assert '__forcecityDispose' in html
assert '/* PAYLOAD */' not in html
print('PASS lazy loading and original snapshots')
