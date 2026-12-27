// Solid gallery sculptures. All relief is geometry, including the wood figure.
function galleryService(){
  const T=THREE,items=[],mats={};
  const black=0x27292a,rubber=0x17191a,dark=0x101215,iron=0x3d4144,edge=0x646969,
    blue=0x2f3338,grey=0x505557,brown=0x645443,umber=0x433931,wood=0x96491e,honey=0xad5723;
  let group,action;
  function start(name,grip,drop,boltX,boltY,bore=0){
    group=new T.Group();group.name=name;
    items.push({group,grip,drop,boltX,boltY,bore});
  }
  function add(color,geo,x=0,y=0,z=0){
    const [metalness,roughness]=color===black?[.04,.46]:color===rubber?[0,.76]:color===edge?[.76,.29]:
      color===blue?[.68,.32]:color===grey?[.58,.42]:color===iron?[.71,.39]:
      color===brown||color===umber?[.27,.48]:color===dark?[0,.83]:[.02,.32];
    const shaded=geo.hasAttribute('color');
    const mat=mats[2*color+shaded]??=new T.MeshStandardMaterial({color,roughness,metalness,vertexColors:shaded});
    const mesh=new T.Mesh(geo.translate(x,y,z),mat);
    if(action)mesh.userData.action=action;
    group.add(mesh);
  }
  // Bevel the outlines so the same edges catch light after colour batching.
  function plate(c,d,p,z=0,b=1){
    const s=new T.Shape();
    for(let i=0;i<p.length;i+=2)s[i?'lineTo':'moveTo'](p[i],p[i+1]);
    const g=new T.ExtrudeGeometry(s,{depth:d,bevelSize:b,bevelThickness:b,bevelSegments:1});
    // The worn lip is interrupted along the chamfer, not a painted outline.
    const {position:v,normal:n}=g.attributes,rgb=[];
    for(let i=0;i<v.count;i++){
      const t=Math.abs(n.getZ(i)),x=v.getX(i),y=v.getY(i);
      const a=t>.2&&t<.96?1.24+.18*Math.sin(x*.19+y*.34):.96+.04*Math.sin(x*.027-y*.06);
      rgb.push(a,a,a);
    }
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));add(c,g,0,0,z-d/2);
  }
  function bar(c,x,y,w,h,d,z=0,a=0,yaw=0){
    add(c,new T.BoxGeometry(w,h,d).rotateZ(a).rotateY(yaw),x,y,z);
  }
  function rod(c,x,end,y,r,z=0){
    add(c,new T.CylinderGeometry(r,r,end-x,r<6?8:end-x>120?20:16).rotateZ(-Math.PI/2),(x+end)/2,y,z);
  }
  function stud(x,y,z,r,c=edge){
    add(c,new T.CylinderGeometry(r*.85,r,2,r<4?8:12).rotateX(Math.sign(z)*Math.PI/2),x,y,z);
  }
  function pin(x,y,z,r=4){stud(x,y,z,r,dark);stud(x,y,z+Math.sign(z),r*.74)}
  function surface(c,v,f,rgb){
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));
    if(rgb)g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    g.setIndex(f);g.computeVertexNormals();add(c,g);
  }
  function checks(c,x,y,z,slope,rows){
    const v=[],f=[];
    for(let i=0;i<rows;i++)for(let j=0;j<6-i%2;j++){
      const a=x+4*j+2*(i%2)-i*slope,b=y-2*i,q=v.length/3;
      v.push(a-2,b,z,a,b-2,z,a+2,b,z,a,b+2,z,a,b,z+.65);
      f.push(q,q+1,q+4,q+1,q+2,q+4,q+2,q+3,q+4,q+3,q,q+4);
    }
    surface(c,v,f);
  }
  // Fair a series of rounded sections: station, crown, sole, half-width.
  function form(c,rows,p=.64,taper=0,comb=false){
    const v=[],f=[],rgb=[],power=n=>Math.sign(n)*Math.abs(n)**p;
    const timber=c===wood||c===honey;
    // The mould line follows the comb, with rubbed shoulders and a fine valley.
    const N=comb?28:24;
    for(const [x,top,low,w,rake=0,tint=1] of rows){
      for(let i=0;i<N;i++){
        const u=i-N/2,d=Math.abs(u),a=(comb?u-2*Math.sign(u):i)*Math.PI/12;
        const h=power(Math.cos(a)),j=v.length/3,k=i===N-1?j-N+1:j+1;
        let shade=.96+.12*h+(timber ? .19 : .053)*Math.sin(x*.05+3*a)+.06*Math.cos(5*a);
        if(comb&&d<=2){
          v.push(x,top-[.24,0,.08][d],u*.78);
          shade=[.48,1.42+.2*Math.sin(x),1.08][d];
        }else v.push(x+rake*(1-h),(top+low+h*(top-low))/2,w*power(Math.sin(a))*(1-taper*h));
        shade*=tint;
        rgb.push(shade,shade,shade);
        if(j>=N)f.push(j-N,k-N,j,k-N,k,j);
      }
    }
    const last=v.length/3;
    for(const a of [v,rgb])a.push(...a.slice(0,3*N),...a.slice(-3*N));
    for(let i=1;i<N-1;i++)f.push(last,last+i+1,last+i,last+N,last+N+i,last+N+i+1);
    surface(c,v,f,rgb);
    // Sweep narrow and broad bands around both cheeks and over the comb.
    if(!timber)return;
    const left=rows[0][0],length=rows.at(-1)[0]-left;
    for(let n=0;n<30;n++){
      const points=[],faces=[];
      for(let i=0;i<=16;i++){
        const t=i/16,x=left+length*(.013*(n%5)+t*(.94-.033*(n%7)));
        let j=1;while(x>rows[j][0])j++;
        const blend=(x-rows[j-1][0])/(rows[j][0]-rows[j-1][0]);
        const wave=.55*Math.sin(6*t+n*.44)+.12*Math.cos(16*t+n*.38);
        for(const k of [-1,1]){
          const u=.75+n*.77+wave+k*(.01+(.048+.052*(n%5))*Math.sin(Math.PI*t));
          const a=Math.floor(u),mix=u-a;
          for(let axis=0;axis<3;axis++){
            const q=(j-1)*72+a*3+axis,next=q+(a===23?-69:3);
            const l=v[q]*(1-mix)+v[next]*mix,r=v[q+72]*(1-mix)+v[next+72]*mix;
            const angle=u*Math.PI/12;
            const value=l+(r-l)*blend+.32*[0,Math.cos(angle),Math.sin(angle)][axis];
            points.push(axis===2?Math.max(-21,value):value);
          }
        }
        const q=i*2;if(i)faces.push(q-2,q-1,q,q,q-1,q+1);
      }
      surface([0x793516,0xbd672d,0x87401a,0xa7501e,0xa25824][n%5],points,faces);
    }
  }
  function loop(x,y){
    bar(iron,x,y,9,10,11);
    add(edge,new T.TorusGeometry(7,1.8,6,18).scale(.84,1,1.9).rotateY(.65),x,y-9);
  }
  function guard(x,y){
    plate(iron,11,[x,y,x+3,y-20,x+9,y-28,x+16,y-30,x+44,y-30,x+50,y-25,x+52,y,
      x+49,y,x+47,y-23,x+43,y-27,x+15,y-27,x+10,y-25,x+6,y-19,x+4,y],0,.6);
    plate(blue,6,[x+16,y,x+24,y,x+20,y-10,x+21,y-16,x+28,y-22,x+22,y-21,x+16,y-16,x+15,y-9],0,.5);
  }

  // R1: 61 Base Workshop brown finish, fixed black humpback furniture.
  start('South African R1',327,83,490,17);
  form(rubber,[[0,-8,-99,18,6],[4,-3,-108,22,6],[13,-2,-109,23,6]]);
  form(dark,[[12,-2,-109,23,6],[15,-2,-108,23,6]]);
  form(black,[[15,-3,-108,23,6],[24,1,-107,24,5],[56,1,-96,24],[70,-2,-91,24],
    [85,-5,-85,24],[162,-4,-55,22],[199,-1,-43,20],[220,3,-36,18],[244,9,-32,17],
    [267,16.7,-30.5,17.8,0,1.2],[270,17.7,-30.3,17,0,.52],[274,19,-30,18,0,.36]],.72,.09,true);
  loop(54,-97);
  plate(brown,34,[273,9,323,17,535,14,535,-9,523,-32,434,-50,428,-37,275,-28]);
  plate(black,26,[319,-30,383,-33,378,-49,324,-133,276,-110,292,-98,329,-56,332,-45,330,-38],0,5);
  for(let i=0;i<9;i++)bar(rubber,343-3*i,-68-4.7*i,39,1.9,37,0,-.09);
  stud(322,-129,18,2,dark);
  guard(376,-36);
  action='magazine';
  plate(brown,26,[441,-42,518,-27,520,-143,444,-158]);
  for(const x of [450,470,502,511])bar(umber,x,-94+(x-450)*.19,3,122,28.6,0,.02);
  bar(umber,482,-151,82,5,31,0,.19);
  action=null;
  rod(umber,303,535,20,16);rod(brown,301,459,20,16.5);
  plate(brown,36,[279,18,443,18,457,30,535,30,535,14,524,-4,464,-4,445,-8,429,-21,279,-18]);
  plate(umber,1,[444,0,462,6,528,6,521,-2,459,-3,438,-14],19,.4);
  plate(umber,2,[449,15,460,26,526,26,526,12,522,9,454,9],19);
  action='bolt';rod(iron,455,526,17,6,17);action=null;
  bar(umber,371,-20,108,2,2,19,-.045);
  bar(umber,378,9,145,1.6,1,19.4);bar(umber,303,1,2,36,1,19.3);
  bar(umber,432,-30,6,16,37);bar(iron,445,-52,10,9,15);
  for(const x of [297,355,384,405,428])pin(x,x===428?-23:-13,19,x===428?10:4);
  plate(umber,21,[274,15,278,31,315,39,322,37,322,31,301,27,301,17]);
  bar(iron,286,40,7,23,17);pin(293,28,12);bar(dark,428,-23,12,2,1,21.3,.3);
  bar(umber,279,1,6,43,39);bar(dark,357,11,140,6,2,-19);
  bar(brown,356,10,133,3,4,-20);pin(428,-23,-19,10);pin(351,-17,-19,6);
  bar(umber,363,-20,26,6,5,-21,-.22);pin(297,-13,-19);
  for(const s of [-1,1])bar(iron,309,35,19,4,3,s*11,.2);
  rod(brown,530,1035,0,9);rod(umber,532,574,26,8);
  rod(umber,563,574,13,28);
  form(black,[[573,40,-14,26],[588,41,-15,28],[761,37,-14,23],[815,35,-12,21]],.6,.09);
  for(const s of [-1,1]){
    for(let i=0;i<3;i++){
      const x=698+40*i,z=24.8-1.3*i;
      plate(dark,2,[x,17,x+2,22,x+23,22,x+25,19,x+23,14,x+2,14],s*z,.5);
      bar(iron,x+12,14,21,1,2,s*(z+1));
    }
    const side=s>0?24:-23.5;
    bar(rubber,693,-4,222,10,4,side,0,s*.025);bar(iron,693,-8,222,2,4.2,side,0,s*.025);
    pin(808,1,s*23,6);
    plate(brown,3,[830,21,832,42,837,50,842,53,848,50,852,43,852,21],s*10);
  }
  bar(rubber,694,38.6,217,1.6,2,0,-.024);
  rod(umber,813,862,24,8);rod(brown,829,849,0,13);
  for(let i=0;i<5;i++)rod(brown,815+i*3,817+i*3,24,10);
  plate(brown,19,[830,-4,833,29,850,28,850,0]);bar(iron,841,36,5,19,4);
  plate(umber,4,[844,23,858,26,860,33,812,40,774,40,773,37,836,32],13);
  pin(853,29,16,5);rod(umber,875,884,0,12);loop(880,-13);
  rod(brown,1023,1100,0,11);rod(umber,1027,1032,0,12);rod(umber,1095,1100,0,11.6);
  for(let i=0;i<4;i++)for(const y of [-6,6])stud(1059+i*10,y,8.8,3.2,dark);
  bar(umber,1047,0,6,12,23);

  // Early fixed-stock AK: curved flutes, lacquered birch and smooth hood.
  start('AK-47',276,73,413,13,-6);
  form(iron,[[0,-23,-110,15],[4,-19,-114,18],[9,-18,-114,19]]);
  form(wood,[[9,-18,-114,19],[19,-17,-112,20],[147,-3,-55,19],[164,-3,-49,18],
    [182,-10,-43,16],[195,-11,-40,15],[217,-6,-36,15],[243,1,-34,16]],.54);
  loop(50,-100);
  plate(blue,32,[242,6,475,5,475,-29,243,-34]);
  form(iron,[[245,11,0,16],[260,29,0,17],[270,33,0,18],[393,33,0,18],[404,29,0,17],[414,20,0,16]],.76);
  bar(grey,327,3,165,2,37);
  bar(blue,223,-4,46,4,14,0,.215);bar(iron,249,12,12,9,16);
  for(const [r,c,h] of [[5.7,dark,.05],[4.5,grey,.13]])add(c,new T.CylinderGeometry(r-.4,r,1,16).rotateZ(.215),216,-4+h);
  bar(dark,216,-3.33,7,.1,1.4,0,.215);
  bar(dark,416,-15,80,18,2,-17);bar(iron,416,-16,76,13,2,-18);
  for(const x of [263,292,338,359])pin(x,-20,-17);
  plate(0x773519,26,[258,-31,305,-33,307,-45,281,-119,283,-126,276,-130,246,-121,243,-116,266,-49],0,5);
  checks(0x672d15,274,-55,17.93,.63,30);
  bar(umber,284,-39,45,5,38,0,-.06);
  guard(305,-33);
  plate(iron,21,[354,-33,370,-32,365,-57,358,-60]);pin(362,-43,12);
  // Concentric sweeps keep the stamped ribs parallel to the silhouette.
  function arc(c,r,w,z,a,b,d){
    const p=[];
    for(const side of [-1,1])for(let i=-9;i<=9;i++){
      const t=(a+b+side*i*(b-a)/9)/2;
      p.push(684-(r+side*w/2)*Math.cos(t),8-(r+side*w/2)*Math.sin(t));
    }
    plate(c,d,p,z,.7);
  }
  action='magazine';
  arc(blue,281,64,0,.1,.81,24);arc(iron,281,69,0,.78,.81,28);
  for(const r of [255,268,281,294,307])arc(iron,r,5,0,.19,.75,28);
  action=null;
  plate(dark,1,[383,-11,388,-7,458,-7,462,-10,462,-22,457,-24,383,-24],17);
  bar(iron,422,-16,72,12,1,18.6);
  plate(iron,3,[285,-13,294,-17,355,-8,378,6,399,7,403,17,371,16,347,3,290,-1],19);
  bar(edge,322,-5,61,2,2,22,.16);pin(291,-8,22,7);
  for(const x of [262,320,340,361])pin(x,-25,17,3);
  action='bolt';
  rod(grey,394,459,13,12);bar(iron,413,13,16,8,22,17);stud(413,13,29,6);
  bar(edge,394,15,18,4,3,22);action=null;
  bar(blue,249,9,11,7,31);bar(blue,452,12,7,25,28);
  bar(blue,422,-11,69,4,1,19.3);bar(edge,423,-22,70,1.3,1,19.3);
  stud(291,-8,24,2.8,blue);
  plate(blue,31,[455,0,462,27,480,35,505,28,512,7,492,-5]);
  bar(iron,473,36,61,5,20,0,-.1);bar(grey,459,40,12,6,24);
  bar(dark,476,39,52,1,9,0,-.1);
  for(const s of [-1,1]){
    bar(blue,447,42,6,8,7,s*7);
    bar(iron,460,41,7,6,5,s*11);pin(489,20,s*17,6);
    for(let i=0;i<5;i++)bar(edge,470+6*i,39.2-.6*i,1,1,4,s*7);
  }
  form(wood,[[473,5,-32,18],[485,6,-39,21],[503,6,-38,21],[527,5,-31,19],[612,6,-26,18],[621,6,-24,17]],.64);
  form(honey,[[510,30,10,15],[518,32,9,17],[607,32,9,17],[614,30,10,15]],.66);
  plate(0x8a401d,2,[511,-7,517,-4,593,-4,598,-8,594,-18,517,-20,512,-17],18.6);
  plate(0xba672e,1,[515,-11,519,-8,592,-8,594,-10,591,-16,519,-17],20);
  rod(blue,501,689,19,9);rod(blue,618,875,-6,8);
  for(const x of [505,610])rod(iron,x,x+8,20,14);
  for(let x=633;x<677;x+=8)stud(x,21,8,2.3,dark);
  bar(iron,624,-10,9,37,37);rod(iron,624,829,-22,2.3);
  rod(grey,627,631,19,11);rod(iron,667,682,19,10);
  bar(blue,714,-19,11,12,11);rod(edge,796,813,-22,3.3);
  plate(iron,17,[676,27,695,27,700,14,716,2,723,-12,705,-16,703,-3,686,10,676,10]);
  rod(iron,697,719,-6,11);rod(iron,817,848,-6,12);rod(grey,853,873,-6,9);
  bar(iron,828,18,9,37,15,0,-.15);bar(iron,841,18,7,35,14);
  plate(blue,19,[823,25,826,42,831,47,839,47,845,41,845,25]);
  pin(835,38,10,6);bar(blue,835,-19,14,9,14);

  // M16A1: integral carry arch, triangular fore-end and short straight box.
  start('M16A1',295,86,409,4);
  form(rubber,[[0,17,-88,16,5],[5,26,-95,20,5],[12,27,-94,21,5]]);
  form(black,[[12,27,-94,21,5],[30,27,-90,22,4],[177,24,-43,21],[207,24,-35,20],[244,24,-29,19],
    [258,24,-28.4,19,0,1.16],[260,24,-28.3,18.5,0,.45],[262,24,-28.2,19,0,.83],[267,24,-28,19,0,.48]],.72,-.06,true);
  loop(43,-88);
  plate(black,24,[288,-33,334,-45,333,-68,297,-141,249,-134,290,-73,293,-64],0,4);
  checks(rubber,297,-76,15.92,1.09,27);pin(291,-134,16,4);
  guard(325,-44);
  action='magazine';
  plate(grey,24,[382,-61,443,-54,445,-118,384,-129]);
  for(const x of [390,412,426,439])bar(iron,x,-93,4,58,28,0,.04);
  bar(edge,414,-124,66,4,30,0,.17);
  action=null;
  plate(grey,30,[268,13,454,14,450,-60,376,-72,376,-45,298,-45,293,-36,268,-23]);
  plate(iron,34,[375,-17,449,-17,450,-60,375,-71]);
  bar(edge,412,-66,80,5,37,0,.15);bar(blue,375,-41,7,48,37);
  rod(iron,267,473,6,17);bar(grey,364,22,184,10,26);
  bar(blue,362,-12,194,6,37);
  // Twin cheeks and recessed saddle, seen over the shoulder.
  for(const s of [-1,1])plate(iron,4,[287,25,313,70,321,75,446,61,455,55,459,44,458,24,451,24,452,43,449,51,443,55,342,60,334,57,324,40,324,35,330,26],s*8);
  bar(blue,387,59,120,4,15,0,-.075);bar(iron,315,44,19,36,15,0,-.42);
  bar(iron,455,38,7,29,16);pin(314,-28,-17,6);bar(blue,304,-28,20,5,4,-19);
  bar(grey,361,-18,12,24,5,-19);pin(371,-15,-19,4);
  bar(iron,278,29,22,6,51);pin(319,56,12,10);pin(309,38,12,4);
  for(let i=0;i<5;i++){
    const a=i*2*Math.PI/5;
    stud(319+5*Math.sin(a),56+5*Math.cos(a),14,1.4,dark);
  }
  stud(319,56,14,2.2,blue);bar(edge,392,63,109,1,1,11,-.084);
  plate(blue,1,[364,15,451,15,451,-7,364,-7],18);
  bar(grey,407,4,80,16,3,20);action='bolt';bar(iron,409,4,24,11,4,21);action=null;
  bar(edge,407,11,78,1.6,1,22);bar(blue,426,-20,48,3,2,19);
  rod(edge,361,455,-6,2,22);
  for(const x of [364,384,430])rod(blue,x,x+14,-6,2.8,22);
  plate(grey,15,[284,15,294,21,337,14,354,6,355,-3,329,-3,288,5],20,2);
  plate(blue,7,[280,18,290,20,295,5,287,2],28);
  for(const x of [285,313,335,448])pin(x,x===313?-34:-20,17);
  bar(grey,382,-30,17,21,4,19);pin(382,-30,22,6);
  rod(blue,455,487,0,21);rod(iron,466,483,0,27);
  for(let x=466;x<483;x+=4)rod(blue,x,x+1.7,0,27.6);
  form(black,[[482,33,-28,28],[494,34,-29,30],[760,24,-23,19],[777,22,-22,18]],.65,.32);
  // The A1's smooth sides run out to rows of scallops along the seams.
  for(let i=0;i<10;i++){
    const x=510+26*i;
    for(const s of [-1,1]){
      const y=s===1 ? 33.4-i*.98 : -28.6+i*.59;
      add(dark,new T.CylinderGeometry(1,1,1.6,10).scale(7.4,1,8.3).rotateZ(s===1 ? -.037 : .023),x,y);
    }
  }
  bar(rubber,628,29,278,1.5,2,0,-.037);
  rod(iron,773,782,0,22);rod(blue,780,956,0,7.5);
  plate(iron,17,[778,-10,779,15,810,60,817,64,825,64,825,-11,817,-11,817,43,812,45,808,44,786,13,786,-10]);
  rod(iron,781,825,14,5);rod(iron,778,827,0,10);pin(817,52,10,5);
  bar(blue,820,-15,12,11,14);loop(782,-13);pin(819,0,10,3);pin(786,0,10,3);
  rod(iron,943,987,0,11);rod(grey,949,952,0,12);rod(grey,985,989,0,11);
  for(let i=-1;i<=1;i++)bar(dark,971,i*7,22,3,2,i?8.4:10.5);

  return items.map(({group,grip,drop,boltX,boltY,bore})=>{
    const box=new T.Box3().setFromObject(group,true),mid=box.getCenter(new T.Vector3());
    // Centreline follows the sculpture, even when one side has more relief.
    const local=(x,y)=>[(x-mid.x)/1000,(y-mid.y)/1000,-mid.z/1000];
    group.userData={muzzle:local(box.max.x,bore),grip:local(grip,bore-drop),
      support:local(grip+280,bore-drop+25),pivots:{bolt:local(boltX,boltY)}};
    for(const m of group.children)m.geometry.translate(-mid.x,-mid.y,-mid.z).scale(.001,.001,.001);
    return group;
  });
}
