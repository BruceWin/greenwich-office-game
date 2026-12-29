function fitFinishes(actors,steel,fabric){
  // The compact exports weld vertices by colour as well as position and
  // normal. Their square-root RGB bytes identify the Blender material even
  // when the joint contains several different metals, cloth and rubber.
  const finishes=new Map();
  function finish(metal,rough,...colours){
    for(const colour of colours)finishes.set(colour,[metal,rough]);
  }
  // Principled metallic and roughness from Step and the home work shirt.
  finish(.08,.34,0x1b4c61); // petrol ceramic
  finish(.14,.46,0x3c3e41); // compression fabric
  finish(.06,.61,0x1a1d23); // flexible joints
  finish(.04,.52,0x101416); // vulcanised rubber
  finish(.35,.45,0x1b1f22); // graphite
  finish(.31,.43,0x0d1016); // black trim
  finish(.81,.27,0x212a2e); // black PVD
  finish(.62,.40,0x292e3a); // gunmetal
  finish(.78,.37,0x3a4348); // parkerised steel
  finish(.75,.33,0x3e4c5b); // impact steel
  finish(.69,.34,0x3b4751); // blued tantalum
  finish(.88,.28,0x9da09f); // satin titanium
  finish(.79,.31,0x8c9192); // brushed nickel
  finish(.95,.16,0xd4d2ca); // bright-cut edges
  finish(.80,.29,0xd37a3b); // copper shim
  finish(.72,.34,0x9f5f35); // hammered copper
  finish(.33,.27,0xb8bdb2); // satin china
  finish(.18,.34,0xb5b3a9); // ivory ceramic
  finish(0,.48,0x33251d); // tarred leather
  finish(.79,.34,0x3e474d); // gunblue
  finish(.33,.37,0x778282); // storm grey enamel
  finish(.83,.31,0x8e6338); // polished brass
  finish(.06,.34,0xb28569,0xb38569); // face, including the helmet relief
  finish(.32,.19,0x62e9ff,0x80e8f9,0x7a999b,0x4a727a,0x1c272d);
  finish(.43,.21,0xff9d55,0xffb449);
  finish(0,.46,0x1f140f,0x2f1d16,0x4a2e23,0x6a4732,0x8d735d,0x291b14,0x3b261c);
  const cloth=[0,.81],armour=[steel.metalness,steel.roughness];
  for(const model of actors)for(const [id,g] of model.entries()){
    if(id===12||id===13||id===14)continue; // glass and furniture
    if(g.hasAttribute('finish'))continue; // shared hands
    const rgb=g.attributes.color.array,values=new Uint8Array(g.attributes.color.count*2);
    for(let i=0,j=0;i<rgb.length;i+=3){
      const key=(Math.round(255*Math.sqrt(rgb[i]))<<16)|(Math.round(255*Math.sqrt(rgb[i+1]))<<8)|Math.round(255*Math.sqrt(rgb[i+2]));
      const pair=finishes.get(key)??(model===kestrel?armour:cloth);
      values[j++]=Math.round(255*pair[0]);values[j++]=Math.round(255*pair[1]);
    }
    g.setAttribute('finish',new THREE.BufferAttribute(values,2,true));
  }
  // Share the shader across the moving rig and the stationary exhibits.
  steel.onBeforeCompile=fabric.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec2 finish; varying vec2 surfaceFinish;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nsurfaceFinish=finish;');
    shader.fragmentShader='varying vec2 surfaceFinish;\n'+shader.fragmentShader
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=surfaceFinish.x;')
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=surfaceFinish.y;')
      // The office uses no global tone mapping. Roll off the bright metal
      // highlights locally instead of clipping the finger bevels to white.
      .replace('#include <opaque_fragment>',`
        float peak=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
        float excess=max(peak-.60,0.);
        outgoingLight*=(.60+.40*excess/(.40+excess))/max(peak,.60);
        #include <opaque_fragment>`);
  };
}

function fitExhibit(figure,model){
  // The lobby figures never articulate. Group their original triangles by
  // material once, keeping the visor separate for the transparent pass.
  const parts=new Map();
  model.forEach((g,id)=>{
    if(id===13||id===14||!g.index.count)return;
    const mat=characterMaterial(model,id);
    if(!parts.has(mat))parts.set(mat,[]);
    let lift=0;
    if(id>=17&&id<=26){g.computeBoundingBox();lift=-g.boundingBox.min.y}
    parts.get(mat).push({g,lift});
  });
  for(const [mat,list] of parts){
    const combined=new T.BufferGeometry();
    const count=list.reduce((n,{g})=>n+g.attributes.position.count,0);
    for(const [name,source] of Object.entries(list[0].g.attributes)){
      const width=source.itemSize,values=new source.array.constructor(width*count);
      let offset=0;
      for(const {g,lift} of list){
        const array=g.attributes[name].array;
        values.set(array,offset);
        if(lift&&name==='position')for(let j=1;j<array.length;j+=3)values[offset+j]+=lift;
        offset+=array.length;
      }
      combined.setAttribute(name,new T.BufferAttribute(values,width,source.normalized));
    }
    const Index=count>65535?Uint32Array:Uint16Array;
    const indices=new Index(list.reduce((n,{g})=>n+g.index.count,0));
    let base=0,next=0;
    for(const {g} of list){
      for(const idx of g.index.array)indices[next++]=base+idx;
      base+=g.attributes.position.count;
    }
    combined.setIndex(new T.BufferAttribute(indices,1));
    const mesh=new T.Mesh(combined,mat);mesh.castShadow=mesh.receiveShadow=true;figure.add(mesh);
  }
  // Bake from the corrected toe heights, already relative to the stone top.
  const plinth=figure.parent.children[0];
  ground(figure,plinth.getObjectByName(figure.name),0);
  const span=new T.Box3().setFromObject(figure.parent).getSize(new T.Vector3());
  figure.parent.userData.exhibit={span,height:span.y/2,portrait:true};
  // The same recessed fittings wash the benches on the upper landings.
  const x=figure.parent.position.x,z=figure.parent.position.z;
  const beam=new T.SpotLight(lamp.color,11,4.8,.49,.72);
  beam.position.set(x*.76,3.85,z+1.4);beam.target.position.set(x,2.04,z);
  scene.add(beam,beam.target);
  instance(ceiling,cylinder,trim,x*.76,3.95,z+1.4,.24,.1,.24,bronze);
  instance(ceiling,cylinder,lamp,x*.76,3.897,z+1.4,.173,.008,.173,white);
}
