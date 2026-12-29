"""Bundle the frozen solo v38 sources for a static, CSP-safe code app."""
import base64
import gzip
import json
from pathlib import Path
import subprocess
import sys

root = Path(__file__).resolve().parent
solo = root / 'solo'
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
html = (solo / 'template.html').read_text()
head, script = html.split('<script type="module">')
before, after = script.split('// GAME_SOURCE')
source, tail = after.split('</script>')
files = ('foley plinths marble finishes lift-interior lift-portal greenwich meshes office landing-seat '
         'reader floor-sign grand-stair sidearms heritage-rifles service-rifles collection '
         'studio lab club-bay building walk field hip-plate').split()
game = (
    "import {soundAssets,soundMap,soundCodec} from '../../arsenal/base/sound.mjs';\n"
    + "import '../shift.css';\n"
    + before + models
    + f"const [patrol,pressClip,turnClip,arrivalClip,attentionClip,braceClip]=await unpack('{packed}').json();\n"
    + '\n'.join((solo / f'{name}.js').read_text() for name in files)
    + '\n' + (root / 'shift.js').read_text() + '\n' + source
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
print('Prepared solo v38 with local assets and the Opening Shift objective')
