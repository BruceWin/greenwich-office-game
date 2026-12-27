const quayDoors=new T.Group(),upperBays=new T.Group(),cornices=new T.Group();

function fitQuay(curtain){
  const satin=brass.clone().lerp(stone,.44),seal=new T.Color(0x211c18),edge=new T.Color(0x376964);
  // Three or four leaves overlap against a reflective sidelight. Tint the
  // layers without computing the same glossy reflection on each one.
  const leaf=new T.MeshBasicMaterial({color:0x95b8b6,transparent:true,opacity:.24,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
  const sill=plane.clone().rotateX(-PI/2),inlay=trim.clone();
  inlay.polygonOffset=true;inlay.polygonOffsetUnits=-2;
  for(const {x,start,end} of World.QUAY_DOORS){
    // Local +Z faces the hall. Both banks park outside the clear opening.
    const side=Math.sign(x),centre=side*(start+end)/2,width=end-start;
    const wall=new T.Group(),upper=new T.Group();
    for(const bay of [wall,upper]){bay.position.x=x;bay.rotation.y=-side*PI/2}
    quayDoors.add(wall);upperBays.add(upper);
    curtain(upper,side*21,18);
    function rail(u,y,v,w,h,d,tint){box(u,y,v,w,h,d,tint,wall,trim)}

    // Fixed sidelights, with the head glass continuing across the opening.
    for(const [a,b] of [[12,start],[end,30]]){
      const mid=side*(a+b)/2;
      exteriorPanes(wall,mid,b-a,0,4);
      for(let z=a;z<=b;z+=2){
        const u=side*(z+(z===start?-.04:z===end?.04:0));
        rail(u,2,0,.08,4,.115,bronze);
        rail(u,2,.061,.042,4,.01,satin);
      }
      rail(mid,.06,0,b-a,.12,.16,bronze);
      rail(mid,.124,0,b-a,.008,.17,satin);
    }
    instance(wall,plane,facadeGlass,centre,3.77,0,width,.46,1,white);
    rail(centre,4.065,0,width,.13,.1,bronze);
    for(let z=start+2;z<end;z+=2)rail(side*z,3.77,0,.048,.46,.08,bronze);

    // Recessed telescopic track, flush bronze threshold and shadow joints.
    const count=Math.ceil(width/3),span=width+4;
    rail(centre,3.47,.14,span,.14,.46,bronze);
    for(const v of [-.093,.373])rail(centre,3.436,v,span,.016,.01,satin);
    let previous=-.09;
    for(let i=0;i<count;i++){
      const v=.096+i*.068;
      instance(wall,sill,inlay,centre,0,(previous+v-.01)/2,span,1,v-.01-previous,satin);
      instance(wall,sill,inlay,centre,0,v,span,1,.02,seal);
      previous=v+.01;
      rail(centre,3.404,v,span,.008,.043,seal);
      // The leading stiles remain staggered so the stacked panes read
      // separately even looking straight out towards the river.
      for(const dir of [-1,1]){
        const w=width/(2*count)+.035;
        const lead=centre+dir*(width/2+.04+(count-1-i)*.121),u=lead+dir*w/2;
        instance(wall,plane,leaf,u,1.7,v,w,3.32,1,white);
        for(const y of [.94,1.77])instance(wall,plane,frit,u,y,v+.006,w-.11,.052,1,white);
        for(const y of [.055,3.354])rail(u,y,v,w,.082,.05,bronze);
        for(const post of [lead,lead+dir*w]){
          rail(post,1.7,v,.043,3.386,.054,edge);
          rail(post,1.7,v,.025,3.386,.06,satin);
        }
        if(i===count-1){
          const pull=lead+dir*.108;
          for(const y of [.82,1.55])rail(pull,y,v+.046,.032,.035,.092,bronze);
          instance(wall,cylinder,trim,pull,1.185,v+.092,.036,.93,.036,satin);
        }
      }
    }
    instance(wall,sill,inlay,centre,0,(previous+.37)/2,span,1,.37-previous,satin);
  }

  // Return the slab bands around all four elevations. Keep the outside
  // of the solid timber-lined office wall articulated in the same grid.
  scene.add(cornices);
  for(const wall of walls){
    const face=wall.clone(false),long=walls.indexOf(wall)%2!==0,w=long?42:28;
    if(long)face.position.z=9;
    cornices.add(face);
    const height=directory.length*storey;
    const door=World.QUAY_DOORS.find(d=>d.x===wall.position.x);
    // Run the fins through the slab edges, stopping above each clear doorway.
    for(let u=-w/2;u<=w/2;u+=2){
      const z=9+Math.sign(wall.position.x)*u;
      const base=door&&z>door.start&&z<door.end?4:0;
      const pier=Math.abs(u)===w/2||(u+w/2)%6===0;
      const width=pier?.20:.072,mid=(height+base)/2;
      box(u,mid,-.137,width,height-base,.205,bronze,face,trim);
      box(u,mid,-.255,width*.68,height-base,.04,pier?bronze:edge,face,trim);
    }
    for(let i=1;i<=directory.length;i++){
      const y=i*storey;
      box(0,y-.2,-.045,w+.18,.4,.17,bronze,face,trim);
      box(0,y-.39,-.142,w+.2,.21,.079,edge,face,trim);
      box(0,y-.17,-.158,w+.32,.219,.109,stone,face,solid);
      box(0,y-.049,-.19,w+.4,.023,.12,satin,face,trim);
    }
    if(wall===walls[3]){
      for(let u=-20;u<3;u+=2){
        box(u,height/2,-.069,1.982,height,.012,edge,face,trim);
        for(const du of [-.92,-.83])box(u+du,height/2,-.104,.035,height,.074,bronze,face,trim);
      }
    }
  }
  box(0,directory.length*storey-.1,9,28,.2,42,stone,cornices,solid);
}
