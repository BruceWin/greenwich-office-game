function hotelFloor({root}){
  // The opaque marble spans the enclosed hall. A backing slab would shade
  // the same pixels twice; hotel.height handles the walking surface.
  let seed=73129;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const marble=canvas(2048,2048,(c,w,h)=>{
    const size=w/4;
    for(let row=0;row<4;row++)for(let col=0;col<4;col++){
      c.save();c.beginPath();c.rect(col*size,row*size,size,size);c.clip();
      c.translate(col*size,row*size);
      c.fillStyle='#e8e1d0';c.fillRect(0,0,size,size);
      // Broad translucent calcite clouds give depth beneath the vein network.
      for(let n=0;n<23;n++){
        const x=rand()*size,y=rand()*size,r=70+rand()*240;
        const g=c.createRadialGradient(x,y,0,x,y,r);
        g.addColorStop(0,n%3?'rgba(255,252,239,.31)':'rgba(154,151,134,.12)');
        g.addColorStop(1,'rgba(232,225,208,0)');
        c.fillStyle=g;c.fillRect(0,0,size,size);
      }
      const mirror=rand()<.5?-1:1;
      c.save();if(mirror<0){c.translate(size,0);c.scale(-1,1)}
      for(let n=0;n<7;n++){
        const y=rand()*size*1.7-size*.35,slope=80+rand()*190;
        const points=[];
        for(let k=0;k<=20;k++){
          const x=-60+k*(size+120)/20;
          points.push([x,y+x*slope/size+22*Math.sin(x*.012+n)+9*Math.sin(x*.038+n*2)]);
        }
        for(const [width,color] of [[19,'rgba(147,151,139,.035)'],[7,'rgba(138,144,135,.08)'],[2.1,'rgba(123,135,128,.24)'],[.65,'rgba(96,113,108,.36)']]){
          c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
          c.lineWidth=width;c.strokeStyle=color;c.stroke();
        }
        // Fine honey-gold mineral seams occasionally split from the main vein.
        if(n%2===0){
          c.beginPath();c.moveTo(points[8][0],points[8][1]);
          c.bezierCurveTo(290,y+50,350,y+170,560,y+115);
          c.strokeStyle='rgba(156,120,64,.24)';c.lineWidth=1.2;c.stroke();
        }
      }
      c.restore();
      c.strokeStyle='rgba(100,95,79,.28)';c.lineWidth=1.8;c.strokeRect(0,0,size,size);
      c.strokeStyle='rgba(255,255,243,.65)';c.lineWidth=1;c.strokeRect(2,2,size-4,size-4);
      c.restore();
    }
  });
  marble.wrapS=marble.wrapT=T.RepeatWrapping;
  marble.repeat.set(40/12,42/12);marble.anisotropy=8;
  const stone=new T.MeshLambertMaterial({map:marble,color:0xf6f1e7});
  const floor=new T.Mesh(new T.PlaneGeometry(40,42),stone);
  floor.rotation.x=-Math.PI/2;floor.position.set(0,.002,3);floor.receiveShadow=true;root.add(floor);

  const border=canvas(1024,256,(c,w,h)=>{
    c.fillStyle='#d6c6a0';c.fillRect(0,0,w,h);
    c.fillStyle='#294e4a';c.fillRect(0,24,w,208);
    for(const [y,color] of [[7,'#a48143'],[17,'#f2dfad'],[237,'#f2dfad'],[247,'#a48143']]){
      c.fillStyle=color;c.fillRect(0,y,w,4);
    }
    c.strokeStyle='#ddc58c';c.lineWidth=12;c.lineJoin='miter';
    for(let i=-1;i<9;i++){
      const x=i*128;
      c.beginPath();c.moveTo(x,66);c.lineTo(x+98,66);c.lineTo(x+98,188);
      c.lineTo(x+30,188);c.lineTo(x+30,108);c.lineTo(x+65,108);c.lineTo(x+65,150);c.stroke();
    }
    // An irregular tessera grid is deliberately quieter than the key motif.
    for(let y=27;y<232;y+=10)for(let x=0;x<w;x+=10){
      c.fillStyle=`rgba(${rand()<.5?'255,247,211':'0,22,22'},${.025+rand()*.085})`;
      c.fillRect(x+1+(y%20?0:3),y+1,8,8);
    }
  });
  border.wrapS=border.wrapT=T.RepeatWrapping;border.anisotropy=8;
  const inlay=new T.MeshLambertMaterial({map:border,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  const positions=[],uv=[],indices=[];
  function strip(x,z,length,width,angle){
    const start=positions.length/3,co=Math.cos(angle),si=Math.sin(angle);
    for(const [u,v] of [[0,0],[0,1],[1,1],[1,0]]){
      const a=(u-.5)*length,b=(v-.5)*width;
      positions.push(x+a*co-b*si,.005,z+a*si+b*co);uv.push(u*length/4.8,v);
    }
    indices.push(start,start+1,start+2,start,start+2,start+3);
  }
  // The continuous perimeter frames the colonnades without crossing the flight.
  strip(0,21.6,36,1.15,0);strip(0,-15.6,36,1.15,0);
  strip(-17.425,3,36.05,1.15,Math.PI/2);strip(17.425,3,36.05,1.15,Math.PI/2);
  const trim=new T.BufferGeometry();trim.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  trim.setAttribute('uv',new T.Float32BufferAttribute(uv,2));trim.setIndex(indices);trim.computeVertexNormals();
  root.add(new T.Mesh(trim,inlay));

  const medallion=canvas(2048,2048,(c,w,h)=>{
    const s=w/2;c.translate(s,s);
    const disk=(r,fill)=>{c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fillStyle=fill;c.fill()};
    const ring=(r,width,color)=>{c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.lineWidth=width;c.strokeStyle=color;c.stroke()};
    c.fillStyle='#a37e40';c.fillRect(-s,-s,w,h);
    disk(1002,'#f1e3bf');disk(977,'#244943');
    // Interlaced running waves, a Roman guilloche cut from ivory and old gold.
    for(const phase of [0,Math.PI]){
      c.beginPath();
      for(let i=0;i<=1440;i++){
        const a=i/1440*Math.PI*2,r=923+29*Math.sin(a*32+phase);
        if(i)c.lineTo(Math.cos(a)*r,Math.sin(a)*r);else c.moveTo(Math.cos(a)*r,Math.sin(a)*r);
      }
      c.strokeStyle=phase?'#b79755':'#e9dab3';c.lineWidth=11;c.stroke();
    }
    ring(975,5,'#bd9e61');ring(868,7,'#ddc58c');disk(848,'#c8b27c');disk(832,'#ece1c6');
    // Sixteen directional leaves join the tropical sun to a classical compass.
    for(let n=0;n<16;n++){
      const a=n*Math.PI/8;c.save();c.rotate(a);
      c.beginPath();c.moveTo(0,-795);c.bezierCurveTo(39,-650,160,-515,0,-265);
      c.bezierCurveTo(-160,-515,-39,-650,0,-795);
      c.fillStyle=n%2?'#6f3834':'#315c55';c.fill();
      c.strokeStyle='#b19557';c.lineWidth=9;c.stroke();
      c.beginPath();c.moveTo(0,-770);c.lineTo(0,-290);c.strokeStyle='#d0b777';c.lineWidth=5;c.stroke();
      c.restore();
    }
    ring(816,7,'#b1965c');
    // A pale inner ring keeps the central sun distinct at eye level.
    disk(302,'#244943');ring(286,7,'#e0c890');disk(262,'#cfb273');
    for(let n=0;n<24;n++){
      c.save();c.rotate(n*Math.PI/12);c.beginPath();c.moveTo(-12,-180);c.lineTo(0,-247);
      c.lineTo(12,-180);c.closePath();c.fillStyle=n%2?'#f1dfaa':'#a77f3f';c.fill();c.restore();
    }
    const sun=c.createRadialGradient(-52,-60,7,0,0,187);
    sun.addColorStop(0,'#f0db9e');sun.addColorStop(1,'#bb9452');disk(184,sun);
    ring(184,7,'#eee0b7');ring(164,3,'#a78243');
    // Tesserae follow each ring, avoiding a fine Cartesian moiré at distance.
    for(let r=195;r<1004;r+=12){
      const count=Math.round(2*Math.PI*r/13);
      for(let n=0;n<count;n++){
        const a=(n+(Math.round(r/12)%2)*.5)*2*Math.PI/count;
        c.save();c.rotate(a);c.translate(r,0);
        c.fillStyle=`rgba(${rand()<.52?'255,246,213':'12,30,25'},${.035+rand()*.095})`;
        c.fillRect(-4.6,-5.2,9.2,10.4);c.restore();
      }
    }
    // Sparse calcite ribbons visually bind the cut coloured stone to the hall.
    c.save();c.beginPath();c.arc(0,0,1000,0,Math.PI*2);c.clip();
    for(let n=0;n<17;n++){
      c.beginPath();const y=-1000+rand()*2000;
      c.moveTo(-1050,y);c.bezierCurveTo(-400,y+230,230,y-280,1050,y+240);
      c.strokeStyle='rgba(251,241,204,.065)';c.lineWidth=2+rand()*5;c.stroke();
    }
    c.restore();
  });
  medallion.anisotropy=8;
  const jewel=new T.MeshLambertMaterial({map:medallion,
    polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
  const centre=new T.Mesh(new T.CircleGeometry(4.9,160),jewel);
  centre.rotation.x=-Math.PI/2;centre.position.set(0,.008,11);centre.receiveShadow=true;root.add(centre);
}
