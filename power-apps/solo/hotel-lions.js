function hotelLions({root,box,block}){
  // A single bronze cast, mirrored so each beast turns down towards the arrival.
  // Cross sections share their seam and normal. Shade is the depth of the patina:
  // black in the cuts, rubbed through to pale gold on the most exposed ridges.
  const {PI,sin,cos,abs,exp}=Math,positions=[],indices=[],shades=[];
  const bell=t=>exp(-t*t);
  const point=new T.Vector3(),pivot=new T.Vector3(0,2.72,.63);
  const turn=new T.Euler(.24,-.31,0,'YXZ');
  let head=false;
  function vertex(x,y,z,shade){
    point.set(x,y,z);
    if(head)point.sub(pivot).applyEuler(turn).add(pivot);
    positions.push(point.x,point.y,point.z);shades.push(shade);
  }
  function rings(rows,sides,section,openBase=false){
    for(let i=0;i<=rows;i++){
      const start=shades.length;
      const tip=i===rows||(!i&&!openBase);
      for(let j=0;j<(tip?1:sides);j++){
        const a=j*2*PI/sides;
        section(i/rows,cos(a),sin(a),a,j);
      }
      if(!i)continue;
      for(let j=0;j<sides;j++){
        const k=start+j,l=start+(j+1)%sides;
        if(i===1&&!openBase)indices.push(start-1,k,l);
        else if(tip)indices.push(k-sides,start,l-sides);
        else indices.push(k-sides,k,l-sides,l-sides,k,l);
      }
    }
  }
  function oval(x,y,z,w,h,d,tone=0,tilt=0,sides=16){
    rings(sides/2,sides,(t,u,v)=>{
      const dx=w*u*sin(t*PI),dy=-h*cos(t*PI);
      vertex(x+dx*cos(tilt)-dy*sin(tilt),y+dy*cos(tilt)+dx*sin(tilt),z+d*v*sin(t*PI),tone);
    });
  }
  // Chisel strokes along a spine. For hair, flute the convex side and let
  // each lock twist away from the face before narrowing to a hooked tip.
  function sweep(points,width,depth,tone,normal=[0,0,1],hair=false){
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    const centre=new T.Vector3(),along=new T.Vector3(),out=new T.Vector3(),across=new T.Vector3();
    rings(points.length*2,hair?14:8,(t,u,v,a,j)=>{
      if(!j){
        curve.getPoint(t,centre);curve.getTangent(t,along);
        out.fromArray(normal);across.crossVectors(along,out).normalize();out.crossVectors(across,along);
      }
      const taper=sin(t*PI)**.74*(hair?1.39-.96*t:1);
      const flute=hair?cos(5*a+t*1.7)*.21:0;
      const dx=width*taper*u,dz=depth*taper*v*(1+flute);
      vertex(centre.x+dx*across.x+dz*out.x,centre.y+dx*across.y+dz*out.y,centre.z+dx*across.z+dz*out.z,
        tone+(hair?.28*v+flute-.56*abs(u):0));
    });
  }
  // The shoulders pull forwards over the wrists, the hind legs fold under the hip.
  // Profiles are [distance along the spine, height, half breadth, half height].
  function limb(x,profile,tone=0,sides=20,paw=false){
    const axis=new T.CatmullRomCurve3(profile.map(([z,y,w])=>new T.Vector3(z,y,w)));
    const height=new T.CatmullRomCurve3(profile.map(([z,y,w,h])=>new T.Vector3(z,y,h)));
    const p=new T.Vector3(),r=new T.Vector3();
    rings(profile.length*2,sides,(t,u,v,a,j)=>{
      if(!j){axis.getPoint(t,p);height.getPoint(t,r)}
      const dx=p.z*u;
      let y=p.y-r.z*v,z=p.x,cut=0;
      if(paw){
        // The knuckles bunch above three deep clefts, continuous with the wrist.
        const toes=Math.max(0,Math.min(1,(z-1.99)*1.8));
        cut=toes*(bell(dx/.041)+bell((abs(dx)-.19)/.046));
        y+=.034*toes-.094*cut*(1-v)*.5;
        z-=.075*cut+.084*toes*(dx/.34)**2;
      }
      vertex(x+dx,Math.max(.002,y),z,tone-.17*v-.49*cut);
    });
  }
  limb(0,[[-2.79,.6,0,0],[-2.57,.72,.68,.6],[-2.1,.82,.89,.8],[-1.27,.8,.89,.79],[-.5,1,.99,.99],[.34,1.24,1,1.2],[1,.83,.74,.82],[1.4,.57,0,0]]);
  for(const s of [-1,1]){
    limb(s*.74,[[-2.59,.51,0,0],[-2.2,.57,.42,.57],[-1.65,.68,.53,.68],[-1.14,.68,.44,.5],[-.78,.49,0,0]]);
    limb(s*.86,[[-2,.25,0,0],[-1.38,.26,.32,.26],[-.9,.25,.39,.25],[-.54,.19,.4,.19],[-.27,.15,0,0]],-.18);
    limb(s*.72,[[-.56,.79,0,0],[-.14,.9,.42,.81],[.33,.86,.47,.85],[.79,.59,.43,.59],[1.2,.44,.36,.43],
      [1.7,.32,.31,.32],[1.94,.28,.288,.28],[2.16,.303,.36,.299],[2.38,.26,.402,.276],
      [2.57,.205,.398,.25],[2.725,.157,.31,.196],[2.777,.126,.173,.122],[2.8,.098,0,0]],0,40,true);
  }
  sweep([[.16,.66,-2.55],[.86,.39,-2.51],[1.27,.14,-1.93],[1.38,.11,-1.21],[1.31,.14,-.57],[1.12,.18,-.15],[.98,.25,.28]],.117,.114,0,[0,1,0]);
  sweep([[1.22,.15,-.54],[1.15,.22,-.1],[1.2,.15,.28],[1.07,.1,.66]],.21,.18,-.12,[0,1,0],true);

  // A continuous ruff rather than tubes laid over a collar. Bend the
  // meridians back over the shoulders and chase finer grooves into the crests.
  rings(30,112,(t,u,v,a)=>{
    const phi=PI*t,flow=a-.4*u*cos(phi)+.16*sin(phi*4+a*2)+.073*sin(phi*6-a*3);
    const wave=flow*18+.77*sin(5*a+4*phi),crest=cos(wave),groove=cos(2*wave+.94*phi);
    const swell=.054*sin(8*a-5*phi)+.068*crest+.025*groove;
    const r=sin(phi)**.83*(1.027+swell);
    vertex(1.16*u*r,2.029-1.562*cos(phi),.39+1.123*v*r,-.356+.27*crest+.127*groove);
  });
  for(const s of [-1,1]){
    for(let j=0;j<3;j++){
      const y=2.871-.402*j;
      sweep([[s*.79,y,.74],[s*1.06,y-.162,.501],[s*1.201,y-.427,.238],[s*1.16,y-.735,.014],
        [s*1.019,y-.856,-.322],[s*.741,y-1.129,-.473]],.295,.113,-.126,[s,0,.36],true);
    }
  }
  head=true;
  // Face-framing waves fan out from the temples and double back under the jaw.
  oval(0,3.044,.59,1.061,.777,.96,-.48,0,24);
  for(const s of [-1,1]){
    function lock(path,w,d){sweep(path.map(([x,y,z])=>[x*s,y,z]),w,d,-.09,[s*.48,.22,1],true)}
    for(let j=0;j<5;j++){
      const x=.103+j*.158,h=3.69-j*j*.019+.043*sin(j*3.8+s);
      lock([[x*.59,h-.295,1.337],[x,h,1.11],[x*1.29+.05*s,h+.16,.69],[x*1.39+.12*s,h+.09,.25],[x*1.14+.09*s,h-.38,-.18]],.192,.178);
    }
    for(let j=0;j<5;j++){
      const y=3.32-j*.24,x=.612-.025*j,wave=.113*sin(2.4*j+s);
      lock([[x,y,1.38],[x+.24,y-.11,1.33],[x+.5,y-.13+wave,.98],[x+.69+wave,y-.38+wave,.59],[x+.43,y-.85,.43]],.253+wave*.34,.148);
      lock([[x-.105,y-.04,1.388],[x+.12,y-.204,1.451],[x+.3+wave,y-.39,1.29],[x+.42,y-.61+wave,1.013],[x+.26,y-.83,.84]],.205-wave*.26,.114);
    }
    for(let j=0;j<2;j++){
      const x=.135+j*.222;
      lock([[x,2.15,1.31],[x*1.17,1.981,1.51],[x*1.56,1.647,1.31],[x*1.237,1.402+j*.061,1.013]],.227,.113);
    }
    oval(s*.765,3.472,1.144,.201,.237,.13,.02,-s*.65);
    oval(s*.765,3.472,1.211,.148,.165,.07,-.76,-s*.65);
  }
  // Continuous cranial vault: hollow the orbits, then roll the brow down
  // towards the nose. Short compressed folds radiate from the nasal bridge.
  rings(42,56,(t,u,v)=>{
    const y=2.89-.8*cos(t*PI),w=.737*sin(t*PI),x=u*w,r=abs(x);
    const socket=bell((r-.33)/.199)*bell((y-3.09-.24*(r-.33))/.108);
    const brow=bell((r-.31)/.32)*bell((y-3.215-.253*(r-.31))/.092);
    const frown=bell((y-3.34)/.22)*bell((r-.116)/.149)*cos((r-.085-.42*(y-3.3))*40);
    const cheek=bell((y-2.88)/.13)*bell((r-.44)/.2);
    const z=1.067+.722*v*sin(t*PI)+Math.max(0,v)*(.247*brow-.154*socket+.052*frown+.174*cheek);
    vertex(x,y,z,.11*brow-.71*socket+.17*frown);
  });
  // Open jaws. The dark throat recedes behind a raised tongue and a horseshoe
  // of teeth; only the tips and front edges are polished to pale metal.
  oval(0,2.426,1.49,.453,.405,.219,-.97,0,24);
  limb(0,[[1.48,2.308,0,0],[1.72,2.263,.271,.082],[1.875,2.22,.245,.081],[2.003,2.191,0,0]],-.684,28);
  // Carry the angle of the jaw into the cheeks. The rim of the lower lip
  // curls over the chin, with a dark undercut and a cleft at the midline.
  rings(24,40,(t,u,v)=>{
    const z=.97+1.138*t,r=sin(PI*t)**.42,x=.547*r*u;
    const rim=bell((v+.74)/.21)*bell((t-.82)/.23),cleft=bell(x/.054)*t**4;
    const y=2.423-.392*t-.073*sin(PI*t)-(.417-.184*t)*r*v+.037*rim;
    vertex(x,y,z+.05*rim-.026*cleft,-.13-.42*cleft-.54*rim-.37*Math.max(0,-v));
  });
  // A continuous upper muzzle, split by the philtrum. Roll the lip up over
  // the canine roots and cut the whisker follicles directly into the planes.
  rings(32,48,(t,u,v)=>{
    const r=sin(PI*t)**.67,x=.493*u*r,a=abs(x),z=1.739-.459*cos(t*PI);
    const cleft=bell(x/.04),lip=bell((a-.149)/.15),lift=bell((a-.362)/.144);
    const y=2.727-.205*v*r+.076*lift-.029*lip+.02*cleft-.159*bell((z-1.51)/.25)+.012*x;
    const pit=bell((z-2.09)/.148)*bell((a-.24)/.18)*Math.max(0,cos(74*(a+y*.37))*cos(80*y))**3;
    const front=bell((z-2.185)/.147);
    vertex(x,y,z-front*(.068*cleft+.046*lift-.019*lip)-.017*pit,.08-.64*pit-.55*cleft*front-.74*Math.max(0,v)**3);
  });
  // Cut six crowns into each arch. Leave the roots joined in the bronze,
  // separating only the biting edges with deep V-shaped grooves.
  for(const upper of [true,false]){
    rings(48,14,(t,u,v)=>{
      const x=(2*t-1)*(upper?.208:.17),r=Math.min(1,12*t,12*(1-t));
      const edge=Math.max(0,upper?-u:u),groove=(.5+.5*cos(12*PI*t))**4;
      const cut=groove*(.25+.75*edge),h=(upper?.079:.07)+.069*abs(x)-.031*cut;
      vertex(x,(upper?2.555:2.217)+h*r*u,2.013-1.19*x*x-.049*r*v-.032*cut,
        -.22+.64*edge-.57*cut);
    });
  }
  // A single lip wraps both sides of the jaw, without a joint at the chin.
  sweep([[-.496,2.56,1.411],[-.421,2.352,1.51],[-.351,2.234,1.794],[-.219,2.204,1.968],
    [0,2.19,2.019],[.219,2.204,1.968],[.351,2.234,1.794],[.421,2.352,1.51],[.496,2.56,1.411]],.069,.073,-.53,[0,1,.42]);
  for(const s of [-1,1]){
    const stroke=(path,w,d,tone)=>sweep(path.map(([x,y,z])=>[x*s,y,z]),w,d,tone);
    stroke([[.235,2.111,1.876],[.351,2.28,1.715],[.394,2.48,1.562],[.487,2.706,1.396],[.553,2.846,1.24]],.204,.163,-.183);
    stroke([[0,2.578,2.014],[.17,2.562,1.998],[.296,2.612,1.946],[.385,2.58,1.8],[.397,2.435,1.571]],.062,.061,-.36);
    // A keyed upper canine with a recurved point; the smaller lower tooth
    // seats just inside it, so the two silhouettes stay distinct in profile.
    for(const upper of [true,false]){
      rings(10,12,(t,u,v)=>{
        const r=(upper?.086:.048)*(1-t)**.63;
        vertex(s*(upper?.275-.016*t:.194+.008*t)+u*r,upper?2.666-.367*t:2.21+.148*t,
          (upper?1.977:1.958)+(upper?-v:v)*r+.044*sin(t*PI)-.055*t*t,.17+.72*t);
      },true);
    }
    // Inset eyes with a burnished iris and a recessed pupil, all in one cast.
    rings(14,32,(t,u,v)=>{
      const r=sin(t*PI),x=.149*r*u,y=.07*cos(t*PI),d=Math.hypot(x+.009,y);
      const pupil=bell(d/.031),iris=bell((d-.046)/.023);
      vertex(.328*s+x,3.076-y+.171*s*x,1.646+.111*r*v-.179*s*x-.016*pupil,-.967+1.81*iris);
    });
    stroke([[.115,3.049,1.75],[.219,3.119,1.76],[.384,3.172,1.711],[.535,3.188,1.511],[.626,3.12,1.325]],.058,.077,.023);
    stroke([[.15,2.992,1.724],[.279,3.001,1.731],[.4,3.025,1.684],[.51,3.13,1.52]],.026,.032,-.29);
    stroke([[.162,2.907,1.735],[.283,2.954,1.749],[.49,2.996,1.606],[.635,3.056,1.313]],.05,.049,.05);
  }
  rings(26,20,(t,u,v)=>{
    const r=sin(PI*t)**.65,x=.209*u*r,z=1.51+.629*t;
    const wrinkle=cos(41*(z-.43*x*x))*bell((z-1.829)/.196);
    vertex(x,2.991-.112*t-(.18+.024*wrinkle)*v*r,z,.026+.114*wrinkle);
  });
  // Flattened, heart-shaped nose leather with flared nostrils.
  rings(18,40,(t,u,v)=>{
    const r=sin(t*PI),x=.268*u*r*(.66+.54*t),y=2.882-.141*cos(t*PI)+.166*abs(x);
    const nostril=bell((abs(x)-.152)/.057)*bell((y-2.865-.36*abs(x))/.029);
    vertex(x,y,2.104+.151*v*r-.212*abs(x)-.051*nostril,-.69-.31*Math.min(1,3*nostril));
  });

  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setIndex(indices);geometry.computeVertexNormals();
  const warm=new T.Color(0x927047),worn=new T.Color(0xffe0a0),green=new T.Color(0x346052),black=new T.Color(0x110d09);
  const colours=[],uv=[],colour=new T.Color();
  for(let i=0;i<shades.length;i++){
    const x=positions[3*i],y=positions[3*i+1],z=positions[3*i+2],shade=shades[i];
    const weather=sin(7*x+5*z)+cos(9*y-4*z),up=geometry.attributes.normal.getY(i);
    colour.copy(warm).lerp(green,.22*Math.max(0,weather)).lerp(worn,.105*Math.max(0,up));
    if(shade<0)colour.lerp(black,Math.min(1,-shade));else colour.lerp(worn,shade);
    colours.push(Math.round(colour.r*255),Math.round(colour.g*255),Math.round(colour.b*255));
    uv.push(1.7*x+.6*z,1.7*y+.3*z);
  }
  geometry.setAttribute('color',new T.Uint8BufferAttribute(colours,3,true));geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.computeBoundingBox();geometry.computeBoundingSphere();
  // Broad reflected clerestories and a fine, hammered casting grain. No scene lights.
  const reflections=canvas(512,256,(ctx,w,h)=>{
    const gradient=ctx.createLinearGradient(0,0,0,h);
    gradient.addColorStop(0,'#ffedc2');gradient.addColorStop(.46,'#908a74');gradient.addColorStop(.54,'#515451');gradient.addColorStop(.77,'#918069');gradient.addColorStop(1,'#645f50');
    ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);ctx.fillStyle='#fff3cd';
    for(let i=0;i<8;i++)ctx.fillRect(64*i+4,51,18,64);
  });
  reflections.mapping=T.EquirectangularReflectionMapping;
  const castGrain=canvas(256,256,(ctx,w,h)=>{
    const image=ctx.createImageData(w,h);let seed=9187;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const value=167+(seed>>>24)*.24+14*sin(x*.14+sin(y*.09))*cos(y*.12);
      const i=(y*w+x)*4;image.data[i]=image.data[i+1]=image.data[i+2]=value;image.data[i+3]=255;
    }
    ctx.putImageData(image,0,0);
  });
  castGrain.colorSpace=T.NoColorSpace;castGrain.wrapS=castGrain.wrapT=T.RepeatWrapping;
  const bronze=new T.MeshStandardMaterial({vertexColors:true,metalness:.82,roughness:.52,roughnessMap:castGrain,bumpMap:castGrain,bumpScale:.005,envMap:reflections,envMapIntensity:1.13});
  const ivory=new T.MeshStandardMaterial({color:0xe9dec8,roughness:.42});
  const teal=new T.MeshStandardMaterial({color:0x13444a,metalness:.18,roughness:.36});
  const gold=new T.MeshStandardMaterial({color:0xc89b50,metalness:.75,roughness:.35,envMap:reflections});
  const inscription=canvas(1536,320,(c,w,h)=>{
    c.fillStyle='#10373a';c.fillRect(0,0,w,h);
    c.strokeStyle='#dbb66d';c.lineWidth=5;c.strokeRect(8,8,w-16,h-16);c.lineWidth=2;c.strokeRect(22,22,w-44,h-44);
    c.textAlign='center';c.fillStyle='#f1d591';c.font='102px Georgia,serif';c.fillText('A V R E L I A',w/2,159);
    c.font='34px Georgia,serif';c.fillText('V I G I L A N T I A    ·    C O N C O R D I A',w/2,231);
    for(const side of [-1,1]){
      c.save();c.translate(w/2+side*577,h/2);
      for(let j=0;j<16;j++){
        c.rotate(PI/8);c.beginPath();c.moveTo(-7,-30);c.lineTo(0,j%2?-64:-84);c.lineTo(7,-30);c.fill();
      }
      c.beginPath();c.arc(0,0,25,0,2*PI);c.fill();
      for(const s of [-1,1])for(let j=0;j<9;j++){
        const a=.23+j*.245;c.save();c.translate(s*99*sin(a),99*cos(a));c.rotate(s*(.33-a));
        c.beginPath();c.ellipse(0,0,13,5,0,0,PI*2);c.fill();c.restore();
      }
      c.restore();
    }
  });
  const plaque=new T.MeshStandardMaterial({map:inscription,metalness:.26,roughness:.47});
  // Bake the mantle and paw contact into the stone tablet. Both tablets and
  // both inscriptions cost two draws, even with the cameras high on the stairs.
  const tablet=new T.MeshStandardMaterial({roughness:.44,map:canvas(256,512,(c,w,h)=>{
    c.fillStyle='#e9dec8';c.fillRect(0,0,w,h);
    function shadow(x,y,a,b){
      c.save();c.translate(x,y);c.scale(a,b);
      const pool=c.createRadialGradient(0,0,0,0,0,1);
      pool.addColorStop(0,'#1c1009df');pool.addColorStop(.61,'#35210ea9');pool.addColorStop(1,'#50331c00');
      c.fillStyle=pool;c.fillRect(-1,-1,2,2);c.restore();
    }
    shadow(128,204,126,214);
    for(const s of [-1,1]){
      shadow(128+56*s,126,61,121);shadow(128+59*s,383,38,124);shadow(128+59*s,464,47,47);
    }
  })});
  const panels=new T.InstancedMesh(new T.PlaneGeometry(2.72,.567),plaque,2);
  const tops=new T.InstancedMesh(new T.PlaneGeometry(3.12,5.8).rotateX(-PI/2),tablet,2);
  root.add(panels,tops);
  for(const side of [-1,1]){
    // The lower newel projects to |x|=8.23. Leave an 8 cm reveal beside it.
    const x=side*9.9,z=4;
    box(x,.07,z,3.18,.14,5.86,ivory);
    box(x,.16,z,3.12,.04,5.8,gold);
    box(x,.21,z,3.03,.06,5.71,ivory);
    box(x,.26,z,2.98,.04,5.66,gold);
    box(x,.61,z,2.92,.66,5.6,teal);
    box(x,.96,z,2.98,.04,5.66,gold);
    box(x,1.01,z,3.05,.06,5.73,ivory);
    box(x,1.065,z,3.16,.05,5.84,gold);
    box(x,1.125,z,3.12,.07,5.8,ivory);
    for(const s of [-1,1]){
      for(const y of [.36,.86])box(x+s*1.462,y,z,.012,.017,5.38,gold);
      for(const dz of [-2.69,-.9,.9,2.69])box(x+s*1.462,.61,z+dz,.012,.5,.017,gold);
    }
    const lion=new T.Mesh(geometry,bronze);lion.scale.x=side;lion.position.set(x,1.152,z);lion.name='Aurelia recumbent bronze guardian';root.add(lion);
    panels.setMatrixAt((side+1)/2,new T.Matrix4().makeTranslation(x,.61,z+2.808));
    tops.setMatrixAt((side+1)/2,new T.Matrix4().makeTranslation(x,1.162,z));
    // Full pedestal footprint; no geometry or collision enters the stair's |x|<7 corridor.
    block(x,z,3.18,5.86);
  }
}
