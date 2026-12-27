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
  // Splice and Vell: trim, lenses, oilskin, porcelain and textiles.
  finish(.72,.32,0xe9b369);finish(.63,.41,0x8e522b);
  finish(.55,.36,0x51616c);finish(0,.35,0x121822);
  finish(0,.48,0xe78521);finish(.24,.36,0xff6427);
  finish(.48,.18,0x267b80);finish(.28,.18,0xa8ddd1);
  finish(.13,.29,0xf7e5c5);finish(.38,.22,0x281727);
  finish(0,.25,0x752436);finish(0,.39,0x963852);finish(.34,.40,0xbc874f);
  finish(0,.64,0x202530,0x233238,0x2c4950,0x507570,0xffbe46,0x332439,0x4a2135,0x50243f,0x963952);
  // Rill: enamel shell, coat and rangefinder. Rear glass stays separate.
  finish(.08,.31,0x205250);finish(.08,.27,0x32746b);finish(.08,.38,0x173439);
  finish(.08,.58,0x142227);finish(.08,.66,0x252f37);finish(.08,.32,0x579489);
  finish(.06,.32,0xff492c);finish(.22,.34,0xc1d8cc);finish(.48,.12,0x0a1721);
  finish(.52,.17,0x23888b);finish(.21,.18,0x96ffed);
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
  // Peak rubbing points from Kestrel's Blender finger plates, reposed on
  // the Step mesh (packed xyz, pressure %). Only the proud corner of each
  // plate catches; keep the pin wells and the undersides dark.
  const corners=[
    [-2316,9067,3167,91],[-1969,8698,3387,66],[-1614,8272,3670,77],
    [-2444,8013,3612,91],[-2079,7443,3756,70],[-1611,7159,3664,91],
    [-2697,7859,3406,90],[-2206,7020,3377,94],[-1967,6956,3435,84],
    [-2898,7756,3075,93],[-2429,7140,3116,91],[-2234,6941,2880,92],
    [-3001,7700,2657,88],[-2646,7262,2634,67],[-2286,7133,2446,69],
    [2280,8533,2928,87],[1670,8109,3153,61],[1539,7645,3173,89],
    [2231,7565,3200,100],[1747,6960,3227,73],[1565,6848,3187,92],
    [2544,7381,2844,85],[1934,6644,2799,64],[1335,6517,2662,85],
    [2736,7326,2498,86],[2377,6835,2473,96],[1554,6623,2233,86],
    [2790,7379,2215,90],[2446,6985,1995,74],[2205,6905,1989,91]
  ];
  // Broader, softer burnish where the nickel bearing meets the reducer.
  const wrists=[[2891,8795,2334,76],[-2967,9094,2524,74]];
  // The lobby figures never articulate. Group their original triangles by
  // material once, keeping the visor separate for the transparent pass.
  // ground() projects the first batch. Rill's feet are steel, unlike the coat.
  const parts=new Map([[characterMaterial(model,6),[]]]);
  model.forEach((g,id)=>{
    if(id===13||id===14||!g.index.count)return;
    const mat=characterMaterial(model,id);
    if(!parts.has(mat))parts.set(mat,[]);
    let lift=0;
    if(id>=17&&id<=26){g.computeBoundingBox();lift=-g.boundingBox.min.y}
    parts.get(mat).push({g,lift,id});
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
    for(const {g,id} of list){
      const point=model===kestrel&&(id<30?wrists[id-15]:corners[id-30]);
      if(point){
        const [x,y,z,pressure]=point,range=id<30?175:33;
        const {position,color,finish}=combined.attributes;
        for(let i=base;i<base+g.attributes.position.count;i++){
          const dx=9000*position.getX(i)-x,dy=9000*position.getY(i)-y,dz=9000*position.getZ(i)-z;
          const d2=dx*dx+dy*dy+dz*dz;
          if(d2>=range*range)continue;
          const metal=finish.getX(i);
          // The wider wrist falloff also reaches the seal and ceramic guard.
          if(id<30&&Math.abs(metal-.62)>.005&&Math.abs(metal-.79)>.005)continue;
          const rub=pressure*.01*(1-d2/(range*range));
          // Keep exposed steel faint: a single vertex interpolates over a
          // whole facet here, unlike the per-pixel Blender contact mask.
          const glint=T.MathUtils.smootherstep(rub,.36,.95),loss=.14*T.MathUtils.smootherstep(rub,.78,1.05);
          finish.setXY(i,metal+(.84-metal)*loss,T.MathUtils.lerp(finish.getY(i),.21,glint));
          if(loss)color.setXYZ(i,T.MathUtils.lerp(color.getX(i),.34,loss),T.MathUtils.lerp(color.getY(i),.36,loss),T.MathUtils.lerp(color.getZ(i),.37,loss));
        }
      }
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
  // The same recessed fittings appear above the upper landings.
  const x=figure.parent.position.x,z=figure.parent.position.z;
  const beam=new T.SpotLight(lamp.color,11,4.8,.49,.72);
  beam.visible=false;
  beam.position.set(x*.76,3.85,z+1.4);beam.target.position.set(x,2.04,z);
  scene.add(beam,beam.target);
  instance(ceiling,cylinder,trim,x*.76,3.95,z+1.4,.24,.1,.24,bronze);
  instance(ceiling,cylinder,lamp,x*.76,3.897,z+1.4,.173,.008,.173,white);
}
