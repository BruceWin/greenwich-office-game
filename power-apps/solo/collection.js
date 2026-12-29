// Extend the floor signs' Roman alphabet with the museum case lettering.
// Each inner contour is a solid island in the cut, including both bowls of B.
const caps={...floorCaps,
  A:[[[0,0],[0,5],[10,7],[48,101],[56,101],[94,7],[104,5],[104,0],[64,0],[64,5],[75,7],[65,33],[29,33],[19,7],[30,5],[30,0]],[[32,41],[62,41],[47,80]]],
  B:[[[0,0],[0,5],[11,7],[11,93],[0,95],[0,100],[43,100],[77,100,77,76],[77,58,57,53],[83,49,83,28],[83,0,43,0]],[[28,8],[43,8],[65,8,65,28],[65,48,42,48],[28,48]],[[28,56],[40,56],[59,56,59,75],[59,92,40,92],[28,92]]],
  K:[[[0,0],[0,5],[11,7],[11,93],[0,95],[0,100],[39,100],[39,95],[28,93],[28,52],[70,93],[60,95],[60,100],[94,100],[94,95],[83,93],[45,56],[90,7],[102,5],[102,0],[74,0],[33,45],[28,41],[28,7],[39,5],[39,0]]],
  M:[[[0,0],[0,5],[11,7],[11,93],[0,95],[0,100],[30,100],[62,26],[93,100],[121,100],[121,95],[110,93],[110,7],[121,5],[121,0],[82,0],[82,5],[93,7],[93,76],[60,0],[54,0],[20,78],[20,7],[31,5],[31,0]]],
  P:[[[0,0],[0,5],[11,7],[11,93],[0,95],[0,100],[44,100],[79,100,79,72],[79,42,42,42],[28,42],[28,7],[41,5],[41,0]],[[28,50],[40,50],[60,50,60,72],[60,92,40,92],[28,92]]],
  V:[[[0,100],[40,100],[40,95],[29,93],[54,24],[79,93],[68,95],[68,100],[100,100],[100,95],[90,93],[54,-1],[46,-1],[11,93],[0,95]]],
  W:[[[0,100],[37,100],[37,95],[28,93],[51,26],[69,78],[63,93],[54,95],[54,100],[91,100],[91,95],[80,93],[103,26],[125,93],[115,95],[115,100],[145,100],[145,95],[135,93],[102,-1],[95,-1],[73,65],[50,-1],[43,-1],[10,93],[0,95]]],
  Y:[[[0,100],[41,100],[41,95],[30,93],[55,52],[80,93],[70,95],[70,100],[101,100],[101,95],[91,93],[60,43],[60,7],[72,5],[72,0],[31,0],[31,5],[43,7],[43,43],[11,93],[0,95]]],
  X:[[[0,0],[0,5],[11,7],[43,51],[15,93],[4,95],[4,100],[43,100],[43,95],[33,93],[54,62],[77,93],[67,95],[67,100],[99,100],[99,95],[88,93],[60,54],[91,7],[102,5],[102,0],[61,0],[61,5],[72,7],[49,42],[24,7],[35,5],[35,0]]],
  Z:[[[0,0],[0,7],[62,92],[24,92],[9,90,7,74],[2,74],[4,100],[85,100],[85,93],[23,8],[64,8],[79,10,82,29],[87,29],[84,0]]],
  0:[[[36,-2],[3,-2,3,49],[3,102,36,102],[69,102,69,49],[69,-2,36,-2]],[[36,7],[51,7,51,49],[51,93,36,93],[21,93,21,49],[21,7,36,7]]],
  1:[[[2,0],[2,5],[20,8],[20,82],[1,78],[1,84],[32,101],[37,101],[37,8],[54,5],[54,0]]],
  2:[[[2,0],[2,10],[47,60,48,77],[48,94,33,94],[17,94,8,77],[3,79],[9,102,35,102],[67,102,67,78],[67,55,23,15],[57,15],[64,30],[70,30],[65,0]]],
  3:[[[1,6],[1,21],[6,21],[14,6,29,6],[48,6,48,27],[48,48,20,48],[20,55],[44,57,44,77],[44,105,7,83],[4,88],[13,102,33,102],[62,102,62,79],[62,62,41,54],[66,50,66,28],[66,-2,28,-2],[12,-2,1,6]]],
  4:[[[0,26],[0,34],[47,101],[56,101],[56,36],[72,36],[72,26],[56,26],[56,7],[67,5],[67,0],[29,0],[29,5],[40,7],[40,26]],[[11,36],[40,36],[40,78]]],
  6:[[[60,102],[60,96],[24,87,20,53],[31,62,43,62],[69,62,69,32],[69,-2,35,-2],[2,-2,2,42],[2,92,60,102]],[[19,43],[18,6,36,6],[52,6,52,31],[52,66,19,43]]],
  7:[[[2,75],[5,100],[70,100],[70,94],[32,0],[17,0],[58,85],[15,85],[7,75]]],
  8:[[[20,49],[1,61,4,77],[5,102,36,102],[65,102,65,79],[65,64,47,54],[70,42,70,26],[70,-2,35,-2],[1,-2,1,23],[1,40,20,49]],[[27,45],[16,37,16,23],[16,6,35,6],[54,6,54,22],[54,33,27,45]],[[40,58],[52,66,52,78],[52,94,35,94],[19,94,19,79],[19,68,40,58]]],
  '+':[[[0,42],[24,42],[24,66],[36,66],[36,42],[60,42],[60,30],[36,30],[36,6],[24,6],[24,30],[0,30]]],
  '-':[[[0,33],[0,45],[42,45],[42,33]]],'.':[[[0,0],[0,16],[16,16],[16,0]]],
};
caps[9]=caps[6].map(loop=>loop.map(row=>row.map((n,i)=>(i%2?100:71)-n)));

function inscription(name,width){
  const cuts=[];
  let cursor=0;
  for(const ch of name.toUpperCase()){
    if(ch===' '){cursor+=44;continue}
    const loops=caps[ch].map(([start,...segments])=>{
      const path=new T.Path();path.moveTo(...start);
      for(const s of segments){
        if(s.length===2)path.lineTo(...s);
        else if(s.length===4)path.quadraticCurveTo(...s);
        else path.bezierCurveTo(...s);
      }
      return path.getPoints(6);
    });
    cuts.push({loops,x:cursor});cursor+=Math.max(...loops[0].map(p=>p.x))+13;
  }
  const span=cursor-13,scale=Math.min(.00076,(width-.09)/span),w=width/2;
  const face=new T.Shape([[-w,.078],[w,.078],[w,-.078],[-w,-.078]].map(p=>new T.Vector2(...p)));
  const shapes=[face];
  for(const {loops,x} of cuts)for(const [i,loop] of loops.entries()){
    for(const p of loop)p.set((p.x+x-span/2)*scale,(p.y-50)*scale);
    if(T.ShapeUtils.isClockWise(loop)!==!!i)loop.reverse();
    if(i)shapes.push(new T.Shape(loop));else face.holes.push(new T.Path(loop));
  }
  const plate=new T.Group();
  put(plate,cube,{color:bronze,metalness:.34,roughness:.52},0,0,-.006).scale.set(width+.014,.17,.012);
  const cut=new T.ExtrudeGeometry(shapes,{depth:.004,bevelEnabled:false});
  put(plate,cut,{color:brass.clone().lerp(stone,.46),metalness:.46,roughness:.32},0,0,0);
  return plate;
}

// Breakthroughs, with a British perspective. Oversized or room-sized originals
// are explicitly labelled as studies; all artwork is modelled here.
function galleryOrdinary(){
  const cream=new T.MeshStandardMaterial({color:0xd7ccaf,roughness:.48,metalness:.03});
  const black=new T.MeshStandardMaterial({color:0x24292b,roughness:.36,metalness:.08});
  const rubber=new T.MeshStandardMaterial({color:0x12191b,roughness:.81});
  const chrome=new T.MeshStandardMaterial({color:0xa5b8b6,roughness:.24,metalness:.82});
  const gold=new T.MeshStandardMaterial({color:0xc69c55,roughness:.32,metalness:.64});
  const red=new T.MeshStandardMaterial({color:0x9d4936,roughness:.38,metalness:.1});
  const paper=new T.MeshStandardMaterial({color:0xefe5ce,roughness:.86});
  const screen=new T.MeshStandardMaterial({color:0x263e36,roughness:.2,metalness:.1});
  const keycap=new T.MeshStandardMaterial({color:0xb8aa8c,roughness:.61});
  let object;
  function part(geometry,material,x=0,y=0,z=0){
    const mesh=new T.Mesh(geometry,material);mesh.position.set(x,y,z);object.add(mesh);return mesh;
  }
  function slab(material,x,y,z,w,h,d,r=.008){
    const shape=new T.Shape(),a=w/2,b=h/2;
    r=Math.min(r,w/4,h/4,d/4);
    shape.moveTo(-a+r,-b);shape.lineTo(a-r,-b);shape.quadraticCurveTo(a,-b,a,-b+r);
    shape.lineTo(a,b-r);shape.quadraticCurveTo(a,b,a-r,b);shape.lineTo(-a+r,b);
    shape.quadraticCurveTo(-a,b,-a,b-r);shape.lineTo(-a,-b+r);shape.quadraticCurveTo(-a,-b,-a+r,-b);
    return part(new T.ExtrudeGeometry(shape,{depth:d-2*r,bevelEnabled:true,bevelSize:r,
      bevelThickness:r,bevelSegments:2,curveSegments:4}).translate(0,0,-d/2+r),material,x,y,z);
  }
  function disc(material,x,y,z,r,d,front=true,r2=r,sides=32){
    let g=new T.CylinderGeometry(r2,r,d,sides);
    if(material.flatShading){g=g.toNonIndexed();g.computeVertexNormals()}
    return part(front?g.rotateX(PI/2):g,material,x,y,z);
  }
  function wire(material,points,r=.004){
    return part(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),Math.max(16,points.length*4),r,6,false),material);
  }
  function feet(w,d){for(const x of [-w,w])for(const z of [-d,d])disc(rubber,x,.012,z,.022,.024,false)}
  function badge(text,x,y,z,w,d,background='#24292b',ink='#ede8dc'){
    const map=canvas(768,128,(c,cw,ch)=>{
      c.fillStyle=background;c.fillRect(0,0,cw,ch);c.fillStyle=ink;
      c.font='600 52px sans-serif';c.textAlign='left';c.textBaseline='middle';
      c.fillText(text,20,ch/2,cw-40);
    });
    const face=part(new T.PlaneGeometry(w,d),new T.MeshStandardMaterial({map,roughness:.65}),x,y,z);
    face.rotation.x=-PI/2;
    return face;
  }
  const items=[];
  function begin(name,date,note,pitch=0,computer=false){object=new T.Group();object.name=name;object.userData={date,note,pitch,computer};items.push(object)}

  begin('Rotary telephone','1930s · Bakelite telephone','A number becomes a rhythm of electrical pulses.',.28);
  feet(.19,.13);
  const shell=slab(black,0,.068,0,.51,.11,.35,.025),vertices=shell.geometry.attributes.position;
  for(let i=0;i<vertices.count;i++){
    const taper=1-.2*clamp((vertices.getY(i)+.055)/.11,0,1);
    vertices.setXYZ(i,vertices.getX(i)*taper,vertices.getY(i),vertices.getZ(i)*taper);
  }
  shell.geometry.computeVertexNormals();
  disc(chrome,0,.13,.047,.117,.014,false);
  disc(black,0,.141,.047,.105,.014,false);
  disc(cream,0,.151,.047,.052,.007,false);
  disc(gold,0,.156,.047,.035,.004,false);
  for(let i=0;i<10;i++){
    const a=(i/12+.10)*PI*2;
    disc(cream,cos(a)*.081,.151,.047+sin(a)*.081,.017,.006,false);
    disc(rubber,cos(a)*.081,.156,.047+sin(a)*.081,.011,.006,false);
  }
  slab(chrome,.095,.151,.12,.016,.018,.035,.003);
  for(const s of [-1,1]){
    slab(black,s*.169,.167,-.084,.036,.10,.05);
    disc(black,s*.195,.231,-.085,.065,.065,false,.054);
    disc(rubber,s*.195,.267,-.085,.046,.006,false);
  }
  wire(black,[[-.195,.24,-.085],[-.12,.279,-.085],[.12,.279,-.085],[.195,.24,-.085]],.023);
  const cord=[];
  for(let i=0;i<180;i++){const t=i/179;cord.push([-.25-.033*t+.01*cos(t*PI*36),.215-.18*t,-.09+.055*t+.01*sin(t*PI*36)])}
  wire(rubber,cord,.003);

  begin('Macintosh','1984 · Macintosh 128K','A screen, a mouse and a desktop for the rest of us.',.18,true);
  feet(.145,.12);slab(cream,0,.307,-.025,.39,.57,.32,.02);
  slab(black,-.015,.37,.143,.31,.255,.013,.015);
  slab(screen,-.015,.37,.153,.282,.225,.018,.022);
  slab(cream,-.015,.37,.164,.231,.174,.007,.014);
  slab(screen,-.015,.366,.169,.212,.144,.003,.004);
  // A tiny menu bar and document window, modelled rather than a decal.
  slab(cream,-.015,.428,.172,.21,.009,.002,.0003);
  slab(cream,-.025,.367,.172,.118,.091,.002,.0003);
  for(let i=0;i<4;i++)slab(screen,-.025,.39-i*.015,.174,.088-i%2*.018,.003,.002,.0002);
  slab(rubber,.055,.177,.14,.158,.012,.012,.002);
  slab(chrome,.126,.177,.148,.014,.006,.006,.001);
  for(let i=0;i<6;i++)slab(black,-.128+i*.009,.192,.14,.003,.04,.009,.001);
  const rainbow=[0x5a8c53,0xd2ad48,0xc98239,0xad4c40,0x825d86,0x508493];
  for(let i=0;i<6;i++)slab(new T.MeshStandardMaterial({color:rainbow[i],roughness:.6}),-.139,.145-i*.004,.141,.02,.004,.005,.001);
  slab(cream,-.01,.042,.244,.43,.05,.17);
  for(let row=0;row<4;row++)for(let col=0;col<13;col++)slab(keycap,-.19+col*.03,.073,.187+row*.031,.024,.012,.023,.002);
  slab(keycap,-.035,.073,.306,.19,.012,.02,.002);
  slab(cream,.277,.032,.215,.065,.044,.095,.012);slab(black,.277,.056,.198,.002,.002,.04,.0003);
  wire(cream,[[.277,.027,.17],[.27,.025,.10],[.22,.026,.06],[.19,.026,.015]],.004);

  // Manchester's SSEM first ran a stored program on 21 June 1948.
  // Source: cs.manchester.ac.uk/about/history-and-heritage
  begin('Manchester Baby','1948 · Manchester · scale study','The first stored-program electronic computer runs code from memory.',.12,true);
  const rack=new T.MeshStandardMaterial({color:0x697975,roughness:.48,metalness:.55});
  const valve=new T.MeshStandardMaterial({color:0x9eac99,roughness:.3,metalness:.28});
  const phosphor=new T.MeshStandardMaterial({color:0x95c79f,roughness:.55});
  slab(black,0,.023,0,.86,.035,.27,.004);
  for(let bay=0;bay<4;bay++){
    const x=(bay-1.5)*.207;
    for(const side of [-1,1])part(cube,rack,x+side*.094,.323,-.045).scale.set(.014,.59,.19);
    part(cube,rack,x,.612,-.045).scale.set(.203,.016,.19);
    for(let row=0;row<6;row++){
      const y=.093+row*.077;
      part(cube,black,x,y,-.079).scale.set(.169,.058,.016);
      part(cube,rack,x,y-.033,-.025).scale.set(.172,.008,.13);
      if(bay===2&&row>3)continue;
      for(let col=0;col<4;col++){
        const u=x+(col-1.5)*.038;
        disc(black,u,y-.014,-.012,.012,.009,false,.012,10);
        disc(valve,u,y+.007,-.012,.009,.031,false,.008,10);
        disc(chrome,u,y+.026,-.012,.008,.006,false,.006,10);
        wire(gold,[[u,y-.014,.001],[u+.004,y-.025,.016],[u+.012,y-.029,.023]],.0012);
      }
    }
    for(const side of [-1,1])disc(chrome,x+side*.082,.58,.054,.004,.004,true,.004,8);
  }
  // Williams-Kilburn cathode-ray storage tube and its dot pattern.
  part(cube,rack,.1035,.49,.015).scale.set(.17,.14,.065);
  disc(black,.1035,.49,.056,.063,.022,true,.058,32);
  disc(screen,.1035,.49,.07,.049,.006,true,.049,32);
  for(let row=0;row<8;row++)for(let col=0;col<8;col++)if((row*13+col*7)%5<2)
    disc(phosphor,.076+col*.008,.463+row*.008,.074,.0017,.002,true,.0017,6);
  part(cube,rack,-.22,.075,.092).scale.set(.32,.055,.105);
  for(let i=0;i<8;i++){
    disc(black,-.353+i*.038,.094,.151,.007,.009,true,.007,10);
    wire(chrome,[[-.353+i*.038,.094,.159],[-.35+i*.038,.105,.165]],.0017);
  }
  const babyTitle=badge('SSEM  /  MANCHESTER  /  1948',-.10,.574,.057,.35,.028,'#697975');
  babyTitle.rotation.x=0;

  // An enlarged, opened ARM1 package, not a fabricated transistor layout.
  // Sources: Arm's 40-year history; Science Museum object 2014-91/1.
  begin('Acorn ARM1','1985 · Cambridge · enlarged study','Wilson and Furber make 32-bit RISC computing fast and power-efficient.',.58,true);
  const ceramic=new T.MeshStandardMaterial({color:0x615769,roughness:.55});
  const silicon=new T.MeshStandardMaterial({color:0x82777e,roughness:.29,metalness:.65});
  slab(black,0,.026,0,.58,.035,.48,.006);
  part(cube,black,0,.087,-.04).scale.set(.20,.09,.15);
  const chipStart=object.children.length;
  slab(ceramic,0,.075,-.025,.39,.065,.39,.008);
  slab(gold,0,.115,-.025,.30,.008,.30,.002);
  slab(black,0,.122,-.025,.245,.006,.245,.002);
  slab(silicon,0,.129,-.025,.17,.006,.17,.001);
  // Four banks of 21 contacts suggest the 84-contact carrier.
  for(let side=0;side<4;side++)for(let pin=0;pin<21;pin++){
    const a=side*PI/2,u=(pin-10)*.017;
    const contact=part(cube,gold,u*cos(a)+.218*sin(a),.063,-.025-u*sin(a)+.218*cos(a));
    contact.rotation.y=a;contact.scale.set(.009,.007,.061);
    if(pin%2===0){
      const lead=wire(gold,[[u*.74,.122,.11],[u*.65,.154,.085],[u*.36,.136,.057]],.0009);
      lead.geometry.rotateY(a).translate(0,0,-.025);
    }
  }
  // Illustrative silicon blocks and buses, deliberately not a circuit replica.
  for(let row=0;row<4;row++)for(let col=0;col<5;col++)
    part(cube,(row+col)%3?gold:chrome,-.063+col*.031,.134,-.081+row*.036).scale.set(.022,.002,.026);
  for(let i=0;i<9;i++)part(cube,chrome,-.075+i*.019,.137,-.025).scale.set(.0015,.001,.147);
  disc(gold,-.167,.117,.139,.009,.003,false,.009,12);
  // Tilt the enlarged package on its museum mount, visible from the aisle.
  const mount=new T.Matrix4().makeTranslation(0,.14,-.025)
    .multiply(new T.Matrix4().makeRotationX(.36)).multiply(new T.Matrix4().makeTranslation(0,-.06,.025));
  for(const mesh of object.children.slice(chipStart))mesh.applyMatrix4(mount);

  // Berners-Lee's NeXT computer hosted the first browser and Web server.
  // Source: home.cern/science/computing/the-birth-of-the-web/short-history-web
  begin('First Web server','1990 · CERN · scale study','Tim Berners-Lee links hypertext across the Internet: the World Wide Web.',.18,true);
  feet(.30,.15);
  slab(black,-.23,.185,-.04,.29,.32,.29,.006);
  for(let row=0;row<12;row++)part(cube,rubber,-.23,.061+row*.018,.111).scale.set(.252,.005,.005);
  slab(rubber,-.23,.277,.114,.212,.017,.005,.001);
  const nextLogo=badge('NeXT',-.23,.204,.118,.096,.05,'#24292b','#e2b65b');nextLogo.rotation.x=0;
  const warning=badge('SERVER - DO NOT POWER DOWN',-.23,.315,.119,.26,.046,'#efe5ce','#ae3328');warning.rotation.x=0;
  slab(black,.132,.104,-.035,.13,.17,.12,.007);
  slab(black,.132,.283,-.035,.37,.29,.21,.012);
  slab(rubber,.132,.286,.083,.326,.233,.017,.006);
  const web=canvas(768,512,(c,w,h)=>{
    c.fillStyle='#ccd1bf';c.fillRect(0,0,w,h);
    c.fillStyle='#303c38';c.fillRect(0,0,w,44);c.fillStyle='#f4f1de';c.font='24px sans-serif';c.fillText('WorldWideWeb',20,31);
    c.fillStyle='#202d2a';c.font='bold 42px serif';c.fillText('World Wide Web',30,111);
    c.font='24px serif';c.fillText('Information sharing through hypertext',30,160);
    for(const [i,text] of ['What is hypertext?','Getting started','Technical details','Help'].entries()){
      c.fillStyle='#274987';c.fillText(text,30,220+i*54);c.fillRect(30,225+i*54,c.measureText(text).width,1);
    }
    c.fillStyle='#303c38';c.font='22px monospace';c.fillText('info.cern.ch',30,h-22);
  });
  part(new T.PlaneGeometry(.29,.196),new T.MeshStandardMaterial({map:web,roughness:.7}),.132,.286,.094);
  slab(black,.10,.043,.208,.41,.045,.16,.006);
  for(let row=0;row<4;row++)for(let col=0;col<12;col++)part(cube,keycap,-.075+col*.031,.072,.158+row*.029).scale.set(.025,.008,.022);
  part(cube,keycap,.10,.072,.269).scale.set(.16,.008,.02);
  slab(black,.371,.036,.211,.055,.04,.086,.008);
  wire(black,[[.371,.034,.164],[.35,.026,.09],[.29,.025,.061]],.003);

  begin('Transistor radio','1950s · Portable transistor radio','Broadcast sound steps outside the sitting room.');
  feet(.25,.065);slab(red,0,.183,0,.65,.33,.17,.021);
  slab(cream,-.12,.185,.092,.34,.278,.012);
  for(let row=0;row<15;row++)for(let col=0;col<17;col++)disc(black,-.27+col*.019,.058+row*.018,.1,.0033,.003,true,.0033,6);
  slab(gold,.189,.273,.092,.188,.06,.014);
  slab(black,.189,.273,.102,.168,.038,.006,.002);
  for(let i=0;i<17;i++)slab(cream,.116+i*.009,.273,.106,.002,i%4?.012:.024,.002,.0002);
  slab(red,.21,.273,.108,.003,.031,.002,.0002);
  for(const y of [.108,.19]){disc(gold,.19,y,.105,.03,.021);disc(cream,.19,y,.12,.022,.009);slab(black,.19,y+.008,.126,.002,.015,.002,.0002)}
  wire(black,[[-.23,.34,0],[-.23,.428,0],[.23,.428,0],[.23,.34,0]],.012);
  wire(chrome,[[.27,.35,-.03],[.32,.57,-.03]],.003);

  begin('Cassette recorder','1970s · Portable cassette recorder','A voice or a mixtape, ready to play again.',.48);
  feet(.22,.13);slab(black,0,.086,0,.55,.14,.35,.016);
  slab(chrome,0,.16,-.015,.51,.012,.29);
  slab(black,-.105,.17,.01,.24,.009,.19);
  slab(cream,-.105,.177,.012,.205,.005,.12,.004);
  for(const x of [-.163,-.047]){
    disc(black,x,.183,.012,.035,.006,false);disc(cream,x,.188,.012,.014,.006,false);
    for(let i=0;i<6;i++){const a=i*PI/3;slab(cream,x+.023*cos(a),.187,.012+.023*sin(a),.008,.003,.008,.001)}
  }
  for(let i=0;i<16;i++)slab(black,.133,.17,-.119+i*.014,.17,.006,.004,.001);
  for(let i=0;i<5;i++)slab(i===0?red:cream,-.165+i*.06,.15,.145,.047,.027,.035,.003);
  wire(black,[[-.21,.055,.17],[-.21,.055,.23],[.21,.055,.23],[.21,.055,.17]],.011);

  begin('ZX Spectrum 48K','1982 · Sinclair ZX Spectrum 48K','Rubber keys bring colour and sound to home computing.',.5,true);
  feet(.24,.12);slab(black,0,.045,0,.64,.065,.34,.012);
  for(let row=0;row<4;row++)for(let col=0;col<10;col++){
    slab(rubber,-.271+col*.06,.086,.108-row*.053,.046,.022,.038,.005);
    slab(cream,-.271+col*.06,.104,.108-row*.053,.013,.002,.006,.0003);
  }
  slab(black,0,.081,-.13,.60,.012,.045,.002);
  badge('sinclair ZX Spectrum',-.065,.091,-.13,.40,.035);
  for(let i=0;i<4;i++){
    const mat=new T.MeshStandardMaterial({color:[0xa94d40,0xcaa343,0x538459,0x487c8e][i],roughness:.45});
    slab(mat,.226+i*.015,.09,-.125,.014,.003,.04,.001).rotation.y=-.38;
  }

  // Baird's 1926 demonstration used mechanical scanning and tonal images.
  // Source: Science Museum televisor, object 2001-5037/1.
  begin('Baird televisor','1926 · London · scale study','A spinning lens disc turns moving pictures into electrical signals.',.16,true);
  const wood=new T.MeshStandardMaterial({color:0x79533a,roughness:.74});
  slab(wood,0,.062,0,.65,.10,.33,.007);
  for(const side of [-1,1])for(const x of [-.27,.27])disc(chrome,x,.073,side*.17,.006,.005,true,.006,10);
  part(cube,black,-.055,.288,-.055).scale.set(.047,.36,.07);
  // A real pierced disc, with the 30 lenses arranged in a spiral.
  const wheel=new T.Shape();wheel.absarc(0,0,.231,0,2*PI,false);
  for(let i=0;i<30;i++){
    const a=i*2*PI/30,r=.172+i*.00125,u=cos(a)*r,v=sin(a)*r;
    const hole=new T.Path();hole.absarc(u,v,.007,0,2*PI,true);wheel.holes.push(hole);
  }
  part(new T.ExtrudeGeometry(wheel,{depth:.009,bevelEnabled:false,curveSegments:32}),wood,-.055,.36,.008);
  for(let i=0;i<30;i++){
    const a=i*2*PI/30,r=.172+i*.00125;
    disc(chrome,-.055+cos(a)*r,.36+sin(a)*r,.023,.006,.006,true,.006,10);
  }
  disc(chrome,-.055,.36,.033,.035,.025,true,.035,24);
  disc(black,-.055,.36,.049,.014,.01,true,.014,16);
  disc(black,.199,.153,-.037,.049,.14,true,.049,24);
  disc(chrome,.199,.153,.039,.046,.009,true,.046,24);
  disc(gold,.199,.153,.052,.022,.015,true,.022,16);
  // Belt drive, detector housing and terminals make the apparatus legible.
  wire(rubber,[[-.055,.389,.039],[.216,.177,.059],[.219,.137,.059],[-.055,.331,.039],[-.085,.36,.039],[-.055,.389,.039]],.003);
  slab(black,-.20,.178,.079,.094,.09,.07,.005);
  disc(gold,-.20,.18,.122,.027,.017,true,.027,16);
  for(const x of [.21,.26]){disc(black,x,.124,.11,.009,.019,false,.009,12);disc(gold,x,.137,.11,.008,.006,false,.008,12)}
  wire(red,[[.21,.14,.11],[.28,.20,.08],[.26,.22,-.03]],.0024);
  const bairdTitle=badge('BAIRD  /  MECHANICAL TELEVISION',0,.068,.174,.50,.042,'#79533a','#efdfbb');bairdTitle.rotation.x=0;

  // The Sinclair trail adds a generation per floor. Keep the membrane,
  // rubber-key and full-travel keyboards distinct, not just recoloured.
  begin('Sinclair ZX80','1980 · Sinclair ZX80 · 1K RAM','A white kit-sized computer makes BASIC affordable.',.5,true);
  const membrane=new T.MeshStandardMaterial({color:0x32618b,roughness:.66});
  feet(.17,.10);slab(paper,0,.04,0,.45,.055,.32,.008);
  slab(paper,0,.078,-.103,.45,.04,.11,.008);
  for(let i=0;i<13;i++)slab(black,-.195+i*.032,.108,-.12,.018,.002,.055,.0004);
  slab(cream,0,.078,.042,.397,.003,.189,.001);
  for(let row=0;row<4;row++)for(let col=0;col<10;col++){
    const x=-.177+col*.039,z=.108-row*.044;
    slab(membrane,x,.082,z,.033,.003,.036,.001);
    slab(paper,x,.085,z,.017,.001,.005,.0002);
  }
  badge('Sinclair ZX80',0,.108,-.066,.23,.024,'#efe5ce','#a53629');
  for(const x of [-.12,0,.12])slab(black,x,.05,-.165,.044,.018,.013,.002);

  begin('Sinclair ZX81','1981 · Sinclair ZX81 · 1K RAM','A tiny black wedge introduces a generation to coding.',.5,true);
  feet(.15,.10);slab(black,0,.035,0,.40,.045,.31,.008);
  slab(black,0,.069,-.097,.40,.035,.108,.008);
  slab(paper,0,.069,.043,.353,.003,.19,.001);
  for(let row=0;row<4;row++)for(let col=0;col<10;col++){
    const x=-.158+col*.035,z=.110-row*.046;
    slab(black,x,.073,z,.030,.003,.038,.0008);
    slab(paper,x,.076,z,.014,.001,.005,.0002);
    slab(red,x,.076,z-.012,.020,.001,.003,.0002);
  }
  badge('sinclair ZX81',.055,.096,-.103,.25,.039,'#24292b','#d9604b');
  for(const x of [-.17,-.12,-.07])slab(chrome,x,.043,-.16,.014,.015,.012,.002);

  begin('ZX Spectrum+','1984 · Sinclair ZX Spectrum+ · 48K','Hard keys and a space bar replace the rubber keyboard.',.5,true);
  feet(.25,.12);slab(black,0,.042,0,.65,.06,.37,.012);
  slab(black,0,.086,-.13,.65,.04,.11,.007);
  for(let i=0;i<23;i++)slab(rubber,-.298+i*.026,.115,-.145,.009,.003,.07,.001);
  for(let row=0;row<4;row++)for(let col=0;col<12;col++){
    const x=-.282+col*.051,z=.092-row*.05;
    slab(black,x,.083,z,.044,.025,.04,.003);
    slab(keycap,x,.097,z-.004,.028,.004,.024,.002);
    slab(paper,x,.102,z-.004,.011,.001,.004,.0002);
  }
  slab(keycap,-.013,.094,.151,.28,.023,.037,.004);
  for(const x of [-.256,-.205,.205,.256])slab(keycap,x,.094,.151,.044,.023,.037,.003);
  badge('sinclair ZX Spectrum+',-.08,.115,-.098,.38,.026);
  for(let i=0;i<4;i++)slab(new T.MeshStandardMaterial({color:[0xa94d40,0xcaa343,0x538459,0x487c8e][i],roughness:.45}),.245+i*.014,.115,-.095,.013,.003,.029,.001);

  begin('ZX Spectrum +2','1986 · Sinclair ZX Spectrum +2 · 128K','A built-in cassette deck keeps the tape beside the keys.',.5,true);
  const grey=new T.MeshStandardMaterial({color:0x777c7b,roughness:.51,metalness:.05});
  const hardKey=new T.MeshStandardMaterial({color:0x444c4c,roughness:.58});
  feet(.34,.13);slab(grey,0,.053,0,.85,.082,.37,.014);
  slab(grey,0,.111,-.13,.85,.04,.11,.007);
  for(let row=0;row<4;row++)for(let col=0;col<12;col++){
    const x=-.373+col*.043,z=.086-row*.049;
    slab(hardKey,x,.105,z,.037,.028,.039,.003);
    slab(paper,x,.124,z-.003,.010,.001,.004,.0002);
  }
  slab(hardKey,-.15,.114,.145,.25,.027,.038,.004);
  for(const x of [-.374,-.331,.072,.115])slab(hardKey,x,.114,.145,.036,.027,.038,.003);
  slab(black,.291,.101,-.006,.224,.012,.213,.007);
  slab(screen,.291,.109,-.023,.179,.005,.116,.004);
  for(const x of [.248,.334]){
    disc(black,x,.113,-.023,.03,.005,false);
    disc(chrome,x,.117,-.023,.011,.003,false);
  }
  for(let i=0;i<5;i++)slab(i===0?red:hardKey,.204+i*.043,.118,.124,.034,.024,.041,.003);
  for(let i=0;i<26;i++)slab(hardKey,-.393+i*.031,.140,-.152,.009,.002,.057,.0005);
  badge('sinclair ZX Spectrum +2',-.115,.140,-.101,.50,.029,'#777c7b','#f1eee3');
  return [[items[0],items[1],items[9]],[items[2],items[3],items[10]],
    [items[4],items[5],items[7]],[items[6],items[11],items[8],items[12]]];
}

// Retain the original stand centres and add cases in the open rear bays.
let collection;
function fitCollection(index){
  collection??=galleryOrdinary();
  const exhibits=collection[index];
  collection[index]=null; // Retain only the merged exhibits after fitting.
  for(const [i,model] of exhibits.entries()){
    const x=(index<3?[-4.65,4.65,0]:[-6.65,-3.65,5.15,.75])[i];
    const z=26.75,small=i===0&&index<3;
    const w=small?1.03:1.88,d=.68,top=small?1.94:2.03;
    // Keep the complete exhibit present when the follow camera crosses
    // behind the visitor, rather than treating it as cutaway furniture.
    const stand=new T.Group(),frame=new T.Group();
    stand.position.set(x,0,z);area.add(stand);
    stand.name='Vitrine · '+model.name;
    block(x,z,w,d,top);
    const champagne=brass.clone().lerp(stone,.52),ebony=bronze.clone().multiplyScalar(.21);
    const wood=walnut.clone().multiplyScalar(.6),lining=new T.Color(0x294141);
    function rail(x,y,z,a,b,c,colour,metal=.65,rough=.35){
      const part=put(frame,cube,{color:colour,metalness:metal,roughness:rough},x,y,z);
      part.scale.set(a,b,c);
    }
    // A recessed foot and a bookended walnut tambour, framed in champagne.
    rail(0,.054,0,w-.14,.108,d-.13,ebony);
    rail(0,.104,0,w-.12,.012,d-.11,champagne);
    rail(0,.605,0,w-.06,.99,d-.067,wood,.05,.48);
    const flutes=Math.round((w-.16)/.036),pitch=(w-.16)/flutes;
    for(const side of [-1,1]){
      for(let j=0;j<flutes;j++){
        const tint=wood.clone().multiplyScalar(1.22+.13*sin(11*j));
        rail((j-(flutes-1)*.5)*pitch,.611,side*(d/2-.03),pitch*.79,.973,.022,tint,.04,.45);
      }
      rail(side*(w/2-.044),.61,0,.058,1,d-.022,bronze);
      for(const face of [-1,1])rail(side*(w/2-.073),.61,face*(d/2-.017),.009,.98,.009,champagne);
    }
    rail(0,1.117,0,w-.046,.034,d-.04,ebony);
    rail(0,1.145,0,w,.022,d,champagne);
    rail(0,1.171,0,w-.026,.03,d-.026,lining,0,.79);
    rail(0,top-.015,0,w,.03,d,bronze);
    rail(0,top-.033,0,w-.008,.006,d-.008,champagne);
    for(const side of [-1,1]){
      for(const face of [-1,1])rail(side*(w/2-.016),(1.18+top)/2,face*(d/2-.016),.012,top-1.18,.012,champagne);
      box(0,top-.041,.236*side,w-.06,.01,.026,stone,stand,lamp);
    }
    // One low-iron cover. No printed panels on either viewing side.
    const cover=put(stand,cube,caseGlass,0,(top+1.15)/2,0);
    cover.scale.set(w-.034,top-1.22,d-.034);
    model.rotation.y=PI;
    const bounds=new T.Box3().setFromObject(model,true),centre=bounds.getCenter(new T.Vector3());
    // Rest everyday objects on the lining, not on rifle suspension cradles.
    model.position.set(-centre.x,1.19-bounds.min.y,-centre.z);
    const computer=model.userData.computer;
    // Computers open on their keyboard side and fill the inspection view.
    const span=computer?bounds.getSize(new T.Vector3()).add(new T.Vector3(.12,.16,.10)):new T.Vector3(w,top-.60,d);
    stand.userData.exhibit={span,height:computer?1.19+(bounds.max.y-bounds.min.y)/2:(top+.60)/2,
      pitch:model.userData.pitch,...(computer?{side:-1}:{})};
    // Preserve the computers' printed badges outside the colour-only batch.
    model.updateMatrix();
    for(const detail of model.children.filter(mesh=>mesh.material.map)){
      detail.applyMatrix4(model.matrix);stand.add(detail);
    }
    frame.add(model);model.updateWorldMatrix(true,true);
    // Read the title and a short curatorial caption from either side.
    const labelWidth=small?.91:1.66;
    const texture=canvas(small?1024:1536,192,(c,cw,ch)=>{
      c.fillStyle='#e5dbc3';c.fillRect(0,0,cw,ch);
      c.fillStyle='#254b47';c.font='600 22px sans-serif';c.textAlign='center';
      c.fillText('BREAKTHROUGHS · A BRITISH PERSPECTIVE',cw/2,34);
      c.fillStyle='#202a25';c.font='500 34px sans-serif';c.fillText(model.userData.date,cw/2,83);
      c.font='32px Georgia,serif';
      const words=model.userData.note.split(' '),lines=[''];
      for(const word of words){const n=lines.length-1,next=lines[n]+(lines[n]?' ':'')+word;if(c.measureText(next).width>cw-70)lines.push(word);else lines[n]=next}
      lines.forEach((line,j)=>c.fillText(line,cw/2,128+j*32));
    });
    const label=new T.MeshStandardMaterial({map:texture,roughness:.82});
    for(const side of [-1,1]){
      const plate=inscription(model.name,labelWidth);
      plate.position.set(0,.96,side*.342);plate.rotation.y=side<0?PI:0;frame.add(plate);
      const caption=put(stand,plane,label,0,.73,side*.346,side<0?PI:0);
      caption.scale.set(labelWidth,.23,1);
    }
    const display=new T.Mesh(caseGeometry(frame),steel);
    display.name=model.name;display.castShadow=display.receiveShadow=true;
    stand.add(display);
  }
}

const caseGlass=new THREE.MeshStandardMaterial({color:0xb1d3cf,roughness:.12,transparent:true,opacity:.072,depthWrite:false});

let inspection=null;
function leaveInspection(){
  if(inspection?.animate){
    inspection.animate(-1);
    if(inspection.sound)stopCue('machine');
  }
  inspection=null;
}
function inspectCase(event){
  if(hotel.active)return false;
  if(inspection){leaveInspection();return true}
  if(overview||jumps||flight!==null||lift.riding||hallAction())return false;
  let closest=event?Infinity:2.2,choice,focus;
  if(event)pointer.set(2*event.clientX/innerWidth-1,1-2*event.clientY/innerHeight);
  if(player.position.z<12.5){
    const {benches,area}=suites[level];
    if(!benches||pressing||bracing||nearbyDesk())return false;
    // Test the visible surface rather than an invisible proxy over the aisle.
    const hit=event&&pick(area.children.filter(part=>part.visible))?.point;
    for(const bench of benches){
      const {x,z,height,span}=bench,dx=x-player.position.x,dz=z-player.position.z,d=hypot(dx,dz);
      if(bench.sound&&(dz<.5||player.position.y>0))continue;
      if(event){
        if(!hit||d>4.5||Math.abs(hit.y-height)>span.y/2+.02||Math.abs(hit.x-x)>span.x/2||Math.abs(hit.z-z)>span.z/2)continue;
      }else if(d>closest||dx*sin(facing)+dz*cos(facing)<.6*d)continue;
      closest=d;choice=bench;
    }
    if(!choice)return false;
    inspection={side:camera.position.z>choice.z?1:-1,...choice,angle:0,tilt:0};
    if(choice.animate){
      // Follow the actual recording even if a slow frame drops simulation ticks.
      inspection.clock=choice.sound&&cue(choice.sound,.64,0,{group:'machine'})?()=>_audio.currentTime:()=>elapsed;
      inspection.start=inspection.clock();
    }
    return true;
  }
  for(const stand of suites[level].area.children){
    if(!stand.userData.exhibit||!stand.visible)continue;
    let distance=stand.position.distanceTo(player.position);
    if(event){
      if(distance>(stand.userData.exhibit.portrait?6.5:4.5))continue;
      const hit=pick([stand]);if(!hit||hit.distance>=closest)continue;
      focus=hit.point;distance=hit.distance;
    }else if(distance>=closest)continue;
    closest=distance;choice=stand;
  }
  if(!choice)return false;
  const {x,z}=choice.position;
  inspection={x,z,side:camera.position.z>z?1:-1,...choice.userData.exhibit,angle:0,tilt:.065};
  if(inspection.portrait&&event){
    // Follow the picked sightline, even on the far side of a hand or visor.
    inspection.tilt=0;
    const orbit=new T.Spherical().setFromVector3(camera.position.clone().sub(focus));
    const bounds=new T.Box3().setFromObject(choice).translate(focus.clone().negate());
    inspection.detail={focus,orbit,rotation:camera.quaternion.clone(),
      bounds,cursor:pointer.clone(),pan:new T.Vector2(),zoom:1,
      start:matchMedia('(prefers-reduced-motion: reduce)').matches?-Infinity:performance.now()};
  }
  return true;
}
function frameDetail({focus,orbit,rotation,bounds,cursor,pan,zoom,start}){
  const t=T.MathUtils.smoothstep(performance.now()-start,0,440);
  const ray=camera.position.setFromSphericalCoords(1,orbit.phi-inspection.tilt*t,orbit.theta+inspection.angle*t);
  // Keep the lens outside the whole exhibit. Magnify optically instead of
  // dollying through glass, even when orbiting a point behind a shoulder.
  const corner=new T.Vector3();
  for(const k of ['x','y','z'])corner[k]=ray[k]>0?bounds.max[k]:bounds.min[k];
  const stone=focus.y<.82,radius=Math.max(stone?2.6:1.6,corner.dot(ray)+camera.near+.08);
  ray.multiplyScalar(orbit.radius*(radius/orbit.radius)**t).add(focus);
  ray.y=clamp(ray.y,.08,3.78+Math.max(0,focus.y+orbit.radius*cos(orbit.phi)-3.78)*(1-t));
  ceiling.visible=ray.y<3.87;
  camera.lookAt(focus);camera.quaternion.slerp(rotation,1-t);
  // Leave room for the whole inscription, including a tap on an end letter.
  const width=stone?inspection.span.x+2*Math.abs(focus.x-inspection.x):.47;
  const fit=Math.max(stone?.85:.54,width/camera.aspect);
  camera.zoom=zoom*(2*radius*Math.tan(camera.fov*PI/360)/fit)**t;
  // Interpolate the selected pixel to centre independently of the lens.
  camera.clearViewOffset();camera.updateMatrixWorld();
  const p=corner.copy(focus).project(camera),u=(1-t)*zoom;
  const dx=p.x-cursor.x*u-pan.x,dy=p.y-cursor.y*u-pan.y;
  camera.setViewOffset(innerWidth,innerHeight,dx*innerWidth/2,-dy*innerHeight/2,innerWidth,innerHeight);
}
function frameExhibit(){
  if(inspection.detail)return frameDetail(inspection.detail);
  const {x,z,height,side,span,angle,portrait,pitch}=inspection;
  inspection.animate?.(inspection.clock()-inspection.start);
  const tilt=pitch?pitch+inspection.tilt:height<.82?Math.max(0,inspection.tilt):inspection.tilt;
  // Keep both ends in frame, including the end nearest the eye on a raking view.
  const depth=span.z+span.x*Math.abs(sin(angle)),rise=Math.abs(sin(tilt));
  const width=portrait||pitch?span.x*cos(angle)+span.z*Math.abs(sin(angle)):span.x;
  const extent=Math.max(span.y+depth*rise,width/camera.aspect);
  const front=((pitch?depth*cos(tilt):depth)+span.y*rise)*.5,fit=extent*.64/Math.tan(camera.fov*PI/360);
  // Stay outside the cover and inside the windows. Use the lens for small objects.
  const radius=clamp(front+fit,.68,portrait?3.36:2.72);
  const {zoom=1,pan}=inspection;
  camera.zoom=zoom*(radius-front)/fit;
  if(zoom===1)camera.clearViewOffset();
  else camera.setViewOffset(innerWidth,innerHeight,-pan.x*innerWidth/2,pan.y*innerHeight/2,innerWidth,innerHeight);
  camera.position.set(x+side*sin(angle)*radius*cos(tilt),height+radius*sin(tilt),z+side*cos(angle)*radius*cos(tilt));
  camera.lookAt(x,height,z);
  ceiling.visible=true;
}

// One opaque draw per display, retaining the metal, wood and fabric response
// of each piece through the same finish attribute as the character meshes.
function caseGeometry(frame){
  frame.updateMatrixWorld(true);
  const parts=[];
  let count=0,n=0;
  frame.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const g=mesh.geometry;
    count+=g.attributes.position.count;n+=g.index?.count??g.attributes.position.count;
    parts.push(mesh);
  });
  const points=new Float32Array(count*3),normals=new Float32Array(count*3),rgb=new Float32Array(count*3);
  const finish=new Uint8Array(count*2),ids=count>65535?new Uint32Array(n):new Uint16Array(n);
  const point=new T.Vector3(),normal=new T.Matrix3(),colour=new T.Color();
  let base=0,out=0;
  for(const {geometry:g,matrixWorld:m,material:mat} of parts){
    const a=g.attributes;
    normal.getNormalMatrix(m);
    for(let i=0;i<a.position.count;i++){
      const j=base+i;
      point.fromBufferAttribute(a.position,i).applyMatrix4(m).toArray(points,j*3);
      point.fromBufferAttribute(a.normal,i).applyNormalMatrix(normal).toArray(normals,j*3);
      if(a.color&&mat.vertexColors)colour.fromBufferAttribute(a.color,i).multiply(mat.color);
      else colour.copy(mat.color);
      colour.toArray(rgb,j*3);
      if(!a.finish){
        finish[j*2]=Math.round(mat.metalness*255);finish[j*2+1]=Math.round(mat.roughness*255);
      }
    }
    // The spare hands already carry the player's metal and ceramic finishes.
    if(a.finish)finish.set(a.finish.array,base*2);
    const reverse=m.determinant()<0,end=g.index?.count??a.position.count;
    for(let j=0;j<end;j++){
      const k=reverse?j+2-2*(j%3):j;
      ids[out++]=base+(g.index?g.index.array[k]:k);
    }
    base+=a.position.count;
  }
  const g=new T.BufferGeometry();
  g.setIndex(new T.BufferAttribute(ids,1));
  g.setAttribute('position',new T.BufferAttribute(points,3));
  g.setAttribute('normal',new T.BufferAttribute(normals,3));
  g.setAttribute('color',new T.BufferAttribute(rgb,3));
  g.setAttribute('finish',new T.BufferAttribute(finish,2,true));
  return g;
}
