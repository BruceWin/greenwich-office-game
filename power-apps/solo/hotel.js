// The office and Aurelia share a player and a camera, but never a render pass.
const hotel=(()=>{
  const obstacles=[],cutaway=[new T.Plane(new T.Vector3(0,-1,0),8.7)];
  const officeFar=camera.far;
  let world,halfWidth,dell,gardens,footprint,active=false,officeFov,trip=0;

  function buildHotel(){
    const resort=new T.Scene();
    resort.background=new T.Color(0xffe4bb);
    resort.environment=scene.environment;
    resort.environmentIntensity=.68;
    const key=new T.DirectionalLight(0xffeed5,1.7);
    key.position.set(-8,14,10);
    resort.add(new T.HemisphereLight(0xfff9f0,0xffe8d8,1.55),key);
    function block(x,z,w,d){obstacles.push({x,z,w:w/2,d:d/2})}
    // Keep the two interiors in separate batches for frustum culling.
    for(const rooms of [false,true]){
      const root=new T.Group();resort.add(root);
      function box(x,y,z,w,h,d,c,angle=0){
        instance(root,cube,c.isMaterial?c:paint,x,y,z,w,h,d,c.isMaterial?white:new T.Color(c),angle);
      }
      const kit={root,box,block};
      if(rooms){
        hotelSuites(kit);
        gardens=new T.Group();resort.add(gardens);
        hotelParadise({root:gardens});
      }else{
        hotelFloor(kit);hotelHall(kit);
        ({halfWidth}=hotelStairs(kit));
        hotelLions(kit);hotelChandelier(kit);dell=hotelReception(kit);
      }
      for(const {g,mat,items} of batches.values()){
        const mesh=new T.InstancedMesh(g,mat,items.length);
        items.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)});
        root.add(mesh);
      }
      batches.clear();
    }
    // Soft contact pools ground the marble bases without a second scene pass.
    const shade=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:canvas(128,128,c=>{
      const gradient=c.createRadialGradient(64,64,0,64,64,64);
      gradient.addColorStop(0,'#241307aa');gradient.addColorStop(.62,'#301d103f');
      gradient.addColorStop(1,'#301d1000');c.fillStyle=gradient;c.fillRect(0,0,128,128);
    })});
    footprint=put(resort,plane,shade,0,0,0);footprint.rotation.x=-PI/2;footprint.scale.set(1.5,1.05,1);
    const bases=obstacles.filter(b=>b.z> -18&&b.w<5&&b.d<5);
    const shadows=new T.InstancedMesh(plane,shade,bases.length);
    bases.forEach(({x,z,w,d},i)=>{
      scratch.rotation.set(-PI/2,0,0);scratch.scale.set(w*3.7,d*3.7,1);
      scratch.position.set(x,z< -12?6.016:.016,z);scratch.updateMatrix();shadows.setMatrixAt(i,scratch.matrix);
    });
    resort.add(shadows);
    world=resort;
  }

  function height(z,stepped=false,x=player.position.x){
    if(z<=-12)return 6;
    if(z>=3||Math.abs(x)>halfWidth(z)+.25)return 0;
    const tread=(3-z)/.375;
    return (stepped?Math.ceil(tread-1e-6):tread)*.15;
  }
  function blocked(x,z){
    const ax=Math.abs(x);
    if(z< -32.55||z>23.5||ax>19.5)return true;
    if(z< -17.6&&(ax<.45||ax>17.55))return true;
    // Leave both ground-floor aisles open, but never step laterally through
    // a balustrade or onto the six-metre landing from underneath it.
    if(z<3.5&&z> -12.8){
      const edge=ax-halfWidth(z);
      if(edge>-.43&&(edge<1||z< -11.5))return true;
    }
    for(const wall of obstacles)if(distanceSq(wall,x,z)<.43**2)return true;
    return false;
  }
  function nearDell(){
    const {x,z}=player.position;
    return !overview&&!jumps&&hypot(x-dell.x,z-dell.z)<3.3;
  }
  function useDell(){
    if(!nearDell())return;
    vel.set(0,0);stick.set(0,0);drag=null;
    show('computer');desktop.open(dell);
  }
  function arrive(){
    player.position.set(0,0,18);pitch=-.17;
  }
  function travel(next=trip+1){
    // Each trip alternates destinations. A concurrent click on another Dell
    // names the same trip; an older position packet can never undo it.
    if(next<=trip)return;
    const destination=next%2===1;
    if(destination&&!world)buildHotel();
    trip=next;
    if(active===destination)return;
    desktop.close();
    if(terminal.open){terminal.onclose=null;terminal.close()}
    resetStairCamera();
    if(!active)officeFov=camera.fov;
    active=destination;
    (active?world:scene).add(carrier,marker);
    camera.far=active?5200:officeFar;
    camera.fov=active?72:officeFov;camera.updateProjectionMatrix();
    $('relay-toggle').hidden=active;
    drag=null;
    // A group trip moves everyone, but only the player can dismiss their
    // menu or controls. The debug terminal was opened from that menu.
    enterOffice(state==='terminal'?'paused':state);
    if(!active)cue('lift/arrival',.55);
    else cue('access/accept',.55);
  }

  function frameView(){
    const {x,y,z}=player.position;
    setHidden($('use-desk'),!nearDell());
    setText($('use-label'),'Use computer');
    setHidden($('destinations'),true);setHidden($('location'),true);
    camera.layers.set(0);
    footprint.position.set(x,carrier.position.y+.017,z);
    if(overview){
      footprint.visible=flight===null;
      gardens.visible=false;
      marker.position.y=8.5;
      camera.position.set(0,Math.max(49,34/camera.aspect),-4.49);
      camera.lookAt(0,0,-4.5);return;
    }
    const base=carrier.position.y+y,eye=base+1.85;
    const dx=sin(yaw)*cos(pitch),dz=cos(yaw)*cos(pitch),dy=sin(pitch);
    // Pull the camera in at doors and pillars. Looking up uses an eye-level
    // pivot so that guests can see the vault without orbiting under the floor.
    let radius=closeUp?0:4.85;
    for(let r=.2;r<radius;r+=.14){
      const px=x+dx*r,pz=z+dz*r;
      if(blocked(px,pz)||eye+dy*r<height(pz,false,px)+.3||(pz< -17.5&&eye+dy*r>10.5)){
        radius=Math.max(0,r-.22);break;
      }
    }
    player.visible=radius>2.75;
    footprint.visible=player.visible&&flight===null;
    camera.position.set(x+dx*radius,eye+dy*radius,z+dz*radius);
    // Below this height even a ray grazing the landing hits the suite
    // ceiling before the window. Keep the ocean out of the lower hall.
    const eyeY=camera.position.y,eyeZ=camera.position.z;
    gardens.visible=eyeZ< -12||eyeY>6-(eyeZ+12)*4.55/21;
    camera.lookAt(x-dx,eye-dy,z-dz);
  }
  function render(){
    if(!overview)return renderer.render(world,camera);
    const previous=renderer.clippingPlanes;
    renderer.clippingPlanes=cutaway;
    try{renderer.render(world,camera)}finally{renderer.clippingPlanes=previous}
  }
  return {get active(){return active},get world(){return world},get trip(){return trip},arrive,travel,blocked,height,useDell,frameView,render};
})();
