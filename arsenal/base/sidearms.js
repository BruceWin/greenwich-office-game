// Static gallery casts. Draw profiles from the top left, then centre in metres.
function galleryPistols(){
  const T=THREE,pi=Math.PI,ink=0x101418,blue=0x2b3643,steel=0x51575a,
    dark=0x212831,rub=0x858787,rim=0xaba396,smoke=0x646361,
    woods=[0x733d26,0x613724,0x854b2d,0x45281c,0x512f22,0x995335,0x57301d],
    materials=new Map(),casts=[];
  let group,action;
  function add(g,color,x=0,y=0,z=0){
    const wood=woods.includes(color),polished=color===rub||color===rim;
    if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,
      metalness:wood?.035:color===ink?.32:.7,roughness:wood?(color===woods[0]?.33:.49):polished?.26:color===blue?.31:.42}));
    const mesh=new T.Mesh(g.translate(x,-y,z),materials.get(color));
    if(action)mesh.userData.action=action;
    group.add(mesh);
  }
  function cast(name,y,handle,drop,hx,hy){
    group.name=name;
    const bounds=new T.Box3().setFromObject(group),c=bounds.getCenter(new T.Vector3());
    const local=(x,y)=>[(x-c.x)*.001,(-y-c.y)*.001,0];
    const grip=local(bounds.min.x+handle,y+drop),pivots={hammer:local(hx,hy)};
    if(!casts.length)pivots.cylinder=local(118.5,31);
    group.userData={muzzle:local(bounds.max.x,y),grip,support:local(bounds.min.x+handle+6,y+drop+16),pivots};
    for(const m of group.children)m.geometry.translate(-c.x,-c.y,-c.z).scale(.001,.001,.001);
    casts.push(group);
  }
  // A pair denotes a line, a four-tuple a quadratic sweep.
  function plate(color,d,points,b=.45,z=0,hole){
    const p=new T.Shape();
    p.moveTo(points[0],-points[1]);
    for(let i=2;i<points.length;){
      const x=points[i++];
      if(Array.isArray(x))p.quadraticCurveTo(x[0],-x[1],x[2],-x[3]);
      else p.lineTo(x,-points[i++]);
    }
    if(hole)p.holes.push(new T.Path().absarc(hole[0],-hole[1],hole[2],0,2*pi));
    add(new T.ExtrudeGeometry(p,{depth:d-2*b,bevelEnabled:!!b,bevelSegments:2,
      bevelSize:b,bevelThickness:b,curveSegments:5}),color,0,0,z-d/2+b);
  }
  function strip(color,x,y,z,w,h,d,a=0){
    add(new T.BoxGeometry(w,h,d).rotateZ(a),color,x,y,z);
  }
  // Broken, tapered burnishing rather than a continuous bright outline.
  function wear(x,y,z,length,width,slope=0){
    const point=(u,v)=>[x+u*length,-y-u*slope+Math.sign(z)*width*v,z];
    const a=point(.26,.55),b=point(.65,-.35);
    surface(rub,[...point(0,0),...b,...a,...a,...b,...point(1,0)]);
  }
  function round(color,x,y,z,r,d,axial=false,r2=r){
    const g=new T.CylinderGeometry(r2,r,d,axial?32:r>2.5?18:12);
    add(axial?g.rotateZ(-pi/2):g.rotateX(pi/2),color,x,y,z);
  }
  function stud(x,y,z,r,slot=0){
    const s=Math.sign(z);
    round(ink,x,y,z,r+.35,.65);
    round(rub,x,y,z+s*.34,r,.43);
    round(slot?smoke:blue,x,y,z+s*.51,r*(s>0?.96:.78),.3,false,r*(s>0?.78:.96));
    if(slot){
      strip(ink,x,y,z+s*.68,r*1.72,.62,.16,slot);
      strip(rim,x+.3*Math.sin(slot),y+.3*Math.cos(slot),z+s*.69,r*1.48,.12,.13,slot);
    }
  }
  function surface(color,v,indices){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(v,3));
    if(indices)g.setIndex(indices);
    g.computeVertexNormals();add(g,color);
  }
  // Crown the cheeks across the palm. Carry the lozenges over the same curve,
  // leaving smooth diamonds around the two Colt escutcheons.
  function cheeks(rows,type){
    const saa=!type,hp=type===2,n=rows.length-1;
    const curve=new T.CatmullRomCurve3(rows.map(r=>new T.Vector3(...r)));
    const face=(u,t,s)=>{
      const {x,y,z}=curve.getPointAt(t),roll=Math.sqrt(Math.max(0,4*u*(1-u)));
      const edge=Math.min(1,t*17,18*(1-t)),crown=hp?Math.max(roll,.86*(1-(1-roll)**2)):roll;
      return [x+u*(z-x),-y-(type===1?7*u:0),s*((saa?8:10)+crown*(saa?8:6.5)*Math.sqrt(edge*(2-edge)))];
    };
    const wood=woods[type];
    for(const s of [-1,1]){
      const v=[],ix=[],cut=[];
      for(let j=0;j<=n*3;j++)for(let i=0;i<=16;i++){
        const a=v.length/3;
        v.push(...face(i/16,j/(n*3),s));
        if(i*j)ix.push(a-18,a-1,a,a-18,a,a-17);
      }
      surface(wood,v,s>0?ix:ix.reverse());
      // Follow the swept stock, alternating ribbons of heartwood and lighter grain.
      const grain=[[],[]];
      for(let i=1;i<20;i++)for(let j=2;j<3*n-2;j++){
        for(const [k,w] of [[0,0],[1,0],[0,1],[0,1],[1,0],[1,1]]){
          const t=(j+k)/(3*n),wave=Math.sin(5*t+i*.36),u=i/20+.021*wave+.01*Math.sin(i+12*t);
          const p=face(u+s*w*(.011+.009*Math.sin(t*9+i)),t,s);
          p[2]+=s*.065;grain[i%2].push(...p);
        }
      }
      surface(woods[6],grain[0]);surface(woods[5],grain[1]);
      if(!saa){
        for(let j=0;j<=60;j++)for(let i=0;i<14;i++){
          const u=.105+(i+.5*(j%2))*.058,t=.085+j*.0138;
          if(!hp&&Math.abs(u-.5)*.57+Math.min(t,1-t)<.33)continue;
          if(hp&&Math.hypot((u-.27)*38,(t-.54)*85)<3.1)continue;
          const p=face(u,t,s);p[2]+=s*.46;
          const corners=[[0,-.0137],[.029,0],[0,.0137],[-.029,0]].map(([a,b])=>{
            const q=face(u+s*a,t+b,s);q[2]+=s*.064;return q;
          });
          for(let k=0;k<4;k++)cut.push(...corners[k],...p,...corners[(k+1)%4]);
        }
        for(const t of hp?[.54]:[.15,.85]){
          const [x,y,z]=face(hp?.27:.5,t,s);
          round(woods[3],x,-y,z-s*.25,hp?3.55:4.5,.69);
          stud(x,-y,z+s*.1,hp?2.7:3.5,t*5);
        }
        surface(woods[hp?4:3],cut);
      }
    }
  }

  group=new T.Group();
  plate(dark,17,[1,132,[16,105,20,91],[33,52,64,52],79,53,75,76,[56,72,53,95],[51,109,56,132]],1);
  cheeks([[55,55,69],[42,59,69],[32,68,69],[26,77,60],[22,86,55],[17,102,52],[10,118,53],[3,130,55],[3,132,55]],0);
  plate(0x514e4c,18,[69,73,69,55,[70,42,82,41],96,42,100,51,147,51,145,59,103,66,[90,68,80,74],74,76],.8);
  strip(ink,118,51,0,43,2.2,15);
  plate(blue,10,[79,73,[87,75,87,85],[89,94,102,93],[121,95,120,81],[119,66,129,62],111,64,[118,65,118,81],[119,92,102,91],[89,94,89,82],[89,70,101,66],94,65],.38);
  plate(dark,5,[98,66,[89,74,95,88],[86,79,93,66]],.32);
  action='hammer';
  plate(steel,7,[75,55,[74,23,68,15],[65,9,57,7],[55,3,60,4],[78,11,88,6],93,35,85,54],.8);
  plate(smoke,10,[57,6,[55,3,59,4],69,8,71,12,[64,7,57,6]],.65);
  for(let i=0;i<8;i++)strip(i===1?rub:dark,58+i*1.48,3+i*.6,0,.64,.72,9,-.38);
  for(const s of [-1,1])wear(71,11,3.53*s,13,.7,-2);
  action=null;
  add(new T.SphereGeometry(19.8,32,20).scale(.95,1,1),0x394252,97,31);
  // A curved side cap follows the round shield, even in the rear view.
  const cap=new T.SphereGeometry(20.25,12,10,0,pi*.46,.85,1.42);
  add(cap.scale(.95,1,1),steel,97,31);
  plate(steel,18,[89,6,149,6,[157,7,156,15],156,35,147,43,146,53,139,53,139,10,98,10,98,43,89,43,[75,27,89,6]],1.2);
  strip(ink,121,4.8,0,62,.28,4);
  for(const s of [-1,1])plate(steel,6.8,[87,9,89,4,96,4,98,5,148,5,154,8],.85,5.14*s);
  // Fluted silhouette, rounded stops at the rear of each scallop.
  action='cylinder';
  const v=[],ix=[];
  for(const x of [98,99,110,111,113,115,117,120,126,138,139,139.1])for(let i=0;i<96;i++){
    const a=i*pi/48,f=Math.max(0,1-((i%16-8)/4.4)**2-(Math.max(0,120-x)/10)**2);
    const r=x>139?15:(x===98||x===139?19.1:20)-3.4*Math.sqrt(f),k=v.length/3,l=k+(i===95?-95:1);
    v.push(x,r*Math.sin(a+pi/6)-31,r*Math.cos(a+pi/6));
    if(k>=96)ix.push(k-96,k,l,k-96,l,l-96);
  }
  surface(blue,v,ix);
  round(dark,118.5,31,0,15.4,41.6,true);
  round(steel,99,31,0,20.12,.49,true);
  round(smoke,103.5,31,0,20.055,.34,true);
  for(let i=0;i<6;i++){
    const a=i*pi/3+pi/6;
    add(new T.BoxGeometry(5.4,3.1,.48).rotateX(-a),ink,105,31-19.84*Math.sin(a),19.84*Math.cos(a));
    add(new T.BoxGeometry(20,.14,.72).rotateX(-a-pi/2),steel,127,31-20*Math.sin(a),20*Math.cos(a));
  }
  action=null;
  round(dark,158,16,0,10.6,5,true,9.2);
  round(smoke,160,16,0,9.4,.64,true);
  round(blue,242,16,0,9.2,174,true,8.2);
  round(steel,329,16,0,8.16,.6,true,7.87);
  round(rub,329.29,16,0,6.1,.14,true);
  round(ink,329.38,16,0,5.6,.3,true);
  round(dark,205,28,4,4.1,103,true);
  round(steel,152,31,0,5.6,17,true);
  round(rub,160,31,0,5.72,1,true);
  round(blue,244,31,4,5.5,4,true);
  strip(ink,201,28,8,74,1.65,.36);
  wear(169,27.1,8.2,58,.32);
  stud(253,28,8,1.8,.43);
  plate(steel,2.5,[306,8,[309,-1,315,1],[320,2,321,8]],.38);
  for(const s of [-1,1]){
    stud(79,54,s*9,3.15,.18);stud(94,63,s*9,2.15,-.38);stud(101,59,s*9,2.1,.7);
    wear(102,52,9.08*s,39,.72);
    wear(107,64,9.08*s,31,.55,-5.1);
    wear(159,14,9.06*s,38,.47);
    wear(296,14.6,8.31*s,31,.29);
    wear(102,6.4,9.05*s,39,.6);
  }
  cast('Colt Single Action Army',16,41,73,79,54);

  for(const hp of [false,true]){
    group=new T.Group();
    const end=hp?199:217,step=end-43,back=hp?11:27,top=hp?7:5,base=hp?32:27;
    const finish=hp?0x253547:0x3c4245;
    action='slide';
    // Rolled crown with a narrower nose, cast solid behind the dark end discs.
    const crown=new T.Shape();
    crown.moveTo(-12,-base);crown.lineTo(-12,-top-9);
    const shoulder=hp?1:3,reach=hp?9:12;
    crown.bezierCurveTo(-reach,shoulder-top,reach,shoulder-top,12,-top-9);
    crown.lineTo(12,-base);
    const w=hp?.84:.93,rake=hp?.12:.32;
    function shell(a,b,width){
      const g=new T.ExtrudeGeometry(crown,{depth:b-a-.9,bevelSize:.36,
        bevelThickness:.45,bevelSegments:2,curveSegments:14}).scale(width,1,1).rotateY(pi/2);
      const p=g.attributes.position;
      if(a===back)for(let i=0;i<p.count;i++)if(p.getX(i)<1){
        p.setX(i,p.getX(i)+Math.max(0,base+p.getY(i)-3)*rake+Math.max(0,Math.abs(p.getZ(i))-8)*.48);
      }
      g.computeVertexNormals();
      // Roll the light continuously over the shoulder, preserving the end bevels.
      const normal=g.attributes.normal;
      for(let i=0;i<p.count;i++)if(Math.abs(normal.getX(i))<.001&&p.getY(i)>-top-9){
        const angle=Math.atan2(p.getZ(i)/width,(p.getY(i)+top+9)*1.55);
        normal.setXYZ(i,0,Math.cos(angle),Math.sin(angle));
      }
      add(g,finish,a+.45);
    }
    shell(back,step,1);shell(step,end,w);
    const h=base-top-8;
    plate(ink,10,[back-.23,base-3,back+h*rake-.23,top+5,back+8,top+7,back+7,base],.28);
    for(const s of [-1,1]){
      strip(steel,back+h*rake/2-.28,base-3-h/2,s*5.2,.36,h,.65,-Math.atan(rake));
      // Taper a pair of narrow worn patches along the rolled shoulder.
      for(const [a,b,t] of [[back+8,back+43,.19],[step-49,step-2,.12]]){
        const q=(x,k)=>{
          const p=crown.curves[1].getPoint(t+s*k);
          return [x,p.y+.32,s*(.35-p.x)];
        };
        surface(smoke,[...q(a,0),...q(b,0),...q(a+9,.028)]);
      }
    }
    round(dark,(end+step)/2,base+2,0,9,43,true);
    round(steel,end,top+11,0,9,.9,true);
    action=null;
    round(rub,end+.52,top+11,0,7,.56,true);
    round(ink,end+.9,top+11,0,hp?4.5:5.7,.32,true);
    action='slide';
    round(steel,end+.1,base+2,0,6,.64,true);
    round(dark,end+.38,base+2,0,5.35,.22,true);
    plate(ink,3,[end-14,top+3,[end-9,top-4,end-4,top-3],end-3,top+3],.35);
    const rear=back+(hp?3:9);
    strip(dark,rear+5,top+2,0,10,3.5,17);
    for(const s of [-1,1]){
      plate(ink,6,[rear,top+2,rear+1,top-4,rear+4,top-4,rear+10,top+2],.42,s*4.7);
      strip(smoke,rear+2.5,top-4.31,s*4.7,3,.18,5);
      for(let i=0;i<3;i++)strip(blue,rear+.45-i*.19,top-3+i*1.2,s*4.7,.35,.38,5);
    }
    if(hp){
      plate(dark,10,[23,9,24,4.24,62,2,[66,-2,71,6],78,9],.45);
      for(let i=0;i<12;i++)strip(steel,27+2.7*i,3.74-i*.16,0,.67,.6,10.35,-.12);
      stud(65,5,5.1,1.8);
      action='hammer';
      plate(steel,8,[13,13,23,32,16,36,[14,23,6,21],[0,21,0,15],[0,8,6,9],[10,9,13,13]],.6,0,[6,15,3.6]);
      for(let i=-3;i<=3;i++)strip(steel,6+i*1.1,8.55+i*i*.09,0,.5,.5,7.9,-i*.16);
      action=null;
      plate(dark,22,[11,33,step,33,step,43,84,43,[65,41,67,61],68,67,[57,70,56,81],49,122,[48,128,41,128],11,128,[3,128,6,109],[8,92,18,68],[28,44,4,42],4,39,[11,38,11,33]],.72);
      plate(blue,11,[62,67,98,66,[117,64,109,49],101,43,125,42,[112,45,113,56],[112,70,98,70],62,71],.47);
      plate(steel,6,[72,43,88,42,[76,53,93,65],[82,63,80,51],[78,46,72,43]],.34);
      action='magazine';
      plate(ink,21,[15,128,50,126,47,130,15,131],.4);
      action=null;
      cheeks([[26,43,58],[25,45,59],[22,64,56],[14,86,51],[8,112,47],[9,124,46],[13,126,44]],2);
    }else{
      action='hammer';
      plate(steel,8,[33,9,[28,14,17,10],[10,9,13,14],[24,14,27,32],34,34],.65);
      plate(dark,10,[12,13,12,10,25,12,24,15],.55);
      for(let i=0;i<8;i++)strip(smoke,13+i*1.48,9.41+i*.23,0,.64,.64,9.5,-.16);
      action=null;
      plate(steel,21,[28,28,step,28,step,41,96,40,[78,40,81,62],82,68,[70,70,66,81],47,133,1,126,26,68,[36,45,8,42],8,39,[29,36,28,28]],.73);
      plate(blue,22,[12,40,[33,40,31,61],23,78,21,77,[32,54,23,49],12,43],.42);
      plate(dark,12,[78,67,105,67,[120,67,120,54],[120,41,105,40],135,40,[123,43,123,55],[123,70,106,70],78,71],.4);
      plate(blue,9,[90,41,99,41,[88,53,101,66],[77,65,90,41]],.48);
      action='magazine';
      plate(ink,20,[9,126,54,133,54,135,9,129],.36);
      action=null;
      add(new T.TorusGeometry(4.3,1,6,22),steel,32,135);
      cheeks([[48,30,68],[45,32,74],[39,44,71],[30,67,63],[21,91,55],[8,121,44],[11,123,42]],1);
    }
    for(const s of [-1,1]){
      action='slide';
      const z=12.42*s;
      const nose=hp?10.96:12.28;
      plate(finish,2.8,[step-1,top+9,step+4,top+8,end-.6,top+8,end-.6,base-6,step+9,base-6,[step+2,base-6,step+1,base-1],step-1,base-1],.33,s*(nose-1.4));
      // Two facets per flute. Fade into the shoulder instead of projecting past it.
      const shade=[],glint=[];
      for(let i=0;i<(hp?19:17);i++){
        const x=back+(hp?13:10)+i*1.72;
        for(const [u,v,tint] of [[0,.82,shade],[.82,1.2,glint]]){
          const point=(k,j)=>[x+k+j*(hp?2:0),j?-base+.54:-top-9.1,s*(k===.82?12.73:12.34)];
          const a=point(u,0),b=point(v,0),c=point(u,1),d=point(v,1);
          tint.push(...(s>0?[a,c,b,b,c,d]:[a,b,c,b,d,c]).flat());
        }
      }
      surface(ink,shade);surface(steel,glint);
      strip(ink,(step+back)/2,base+.26,s*11.8,step-back,.68,.65);
      wear(step-53,base-.36,z,49,.52);
      wear(back+4,base-.55,z,14,.4);
      wear(step-34,top+10,z,33,.44,-.17);
      wear(step-11,top+10.5,z,8,.3,-.27);
      wear(end-32,base-6.25,s*(nose+.06),31,.59);
      wear(end-15,top+9,s*(nose+.06),13,.38,-.35);
      action=null;
      const side=s*(hp?11.1:10.58);
      wear(110,base+1.1,side,step-113,.55);
      wear(118,base+(hp?9:11),side,step-119,.81,hp?.3:.8);
      if(!hp){
        plate(steel,1,[68,55,78,58,[82,60,78,65],65,61],.36,11*s);
        wear(50,124,side,13,.85,-39);
      }
      stud(hp?64:76,hp?64:61,side,3,.95);
      stud(hp?96:106,base+5,side,2.48);
      stud(back+4,base+5,side,1.8);
    }
    const latch=hp?65:79;
    plate(dark,3,[latch,base+1,101,base+1,101,base+6,latch,base+8],.65,-11.7);
    for(let i=0;i<4;i++)strip(rub,latch+4,base+2+i*1.37,-13.3,8,.36,.42);
    plate(blue,3,[back,base+4,back+12,base+3,back+15,base+10,back+5,base+13],.43,-11.8);
    for(let i=0;i<4;i++)strip(steel,back+6,base+5+i*1.3,-13.4,9,.43,.35,.21);
    // Wrap a shallow contrasting inlay around the shoulder instead of a square tab.
    action='slide';
    const x=hp?91:111;
    for(const [color,inset] of [[ink,0],[hp?rub:smoke,1.25]]){
      const v=[],ix=[];
      for(let j=0;j<=12;j++){
        const t=Math.max(0,(j-2)/20),q=crown.curves[1].getPoint(t);
        const edge=15-inset-[4,1,0,0,0,0,0,0,0,0,0,1,4][j];
        const dip=Math.max(0,2-j)*(hp?4-inset*.68:1.3-inset*.5);
        for(const k of [-1,1])v.push(x+k*edge,q.y+.45+inset*.17-dip,-q.x+.5+inset*.15);
        const a=2*j;if(j)ix.push(a-2,a-1,a,a,a-1,a+1);
      }
      surface(color,v,ix);
    }
    action=null;
    if(hp)cast('Browning Hi-Power',18,36,67,18,32);
    else cast('Colt M1911',16,44,68,31,32);
  }
  return casts;
}
