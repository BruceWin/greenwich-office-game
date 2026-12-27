"""Make an offline Windows release from the reviewed PvP build, never the workspace."""
import gzip
import hashlib
import os
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZIP_DEFLATED


root = Path(__file__).resolve().parents[1]
output = root / '.amp/in/hosting'
server = ('index.mjs', 'http.mjs', 'match.mjs', 'combat.mjs', 'bots.mjs', 'navigation.mjs', 'bot-api.mjs', 'sightline.mjs')
shared = ('world.mjs', 'arms.mjs', 'blockers.json')
public = ('index.html', 'ai.html', 'llms.txt', 'play.mjs', 'game.css', 'game.mjs', 'three.min.js', 'icon.svg', 'sound.mjs', *shared)


def read(name):
    path = root / name
    if path.resolve(strict=True) != path or not path.is_file() or path.stat().st_nlink != 1:
        raise ValueError(f'Not an independent regular file: {name}')
    data = path.read_bytes()
    if not data or any(marker in data for marker in (b'file:///', b'/home/', b'/mnt/c/', b'C:\\Users\\', b'PRIVATE KEY-----')):
        raise ValueError(f'Empty or potentially private content: {name}')
    return data


def package():
    output.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=output) as tmp:
        stage = Path(tmp)
        archive = stage / 'release.zip'
        with ZipFile(archive, 'x', ZIP_DEFLATED) as bundle:
            bundle.writestr('check.mjs', read('deploy/check.mjs'))
            bundle.writestr('origin.env', 'PORT=18641\nDATA_DIR=../data-public\nSENTINEL_ACCESS=public\n')
            for name in server:
                bundle.writestr('server/' + name, read('server/' + name))
            for name in public:
                data = read('public/' + name)
                if name in shared:
                    if data != read('shared/' + name):
                        raise ValueError(f'Client and server disagree on {name}. Rebuild first.')
                    bundle.writestr('shared/' + name, data)
                bundle.writestr('public/' + name, data)
                if name != 'icon.svg':
                    # Never copy a stale or unrelated compressed sidecar from the workspace.
                    bundle.writestr('public/' + name + '.gz', gzip.compress(data, 6, mtime=0))

            # Install only the locked WebSocket runtime in a clean directory.
            for name in ('package.json', 'package-lock.json'):
                data = read(name)
                (stage / name).write_bytes(data)
                bundle.writestr(name, data)
            subprocess.run([os.environ.get('NPM', 'npm'), 'ci', '--ignore-scripts', '--omit=dev',
                            '--no-audit', '--no-fund', '--cache', output / 'npm-cache'], cwd=stage, check=True)
            modules = stage / 'node_modules'
            for name in ('ws/package.json', 'ws/LICENSE', 'ws/index.js', 'ws/wrapper.mjs'):
                bundle.write(modules / name, 'node_modules/' + name)
            for path in sorted((modules / 'ws/lib').glob('*.js')):
                bundle.write(path, path.relative_to(stage))
        with archive.open('rb') as source:
            digest = hashlib.file_digest(source, 'sha256').hexdigest()
        release = output / f'sentinel-pvp-{digest[:16]}.zip'
        print('Archive SHA-256:', digest)
        # Amp transfers one file at a time, up to 4 MiB. Verify the joined ZIP before extraction.
        with archive.open('rb') as source:
            for i, chunk in enumerate(iter(lambda: source.read(3 * 1024 * 1024), b''), 1):
                part = output / f'{release.name}.part{i:03d}'
                part.write_bytes(chunk)
                print(hashlib.sha256(chunk).hexdigest(), part.name)


if __name__ == '__main__':
    package()
