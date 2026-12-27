function fitReaders(entry){
  // Millimetres from the jamb. Keep the gasket, satin case and cut edge
  // in one indexed shell. Concentric corners keep the bevel even.
  function outline(r){
    const path=new T.Shape();
    path.absarc(33,59,r,0,PI/2);
    path.absarc(-33,59,r,PI/2,PI);
    path.absarc(-33,-59,r,PI,1.5*PI);
    path.absarc(33,-59,r,1.5*PI,2*PI);
    path.closePath();return path;
  }
  const positions=[],colours=[],indices=[];
  for(const [z,r,tint] of [[0,10,0x171819],[3,10,0x171819],[4,13,0x343638],
    [6,14,0x494a49],[18,14,0x494a49],[19.5,13.5,0x837e73],
    [20.5,12.5,0xb6ab95],[20.5,11.5,0x242526],[21,11,0x131618]]){
    const ring=outline(r).getPoints(4),start=positions.length/3,colour=new T.Color(tint);
    ring.pop();
    for(const [i,p] of ring.entries()){
      positions.push(p.x,p.y,z);colours.push(colour.r,colour.g,colour.b);
      if(!start)continue;
      const a=start+i,b=start+(i+1)%ring.length,n=ring.length;
      indices.push(a-n,b-n,b,a-n,b,a);
    }
  }
  const shell=new T.BufferGeometry();
  shell.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  shell.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  shell.setIndex(indices);shell.computeVertexNormals();
  const satin=new T.MeshStandardMaterial({vertexColors:true,metalness:.64,roughness:.36});
  const lens=new T.ShapeGeometry(outline(11),4),uv=lens.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/88+.5,uv.getY(i)/140+.5);

  const smoke=canvas(264,420,(c,w,h)=>{
    const tint=c.createLinearGradient(0,0,w*.55,h);
    tint.addColorStop(0,'#21282c');tint.addColorStop(.48,'#141a1d');tint.addColorStop(1,'#101416');
    c.fillStyle=tint;c.fillRect(0,0,w,h);
    c.translate(w/2,h/2);c.scale(3,3);
    c.lineWidth=2.3;c.lineCap='round';
    for(const radius of [13,20,27,34]){
      c.beginPath();c.arc(-22,0,radius,-.54,.54);
      c.strokeStyle='#080b0c';c.stroke();
      c.beginPath();c.arc(-22,.45,radius,-.54,.54);
      c.strokeStyle='#737b7b';c.stroke();
    }
  });
  const face=new T.MeshStandardMaterial({map:smoke,roughness:.23,envMapIntensity:.32,
    emissive:white,emissiveMap:smoke,emissiveIntensity:0});
  for(const side of [-1,1])for(const dir of [-1,1]){
    const x=side*1.5,y=1.27,yaw=dir<0?PI:0;
    instance(entry,shell,satin,x,y,12+dir*.105,.001,.001,.001,white,yaw);
    instance(entry,lens,face,x,y,12+dir*.126,.001,.001,.001,white,yaw);
  }

  // The proximity hold renews continuously. A scan only glints once.
  let age=0;
  return (dt,hold)=>{
    age=hold?age+dt:0;
    face.emissiveIntensity=hold?2.5*(1-smooth(age/.42)):0;
  };
}
