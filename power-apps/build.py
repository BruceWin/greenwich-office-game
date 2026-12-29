"""Bundle the solo office and shared browser artwork for a CSP-safe code app."""
import base64
import gzip
import json
from pathlib import Path
import subprocess
import sys
from solo import mesh_pack

root = Path(__file__).resolve().parent
solo = root / 'solo'
arsenal = root.parent / 'arsenal'
out = root / 'generated'
out.mkdir(exist_ok=True)
(out / 'public').mkdir(exist_ok=True)

# Preserve the lossless animation packing used by solo/build.sh.
clips = []
for name in ('patrol', 'press', 'turn', 'arrival', 'attention', 'brace'):
    clip = json.loads((solo / f'{name}.js').read_text().split('=', 1)[1].strip().removesuffix(';'))
    if name != 'attention':
        frames = clip if name == 'patrol' else clip['frames']
        tracks = []
        for part in zip(*frames):
            if part[0] is None:
                tracks.append(None)
                continue
            track = []
            for column in zip(*part):
                previous = delta = 0
                for x in column:
                    value = round(x * 100000000)
                    assert value / 100000000 == x
                    track.append(value - previous - delta)
                    delta, previous = value - previous, value
            tracks.append(track)
        frames[:] = tracks
    clips.append(clip)
packed = base64.b64encode(gzip.compress(json.dumps(clips, separators=(',', ':')).encode(), mtime=0)).decode()
models = subprocess.check_output(
    [sys.executable, 'mesh_pack.py', 'meshes.gz', 'bryce.gz', 'field.gz'], cwd=solo, text=True)
for name in ('Splice', 'Vell', 'rill'):
    shared = {15, 16, *range(30, 60)}
    if name == 'rill':
        shared.update([6, 11, *range(17, 27)])
    raw = gzip.decompress((arsenal / 'base' / f'{name}.gz').read_bytes())
    stripped = b''.join(bytes(8) if i in shared else record
                        for i, (record, _, _) in enumerate(mesh_pack.records(raw)))
    data = gzip.compress(mesh_pack.encode(stripped), mtime=0)
    models += f"const {name.lower()}Model='{base64.b64encode(data).decode()}';\n"

# Reuse the client's workstation, Fumo slabs, paint and sun shaders without
# its multiplayer startup, renderer loop or socket. Fail on upstream drift.
browser = (arsenal / 'client/main.js').read_text()
materials = browser[browser.index('const workstation=kestrel[13]'):browser.index('\nfurnish();')]
materials += browser[browser.index('const sunDepth='):browser.index('renderer.shadowMap.render=function')]
html = (solo / 'template.html').read_text()
head, script = html.split('<script type="module">')
before, after = script.split('// GAME_SOURCE')
source, tail = after.split('</script>')
files = ('foley plinths marble lift-interior lift-portal greenwich meshes office landing-seat '
         'floor-sign grand-stair collection studio lab club-bay building walk field hip-plate quay wardrobe '
         'hotel-floor hotel-hall hotel-stairs hotel-lions hotel-chandelier hotel-reception '
         'hotel-suites hotel-paradise hotel').split()
# Microsoft's CLI generates the environment-specific schema when the join API
# is registered. A fresh checkout remains an offline, self-contained office.
schema = root / '.power/schemas/appschemas/dataSourcesInfo.ts'
network = "const officeAccess = null;\n"
if schema.exists():
    network = ("import { dataSourcesInfo } from '../.power/schemas/appschemas/dataSourcesInfo.ts';\n"
               "import { officeAccessFor } from '../access.js';\n"
               "const officeAccess = officeAccessFor(dataSourcesInfo);\n")
game = (
    "import {soundAssets,soundMap,soundCodec} from '../sound/office.mjs';\n"
    + "import '../desktop.css';\nimport '../challenges.css';\n"
    + network + before + models
    + f"const [patrol,pressClip,turnClip,arrivalClip,attentionClip,braceClip]=await unpack('{packed}').json();\n"
    + (arsenal / 'base/finishes.js').read_text() + (arsenal / 'base/reader.js').read_text()
    + '\n'.join((solo / f'{name}.js').read_text() for name in files)
    + '\n' + materials
    + '\n'.join((root / f'{name}.js').read_text() for name in ('seating', 'challenges', 'desktop'))
    + '\n' + (solo / 'visitors.js').read_text()
    + '\n' + (root / 'presence.js').read_text()
    + '\n' + source
)
(out / 'game.js').write_text(game)
head = head.replace('<script src="../three.min.js"></script>',
                    '<script src="./three.min.js"></script>')
(root / 'index.html').write_text(head + '<script type="module" src="./generated/game.js"></script>' + tail)
(out / 'public/three.min.js').write_bytes((root.parent / 'arsenal/base/three.min.js').read_bytes())
(out / 'public/icon.svg').write_bytes((solo / 'icon.svg').read_bytes())
(out / 'public/NOTICES.md').write_bytes((root.parent / 'NOTICES.md').read_bytes())
(out / 'public/vendor/licenses').mkdir(parents=True, exist_ok=True)
for name in ('three', 'ws'):
    (out / f'public/vendor/licenses/{name}.txt').write_bytes(
        (root.parent / f'vendor/licenses/{name}.txt').read_bytes())
print('Prepared Greenwich Office with local assets and Dell activities')
