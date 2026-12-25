#!/usr/bin/env python3
"""Activate a prepared AI Wonderland web release on the ForceCity BaoTa host.

Run as root: python3 activate.py RELEASE_ID
The release directory and staging/<RELEASE_ID>/ai-wonderland.conf must already
be uploaded and verified. This script does not build or upload artifacts.
"""
import hashlib
import json
import os
from pathlib import Path
import shlex
import shutil
import subprocess
import sys
import time
from datetime import datetime, timezone

ROOT = Path('/opt/forcecity-demos')
DIST = ROOT / 'ai-wonderland'
STAGING = ROOT / 'staging'
CONFIG = Path('/www/server/panel/vhost/nginx/extension/www.forcecity.cn/ai-wonderland.conf')
NGINX = ['/www/server/nginx/sbin/nginx', '-c', '/www/server/nginx/conf/nginx.conf']


def run(args):
    subprocess.run(args, check=True)


def atomic_link(target, link):
    staged = link.with_name(link.name + '.deploy-new')
    if staged.is_symlink():
        staged.unlink()
    staged.symlink_to(target)
    staged.replace(link)


def probe(host, path, extra=None, accept_gzip=True):
    args = ['curl', '-sS', '-o', '/dev/null', '-w', '%{http_code} %{content_type} %{size_download}',
            '--resolve', f'{host}:443:127.0.0.1']
    if accept_gzip:
        args += ['--compressed']
    if extra:
        args += extra
    args += [f'https://{host}{path}']
    return subprocess.check_output(args, text=True)


def main():
    if len(sys.argv) != 2:
        raise SystemExit('Usage: activate.py RELEASE_ID')
    release = sys.argv[1]
    if any(c not in 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_' for c in release):
        raise ValueError('Invalid release ID')
    target = DIST / 'releases' / release
    conf_source = STAGING / release / 'ai-wonderland.conf'
    assert (target / 'index.html').is_file(), 'Missing index.html'
    assert (target / 'index.html').stat().st_size < 250000, 'Expected split web index'
    assert (target / 'experiences').is_dir() and len(list((target / 'experiences').glob('*.html'))) >= 8
    assert (target / 'covers').is_dir()
    assert conf_source.is_file(), 'Missing staged nginx config'
    manifest = STAGING / release / 'manifest.sha256'
    if manifest.is_file():
        subprocess.run(['sha256sum', '-c', str(manifest)], cwd=target, check=True)
    backup = Path('/var/backups/forcecity-demos') / (
        datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ') + '-ai-wonderland'
    )
    backup.mkdir(parents=True, mode=0o700)
    prior_conf = backup / 'ai-wonderland.conf'
    had_conf = CONFIG.exists()
    if had_conf:
        shutil.copy2(CONFIG, prior_conf)
        prior_state = str(prior_conf)
    else:
        prior_state = None
    old_link = os.readlink(DIST / 'current') if (DIST / 'current').is_symlink() else None
    homepage = subprocess.check_output(
        ['curl', '-fsS', '--resolve', 'forcecity.cn:443:127.0.0.1', 'https://forcecity.cn/']
    )
    state = {'release': release, 'conf': prior_state, 'current': old_link}
    (backup / 'state.json').write_text(json.dumps(state, indent=2))
    rollback = ['#!/bin/sh', 'set -eu', '# Restore AI Wonderland nginx config and current link only.']
    rollback.append(
        f'cp -p {shlex.quote(str(prior_conf))} {shlex.quote(str(CONFIG))}' if had_conf
        else f'rm -f {shlex.quote(str(CONFIG))}'
    )
    rollback.append(
        f'ln -sfn {shlex.quote(old_link)} {shlex.quote(str(DIST / "current"))}' if old_link
        else f'rm -f {shlex.quote(str(DIST / "current"))}'
    )
    rollback += [shlex.join(NGINX + ['-t']), shlex.join(NGINX + ['-s', 'reload'])]
    script = backup / 'rollback.sh'
    script.write_text('\n'.join(rollback) + '\n')
    script.chmod(0o700)
    try:
        atomic_link(target, DIST / 'current')
        shutil.copyfile(conf_source, CONFIG)
        CONFIG.chmod(0o644)
        run(NGINX + ['-t'])
        run(NGINX + ['-s', 'reload'])
        time.sleep(0.6)
        for host in ['forcecity.cn', 'www.forcecity.cn']:
            for path in ['/demo/ai-wonderland/', '/demo/ai-wonderland/experiences/garden.html',
                         '/demo/ai-wonderland/covers/garden.webp']:
                out = probe(host, path)
                status = out.split(' ')[0]
                assert status == '200', (host, path, out)
            out = probe(host, '/demo/ai-wonderland', accept_gzip=False)
            assert out.split(' ')[0] == '308', (host, out)
        after = subprocess.check_output(
            ['curl', '-fsS', '--resolve', 'forcecity.cn:443:127.0.0.1', 'https://forcecity.cn/']
        )
        assert hashlib.sha256(after).digest() == hashlib.sha256(homepage).digest(), 'Homepage changed'
    except BaseException:
        subprocess.run([str(script)], check=True)
        raise
    print(json.dumps({
        'release': release,
        'backup': str(backup),
        'rollback': str(script),
        'homepage_unchanged': True,
        'config': str(CONFIG),
    }, indent=2))


if __name__ == '__main__':
    main()
