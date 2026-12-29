function fitRoboticsBench(cx,z,side){
  const ivory=new T.Color(0xede9d9),titanium=new T.Color(0xbac5c6),slate=new T.Color(0x304455);
  const gold=brass.clone().lerp(stone,.18),deck=1.025;
  // Dimensions above the walnut top. The same turned parts are used on both rigs.
  function part(g,x,y,d,w,h,b,c,yaw=0,roll=0){
    instance(area,g,c===titanium||c===gold?trim:solid,cx+x,deck+y,z+d,w,h,b,c,yaw,roll);
  }
  function disc(x,y,d,w,h,c){part(cylinder,x,y,d,w,h,w,c)}
  function pad(x,y,d,w,h,b,c){part(cube,x,y,d,w,h,b,c)}
  function stop(x,d,w,b,h){block(cx+x,z+d,w,b,deck+h)}
  const base=side<0?-.63:.06;
  pad(0,.006,0,2.54,.012,1.08,graphite);
  pad(0,.014,0,2.52,.004,1.06,slate);
  stop(0,0,2.54,1.08,.016);
  for(const [y,w,h,c] of [[.034,.56,.036,ink],[.061,.54,.018,titanium],[.077,.47,.014,graphite],[.09,.44,.012,gold]])
    disc(base,y,0,w,h,c);
  stop(base,0,.56,.56,.096);
  const tray=-side*.948;
  pad(tray,.035,0,.51,.038,.73,titanium);
  pad(tray,.056,0,.48,.004,.70,ink);
  stop(tray,0,.51,.73,.176);
  if(side>0){
    // Seat Bryce's right wrist in a split testing collet. Its optical axis
    // crosses the coupling; the fingers keep their relaxed, unpowered pose.
    for(const [y,w,h,c] of [[.13,.33,.068,slate],[.178,.29,.028,titanium],[.25,.17,.116,ink],
        [.31,.211,.016,gold],[.345,.205,.054,slate],[.378,.171,.012,titanium],[.388,.127,.008,ink]])
      disc(base,y,0,w,h,c);
    for(const s of [-1,1]){
      pad(base+s*.101,.36,0,.042,.096,.098,ivory);
      part(cylinder,base+s*.119,.362,0,.044,.022,.044,gold,0,PI/2);
    }
    // Kestrel's matching palm lies back-up in a lined pocket, with the
    // two loose collars in front. Keep the real wrist pivot and scale.
    pad(tray,.063,-.082,.302,.01,.336,stone);
    for(const s of [-1,1]){
      const x=tray+s*.107;
      disc(x,.063,.202,.17,.01,slate);
      disc(x,.085,.202,.144,.034,s<0?titanium:gold);
      disc(x,.103,.202,.102,.002,ink);
    }
    const kit=new T.Group(),hand=new T.Group(),spare=new T.Group();
    kit.add(hand,spare);
    const rake=atan2(wristRest.z-elbowRest.z,elbowRest.y-wristRest.y);
    hand.position.set(base,.407,.009);
    hand.rotation.set(-PI+rake,PI/2+.58,.285,'YZX');
    spare.position.set(tray-.057,.109,0);
    spare.rotation.set(0,-PI/2-rake,-PI/2,'YZX');
    for(const [mount,parts] of [[hand,[bryce[16],...bryce.slice(30,45)]],[spare,[kestrel[16]]]]){
      for(const g of parts)put(mount,g,steel,0,0,0).position.sub(wristRest);
    }
    // Bryce's middle digit, knuckle to fingertip. Lay each link hinge-up
    // on its own shoe, between two stops, without changing the player mesh.
    const links=[[-1.909,.569,2.980],[-1.448,.726,2.222],[-1.158,.540,1.731]];
    for(const [i,angles] of links.entries()){
      const x=tray+.087,d=.016-i*.098;
      const link=put(kit,bryce[36+i],steel,0,0,0);
      link.rotation.set(...angles);
      const bounds=new T.Box3().setFromObject(link,true);
      const centre=bounds.getCenter(new T.Vector3());
      link.position.set(x-centre.x,.074-bounds.min.y,d-centre.z);
      pad(x,.071,d,.059,.006,.09,slate);
      for(const s of [-1,1])disc(x+s*(bounds.max.x-centre.x+.005),.083,d,.009,.018,gold);
    }
    instance(area,caseGeometry(kit),steel,cx,deck,z,1,1,1,white);
    stop(base,0,.33,.33,.454);stop(base-.065,.015,.59,.2,.777);
    // Twin optical heads on a low slotted bed, turned in towards the hand.
    for(const s of [-1,1]){
      const x=base+s*.536,d=s*.162;
      pad(x,.037,d,.294,.042,.37,titanium);
      for(const k of [-1,1])pad(x+k*.085,.059,d,.015,.002,.314,graphite);
      disc(x,.08,d,.144,.044,ink);disc(x,.214,d,.046,.224,titanium);
      const a=-s*1.864;
      part(cube,x,.365,d,.125,.117,.156,ivory,a);
      for(const [r,w,h,c] of [[.106,.102,.056,graphite],[.14,.092,.012,gold],[.151,.072,.01,ink]])
        part(cylinder,x+sin(a)*r,.365,d+cos(a)*r,w,h,w,c,a-PI/2,PI/2);
      stop(x-s*.009,d,.312,.37,.424);
    }
  }else{
    // Leave one recess empty beside the arm: its rotor is in the jig.
    for(let j=-1;j<=1;j++){
      const d=j*.212;
      for(const [x,w,h,c] of [[-.165,.114,.038,gold],[-.071,.118,.15,ivory],[.023,.107,.038,titanium],[.06,.048,.036,gold]])
        part(cylinder,tray+x,.117,d,w,h,w,c,0,PI/2);
      disc(tray+.16,.059,d,.151,.002,slate);
      if(j!==1){
        disc(tray+.16,.08,d,.149,.04,gold);
        disc(tray+.16,.102,d,.091,.004,ink);
      }
    }
    // A two-link arm picking a rotor out of a three-point locating jig.
    for(const [y,w,h,c] of [[.148,.33,.104,ivory],[.21,.292,.02,ink],[.23,.265,.02,gold]])disc(base,y,0,w,h,c);
    pad(base,.265,0,.181,.097,.188,slate);
    const x=.332;
    disc(x,.04,0,.403,.048,graphite);disc(x,.075,0,.359,.022,titanium);
    for(let j=0;j<3;j++)disc(x+.14*sin(j*2*PI/3),.104,.14*cos(j*2*PI/3),.045,.036,slate);
    stop(base,0,.33,.33,.411);stop(-.451,0,.53,.22,.775);stop(.118,0,.6,.22,.697);
    stop(x,0,.403,.403,.122);stop(x,0,.265,.121,.505);

    // Bake the finishes once per rigid body, in its own bearing frame.
    const body=new T.Group();
    function piece(g,x,y,d,w,h,b,c){
      const mat=(c===gold||c===titanium?trim:solid).clone();mat.color.copy(c);
      const m=put(body,g,mat,x,y,d);m.scale.set(w,h,b);return m;
    }
    function bearing(parent,x,y,d,w,length){
      for(const [scale,h,c] of [[1,.194,ivory],[.81,.206,slate],[.57,.214,titanium],[.32,.22,gold]])
        piece(cylinder,0,0,0,w*scale,h,w*scale,c).rotation.x=PI/2;
      if(length){
        piece(cube,length/2,0,0,length,.119,.122,slate);
        for(const s of [-1,1]){
          piece(cube,length/2,0,s*.073,length,.143,.034,ivory);
          piece(cube,length/2,0,s*.091,length-.19,.073,.004,slate);
        }
      }
      const joint=new T.Group();joint.position.set(x,y,d);parent.add(joint);
      instance(joint,caseGeometry(body),steel,0,0,0,1,1,1,white);body.clear();
      return joint;
    }
    const a=hypot(.337,.363),b=hypot(.625,.165);
    const shoulder=bearing(area,cx+base,deck+.307,z,.208,a),elbow=bearing(shoulder,a,0,0,.209,b);
    // The rotor seats on the jig at rest and stays fixed in the closed jaws.
    for(const [y,w,h,c] of [[-.116,.113,.122,graphite],[-.167,.135,.028,gold],[-.387,.149,.064,gold],[-.352,.091,.006,ink]])
      piece(cylinder,0,y,0,w,h,w,c);
    piece(cube,0,-.207,0,.265,.052,.121,ivory);
    const wrist=bearing(elbow,b,0,0,.161,0);
    piece(cube,.008,-.303,0,.028,.14,.085,slate);
    piece(cube,0,-.355,0,.04,.033,.081,titanium);
    const shoe=caseGeometry(body),left=new T.Group(),right=new T.Group();
    wrist.add(left,right);
    instance(left,shoe,steel,0,0,0,1,1,1,white,PI);
    instance(right,shoe,steel,0,0,0,1,1,1,white);
    // Contact the flats of the faceted rotor, not its circumscribed circle.
    const closed=.02+.0745*cos(PI/cylinder.parameters.radialSegments);
    let resting=false;
    function cycle(t){
      const idle=t<=.18||t>=2.74;
      if(idle&&resting)return;
      resting=idle;
      const grip=smooth((t-.18)/.18)-smooth((t-2.56)/.18);
      const lift=smooth((t-.43)/.56)-smooth((t-1.96)/.54);
      const draw=smooth((t-.62)/.42)-smooth((t-1.84)/.43);
      const roll=.38*smooth((t-1.01)/.25)-.66*smooth((t-1.38)/.36)+.28*smooth((t-1.84)/.23);
      // Elbow-up solution. Counter-rotate the wrist to keep the pickup plumb.
      const dx=x-base-.082*draw,dy=.198+.223*lift;
      const angle=-Math.acos((dx*dx+dy*dy-a*a-b*b)/(2*a*b));
      shoulder.rotation.z=atan2(dy,dx)-atan2(b*sin(angle),a+b*cos(angle));
      elbow.rotation.z=angle;
      wrist.rotation.z=roll-shoulder.rotation.z-angle;
      right.position.x=.111+(closed-.111)*grip;left.position.x=-right.position.x;
      renderer.shadowMap.needsUpdate=true;
    }
    cycle(-1);
    return cycle;
  }
}
