// Static gallery studies: AWM REL/16298, Smithsonian AF.42045 and 1980.0399.0887.
function galleryHeritage(){
  const T=THREE,pi=Math.PI,{sin,cos}=Math;
  const finish=(color,metalness=.64,roughness=.38)=>new T.MeshStandardMaterial({color,metalness,roughness});
  const black=finish(0x202329),edge=finish(0xada99a,.74,.31),brass=finish(0xb78645,.76,.39),
    pewter=finish(0x968569,.72,.36),seam=finish(0x171514,.35,.54);
  let group,action,blue,steel;
  function add(g,m){
    g.deleteAttribute('uv');g.clearGroups();
    const mesh=new T.Mesh(g,m);
    if(action)mesh.userData.action=action;
    group.add(mesh);
  }
  function plate(m,depth,points,z=0,b=1){
    const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
    const g=new T.ExtrudeGeometry(shape,{depth:depth-2*b,bevelThickness:b,bevelSize:b,bevelSegments:2});
    // Wear gathers on the bevels.
    const {position:p,normal}=g.attributes,rgb=[],surface=[],colour=new T.Color();
    for(let i=0;i<p.count;i++){
      const grain=sin(p.getX(i)*.3+p.getY(i)*.17+z);
      const rim=Math.abs(normal.getZ(i));
      const polish=rim>.1&&rim<.98 ? .48+.4*grain : 0;
      colour.copy(m.color).multiplyScalar(1+.13*grain).lerp(edge.color,.42*polish);
      rgb.push(colour.r,colour.g,colour.b);
      surface.push(255*m.metalness,255*(m.roughness-.12*polish+.035*grain));
    }
    const worn=finish(0xffffff,m.metalness,m.roughness);worn.vertexColors=true;
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    g.setAttribute('finish',new T.Uint8BufferAttribute(surface,2,true));
    add(g.translate(0,0,z-depth/2+b),worn);
  }
  function rod(m,x,end,y,r,sides=12){
    let g=new T.CylinderGeometry(r,r,end-x,sides);
    if(sides===8){
      g=g.rotateY(pi/8).toNonIndexed();
      g.computeVertexNormals();
    }
    add(g.rotateZ(-pi/2).translate((x+end)/2,y,0),m);
  }
  function disc(m,x,y,z,r,d=2){
    add(new T.CylinderGeometry(r,r+.45,d,16).rotateX(pi/2).translate(x,y,z),m);
  }
  function screw(x,y,z,r=3.8){
    const face=Math.sign(z);
    disc(seam,x,y,z,r+.6);disc(edge,x,y,z+face,r,1);
    add(new T.BoxGeometry(1.5*r,.95,.5).rotateZ(sin(x)).translate(x,y,z+1.6*face),black);
  }
  function sweep(m,r,points,depth=1){
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    add(new T.TubeGeometry(path,points.length*3,r,8).scale(1,1,depth),m);
  }
  function eye(x,y){
    sweep(steel,1.8,[[x-5,y+6],[x-5,y-4],[x-2,y-9],[x+4,y-8],[x+6,y-4],[x+6,y+6]],2);
  }

  // Stations: x, crown, sole, cheek radius, toe rake, crescent.
  function carve(material,stations,roughness=.46){
    const timber=typeof material==='number',n=timber?(stations[0][1]-stations[0][2]>70?54:24):12,ring=2*n;
    const m=timber?finish(material,.02,roughness):material.clone();
    const faces=[],v=[],rgb=[],surface=[],g=new T.BufferGeometry();
    if(timber){
      const rows=[stations[0]];
      for(let i=1;i<stations.length;i++){
        const a=stations[i-1],b=stations[i],steps=Math.ceil((b[0]-a[0])/33);
        // Keep the dark lips narrow on the long fore-ends.
        const row=t=>rows.push(a.map((v,k)=>T.MathUtils.lerp(v,b[k]??0,t)));
        if(i===1)row(.14);
        for(let j=1;j<steps;j++)row(j/steps);
        if(i===stations.length-1&&n===24)row(1-Math.min(.3,3/(b[0]-a[0])));
        rows.push(b);
      }
      stations=rows;
    }
    for(const [i,[x,top,base,w,rake=0,bow=0]] of stations.entries()){
      for(let j=0;j<ring;j++){
        const k=Math.min(j,ring-j),u=k*pi/n;
        let a=u;
        const cut=Math.min(i,stations.length-1-i)===0;
        if(timber){
          // Warp the grain along the wrist.
          a-=.63*sin(2*pi*k/3)/n*pi;
          a+=sin(a)*(.15*sin(.018*x+2*a)+.052*sin(.034*x+6*a)+.026*sin(.05*x-10*a));
          const seed=material%37+(j<n?0:4),curl=sin(x*.023+u*8+sin(x*.016+u*5)+seed);
          const vein=k%3===0 ? .34+.22*sin(k*3.7+x*.021+seed) : -.03;
          const figure=sin(.042*x+9*u+2*curl),pore=sin(63*j+1.73*x);
          // Oil pools under the steel; only exposed wood takes a polish.
          const crown=Math.max(0,cos(u)),bed=top<0&&x>300&&x<530?crown**3:0;
          const rubbed=Math.exp(-(((x-256)/65)**2))+.5*crown**8-bed;
          const tone=(cut ? .52 : 1)*(1-.57*bed)*(.99+.18*curl+.1*figure+.065*pore-vein+.12*rubbed);
          rgb.push(tone,tone*(1+.16*curl+.06*figure),tone*(1+.19*curl+.1*rubbed));
          surface.push(5,255*(roughness-.1-.059*rubbed+.035*figure+.03*pore+(cut ? .13 : 0)));
        }else{
          const fleck=sin(19*j+3*x),shine=cut ? .52+.4*fleck : .09+.07*fleck;
          const c=m.color.clone().lerp(edge.color,shine*.44);
          rgb.push(c.r,c.g,c.b);surface.push(255*m.metalness,255*(m.roughness-.1*shine));
        }
        const t=(1-cos(a))/2,z=Math.pow(Math.max(0,1-Math.abs(cos(a))**2.6),1/2.6);
        v.push(x+rake*t+bow*4*t*(1-t),top+(base-top)*t,(j<n?w:-w)*z);
        if(!i)continue;
        const p=(i-1)*ring+j,q=(i-1)*ring+(j+1)%ring;
        faces.push(p,q,p+ring,q,q+ring,p+ring);
      }
    }
    // End grain.
    for(const start of [0,v.length/3-ring]){
      const offset=v.length/3,cap=[];
      v.push(...v.slice(3*start,3*(start+ring)));
      for(let k=start;k<start+ring;k++){
        const y=v[3*k+1],z=v[3*k+2];
        if(timber){
          const arc=Math.hypot(y+27,z*.63-18),grain=.66+.13*sin(arc*1.8)+.07*sin(arc*4.6);
          rgb.push(grain,grain*.82,grain*.75);surface.push(5,143);
        }else{
          const c=m.color.clone().multiplyScalar(.92+.1*sin(y*.28+z));
          rgb.push(c.r,c.g,c.b);surface.push(255*m.metalness,255*m.roughness);
        }
      }
      for(let j=0;j<n;j++){
        const p=offset+j,q=offset+ring-j;
        if(j<n-1)cap.push(p,p+1,q-1);
        if(j)cap.push(p,q-1,q);
      }
      faces.push(...(start?cap:cap.reverse()));
    }
    if(!timber)m.color.set(0xffffff);
    m.vertexColors=true;g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    g.setAttribute('finish',new T.Uint8BufferAttribute(surface,2,true));
    g.setAttribute('position',new T.Float32BufferAttribute(v,3));
    g.setIndex(faces);g.computeVertexNormals();add(g,m);
    // Slotted heads tangent to the heel.
    const [x,top,base,,rake,bow]=stations[0];
    if(!timber&&bow)for(const t of [.46,.81]){
      const first=group.children.length,angle=Math.atan((rake+4*bow*(1-2*t))/(top-base));
      screw(0,0,-1,4.6);
      for(const mesh of group.children.slice(first))mesh.geometry.rotateY(pi/2).rotateZ(angle)
        .translate(x+rake*t+4*bow*t*(1-t)+1.35,top+(base-top)*t,0);
    }
  }
  function band(m,x,len,h,l,r){
    carve(m,[[x,h-1,l+1,r-1],[x+1,h,l,r],[x+len-1,h,l,r],[x+len,h-1,l+1,r-1]]);
  }
  function centre(handle,drop,pivots){
    const box=new T.Box3().setFromObject(group),c=box.getCenter(new T.Vector3());
    // Projecting handles offset the bore from the box centre.
    const local=(x,y)=>[(x-c.x)/1000,(y-c.y)/1000,-c.z/1000];
    const x=box.min.x+handle;
    group.userData={muzzle:local(box.max.x,0),grip:local(x,-drop),support:local(x+280,25-drop),pivots:{}};
    for(const [key,p] of Object.entries(pivots))group.userData.pivots[key]=local(...p);
    for(const mesh of group.children)mesh.geometry.translate(-c.x,-c.y,-c.z).scale(.001,.001,.001);
    return group;
  }

  // No. 4: honey beech, blackened bands, brass heel.
  group=new T.Group();group.name='Lee-Enfield No. 4';
  blue=finish(0x30333b,.5,.41);steel=finish(0x686963,.68,.32);
  carve(brass,[[0,-48,-159,16,17,-3],[2,-45,-163,20,17,-3],[7,-45,-163,20,17,-3]]);
  carve(0x985b35,[[6,-45,-163,20,17,-3],[31,-44,-158,21,12],[79,-41,-145,22],
    [129,-38,-127,21],[180,-34,-108,20],[202,-33,-103,19],[216,-34,-100,18],
    [222,-34,-92,17],[230,-33,-82,16],[250,-28,-70,16],[285,-16,-54,17],[305,-6,-48,19]]);
  eye(85,-142);
  band(black,303,19,1,-51,21);
  carve(0x885035,[[321,-4,-50,21],[337,-4,-51,23],[388,-4,-51,24],[448,-4,-50,24],
    [476,-3,-47,23],[506,-2,-40,22],[555,-2,-35,21],[642,-2,-32,20],[732,-2,-29,19],
    [807,-2,-27,18],[909,-2,-25,17],[1019,-2,-23,16]]);
  carve(0x74432d,[[477,11,-5,17],[484,16,-5,20],[562,16,-5,20],[647,15,-5,19],
    [737,14,-5,18],[818,14,-5,17],[932,13,-5,16],[1020,13,-5,15]]);
  for(const s of [-1,1])for(const y of [4,9])sweep(finish(0x49291b,.04),1.2,[[492,y,19*s],[565,y,19*s],[650,y,18*s],[725,y,16.8*s]]);
  plate(black,30,[[299,-7],[296,9],[311,15],[340,16],[350,9],[455,11],[478,7],[480,-6],[452,-6],[442,-13],[353,-13],[343,-6]]);
  plate(blue,37,[[339,13],[354,14],[364,6],[415,4],[418,-7],[347,-11]]);
  plate(steel,2,[[365,2],[408,3],[413,1],[410,-2],[371,-2]],19,.5);
  screw(352,4,18.5,3);
  for(const s of [-1,1])plate(blue,4,[[303,11],[305,26],[312,28],[317,18],[357,16],[357,12]],11*s);
  plate(steel,17,[[304,14],[307,19],[319,19],[353,17],[354,13]]);
  add(new T.TorusGeometry(4.3,1.8,8,24).rotateY(pi/2).translate(309,23.5,0),blue);
  plate(blue,4,[[324,8],[345,11],[447,9],[454,0],[443,-8],[335,-9]],-16);
  band(blue,473,9,13,-9,19);
  screw(311,21,-13,3);screw(345,3,-18,4);
  screw(311,21,13,3);screw(333,-26,22,5);
  action='bolt';
  rod(steel,287,452,4,9);rod(black,281,290,4,11);
  for(let x=282;x<290;x+=2)rod(blue,x,x+1,4,11.5);
  rod(edge,350,430,6,8);
  sweep(steel,5,[[310,6,8],[308,2,23],[308,-14,31],[314,-37,39]]);
  add(new T.SphereGeometry(12,16,10).translate(315,-40,40),blue);
  action='magazine';
  plate(black,33,[[378,-48],[468,-47],[467,-70],[460,-78],[400,-99],[390,-99],[383,-94]]);
  for(const s of [-1,1]){
    plate(blue,1.5,[[387,-55],[463,-53],[461,-70],[455,-75],[395,-95]],17*s,.5);
    for(const x of [396,444])plate(steel,2,[[x,-54],[x+4,-54],[x+5,-70],[x+2,-71]],18*s,.6);
  }
  action=null;
  sweep(steel,2.4,[[320,-46],[323,-66],[335,-79],[360,-79],[375,-68],[377,-47]],2.6);
  sweep(blue,2.6,[[348,-48],[343,-60],[344,-68],[349,-71]],1.6);
  eye(478,-45);band(blue,729,14,17,-32,21);eye(736,-31);screw(736,-24,16);
  band(black,979,20,15,-26,19);band(blue,1000,32,15,-24,18);eye(990,-24);
  rod(blue,1026,1129,0,8);rod(steel,1030,1056,0,12);rod(steel,1125,1129,0,8.3);
  for(const z of [-11,0,11])plate(black,5,[[1031,2],[1033,23],[1037,29],[1051,29],[1055,24],[1057,1]],z);
  screw(1045,16,13.5,5);
  const enfield=centre(285,51,{bolt:[310,4]});

  // Garand: red walnut, rounded steel heel.
  group=new T.Group();group.name='M1 Garand';
  blue=finish(0x414638,.54,.51);steel=finish(0x636957,.59,.44);
  carve(steel,[[0,-41,-147,17,19,-6],[3,-33,-152,20,19,-6],[7,-32,-153,21,19,-6]]);
  carve(0x793b26,[[6,-32,-153,21,19,-6],[30,-31,-149,22,13,-4],[69,-30,-141,23],
    [129,-28,-122,23],[174,-27,-107,22],[201,-26,-98,21],[222,-26,-101,19],
    [239,-32,-103,20],[251,-33,-101,21],[260,-31,-86,21],[273,-27,-71,20],
    [291,-19,-60,20],[312,-11,-55,22],[344,-11,-54,25],[387,-11,-56,26],
    [451,-11,-57,26],[484,-9,-56,26],[523,-6,-49,25],[599,-5,-44,24],
    [665,-5,-40,23],[726,-5,-36,22],[762,-5,-33,21],[769,-6,-31,20]]);
  eye(87,-134);
  carve(blue,[[307,-4,-17,11],[312,2,-18,16],[320,6,-19,19],[347,9,-18,19],[363,17,-14,17]]);
  plate(black,38,[[312,-11],[350,-10],[466,-10],[521,-6],[521,-9],[469,-13],[319,-15]],0,.6);
  plate(blue,36,[[350,-13],[352,8],[364,19],[398,19],[421,12],[502,12],[511,18],[530,16],[534,-12]]);
  plate(steel,40,[[357,-9],[361,0],[473,0],[488,6],[503,7],[511,-7]]);
  for(const z of [-14,14])plate(blue,5,[[354,1],[357,28],[363,34],[373,34],[388,22],[408,18],[418,11],[380,12]],z);
  add(new T.TorusGeometry(5.5,2.2,8,20).rotateY(pi/2).translate(367,27,0),black);
  rod(steel,356,380,16,7);
  disc(black,368,20,-19,12,7);disc(steel,368,20,-23,10);screw(368,20,-24,4);
  plate(steel,4,[[365,-8],[386,5],[461,3],[500,-5],[497,-10]],-19);
  screw(403,-3,-21,4);
  disc(steel,368,20,20,12,10);disc(black,368,20,26,9);screw(368,20,27,4);
  for(let i=0;i<20;i++){
    const a=i*pi/10;
    for(const z of [-19,20])add(new T.BoxGeometry(1.6,1,7).rotateZ(a).translate(368+12*cos(a),20+12*sin(a),z),steel);
  }
  plate(black,36,[[522,6],[648,6],[670,-2],[662,-8],[522,-10]]);
  action='bolt';
  carve(steel,[[411,16,8,9],[421,18,9,13],[487,18,9,13],[504,14,8,10]]);
  plate(edge,2,[[419,10],[475,10],[495,12],[496,8],[423,7]],18.5,.5);
  plate(black,6,[[475,-6],[482,-6],[490,4],[647,4],[664,-2],[650,-7],[491,-7],[483,-15],[479,-15]],21);
  plate(steel,14,[[479,4],[482,6],[488,5],[487,-10],[483,-14]],30);
  action=null;
  plate(black,35,[[348,-53],[488,-54],[482,-60],[430,-60],[396,-58],[350,-57]]);
  sweep(steel,2.7,[[331,-51],[333,-71],[341,-82],[362,-83],[371,-76],[374,-53]],2.5);
  sweep(black,2.4,[[348,-52],[344,-65],[346,-73],[350,-77]],1.5);
  carve(0x87442c,[[526,19,4,18],[531,22,4,19],[574,21,4,19],[644,20,3,19],[668,19,-7,20],[764,18,-7,20]]);
  band(steel,571,9,22,3,20);band(steel,763,12,20,-34,23);eye(766,-34);
  carve(0x843b23,[[774,18,-30,21],[827,18,-29,21],[897,17,-28,20],[961,16,-27,19],[969,14,-25,18]]);
  band(blue,966,10,16,-27,20);eye(975,-28);
  rod(steel,975,1105,0,8);rod(blue,973,1093,-16,9);rod(steel,1078,1098,-16,7);
  band(black,1052,36,11,-25,13);band(steel,1089,5,10,-25,11);
  plate(blue,27,[[1055,4],[1057,12],[1083,12],[1085,4]]);
  for(const z of [-12,0,12])plate(blue,4,[[1056,7],[1059,22],[1065,27],[1080,27],[1084,22],[1082,8]],z);
  plate(steel,12,[[993,-23],[998,-31],[1013,-31],[1016,-23]]);
  const garand=centre(291,49,{bolt:[483,5]});

  // Winchester: figured walnut, worn nickel, blued hammer.
  group=new T.Group();group.name='Winchester Model 1873';
  blue=finish(0x344052,.8,.28);steel=finish(0x746956,.76,.34);
  carve(pewter,[[5,-69,-174,14,-5,17],[8,-67,-176,17,-5,17],[12,-67,-176,18,-5,17]]);
  carve(0x844427,[[11,-67,-176,18,-5,17],[35,-63,-165,20,-5,6],[69,-57,-150,21],
    [131,-48,-124,21],[194,-39,-98,19],[230,-34,-83,18],[246,-34,-77,16],
    [265,-31,-69,16],[302,-17,-54,16],[321,-10,-47,16,8]],.34);
  carve(pewter,[[309,-13,-50,16,8],[312,-11,-51,17,8],[316,-10,-49,17,8],[319,-10,-47,16,8]]);
  plate(pewter,31,[[315,-13],[363,8],[378,18],[501,18],[508,12],[508,-15],[500,-25],
    [428,-25],[415,-31],[407,-40],[398,-42],[377,-35],[358,-35],[326,-46]],0,2);
  for(const s of [-1,1]){
    plate(seam,2,[[365,-21],[372,5],[380,14],[450,14],[450,-21],[424,-21],[398,-30],[374,-29]],16*s,.7);
    plate(edge,2,[[367,-20],[374,5],[381,12],[448,12],[448,-19],[423,-19],[398,-28],[375,-27]],17*s,.5);
    for(const [x,y,z] of [[339,-33,16],[378,-13,18],[401,-35,16],[494,9,16]])screw(x,y,z*s,3);
  }
  plate(black,2,[[412,-7],[415,0],[423,2],[449,2],[449,-11],[419,-12]],18.5,.8);
  plate(blue,2,[[416,-6],[421,-1],[447,0],[445,-7],[422,-10]],20,.6);
  plate(blue,12,[[254,-34],[267,-29],[315,-10],[331,-8],[324,-17],[264,-37]]);
  carve(blue,[[377,20,16,8],[385,22.3,16,12],[446,22.3,16,12],[455,20,16,8]]);
  for(let x=389;x<409;x+=3)add(new T.BoxGeometry(1,2,17).translate(x,22,0),steel);
  action='hammer';
  plate(blue,11,[[329,-10],[331,3],[328,9],[315,14],[323,17],[340,12],[348,3],[346,-8]]);
  for(let x=318;x<332;x+=2)add(new T.BoxGeometry(1,1.5,11).translate(x,17-Math.abs(323-x)*.27,0),steel);
  action='lever';
  sweep(pewter,3.6,[[403,-39],[397,-60],[383,-73],[363,-75],[345,-69],[340,-49]],1.7);
  sweep(blue,2,[[337,-43],[282,-66],[275,-72],[277,-84],[283,-91],[292,-91],
    [339,-72],[344,-66],[342,-52],[337,-43]],3);
  action=null;
  sweep(blue,2.5,[[361,-34],[355,-48],[355,-59],[360,-66]],1.5);
  rod(blue,506,1118,0,11,8);rod(steel,510,1116,-19,8);
  carve(0x743a22,[[507,8,-26,17],[535,8,-28,19],[597,7,-29,20],[666,6,-29,19],[736,5,-28,18]],.34);
  band(pewter,735,21,6,-28,18);band(edge,750,5,6,-28,18);screw(742,-15,18,3);
  plate(blue,14,[[592,10],[592,20],[596,20],[599,14],[637,13],[646,10]]);
  plate(edge,8,[[1081,10],[1083,17],[1088,16],[1096,10]]);
  rod(blue,1015,1029,-19,9);rod(pewter,1112,1117,-19,8.5);
  return [enfield,garand,centre(285,50,{hammer:[339,-5],lever:[401,-35]})];
}
