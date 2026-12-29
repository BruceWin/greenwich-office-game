function fitReaders(entry){
  // Millimetres. A 112 × 170 mm housing sits inside the 160 mm jamb.
  const outline=new T.Shape();
  outline.absarc(38,67,14,0,PI/2);
  outline.absarc(-38,67,14,PI/2,PI);
  outline.absarc(-38,-67,14,PI,1.5*PI);
  outline.absarc(38,-67,14,1.5*PI,2*PI);
  outline.closePath();
  const shell=new T.ExtrudeGeometry(outline,{depth:30,bevelSize:4,bevelThickness:4,bevelSegments:3,curveSegments:5});
  const lens=new T.ShapeGeometry(outline,5);
  const uv=lens.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/104+.5,uv.getY(i)/162+.5);

  const smoke=canvas(312,486,(c,w,h)=>{
    c.fillStyle=ink.getStyle();c.fillRect(0,0,w,h);
    c.translate(w/2,h/2);c.scale(3,3);
    c.strokeStyle=graphite.clone().lerp(white,.14).getStyle();
    c.lineWidth=2.8;c.lineCap='round';
    for(const radius of [14,22,30,38]){
      c.beginPath();c.arc(-25,0,radius,-.54,.54);c.stroke();
    }
  });
  const face=new T.MeshStandardMaterial({map:smoke,roughness:.26,envMapIntensity:.28,
    emissive:white,emissiveMap:smoke,emissiveIntensity:0});
  for(const side of [-1,1])for(const dir of [-1,1]){
    const x=side*1.5,y=1.27,yaw=dir<0?PI:0;
    instance(entry,shell,trim,x,y,12+dir*.109,.001,.001,.001,graphite,yaw);
    instance(entry,lens,face,x,y,12+dir*.144,.00097,.00097,.001,white,yaw);
  }

  // The proximity hold renews continuously. A scan only glints once.
  let age=0;
  return (dt,hold)=>{
    age=hold?age+dt:0;
    face.emissiveIntensity=hold?2.5*(1-smooth(age/.42)):0;
  };
}
