#!/usr/bin/env python3
"""Build the split web release for forcecity.cn/demo/ai-wonderland/.

Keeps experiences as separate HTML files so the lobby loads instantly and a
scene is fetched only when opened. The single-file build.py is left untouched
for offline kiosk packages.
"""
from pathlib import Path
import base64
import json
import re
import shutil

ROOT = Path(__file__).resolve().parent
DIST = ROOT / 'dist-web'


def safe_json(obj):
    return json.dumps(obj, ensure_ascii=True, separators=(',', ':')).replace('<', '\\u003c')


def main():
    registry = json.loads((ROOT / 'experiences.json').read_text(encoding='utf-8'))
    bridge = (ROOT / 'src/bridge.js').read_text(encoding='utf-8')
    if DIST.exists():
        shutil.rmtree(DIST)
    (DIST / 'experiences').mkdir(parents=True)
    (DIST / 'covers').mkdir()
    web_registry = []
    head_pattern = re.compile(r'<head(?:\s[^>]*)?>', re.IGNORECASE)
    for item in registry:
        raw = (ROOT / 'experiences' / item['file']).read_text(encoding='utf-8')
        if not head_pattern.search(raw):
            raise ValueError('Missing head ' + item['file'])
        html = head_pattern.sub(lambda m: m.group() + '<script>' + bridge + '</script>', raw, count=1)
        (DIST / 'experiences' / item['file']).write_text(html, encoding='utf-8')
        web_item = dict(item)
        if 'cover' in web_item:
            shutil.copy2(ROOT / 'covers' / item['cover'], DIST / 'covers' / item['cover'])
            web_item['coverSrc'] = 'covers/' + item['cover']
            web_item.pop('coverData', None)
        sprite = web_item.get('sprite')
        if isinstance(sprite, str) and sprite.startswith('data:'):
            mime, b64 = sprite.split(',', 1)
            ext = {'data:image/webp;base64': '.webp', 'data:image/png;base64': '.png', 'data:image/jpeg;base64': '.jpg'}.get(mime, '.bin')
            name = item['id'] + '-sprite' + ext
            (DIST / 'covers' / name).write_bytes(base64.b64decode(b64))
            web_item['sprite'] = 'covers/' + name
        web_registry.append(web_item)
    html = (ROOT / 'src/portal.html').read_text(encoding='utf-8')
    html = html.replace(
        '<meta charset="utf-8">',
        '<meta charset="utf-8">\n<link rel="icon" href="data:,">\n'
        '<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>\n'
        '<link rel="dns-prefetch" href="https://storage.googleapis.com">',
        1,
    )
    values = {
        'CSS': (ROOT / 'src/portal.css').read_text(encoding='utf-8'),
        'JS': (ROOT / 'src/portal.js').read_text(encoding='utf-8') + '\n' + (ROOT / 'src/media.js').read_text(encoding='utf-8'),
        'REGISTRY': safe_json(web_registry),
        'PAYLOAD': '{}',
    }
    for name, value in values.items():
        html = html.replace('/* ' + name + ' */', value)
    (DIST / 'index.html').write_text(html, encoding='utf-8')
    print('Built web release:', sum(p.stat().st_size for p in DIST.rglob('*') if p.is_file()), 'bytes total')


if __name__ == '__main__':
    main()
