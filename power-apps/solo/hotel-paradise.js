function hotelParadise({root,box,block}){
  // All landscape sits outside the glazing. Nothing changes the room lights,
  // camera, fog or collision map, and both suites share the same real vista.
  const vista=new T.Group();vista.name='Aurelia · Bahamian gardens';root.add(vista);
  let seed=39127;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const buckets={};
  // Share the diagonal within a face, but preserve colour breaks between faces.
  const tint=new T.Color();
  function face(kind,a,b,c,color,d){
    const batch=buckets[kind]??={p:[],c:[],i:[]},base=batch.p.length/3;
    tint.set(color);
    batch.i.push(base,base+1,base+2);
    if(d)batch.i.push(base,base+2,base+3);
    for(const v of d?[a,b,c,d]:[a,b,c]){batch.p.push(...v);batch.c.push(tint.r,tint.g,tint.b);}
  }
  function quad(kind,a,b,c,d,color){face(kind,a,b,c,color,d);}
  function ellipsoid(kind,x,y,z,rx,ry,rz,color){
    const base=new T.Color(color);
    for(let j=0;j<6;j++)for(let i=0;i<12;i++){
      const point=(u,v)=>[x+rx*Math.sin(v)*Math.cos(u),y+ry*Math.cos(v),z+rz*Math.sin(v)*Math.sin(u)];
      const u=i*Math.PI/6,v=j*Math.PI/6;
      quad(kind,point(u,v),point(u+Math.PI/6,v),point(u+Math.PI/6,v+Math.PI/6),point(u,v+Math.PI/6),base.clone().multiplyScalar(.78+.22*Math.cos(u-1)*Math.sin(v)));
    }
  }
  const skyMap=canvas(64,512,(ctx,w,h)=>{
    const g=ctx.createLinearGradient(0,0,0,h);
    for(const [at,c] of [[0,'#227dc2'],[.36,'#5eb9e4'],[.49,'#c4e9ed'],[.55,'#deefed'],[1,'#cce9e9']])g.addColorStop(at,c);
    ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  });
  const sky=new T.Mesh(new T.SphereGeometry(4500,40,24),new T.MeshBasicMaterial({map:skyMap,side:T.BackSide,depthWrite:false}));
  // Draw beyond the opaque room and landscape, before the translucent clouds.
  sky.position.set(0,0,-300);sky.renderOrder=10;vista.add(sky);

  const cloudMap=canvas(512,256,(ctx,w,h)=>{
    ctx.clearRect(0,0,w,h);
    // Soft shaded undersides and bright lobes, with no opaque billboard edge.
    for(let i=0;i<38;i++){
      const x=70+rand()*370,y=132-Math.sin(i/38*Math.PI)*50+rand()*24,r=24+rand()*45;
      const g=ctx.createRadialGradient(x,y-r*.2,2,x,y,r);
      g.addColorStop(0,'rgba(255,255,250,.85)');g.addColorStop(.45,'rgba(255,255,253,.65)');g.addColorStop(.8,'rgba(223,239,240,.27)');g.addColorStop(1,'rgba(223,239,240,0)');
      ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
    }
  });
  const cloudMat=new T.MeshBasicMaterial({map:cloudMap,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
  const clouds=new T.InstancedMesh(new T.PlaneGeometry(1,1),cloudMat,12),matrix=new T.Matrix4();
  for(let i=0;i<12;i++){
    const w=95+rand()*140;
    matrix.compose(new T.Vector3(-1100+i*200,90+rand()*105,-850-rand()*500),new T.Quaternion(),new T.Vector3(w,w*.44,1));clouds.setMatrixAt(i,matrix);
  }
  vista.add(clouds);

  // A depth-coloured ocean: pale glassy shallows become saturated blue far out.
  const waterMap=canvas(512,512,(ctx,w,h)=>{
    ctx.fillStyle='#d2f7ed';ctx.fillRect(0,0,w,h);
    for(let i=0;i<1100;i++){
      const x=rand()*w,y=rand()*h,len=8+rand()*65;
      ctx.strokeStyle=i%3?'rgba(255,255,255,.20)':'rgba(15,142,148,.12)';ctx.lineWidth=.5+rand();
      ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(x+len*.3,y-3,x+len*.7,y+3,x+len,y);ctx.stroke();
    }
  });
  waterMap.wrapS=waterMap.wrapT=T.RepeatWrapping;waterMap.repeat.set(95,190);
  const waterGeometry=new T.BufferGeometry(),wp=[],wc=[],wu=[],waterRows=[-33,-55,-85,-130,-230,-450,-900,-2000,-4200];
  const waterColors=[0x8de5cc,0x65ddcf,0x24d4ce,0x0bbec7,0x0d9fb9,0x168fb1,0x4ca6c2,0x9acdd7,0xc5e3e5];
  function waterVertex(x,z,i){wp.push(x,.38,z);const c=new T.Color(waterColors[i]);wc.push(c.r,c.g,c.b);wu.push((x+4200)/8400,(-z-33)/4200);}
  for(let i=0;i<waterRows.length-1;i++){
    waterVertex(-4200,waterRows[i],i);waterVertex(-4200,waterRows[i+1],i+1);waterVertex(4200,waterRows[i+1],i+1);
    waterVertex(-4200,waterRows[i],i);waterVertex(4200,waterRows[i+1],i+1);waterVertex(4200,waterRows[i],i);
  }
  waterGeometry.setAttribute('position',new T.Float32BufferAttribute(wp,3));waterGeometry.setAttribute('color',new T.Float32BufferAttribute(wc,3));waterGeometry.setAttribute('uv',new T.Float32BufferAttribute(wu,2));
  vista.add(new T.Mesh(waterGeometry,new T.MeshBasicMaterial({map:waterMap,vertexColors:true,side:T.DoubleSide})));

  const shore=x=>-64+9*Math.sin(x*.026)+4*Math.sin(x*.073);
  for(let x=-500;x<500;x+=2){
    const a=shore(x),b=shore(x+2);
    quad('sand',[x,2.1,-33.08],[x+2,2.1,-33.08],[x+2,.52,b+2],[x,.52,a+2],0xf4e6bd);
    quad('sand',[x,.52,a+2],[x+2,.52,b+2],[x+2,.4,b-1.2],[x,.4,a-1.2],0xd9ddbb);
    quad('foam',[x,.43,a-1.3],[x+2,.43,b-1.3],[x+2,.43,b-1.7],[x,.43,a-1.7],0xecfff0);
    for(let line=0;line<2;line++){
      const d=4+line*5+Math.sin(x*.23+line)*.6;
      if(Math.sin(x*.8+line)>-.2)quad('foam',[x,.42,a-d],[x+1.5,.42,b-d],[x+1.5,.42,b-d-.10],[x,.42,a-d-.10],0xb7f6e5);
    }
  }

  function island(x,z,rx,rz,height,distant){
    const segments=54;
    for(let i=0;i<segments;i++){
      const t=i/segments*Math.PI*2,u=(i+1)/segments*Math.PI*2;
      const p=(a,s,y)=>[x+Math.cos(a)*rx*s,y,z+Math.sin(a)*rz*s];
      face('islands',[x,.7,z],p(t,1,.5),p(u,1,.5),distant?0xa7c8ad:0xf4e5bd);
      quad('islands',p(t,.96,.52),p(u,.96,.52),p(u,.72,1.3),p(t,.72,1.3),distant?0x91bba5:0xded9a9);
      face('islands',[x,height,z],p(t,.75,1),p(u,.75,1),new T.Color(distant?0x528f80:0x32794f).multiplyScalar(.85+rand()*.3));
    }
    for(let i=0;i<22;i++){
      const a=rand()*Math.PI*2,r=Math.sqrt(rand())*.65;
      ellipsoid('islands',x+Math.cos(a)*rx*r,1+height*(1-r)*.55,z+Math.sin(a)*rz*r,rx*(.08+rand()*.13),height*.3,rz*.17,distant?0x619e8b:0x3e8952);
    }
  }
  island(-165,-450,112,35,16,true);island(205,-630,132,38,19,true);
  island(83,-167,44,18,4,false);

  function palm(x,z,height,lean,angle){
    const y0=z>-80?2.1+(z+33.08)/(shore(x)+35.08)*(.52-2.1):.85;
    const trunkPoint=t=>new T.Vector3(x+Math.cos(angle)*lean*t*t,y0+height*t,z+Math.sin(angle)*lean*t*t);
    for(let j=0;j<18;j++){
      const t=j/18,a=trunkPoint(t),b=trunkPoint((j+1)/18),ra=.23*(1-t*.69),rb=.23*(1-(j+1)/18*.69);
      for(let i=0;i<9;i++){
        const u=i/9*Math.PI*2,v=(i+1)/9*Math.PI*2;
        quad('palms',[a.x+ra*Math.cos(u),a.y,a.z+ra*Math.sin(u)],[a.x+ra*Math.cos(v),a.y,a.z+ra*Math.sin(v)],[b.x+rb*Math.cos(v),b.y,b.z+rb*Math.sin(v)],[b.x+rb*Math.cos(u),b.y,b.z+rb*Math.sin(u)],new T.Color(j%2?0x9e9870:0xc1ae7e).multiplyScalar(.73+.22*Math.cos(u-1)));
      }
    }
    const crown=trunkPoint(1);
    const fronds=z>-80?15:9,segments=z>-80?22:9;
    for(let f=0;f<fronds;f++){
      const a=angle+f*2.4+(rand()-.5)*.2,len=height*(.36+rand()*.15),lift=.9+rand()*.9,drop=1.4+rand()*1.1;
      const direction=new T.Vector3(Math.cos(a),0,Math.sin(a)),side=new T.Vector3(-Math.sin(a),0,Math.cos(a));
      const spine=t=>crown.clone().addScaledVector(direction,len*t).add(new T.Vector3(0,Math.sin(t*Math.PI)*lift-drop*t*t,0));
      for(let j=0;j<segments;j++){
        const t=j/segments,p=spine(t),q=spine((j+1)/segments),width=Math.sin(Math.PI*(t*.91+.04))*len*.20;
        for(const s of [-1,1]){
          const tip=p.clone().addScaledVector(side,width*s).addScaledVector(direction,width*.67);
          tip.y-=width*(.35+.25*t);
          const edge=tip.clone().lerp(q,.18).addScaledVector(direction,len*.7/segments);
          quad('palms',p.toArray(),q.toArray(),edge.toArray(),tip.toArray(),new T.Color(s>0?0x519849:0x287743).multiplyScalar(.85+rand()*.3));
        }
      }
    }
    for(let i=0;i<4;i++)ellipsoid('palms',crown.x+Math.cos(i*1.6)*.24,crown.y-.22,crown.z+Math.sin(i*1.6)*.24,.16,.21,.16,0x77753b);
  }
  // Side framing leaves the ocean open from the beds and the doorway views.
  palm(-19,-43,11.7,2.9,.22);palm(21,-44,12.8,3,2.9);
  palm(-28,-53,10.4,2.3,.8);palm(32,-54,10.8,2.4,2.2);
  palm(-44,-57,9,1.6,.4);palm(52,-57,9.8,2,2.7);
  for(let i=0;i<9;i++)palm(56+i*6,-165+Math.sin(i)*4,6+rand()*3,1+rand(),rand()*6.28);

  // Beach garden and coral stones are real spatial details.
  for(const x of [-27,-18,23,33,-42,48]){
    const z=-39-rand()*7;
    for(let i=0;i<6;i++)ellipsoid('palms',x+(rand()-.5)*5,1.8+rand()*.4,z+(rand()-.5)*3,1.2,.6,1.1,i%2?0x3c7942:0x638c43);
  }
  for(let i=0;i<22;i++){
    const x=(rand()-.5)*130,z=shore(x)+2+rand()*5;
    ellipsoid('sand',x,.85,z,.18+rand()*.5,.15+rand()*.22,.15+rand()*.3,i%2?0xddd1ad:0xece3c8);
  }
  // Slim little sailing yachts establish scale beyond the quiet swimming bay.
  for(const [x,z,s] of [[-37,-178,1],[22,-260,.8],[-91,-320,.7]]){
    quad('boats',[x-1.6*s,.65,z],[x+1.6*s,.65,z],[x+1.2*s,.38,z+.6*s],[x-1.1*s,.38,z+.6*s],0xf7ead1);
    quad('boats',[x,.7,z],[x+.045*s,.7,z],[x+.045*s,6*s,z],[x,6*s,z],0x927e5b);
    face('boats',[x-.12*s,5.8*s,z],[x-.12*s,1.1,z],[x-2.5*s,1.1,z],0xfff8e4);
    face('boats',[x+.15*s,5.2*s,z],[x+.15*s,1.1,z],[x+1.9*s,1.1,z],0xeae9da);
    quad('foam',[x-2.7*s,.4,z+1],[x+2.6*s,.4,z+1],[x+2*s,.4,z+1.12],[x-2*s,.4,z+1.12],0xa9e4df);
  }
  for(const [name,data] of Object.entries(buckets)){
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(data.p,3));geometry.setAttribute('color',new T.Float32BufferAttribute(data.c,3));
    geometry.setIndex(data.i);
    const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));mesh.name='Paradise '+name;vista.add(mesh);
  }
}
