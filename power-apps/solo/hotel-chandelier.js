// Aurelia's necklace chandelier. All repeated detail is instanced; curved
// armatures share one mesh. No lights, shadows, refraction or frame callbacks.
function hotelChandelier({root,box,block}){
  const chandelier=new T.Group();chandelier.name='Aurelia crystal chandelier';root.add(chandelier);
  const gold=new T.MeshStandardMaterial({color:0xc69a4e,metalness:.57,roughness:.29});
  // Opaque faux optics: sharply opposed reflected facets survive without an
  // environment map, transmission pass, or the room's direct-light direction.
  const crystal=new T.MeshBasicMaterial({vertexColors:true});
  const ivory=new T.MeshStandardMaterial({color:0xffedc5,roughness:.38,emissive:0xffd38a,emissiveIntensity:.38});
  const flame=new T.MeshBasicMaterial({color:0xffe6a5});
  const glint=new T.MeshBasicMaterial({color:0xfff9df});
  const ruby=new T.MeshStandardMaterial({color:0x8d1834,metalness:.3,roughness:.19,emissive:0x6d1023,emissiveIntensity:.4,flatShading:true});
  const sphere=new T.SphereGeometry(1,6,4),facet=new T.OctahedronGeometry(1,0);
  const ring=new T.TorusGeometry(1,.025,4,40);ring.rotateX(Math.PI/2);
  const stem=new T.CylinderGeometry(1,1,1,8);
  const dropIndexed=new T.LatheGeometry([new T.Vector2(0,-.66),new T.Vector2(.12,-.48),new T.Vector2(.26,-.12),new T.Vector2(.23,.16),new T.Vector2(.09,.43),new T.Vector2(0,.61)],6);
  const drop=dropIndexed.toNonIndexed();dropIndexed.dispose();
  // Face colours imitate reflected teal hall, amber candles and white cuts.
  // Each triangular face has a bright corner, a clear body and a dark edge.
  const reflection=[0x244a57,0xc6e7e6,0xffedbc,0xf5ffff,0x558496,0xd9f4ee].map(c=>new T.Color(c));
  function cutFacets(geo){
    const p=geo.attributes.position,colors=new Float32Array(p.count*3);
    const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),normal=new T.Vector3(),color=new T.Color();
    for(let i=0;i<p.count;i+=3){
      a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,i+1);c.fromBufferAttribute(p,i+2);
      normal.crossVectors(b.sub(a),c.sub(a));
      const sector=(Math.round(Math.atan2(normal.z,normal.x)*3/Math.PI)+6)%6;
      const base=reflection[sector];
      for(let k=0;k<3;k++){
        color.copy(base);
        if(k===0)color.multiplyScalar(.48);
        if(k===2)color.lerp(reflection[3],.78);
        color.toArray(colors,(i+k)*3);
      }
    }
    geo.setAttribute('color',new T.BufferAttribute(colors,3));
  }
  cutFacets(facet);cutFacets(drop);
  const batches=new Map(),dummy=new T.Object3D(),tint=new T.Color();
  function put(geo,mat,x,y,z,sx,sy,sz,color,ry=0,rz=0){
    let byMat=batches.get(geo);if(!byMat){byMat=new Map();batches.set(geo,byMat);}
    let items=byMat.get(mat);if(!items){items=[];byMat.set(mat,items);}
    dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(0,ry,rz);dummy.updateMatrix();
    items.push({matrix:dummy.matrix.clone(),color:color===undefined?0xffffff:color});
  }
  const goldPositions=[],goldNormals=[],goldIndices=[];
  function sweep(points,radius){
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(p[0],p[1],p[2])));
    const geo=new T.TubeGeometry(path,18,radius,5,false),offset=goldPositions.length/3;
    for(const index of geo.index.array)goldIndices.push(offset+index);
    goldPositions.push(...geo.attributes.position.array);goldNormals.push(...geo.attributes.normal.array);
    geo.dispose();
  }
  function polar(r,y,a){return [r*Math.cos(a),y,r*Math.sin(a)];}
  function bead(r,y,a,size=.075){const p=polar(r,y,a);put(facet,crystal,...p,size,size*1.15,size,0xe1f5ef,a);}
  function pendant(r,y,a,size=.65){
    const [x,,z]=polar(r,y,a);
    put(sphere,gold,x,y+.4*size,z,.055,.055,.055);
    put(drop,crystal,x,y-.16*size,z,size,size*1.24,size,[0xecf8f5,0xffeed0,0xd1e7e8,0xffffff][Math.abs(Math.round(a*100))%4],a);
    // Pinpoint cross catches sit on actual front-facing pendant surfaces,
    // rather than floating between tiers. One in four is enough from arrival.
    if(Math.round(a*100)%4===0){
      const hx=x+.04*size,hz=z+.265*size,hy=y-.27*size;
      put(facet,glint,hx,hy,hz,.012*size,.19*size,.012*size,undefined,0,.18);
      put(facet,glint,hx,hy,hz,.10*size,.012*size,.012*size,undefined,0,.18);
    }
  }
  // Ceiling rosette and a turned, fluted suspension. The canopy meets y=22.
  put(sphere,gold,0,21.82,0,1.12,.18,1.12);
  put(ring,gold,0,21.8,0,1.2,1,1.2);
  put(stem,gold,0,20.9,0,.09,1.7,.09);
  for(const [y,r] of [[21.5,.22],[20.9,.14],[20.25,.32],[19.8,.5],[18.9,.4],[17.9,.58],[16.55,.5],[15.5,.45],[14,.38],[12.6,.27],[11.3,.19]]){
    put(sphere,gold,0,y,0,r,r*1.3,r);
    put(ring,gold,0,y,0,r*1.24,1,r*1.24);
  }
  // Five distinct coronets make a readable cascade rather than a solid cone.
  const tiers=[{r:1.65,y:19.35,n:18},{r:4.35,y:17.2,n:40},{r:3.35,y:15.15,n:32},{r:2.35,y:13.35,n:24},{r:1.25,y:11.85,n:16}];
  tiers.forEach((tier,index)=>{
    const {r,y,n}=tier;
    put(ring,gold,0,y,0,r,1.5,r);
    put(ring,gold,0,y+.17,0,r*.98,.8,r*.98);
    for(let j=0;j<n;j++){
      const a=j/n*Math.PI*2;
      // Cut pendeloques and crystal buttons form a scalloped fringe.
      bead(r,y-.12,a,.10);
      pendant(r,y-.34-(j%2)*.17,a,index===1?.88:.65);
      put(facet,crystal,...polar(r,y+.08,a),.10,.22,.10,0xfff2d6,a);
      const next=(j+1)/n*Math.PI*2;
      for(let b=1;b<5;b++){
        const t=b/5;
        bead(r,y-.12-.23*Math.sin(t*Math.PI),a+(next-a)*t,.055);
      }
    }
  });
  // Sweeping acanthus-like S arms, upturned candle cups and curled tips.
  for(const [r,y,count,offset] of [[4.35,17.2,16,0],[3.35,15.15,12,.14],[2.35,13.35,8,0]]){
    for(let j=0;j<count;j++){
      const a=j/count*Math.PI*2+offset;
      sweep([polar(.25,y-.1,a),polar(r*.38,y-.55,a),polar(r*.80,y-.38,a),polar(r+0.20,y+.38,a),polar(r+.12,y+.85,a)],.055);
      sweep([polar(r*.71,y-.33,a),polar(r*.88,y-.60,a+.11),polar(r*1.01,y-.35,a+.15),polar(r*.94,y-.10,a+.17)],.032);
      const [x,,z]=polar(r+.12,y+.85,a);
      put(sphere,gold,x,y+.84,z,.27,.08,.27);
      put(ring,gold,x,y+.9,z,.29,1,.29);
      put(stem,ivory,x,y+1.15,z,.072,.5,.072);
      put(sphere,flame,x,y+1.5,z,.085,.19,.085);
      // Tiny hard highlights remain legible with bloom disabled.
      put(facet,glint,x+.08,y+1.5,z+.025,.027,.26,.027,undefined,0,.3);
      put(facet,glint,x+.08,y+1.5,z+.025,.12,.027,.027,undefined,0,.3);
      pendant(r*.77,y-.53,a,.49);
    }
  }
  // Necklace swags link the broad crown to the smaller lower coronets.
  for(let j=0;j<16;j++){
    const a=j/16*Math.PI*2;
    sweep([polar(.34,20.25,a),polar(1.3,19.4,a),polar(3.1,18.25,a),polar(4.35,17.2,a)],.026);
    for(let k=0;k<=22;k++){
      const t=k/22,r=.5+3.85*t,y=19.9-2.7*t-.45*Math.sin(Math.PI*t);
      bead(r,y,a,.065+.025*t);
    }
    for(let tier=1;tier<4;tier++){
      const top=tiers[tier],bottom=tiers[tier+1];
      for(let k=0;k<=14;k++){
        const t=k/14;
        bead(top.r+(bottom.r-top.r)*t,top.y+(bottom.y-top.y)*t-.36*Math.sin(t*Math.PI),a,.075);
      }
    }
  }
  // A faceted inverted basket finishes in a solitary garnet signature drop.
  for(let j=0;j<16;j++){
    const a=j*Math.PI/8;
    for(let k=0;k<10;k++){
      const t=k/10;bead(1.25*(1-t),11.85-1.05*t,a,.065);
    }
  }
  put(sphere,gold,0,10.73,0,.16,.12,.16);
  put(drop,ruby,0,10.45,0,.38,.6,.38);
  // Emissive cores provide warm glow without adding local lights or shadows.
  put(sphere,ivory,0,17.6,0,.39,1.2,.39);
  put(sphere,ivory,0,14.7,0,.26,.8,.26);
  for(const [geo,byMat] of batches)for(const [mat,items] of byMat){
    const mesh=new T.InstancedMesh(geo,mat,items.length);
    items.forEach((item,i)=>{mesh.setMatrixAt(i,item.matrix);tint.setHex(item.color);mesh.setColorAt(i,tint);});
    mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;
    chandelier.add(mesh);
  }
  const arms=new T.BufferGeometry();
  arms.setAttribute('position',new T.Float32BufferAttribute(goldPositions,3));
  arms.setAttribute('normal',new T.Float32BufferAttribute(goldNormals,3));
  arms.setIndex(goldIndices);
  chandelier.add(new T.Mesh(arms,gold));
}
