"""Build a web-only PvP edition from a frozen Office page. No Game Vibes install."""
import base64
import gzip
import hashlib
from pathlib import Path
from shutil import copyfile
from base import mesh_pack

root = Path(__file__).resolve().parent
base, client, public = (root / name for name in ('base', 'client', 'public'))


def scene_source():
    # Retain the original baked meshes, animation tracks, lighting and furnishings.
    source = (base / 'index.html').read_text().split('<script type="module">', 1)[1]

    def section(start, end):
        i = source.index(start)
        return source[i:source.index(end, i)]

    # Omit records shared byte-for-byte with the frozen hands and feet.
    stones, models = [], []
    for name in ('Splice', 'Vell', 'rill'):
        key = name.upper()
        stones.append(f"{key}:'{(base / (key + '.b64')).read_text().strip()}',")
        shared = {15, 16, *range(30, 60)}
        if name == 'rill':
            shared.update([6, 11, *range(17, 27)])
        raw = gzip.decompress((base / (name + '.gz')).read_bytes())
        stripped = b''.join(bytes(8) if i in shared else record
                            for i, (record, _, _) in enumerate(mesh_pack.records(raw)))
        packed = base64.b64encode(gzip.compress(mesh_pack.encode(stripped), mtime=0)).decode()
        models.append(f"meshes('{packed}')")

    scene = ''.join([
        section('const NAME =', '} catch (error) {'),
        "} catch (error) {\n  document.getElementById('loading').remove();\n"
        "  document.getElementById('no-webgl').hidden=false;\n  throw error;\n}\n",
        section('// Keep HUD text native', '// Keys. isHeld'),
        # Keep the multiplayer mix and initialise it before the first model await.
        (base / 'foley.js').read_text(),
        section('// Unlock on the first gesture', 'const soundAssets='),
        (base / 'pvp-plinths.js').read_text(),
        section('let hallStone;', 'function fitFinishes('),
        (base / 'finishes.js').read_text(),
        section('let cabinPanel,', '  // The four rows on the actual car panel'),
        '}\n', section('function showCabinLevel(', '  const marble=canvas(1024,1024,'),
        # The original four tiles sampled one ground colour and 13 three-value
        # veins each. Keep the seeded chairs and their collision boxes aligned.
        '''  for(let i=0;i<4*(1+13*3);i++)random();
  officeFloor=put(scene,plane,honedMarble(28,24),0,0,0);
  // Lift the office side of the threshold so dark chair legs stay visible.
  officeFloor.material.color.multiplyScalar(1.65);
  officeFloor.name='Honed marble';officeFloor.rotation.x=-PI/2;
  officeFloor.scale.set(28,24,1);officeFloor.receiveShadow=true;
''',
        section('  scene.add(ceiling,sky,marker);', 'function fitReaders('),
        (base / 'reader.js').read_text(),
        section('// Roman capitals drawn', 'function fitGrandStair('),
        (base / 'grand-stair.js').read_text(),
        *( (base / name).read_text() for name in ('sidearms.js', 'heritage-rifles.js', 'service-rifles.js') ),
        # Stop at the velvet deck. Keep the ray-picked saddles but omit the canopy and glass.
        section('let collection;', '    stand.name=\'Vitrine'),
        "    stand.name='Stand · '+model.name;\n    block(x,z,w,d,1.186);\n",
        section('    const champagne=brass.clone().lerp(stone,.52),ebony=', '    rail(0,top-.015'),
        section('    const bounds=new T.Box3().setFromObject(model,true),span=', '      rail(p.x,1.186+h/2'),
        (client / 'mounts.js').read_text(),
        '    }\n',
        section('    const display=new T.Mesh(caseGeometry(frame),steel);', 'const caseGlass='),
        section('function caseGeometry(', '    if(index===0){\n      const name='),
        (client / 'stands.js').read_text(),
        section('  fitCollection(index);', '  for(const [n,info] of directory.entries()'),
        '}\n', section('function selectLevel(n)', "  for(const [i,b] of Array.from($('destinations')"),
        '}\n', section('function resetBuilding()', 'function hallBlocked('),
        section('function insideLift()', 'function hallAction('),
        section('function updateDoors(dt)', 'function drawBuilding()'),
        section('const player=new T.Group()', 'const stick='),
        section('const elbowRest=', 'const switchPoint='),
        section('const smooth=t=>', 'const braceMatrices='),
        section('function movementSurface(', '// A reversal or a restart'),
        section('const steel=new T.MeshStandardMaterial({vertexColors:true,metalness:.42', 'function switchCharacter()'),
        'let elapsed=0;\n',
    ])
    # Fail on drift rather than silently losing an integration point on an art refresh.
    for old, new in [
        ("const NAME = 'kestrel'", "const NAME = 'sentinel-pvp'"),
        # The sun cannot light a surface facing away from it. Skip its 16 shadow
        # samples there, but leave direct lighting and clearcoat normals intact.
        ('const T=THREE,{clamp,damp}=T.MathUtils;', '''const T=THREE,{clamp,damp}=T.MathUtils;
T.ShaderChunk.lights_fragment_begin=T.ShaderChunk.lights_fragment_begin.replace(
  '( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap',
  `( directLight.visible && receiveShadow
#if ( defined( STANDARD ) || defined( LAMBERT ) ) && ! defined( USE_CLEARCOAT )
     && dot( geometryNormal, directLight.direction ) > 0.0
#endif
  ) ? getShadow( directionalShadowMap`);'''),
        # The bronze return and dark jamb shared an outer face at ±2.08 m.
        # Keep the marble joint fixed and wrap the trim 4 mm proud of the jamb.
        ('box(-9+s*2.069,2,15.087,.022,4,.054,champagne,liftFront,satin);',
         'box(-9+s*2.071,2,15.087,.026,4,.054,champagne,liftFront,satin);'),
        # Bring the promenade up to the lobby without drawing paving under its marble.
        ('put(sky,plane,new T.MeshStandardMaterial({map:paving,color:metal,side:T.FrontSide}),0,-.23,9)',
         'put(sky,quaySurface(),new T.MeshStandardMaterial({map:paving,color:metal,side:T.FrontSide}),0,0,9)'),
        ('put(sky,caseGeometry(edge),steel,0,0,9);', 'put(sky,caseGeometry(edge),steel,0,.23,9);'),
        # Share the glass's wrap-aware sky sampling, retaining the river's unperturbed gradients.
        ("shader.fragmentShader='uniform float tide;", "shader.fragmentShader=panoramaSampling+'uniform float tide;"),
        ('textureGrad(map,sampleUV,dFdx(uvRiver),dFdy(uvRiver))', 'samplePanorama(map,sampleUV,uvRiver)'),
        # Reuse the frozen curtain wall above the open ground-floor bays.
        ('''  for(const side of [1,2,3]){
    const wall=walls[side],w=side===2?28:18,c=side===2?0:side===1?21:-21;
    box(c,2,0,w,4,.028,white,wall,glazing);''', '''  curtain(walls[2],0,28);
  fitQuay(curtain);
  function curtain(wall,c,w){
    exteriorPanes(wall,c,w,0,4);'''),
        ('    if(side<2){\n      box(0,.34,0,w,.68,.15,plaster,wall);',
         '    if(side<2){\n      exteriorPanes(wall,0,w,.72,3.92);\n      box(0,.34,0,w,.68,.15,plaster,wall);'),
        ('area=scene,floorMirror;', 'area=scene,officeFloor;'),
        ('slab,hallMarble(28,18)', 'slab,honedMarble(28,18)'),
        ('  hallFloor.material.onBeforeCompile=floorMirror.mesh.material.onBeforeCompile;\n', ''),
        ('encounter=relayLook=null;floorMirror.still=false;', ''),
        ('      floorMirror.still=false;\n', ''),
        # Flat paint and workstation laminates need diffuse light and shadows only.
        # Choose their finishes at batch creation so every floor shares them.
        ('const batches=new Map()', '''const paint=new T.MeshLambertMaterial(),laminate=new T.MeshLambertMaterial({vertexColors:true});
const batches=new Map()'''),
        ('    const mesh=new T.InstancedMesh(g,mat,items.length);', '''    const finish=mat===solid&&(parent===ceiling||walls.includes(parent))?paint:
      g===geometry[13]||g===geometry[14]?laminate:mat;
    const mesh=new T.InstancedMesh(g,finish,items.length);'''),
        # Carry the office plaster into larger gallery boards. Keep the LED
        # recess, brass spines, bronze joints and the existing stair-well cut.
        ('box(0,4.1,z,3.94,.026,d-.045,stone,ceiling);',
         'box(0,4.1,z,3.94,.026,d-.045,plaster,ceiling);'),
        ('''      box(s*3.835,4.055,z,3.59,.11,d-.045,stone,ceiling);
      box(s*6.835,4.055,z,2.33,.11,d-.045,stone,ceiling);''',
         '''      box(s*5,4.055,z,5.92,.11,d-.045,plaster,ceiling);'''),
        ('box(s*11,4.067,z,5.92,.086,d-.045,stone,ceiling);',
         'box(s*11,4.067,z,5.92,.086,d-.045,plaster,ceiling);'),
        # Each number has the same artwork on every floor. Reuse the entrance
        # textures instead of uploading another batch on the first stair view.
        ('const paper=canvas(420,594,',
         'const paper=suites[0].desks[number-1]?.sheet.material.map??canvas(420,594,'),
        # Compile the furnished entrance while the upper floors are still being built.
        ('    furnishSuite(area,index);', '''    furnishSuite(area,index);
    if(index===0){
      renderer.compile(scene,camera);
      renderer.getContext().flush();
    }'''),
        ('packed={FIELD:', 'packed={' + ''.join(stones) + 'FIELD:'),
        ('const actors=[kestrel,bryce,field];',
         'const [splice,vell,rill]=await Promise.all([' + ','.join(models) + ']);\n' + (client / 'cast.js').read_text()),
        ('return id===12?glass:model!==kestrel',
         'if(model===rill&&model[id]===kestrel[id])return steel;\n  return id===12?glass:model!==kestrel'),
        ("Number(launchParam('seed') ?? Date.now()) >>> 0", '731'),
        ('gate.direction=gate.hold=gate.open=0;', 'gate.hold=gate.open=1;'),
        # Use the moving actor's suite and recover the support height after
        # subtracting the storey offset. The solo lookup compares exact tops.
        ('function movementSurface({x,z}){\n  const y=player.position.y;',
         'function movementSurface({x,z,level,y:worldY}){\n'
         '  const desks=suites[level].desks,y=Math.round((worldY-level*storey)*10000)/10000;'),
        ('if(y===.779||y===.879', 'if(y===1.186||y===.779||y===.879'),
        ('group,loop=false,skip=0', 'group,loop=false,skip=0,cutoff'),
        ('  if(pan){', '  if(cutoff)connectSpatial(source,volume,pan,cutoff);\n  else if(pan){'),
        ('function fitExhibit(figure,model)', 'function fitExhibit(figure,model,index)'),
        ('  // The same recessed fittings', '  if(index!==0)return;\n  // The same recessed fittings'),
        # Seat the rear pistol saddle under the grip, clear of the trigger guard.
        ('for(const fraction of [.24,.19,.13,.08])',
         'for(const fraction of small&&side<0?[.38,.34,.30,.24]:[.24,.19,.13,.08])'),
        ('    const display=new T.Mesh(caseGeometry(frame),steel);',
         '    stand.userData.weapon=model;stand.add(model);\n    const display=new T.Mesh(caseGeometry(frame),steel);'),
    ]:
        if scene.count(old) != 1:
            raise ValueError(f'Office source changed at {old}')
        scene = scene.replace(old, new)
    return scene


def build():
    public.mkdir(exist_ok=True)
    copyfile(client / 'llms.txt', public / 'llms.txt')
    copyfile(client / 'play.mjs', public / 'play.mjs')
    copyfile(client / 'ai.html', public / 'ai.html')
    for name in ('three.min.js', 'icon.svg', 'sound.mjs'):
        copyfile(base / name, public / name)
    for name in ('world.mjs', 'arms.mjs', 'blockers.json'):
        path = root / 'shared' / name
        if name != 'blockers.json' or path.exists():
            copyfile(path, public / name)
    copyfile(client / 'ui.css', public / 'game.css')

    # These two standalone libraries can outlive a release. Hash their raw bytes.
    libraries = {name: hashlib.sha256((public / name).read_bytes()).digest()
                 for name in ('sound.mjs', 'three.min.js')}
    sound = libraries['sound.mjs'].hex()[:24]
    three = libraries['three.min.js'].hex()[:24]
    # Public .js URLs qualify for default CDN caching. Keep shared files unchanged.
    game = f"""import * as World from './world.js';
import * as Arms from './arms.js';
import {{soundAssets,soundMap,soundCodec}} from '/assets/{sound}/sound.js';
""" + scene_source()
    for name in ('acoustics', 'actors', 'reload', 'combat', 'ui', 'quay', 'main'):
        game += '\n' + (client / f'{name}.js').read_text()
    (public / 'game.mjs').write_text(game)
    # Relative imports (including world.js -> blockers.json) stay under one release.
    digest = hashlib.sha256()
    for name in ('arms.mjs', 'blockers.json', 'game.css', 'game.mjs', 'icon.svg', 'sound.mjs', 'three.min.js', 'world.mjs'):
        digest.update(libraries.get(name) or hashlib.sha256((public / name).read_bytes()).digest())
    html = (client / 'index.html').read_text()
    prefix = f'/assets/{digest.hexdigest()[:24]}/'
    html = html.replace('/assets/', prefix).replace(prefix + 'three.min.js', f'/assets/{three}/three.min.js')
    (public / 'index.html').write_text(html)
    for file in public.iterdir():
        if file.suffix in {'.js', '.mjs', '.css', '.json', '.html'}:
            file.with_name(file.name + '.gz').write_bytes(gzip.compress(file.read_bytes(), 6, mtime=0))


if __name__ == '__main__':
    build()
