let cabinPanel,shownFloor,shownTarget;
const cabinRowY=row=>389+row*150;
function frameCabin(){
  // Keep the panel in portrait and the passenger's feet in view at the sill.
  const x=-9+clamp(1.62-2.25*camera.aspect,0,.41);
  const distance=Math.max(4.94,2.67/camera.aspect)+Math.max(0,player.position.z-13.75)*.68;
  const y=carrier.position.y;
  camera.position.set(x,y+2.1,12.38+distance);
  camera.lookAt(x,y+1.42,Math.max(13.55,player.position.z));
}

function fitCabin(car){
  const champagne=brass.clone().lerp(stone,.52),warm=stone.clone().lerp(white,.7);
  const inlay=put(car,plane,hallMarble(3.6,2.6),-9,.032,13.64);
  inlay.rotation.x=-PI/2;inlay.scale.set(3.6,2.6,1);inlay.receiveShadow=true;

  // Cut one slab inside its grout lines and open it out like a book.
  // Bake the cove wash into the lining so the light travels with the car.
  const stoneMap=canvas(768,1024,(c,w,h)=>{
    const atlas=inlay.material.map.image,tile=atlas.width/4;
    c.drawImage(atlas,tile+3,tile+3,tile-6,tile-6,0,0,w/2,h);
    c.translate(w,0);c.scale(-1,1);c.drawImage(c.canvas,0,0);
    const wash=c.createLinearGradient(0,0,0,h);
    wash.addColorStop(0,warm.getStyle());wash.addColorStop(.22,champagne.getStyle());
    wash.addColorStop(.86,brass.getStyle());wash.addColorStop(1,bronze.getStyle());
    c.globalCompositeOperation='multiply';c.globalAlpha=.55;c.fillStyle=wash;c.fillRect(0,0,w,h);
    c.fillStyle=bronze.getStyle();c.fillRect(w/2-1,0,2,h);
  });
  const slab=put(car,plane,new T.MeshBasicMaterial({map:stoneMap}),-9,1.59,12.374);
  slab.scale.set(1.92,2.94,1);

  // Quarter-cut walnut. Vary the grain without consuming the room's seed.
  const wood=canvas(512,1024,(c,w,h)=>{
    const light=c.createLinearGradient(0,0,0,h);
    light.addColorStop(0,champagne.getStyle());light.addColorStop(.16,walnut.getStyle());
    light.addColorStop(.8,bronze.getStyle());light.addColorStop(1,bronze.clone().multiplyScalar(.3).getStyle());
    c.fillStyle=light;c.fillRect(0,0,w,h);
    for(let x=-12;x<w+12;x++){
      c.strokeStyle=x%3?bronze.getStyle():brass.getStyle();
      c.globalAlpha=.13+.1*sin(x*31.7);c.beginPath();
      for(let y=0;y<=h;y+=8)c.lineTo(x+4*sin(y*.009+x*.045)+2*sin(y*.022+x*.07),y);
      c.stroke();
    }
    const spill=c.createLinearGradient(0,0,w,0);
    spill.addColorStop(0,champagne.getStyle());spill.addColorStop(.2,'transparent');
    spill.addColorStop(.8,'transparent');spill.addColorStop(1,champagne.getStyle());
    c.globalAlpha=.45;c.fillStyle=spill;c.fillRect(0,0,w,h);
    c.globalCompositeOperation='screen';
    for(const x of [w/6,w/2,5*w/6]){
      const pool=c.createRadialGradient(x,0,0,x,0,105);
      pool.addColorStop(0,brass.getStyle());pool.addColorStop(1,'transparent');
      c.save();c.scale(1,4);c.fillStyle=pool;c.fillRect(0,0,w,106);c.restore();
    }
  });
  const veneer=new T.MeshBasicMaterial({map:wood});
  const rail=new T.MeshStandardMaterial({color:champagne,metalness:.62,roughness:.26});
  const bar=new T.CylinderGeometry(.045,.045,2.41,32);
  for(const side of [-1,1]){
    put(car,plane,veneer,-9+side*1.4,1.59,12.36).scale.set(.88,2.94,1);
    put(car,plane,veneer,-9+side*1.835,1.59,13.65,-side*PI/2).scale.set(2.6,2.94,1);
    box(-9+side*.98,1.59,12.365,.048,2.95,.036,champagne,car,trim);
    box(-9+side*1.012,1.59,12.367,.016,2.94,.012,white,car,lamp);
    box(-9+side*1.806,1.59,12.38,.04,2.94,.054,champagne,car,trim);
    for(const z of [13.22,14.08])box(-9+side*1.83,1.59,z,.015,2.94,.014,bronze,car,trim);
    put(car,bar,rail,-9+side*1.71,1.05,13.62).rotation.x=PI/2;
    for(const z of [12.62,14.62])box(-9+side*1.78,1.05,z,.15,.068,.064,champagne,car,trim);
    box(-9+side*1.72,.033,13.64,.014,.002,2.47,champagne,car,trim);
    box(-9,.033,13.64+side*1.23,3.45,.002,.014,champagne,car,trim);
    box(-9+side*1.81,.078,13.65,.064,.094,2.6,bronze,car,trim);
    box(-9+side*1.79,3.1,13.65,.1,.08,2.6,champagne,car,trim);
    box(-9+side*1.74,3.066,13.65,.08,.032,2.6,white,car,lamp);
  }
  box(-9,.078,12.36,3.6,.094,.08,bronze,car,trim);
  box(-9,3.1,12.37,3.68,.08,.12,champagne,car,trim);
  box(-9,3.066,12.435,3.48,.032,.08,white,car,lamp);
  // Float the ceiling inside the existing luminous perimeter.
  box(-9,3.12,13.65,3.33,.06,2.28,bronze,car,trim);
  box(-9,3.088,13.65,3.26,.01,2.21,champagne,car,trim);
  box(-9,3.08,13.65,3.19,.01,2.14,stone,car);

  const x=-7.68;
  box(x,1.65,12.38,.507,2.14,.04,bronze,car,trim);
  box(x,1.65,12.404,.487,2.12,.016,champagne,car,trim);
  cabinPanel=put(car,plane,new T.MeshBasicMaterial({map:canvas(210,950,()=>{})}),x,1.65,12.414);
  cabinPanel.scale.set(.465,2.1,1);
  const bezel=new T.TorusGeometry(.131,.011,10,48);
  for(let row=0;row<4;row++){
    const y=cabinPanel.position.y+cabinPanel.scale.y*(.5-cabinRowY(row)/950);
    instance(car,bezel,trim,x,y,12.421,1,1,1,champagne);
  }
  showCabinLevel(0,null);
  // The four rows on the actual car panel are also touch targets.
  renderer.domElement.addEventListener('pointerdown',event=>{
    if(!insideLift()||overview||lift.riding||state!=='playing'||event.button!==0)return;
    const ray=new T.Raycaster();
    ray.setFromCamera({x:2*event.clientX/innerWidth-1,y:1-2*event.clientY/innerHeight},camera);
    const hit=ray.intersectObject(cabinPanel)[0];
    if(!hit)return;
    const row=Math.floor(((1-hit.uv.y)*950-314)/150);
    if(row<0||row>3)return;
    event.stopImmediatePropagation();chooseFloor(3-row);
  },true);
}

function showCabinLevel(at,to){
  const floor=Math.round(at);
  if(floor===shownFloor&&to===shownTarget)return;
  shownFloor=floor;shownTarget=to;
  const map=cabinPanel.material.map,c=map.image.getContext('2d');
  const ivory=stone.clone().lerp(white,.7).getStyle(),gold=brass.getStyle();
  const black=bronze.clone().multiplyScalar(.16).getStyle();
  const satin=c.createLinearGradient(0,0,210,14);
  for(const [t,tint] of [[0,gold],[.24,stone.getStyle()],[.76,gold],[1,stone.getStyle()]])satin.addColorStop(t,tint);
  c.fillStyle=satin;c.fillRect(0,0,210,950);
  c.fillStyle=black;c.fillRect(19,43,172,212);
  c.textAlign='center';c.textBaseline='middle';
  c.fillStyle=ivory;c.font='400 105px system-ui';c.fillText(directory[floor].id,105,to===null?149:175);
  if(to!==null){
    const dy=to>=at?1:-1;
    c.strokeStyle=gold;c.lineWidth=10;c.beginPath();c.moveTo(77,90+dy*13);
    c.lineTo(105,90-dy*13);c.lineTo(133,90+dy*13);c.stroke();
  }
  for(const [i,d] of directory.entries()){
    const y=cabinRowY(3-i),selected=i===(to??floor);
    for(const [r,fill] of [[65,black],[55,selected?ivory:black],[46,selected?ivory:bronze.getStyle()]]){
      c.beginPath();c.arc(105,y,r,0,2*PI);c.fillStyle=fill;c.fill();
    }
    c.fillStyle=selected?black:ivory;c.font='500 67px system-ui';c.fillText(d.id,105,y);
  }
  map.needsUpdate=true;
}
