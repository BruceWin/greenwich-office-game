// Packed strings come from build.py. All three exports use the solo bind pose.
const wardrobe=await (async()=>{
  const newcomers=await Promise.all([spliceModel,vellModel,rillModel].map(meshes));
  for(const model of newcomers)for(let id=0;id<60;id++){
    if(id===15||id===16||id>=30)model[id]=bryce[id];
  }
  const [splice,vell,rill]=newcomers;
  for(let id=6;id<=26;id++)if(id===6||id===11||id>=17)rill[id]=kestrel[id];
  fitFinishes(newcomers,steel,fabric);
  const casts=[
    {id:'kestrel',name:'Kestrel',description:'Petrol ceramic armour and articulated steel.',model:kestrel,pose:kestrel,
      keys:['1b4c61','292e3a 3e4c5b','80e8f9 7a999b 4a727a ffb449'],colors:['#1b4c61','#3e4c5b','#80e8f9']},
    {id:'bryce',name:'Bryce Home',description:'Work shirt, dark trousers and mechanical hands.',model:bryce,pose:bryce,
      keys:['283c45 1e2e3d','2b3238 383e47 5c666f 292f38','d37a3b'],colors:['#283c45','#383e47','#d37a3b']},
    {id:'field',name:'Bryce Field',description:'Layered field clothing with fitted knee protection.',model:field,pose:field,
      keys:['746f61 4a4d45 615a48','2e3232 3b4140 526c6f 202425','b17941 1b4c61'],colors:['#746f61','#3b4140','#b17941']},
    {id:'splice',name:'Splice',description:'Orange workshop panels over a teal utility suit.',model:splice,pose:bryce,
      keys:['2c4950 507570','121822 202530 51616c','ff6427 e78521 ffbe46'],colors:['#2c4950','#202530','#ff6427']},
    {id:'vell',name:'Vell',description:'Plum tailoring with cream panels and warm brass trim.',model:vell,pose:bryce,
      keys:['50243f 963852 963952','332439 281727','f7e5c5'],colors:['#50243f','#332439','#f7e5c5']},
    {id:'rill',name:'Rill',description:'Sea-green armour with Kestrel’s articulated boots.',model:rill,pose:kestrel,
      keys:['205250 32746b 579489','142227 173439 252f37 0a1721','ff492c c1d8cc'],colors:['#205250','#173439','#ff492c']}
  ];
  for(const cast of casts)cast.soles=cast.model===cast.pose?soles[actors.indexOf(cast.pose)]:[6,11].map(id=>{
    const positions=cast.model[id].attributes.position;
    const points=Array.from({length:positions.count},(_,i)=>new T.Vector3().fromBufferAttribute(positions,i)).sort((a,b)=>a.y-b.y);
    const base=points.filter(p=>p.y<.02),level=points.filter(p=>p.y===0);
    return {sole:cast.pose===kestrel?points.slice(0,14):base,ball:level.reduce((a,b)=>a.z>b.z?a:b),heel:base.reduce((a,b)=>a.z<b.z?a:b)};
  });
  const looks=[...casts,
    {...casts[0],id:'kestrel-copper',name:'Kestrel Copper',description:'Burnished copper, graphite and ice-blue details.',paint:['#9f5f35','#292e3a','#80e8f9']},
    {...casts[1],id:'bryce-indigo',name:'Bryce Indigo',description:'Indigo workwear with slate trousers and copper fittings.',paint:['#334a80','#313a47','#d37a3b']},
    {...casts[2],id:'field-moss',name:'Field Moss',description:'Moss field layers with charcoal panels and ochre trim.',paint:['#526447','#303c37','#b58b48']},
    {...casts[3],id:'splice-signal',name:'Splice Signal',description:'Cobalt utility panels and safety-yellow highlights.',paint:['#244b83','#202b3a','#f2be3e']},
    {...casts[4],id:'vell-ivory',name:'Vell Ivory',description:'Ivory tailoring, wine-red layers and cool mint details.',paint:['#b7b2a1','#512a3e','#8cbcab']},
    {...casts[5],id:'rill-tide',name:'Rill Tide',description:'Deep-blue armour with pale teal accents.',paint:['#235d83','#253741','#78d2cb']}
  ];
  const storageKey='greenwich-office.wardrobe.v1',channels=['primary','secondary','accent'];
  let current='kestrel',saved={},ready=false,look=looks[0],painted=false;
  const uniforms=channels.map(()=>({value:new T.Color()}));
  function paintMaterials(uniforms){return new Map([steel,fabric].map(original=>{
    const material=original.clone();
    material.onBeforeCompile=shader=>{
      original.onBeforeCompile(shader);
      channels.forEach((key,i)=>shader.uniforms['wardrobe_'+key]=uniforms[i]);
      shader.vertexShader='attribute vec4 wardrobePaint; varying vec4 wardrobeTint;\n'+shader.vertexShader
        .replace('#include <begin_vertex>','#include <begin_vertex>\nwardrobeTint=wardrobePaint;');
      shader.fragmentShader='varying vec4 wardrobeTint; uniform vec3 wardrobe_primary,wardrobe_secondary,wardrobe_accent;\n'+shader.fragmentShader
        .replace('#include <color_fragment>',`#include <color_fragment>
          float amount=dot(wardrobeTint.xyz,vec3(1.0));
          vec3 tint=wardrobeTint.x*wardrobe_primary+wardrobeTint.y*wardrobe_secondary+wardrobeTint.z*wardrobe_accent;
          diffuseColor.rgb=mix(diffuseColor.rgb,tint*wardrobeTint.w,amount);`);
    };
    material.customProgramCacheKey=()=> 'office-wardrobe-v1';
    return [original,material];
  }))}
  const paintedMaterials=paintMaterials(uniforms);
  const masks=new WeakMap();
  // Colour attributes retain their source material IDs, including on the
  // dynamic Field and hip meshes. Never recolour skin, hair, glass or soles.
  function mask(g,keys=look.keys){
    if(masks.get(g)===keys)return;
    const groups=keys.flatMap((keys,channel)=>keys.split(' ').map(key=>[parseInt(key,16),channel]));
    const byColor=new Map(groups),rgb=g.attributes.color,values=new Float32Array(rgb.count*4);
    for(let i=0;i<rgb.count;i++){
      const r=Math.round(255*Math.sqrt(rgb.getX(i))),g=Math.round(255*Math.sqrt(rgb.getY(i))),b=Math.round(255*Math.sqrt(rgb.getZ(i)));
      const channel=byColor.get((r<<16)|(g<<8)|b);
      if(channel===undefined)continue;
      values[4*i+channel]=1;
      // Preserve the baked light/dark panel hierarchy under custom paint.
      values[4*i+3]=Math.max(.3,Math.min(1.5,Math.max(r,g,b)/110));
    }
    g.setAttribute('wardrobePaint',new T.BufferAttribute(values,4));masks.set(g,keys);
  }
  function sync(){
    if(!ready)return;
    for(const [id,mesh] of joints.entries())if(mesh){
      if(look.model!==look.pose)mesh.geometry=look.model[id];
      mesh.visible=mesh.geometry.index.count>0;
      const material=characterMaterial(look.model,id);
      if(painted&&id!==12){mask(mesh.geometry);mesh.material=paintedMaterials.get(material)??material}
      else mesh.material=material;
    }
    // Rill's bands wrap the upper sleeves; the stock shoulder tracks stay
    // with the torso and bury these bands when the arms swing forward.
    if(look.model===rill)for(const [cap,arm] of [[28,2],[29,7]]){
      joints[cap].matrix.copy(joints[arm].matrix);joints[cap].matrixWorldNeedsUpdate=true;
    }
  }
  function persist(){
    try{localStorage.setItem(storageKey,JSON.stringify({current,paint:saved}))}catch{}
  }
  // Cache immutable bind meshes by cast, not by visitor or paint colour.
  // Share position/normal buffers, but never the local player's paint masks
  // or dynamically fitted Field/hip geometries.
  const visitorMeshes=new Map();
  // Visitors animate each hand as a rigid unit. Keep the original articulated
  // joints for local interactions, and share the two sets of visitor hands.
  const hands=new Map();
  function visitorHand(model,id){
    const palm=model[id];
    if(hands.has(palm))return hands.get(palm);
    const first=id===15?45:30,parts=[palm,...model.slice(first,first+15)];
    const hand=new T.BufferGeometry(),indices=[];
    let count=0;
    for(const part of parts){
      for(const index of part.index.array)indices.push(count+index);
      count+=part.attributes.position.count;
    }
    hand.setIndex(indices);
    for(const [name,attr] of Object.entries(palm.attributes)){
      if(name==='wardrobePaint')continue;
      const data=new attr.array.constructor(count*attr.itemSize);
      let offset=0;
      for(const part of parts){
        const values=part.attributes[name].array;
        data.set(values,offset);offset+=values.length;
      }
      hand.setAttribute(name,new T.BufferAttribute(data,attr.itemSize,attr.normalized));
    }
    hands.set(palm,hand);return hand;
  }
  const api={
    list:looks.map(item=>({id:item.id,name:item.name,description:item.description,
      get colors(){return [...(saved[item.id]??item.paint??item.colors)]}
    })),
    get current(){return current},
    get colors(){return Object.fromEntries(channels.map((key,i)=>[key,(saved[current]??look.paint??look.colors)[i]]))},
    apply(id){
      const next=looks.find(item=>item.id===id);if(!next)return false;
      look=next;current=id;geometry=look.pose;isBryce=geometry!==kestrel;
      painted=!!(saved[id]??look.paint);
      const palette=saved[id]??look.paint??look.colors;
      palette.forEach((color,i)=>uniforms[i].value.set(color));
      if(ready){
        for(const [id,mesh] of joints.entries())if(mesh)mesh.geometry=look.model[id];
        feet.forEach((foot,i)=>Object.assign(foot,look.soles[i],{plant:null,height:Infinity}));
        const next=looks[(looks.indexOf(look)+1)%looks.length];
        $('switch-character').textContent='Switch to '+next.name;
        sync();
        seating.printPass(current);
      }
      persist();return true;
    },
    paint(colors){
      if(!colors||typeof colors!=='object'||Array.isArray(colors))return false;
      const keys=Object.keys(colors);
      if(!keys.length||keys.some(key=>!channels.includes(key)||typeof colors[key]!=='string'||!/^#[0-9a-f]{6}$/i.test(colors[key])))return false;
      saved[current]=channels.map(key=>(colors[key]??api.colors[key]).toLowerCase());
      return api.apply(current);
    },
    resetPaint(){delete saved[current];return api.apply(current)},
    cycle(){return api.apply(looks[(looks.findIndex(item=>item.id===current)+1)%looks.length].id)},
    sync,
    createFigure(id,colors){
      const cast=looks.find(item=>item.id===id)??looks[0];
      const palette=channels.map((key,i)=>typeof colors?.[key]==='string'&&/^#[0-9a-f]{6}$/i.test(colors[key])?colors[key].toLowerCase():(cast.paint??cast.colors)[i]);
      const painted=!!cast.paint||palette.some((color,i)=>color!==cast.colors[i]);
      let model=visitorMeshes.get(cast.model);
      if(!model){
        model=cast.model.slice(0,30).map((source,id)=>{
          if(id===15||id===16)source=visitorHand(cast.model,id);
          const g=new T.BufferGeometry();g.setIndex(source.index);
          for(const [name,attribute] of Object.entries(source.attributes))if(name!=='wardrobePaint')g.setAttribute(name,attribute);
          mask(g,cast.keys);return g;
        });
        visitorMeshes.set(cast.model,model);
      }
      const materials=painted?paintMaterials(palette.map(color=>({value:new T.Color(color)}))):new Map();
      const root=new T.Group(),parts=[];
      for(let part=0;part<model.length;part++){
        if(part===13||part===14)continue;
        const material=characterMaterial(cast.model,part),mesh=new T.Mesh(model[part],materials.get(material)??material);
        mesh.matrixAutoUpdate=false;mesh.visible=model[part].index.count>0;
        mesh.castShadow=mesh.receiveShadow=part!==12;root.add(mesh);parts[part]=mesh;
      }
      const cloth=cast.model===field?createFieldFit(parts):null;
      if(cloth){cloth.update();for(const mesh of parts)if(mesh)mask(mesh.geometry,cast.keys)}
      return {root,joints:parts,look:cast.id,rill:cast.model===rill,
        fit(){cloth?.update()},
        dispose(){root.removeFromParent();root.clear();cloth?.dispose();for(const material of materials.values())material.dispose()}};
    },
    init(){
      if(ready)return;
      try{
        const stored=JSON.parse(localStorage.getItem(storageKey));
        if(stored&&looks.some(item=>item.id===stored.current))current=stored.current;
        for(const item of looks){
          const colors=stored?.paint?.[item.id];
          if(Array.isArray(colors)&&colors.length===3&&colors.every(c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c)))saved[item.id]=colors;
        }
      }catch{}
      ready=true;
      api.apply(current);
    }
  };
  return api;
})();
