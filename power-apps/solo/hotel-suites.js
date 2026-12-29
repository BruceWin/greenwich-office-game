// Aurelia's original interiors: Bahamian residential elegance and Balinese craft.
// Keeps both 12 m ocean apertures free of furniture, glazing and scenery.
function hotelSuites({root,box,block}){
  const gold=0xb58a49,ivory=0xf0e2c6,dark=0x32201d;
  const batches=new Map(),dummy=new T.Object3D();
  // Fittings use instance colours. The primitive meshes have no vertex colours.
  const solid=new T.MeshStandardMaterial({roughness:.72});
  const metal=new T.MeshStandardMaterial({roughness:.33,metalness:.58});
  const glow=new T.MeshBasicMaterial();
  const cube=new T.BoxGeometry(1,1,1),sphere=new T.SphereGeometry(1,16,10);
  const cylinder=new T.CylinderGeometry(1,1,1,20),cone=new T.CylinderGeometry(.64,1,1,24,1,true);
  const ring=new T.TorusGeometry(1,.045,6,32);
  function inst(g,m,x,y,z,sx,sy,sz,c,rx=0,ry=0,rz=0){
    const key=g.uuid+m.uuid;
    if(!batches.has(key))batches.set(key,{g,m,items:[]});
    batches.get(key).items.push([x,y,z,sx,sy,sz,c,rx,ry,rz]);
  }
  const woodMap=canvas(512,512,(c,w,h)=>{
    c.fillStyle='#725039';c.fillRect(0,0,w,h);
    for(let i=0;i<350;i++){
      c.strokeStyle=i%3?'rgba(32,15,9,.12)':'rgba(255,211,144,.12)';
      c.beginPath();c.moveTo(0,i*1.5);c.bezierCurveTo(180,i*1.5+8,300,i*1.5-8,512,i*1.5);c.stroke();
    }
    c.strokeStyle='#36221b';for(let y=0;y<h;y+=64){c.strokeRect(0,y,w,64);c.strokeRect(y%128?180:350,y,1,64);}
  });
  const wood=new T.MeshStandardMaterial({map:woodMap,roughness:.52});
  const marbleMap=canvas(512,512,(c,w,h)=>{
    c.fillStyle='#eee2cd';c.fillRect(0,0,w,h);
    for(let i=0;i<19;i++){
      c.strokeStyle=i%3?'rgba(130,117,93,.15)':'rgba(168,134,78,.25)';c.lineWidth=i%3?1:3;
      c.beginPath();c.moveTo(i*57-300,0);c.bezierCurveTo(i*51,180,i*26-100,310,i*45+70,h);c.stroke();
    }
  });
  const marble=new T.MeshStandardMaterial({map:marbleMap,roughness:.3});
  const shadeMap=canvas(128,128,(c,w,h)=>{
    const g=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);g.addColorStop(0,'rgba(28,16,12,.38)');g.addColorStop(1,'rgba(28,16,12,0)');c.fillStyle=g;c.fillRect(0,0,w,h);
  });
  const shadow=new T.MeshBasicMaterial({map:shadeMap,transparent:true,depthWrite:false});
  const plane=new T.PlaneGeometry(1,1);
  const fabric=[];
  for(const colour of ['#145b60','#782f40']){
    const map=canvas(256,256,(c,w,h)=>{
      c.fillStyle=colour;c.fillRect(0,0,w,h);
      for(let n=0;n<w;n+=3){c.fillStyle='rgba(255,225,176,.07)';c.fillRect(n,0,1,h);c.fillRect(0,n,w,1);}
    });
    fabric.push(new T.MeshStandardMaterial({map,roughness:.94}));
  }
  for(const [index,centre] of [-9,9].entries()){
    const sign=index?1:-1,accent=index?0x7d3040:0x165c60,soft=index?0xb96551:0x82b2a7;
    const wall=index?0x573336:0x297277;
    const X=u=>centre+sign*u,Z=v=>-18-v;
    // A 2.8 m straight central promenade connects the landing to the ocean.
    function b(u,y,v,w,h,d,c,rotation=0){box(X(u),6+y,Z(v),w,h,d,c,rotation);}
    function rounded(u,y,v,w,h,d,c,m=solid){inst(sphere,m,X(u),6+y,Z(v),w/2,h/2,d/2,c);}
    function cyl(u,y,v,r,h,c,m=solid){inst(cylinder,m,X(u),6+y,Z(v),r,h,r,c);}
    function obstacle(u,v,w,d){block(X(u),Z(v),w,d);}
    function disk(u,v,w,d){inst(plane,shadow,X(u),6.035,Z(v),w,d,1,0xffffff,-Math.PI/2);}
    function lamp(u,v,height=1.5,base=height-.86){
      cyl(u,(base+height-.31)/2,v,.065,height-.31-base,gold,metal);cyl(u,base,v,.32,.08,gold,metal);
      inst(cone,solid,X(u),6+height,Z(v),.49,.64,.49,ivory);
      cyl(u,height-.3,v,.46,.025,0xffdb91,glow);
      disk(u,v,2.6,2.6);
    }
    const rugMap=canvas(512,512,(c,w,h)=>{
      c.fillStyle=index?'#712c3d':'#155b61';c.fillRect(0,0,w,h);
      for(let n=0;n<4;n++){c.strokeStyle=n%2?'#cba66a':'#e2c8a0';c.lineWidth=n%2?3:1;c.strokeRect(14+n*8,14+n*8,w-28-n*16,h-28-n*16);}
      c.strokeStyle=index?'#c58b69':'#619891';c.lineWidth=2;
      for(let y=65;y<470;y+=42)for(let x=65;x<470;x+=42){
        c.beginPath();c.moveTo(x,y-12);c.lineTo(x+10,y);c.lineTo(x,y+12);c.lineTo(x-10,y);c.closePath();c.stroke();
        if(index){c.strokeRect(x-4,y-4,8,8);}else{c.beginPath();c.arc(x,y,4,0,Math.PI*2);c.stroke();}
      }
    });
    const rug=new T.MeshStandardMaterial({map:rugMap,roughness:1});
    b(0,-.1,7.5,18,.2,15,index?wood:marble);
    // Perimeter inlay, coffered ceiling, skirtings and upper picture rail.
    for(const u of [-8.7,8.7]){
      b(u,.016,7.5,.09,.018,14.7,gold);b(u,.16,7.5,.15,.32,15,dark);
      b(u,4.68,7.5,.22,.18,15,gold);b(u,4.87,7.5,.42,.14,15,ivory);
    }
    b(0,5.05,7.5,18,.15,15,index?0x362723:0xdfd3bb);
    for(const u of [-5.7,0,5.7])b(u,4.94,7.5,.16,.18,14.7,gold);
    for(const v of [0,5,10,14.8])b(0,4.94,v,17.6,.18,.16,gold);
    for(const u of [-8.6,8.6])b(u,4.78,7.5,.06,.025,14.5,0xffdb9c);
    // Only the first room owns the shared dividing wall.
    if(!index){b(-9,2.5,7.5,.18,5,15,0xd6c3a1);obstacle(-9,7.5,.18,15);}
    b(9,2.5,7.5,.18,5,15,wall);obstacle(9,7.5,.18,15);
    // Inner wall lining and repeated framed panels add depth without lights.
    b(-8.86,2.5,7.5,.05,5,15,wall);
    for(const u of [-8.76,8.82])for(const v of [2.5,6.8,11.5]){
      b(u,2.7,v,.055,3.5,3.5,dark);
      b(u-Math.sign(u)*.04,2.7,v,.07,3.33,3.33,accent);
      for(const e of [-1,1]){
        b(u,2.7,v+e*1.72,.09,3.5,.035,gold);
        b(u,2.7+e*1.73,v,.09,.035,3.48,gold);
      }
    }
    // The rear aperture is exactly x centre ±6, y 6.3..10.55, z -33.
    for(const u of [-7.5,7.5]){b(u,2.5,15,3,5,.2,wall);obstacle(u,15,3,.2);}
    b(0,.15,15,12,.3,.22,ivory);b(0,4.775,15,12,.45,.22,ivory);
    block(centre,-33,12,.18);
    for(const u of [-6.06,6.06]){
      b(u,2.42,14.92,.12,4.4,.24,gold);
      // Pleated silk stays outside the aperture, with a low tied waist.
      for(let n=0;n<7;n++){
        const cu=u+Math.sign(u)*(.15+n*.15);
        cyl(cu,2.45,14.72,.115,4.45,n%2?accent:soft);
      }
      b(u+Math.sign(u)*.6,1.7,14.58,1.05,.1,.18,gold);
    }
    for(const y of [.25,4.6])b(0,y,14.9,12.24,.08,.25,gold);
    // Door thresholds and a discrete suite identity above the private bar.
    b(0,.01,.15,3,.025,.4,gold);
    const label=canvas(512,128,(c,w,h)=>{
      c.fillStyle=index?'#4c242b':'#12484c';c.fillRect(0,0,w,h);c.strokeStyle='#d6b474';c.strokeRect(7,7,w-14,h-14);
      c.fillStyle='#efdbad';c.textAlign='center';c.font='17px serif';c.fillText('A U R E L I A  •  '+(index?'0 2':'0 1'),w/2,39);
      c.font='31px serif';c.fillText(index?'GARNET PAVILION':'PEACOCK HOUSE',w/2,84);
    });
    const labelMat=new T.MeshBasicMaterial({map:label});
    inst(plane,labelMat,X(-4.6),9.55,Z(.11),3.4,.85,1,0xffffff,0,Math.PI);
    // Bed faces inward from the outer wall, leaving the axial walk open.
    disk(4.6,7.3,7,6.8);
    b(4.6,.035,7.4,6.4,.035,6.3,rug);
    b(5.2,.36,7.4,4.65,.55,3.95,dark);
    b(5.05,.76,7.4,4.45,.38,3.8,ivory);
    b(4.85,.98,7.4,4.1,.12,3.78,0xfff4dc);
    b(7.6,1.7,7.4,.27,2.7,4.8,gold);
    b(7.42,1.72,7.4,.17,2.46,4.55,fabric[index]);
    for(let n=0;n<9;n++)b(7.3,1.7,5.4+n*.5,.08,2.2,.025,gold);
    for(const v of [6.35,8.45]){
      rounded(6.65,1.18,v,1.1,.35,1.55,0xfff4dd);
      rounded(5.95,1.19,v,.65,.38,1.05,soft);
    }
    b(3.55,1.055,7.4,1.15,.035,3.84,fabric[index]);
    for(const v of [5,9.8]){
      b(7.2,.58,v,1.2,1.06,1.1,wood);b(7.2,1.15,v,1.3,.09,1.16,marble);
      b(6.57,.72,v,.035,.05,.35,gold);lamp(7.2,v,2.0);obstacle(7.2,v,1.3,1.16);
    }
    b(2.3,.43,7.4,.75,.65,3.4,fabric[index]);
    for(const v of [6,8.8])for(const u of [2.05,2.55])b(u,.16,v,.07,.32,.07,gold);
    obstacle(4.85,7.4,5.85,4.8);
    if(index){
      // Teak four-poster pavilion, carved roof frame and gold finials.
      for(const u of [2.85,7.65])for(const v of [5.3,9.5]){
        cyl(u,2.1,v,.07,4.2,dark);cyl(u,4.28,v,.12,.12,gold,metal);
      }
      for(const u of [2.85,7.65])b(u,4.2,7.4,.16,.18,4.4,wood);
      for(const v of [5.3,9.5])b(5.25,4.2,v,4.95,.18,.16,wood);
      for(let n=0;n<12;n++)b(7.64,3.58,5.5+n*.35,.08,.6,.08,gold);
    }else{
      // Radiating cane sunburst above an upholstered, brass-edged headboard.
      inst(ring,metal,X(8.68),9.55,Z(7.4),.68,.68,.68,gold,0,Math.PI/2);
      for(let n=0;n<28;n++){
        const a=n*Math.PI/14;
        inst(cube,metal,X(8.64),9.55+Math.cos(a)*.99,Z(7.4)+Math.sin(a)*.99,.045,.65,.035,gold,a,0,0);
      }
    }
    // View-side salon: a curved-looking upholstered sofa, loose cushions,
    // sculpted lounge chair, marble cocktail table and hand-knotted carpet.
    b(-4.25,.035,10.25,5.3,.035,5.6,rug);
    disk(-4.25,10.3,5.8,5.8);
    b(-5.9,.48,10.1,1.6,.62,3.55,fabric[index]);
    b(-6.55,.98,10.1,.4,1.25,3.65,fabric[index]);
    for(const v of [8.5,11.7])b(-5.9,.83,v,1.6,.84,.33,fabric[index]);
    for(const v of [9.05,10.1,11.15])rounded(-5.78,.85,v,1.36,.27,.96,soft);
    for(const v of [9.15,11.05])rounded(-6.05,1.28,v,.3,.72,.78,index?0xd7af6c:0xd38d70);
    obstacle(-6,10.1,1.85,3.7);
    cyl(-3.75,.57,10.35,.95,.11,ivory);cyl(-3.75,.29,10.35,.36,.53,gold,metal);
    cyl(-3.75,.64,10.35,.69,.025,dark);obstacle(-3.75,10.35,1.9,1.9);
    cyl(-3.85,.71,10.35,.3,.07,gold,metal);
    for(let n=0;n<4;n++)rounded(-4+n*.13,.8,10.35,.15,.16,.16,n%2?0xa1392e:0xe3a844);
    b(-2.6,.5,13.1,1.4,.55,1.25,fabric[index]);
    b(-2.6,1.04,13.65,1.45,1.1,.22,fabric[index]);
    for(const u of [-3.3,-1.9])b(u,.79,13.1,.13,.63,1.35,gold);
    obstacle(-2.6,13.1,1.65,1.65);
    lamp(-6.1,12.75,2.8,.08);obstacle(-6.1,12.75,.7,.7);
    // Writing desk and bar form a residential arrival nook, off the route.
    b(-4.7,.91,2.0,4,.15,1.15,wood);
    for(const u of [-6.25,-3.15])b(u,.45,2,.1,.9,.9,gold);
    b(-4.7,.51,3.05,1.15,.17,1.05,fabric[index]);
    b(-4.7,1.01,3.5,1.15,.95,.12,wood);obstacle(-4.7,2.5,4.1,2.4);
    b(-5.3,1.02,2,.85,.04,.5,0xdacdb5);b(-5.3,1.05,2,.69,.01,.42,0xf8e8c6);
    lamp(-3.4,2,1.57,1.02);
    b(-7.7,.72,2.7,1.3,1.4,3.9,wood);b(-7.7,1.47,2.7,1.4,.1,4,marble);
    for(let n=0;n<17;n++)b(-6.99,.72,1+n*.21,.035,1.21,.045,gold);
    for(const v of [1.5,2.1,2.7]){cyl(-7.7,1.66,v,.13,.29,index?0x4a6553:0x3d6e70);cyl(-7.7,1.86,v,.055,.12,gold,metal);}
    obstacle(-7.7,2.7,1.4,4);
    // Open marble bathing alcove. A low screen keeps it private from entry.
    b(5.9,.025,2.2,5.4,.04,4.15,marble);
    b(3.15,1.1,2.15,.14,2.2,3.6,wood);obstacle(3.15,2.15,.14,3.6);
    for(let n=0;n<13;n++)b(3.15,2.5,.5+n*.27,.07,.65,.07,gold);
    rounded(5.25,.54,2.25,2.7,1.02,1.4,ivory);
    rounded(5.25,.98,2.25,2.3,.045,1.03,0x667e75);
    rounded(5.25,1.005,2.25,2.03,.025,.82,0xa3c1b6);
    cyl(5.25,1.13,3.1,.055,.58,gold,metal);b(5.25,1.41,2.95,.075,.075,.35,gold);
    obstacle(5.25,2.25,2.7,1.4);
    b(7.65,.66,2,1.2,1.25,3.3,wood);b(7.65,1.32,2,1.3,.1,3.4,marble);
    for(const v of [1.15,2.85]){
      rounded(7.65,1.39,v,.78,.12,.72,ivory);cyl(7.99,1.57,v,.035,.43,gold,metal);
      inst(ring,metal,X(8.72),8.6,Z(v),.64,.82,.64,gold,0,Math.PI/2);
      // Satin silver instead of a costly live reflection pass.
      rounded(8.74,2.6,v,.025,1.48,1.12,0x9caeaa);
    }
    obstacle(7.65,2,1.3,3.4);
    // Gilded pendant discs and warm luminous diffusers need no extra lights.
    for(const [u,v] of [[0,3.1],[-3.8,10.3]]){
      cyl(u,4.57,v,.025,.8,gold,metal);cyl(u,4.17,v,.64,.14,gold,metal);cyl(u,4.08,v,.56,.035,0xffdf9b,glow);
    }
  }
  for(const {g,m,items} of batches.values()){
    const mesh=new T.InstancedMesh(g,m,items.length);
    items.forEach(([x,y,z,sx,sy,sz,c,rx,ry,rz],i)=>{
      dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();
      mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,new T.Color(c));
    });
    mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    mesh.name='Aurelia suite fittings';root.add(mesh);
  }
}
