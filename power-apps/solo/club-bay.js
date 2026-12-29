// Four settings share the same upholstery, quarter-cut veneer and rug batches.
const fitClubBay=(()=>{
  const {PI,sin,cos}=Math;
  const grain=canvas(384,96,(c,w,h)=>{
    c.fillStyle='#faf4e9';c.fillRect(0,0,w,h);
    c.strokeStyle='#441a0c';
    for(let j=-5;j<h+5;j++){
      c.globalAlpha=.15+.14*sin(j*j*7);c.beginPath();
      for(let i=0;i<=w;i+=6)c.lineTo(i,j+2*sin(i*.022+j*.14)+sin(i*.05+j*.11));
      c.stroke();
    }
  });
  const timber=new T.MeshStandardMaterial({map:grain,roughness:.38});
  const border=canvas(384,512,(c,w,h)=>{
    c.fillStyle='#d6cebd';c.fillRect(0,0,w,h);
    for(const [inset,width,tone] of [[9,18,'#64584a'],[3,2,'#f3deb7'],[20,3,'#8c7969'],[27,1,'#766450']]){
      c.strokeStyle=tone;c.lineWidth=width;c.strokeRect(inset,inset,w-2*inset,h-2*inset);
    }
    c.translate(w/2,h/2);
    for(let i=0;i<4;i++){
      const edge=(i%2?h:w)/2-10,across=(i%2?w:h)/2-10;
      c.fillStyle='#eed6a5';
      for(let u=-edge+6;u<edge;u+=16){
        c.save();c.translate(u,across);c.rotate(PI/4);c.fillRect(-3,-3,6,6);c.restore();
      }
      c.rotate(PI/2);
    }
    // Contact under the floating plinths and the pedestal, even without shadows.
    c.shadowColor='#261b14';c.shadowBlur=16;c.fillStyle='#544a43';
    for(const s of [-1,1])c.fillRect(-146,s*166-45,292,90);
    c.beginPath();c.arc(0,0,38,0,PI*2);c.fill();
  });
  const wool=new T.MeshStandardMaterial({map:border,roughness:1});

  // A rolled shoulder and a stitched crown. Rotate the same pad upright for
  // backrests; the local thickness axis then points into the booth.
  const pad=new T.BufferGeometry(),pos=[],tones=[],ids=[],uv=[];
  for(const [y,r,t] of [[-.5,.43,.22],[-.29,.5,.38],[.26,.494,.55],[.5,.41,1]]){
    const start=pos.length/3;
    for(let i=0;i<12;i++){
      const a=i%3*PI/4+Math.floor(i/3)*PI/2;
      const x=(i<3||i>=9?r-.11:.11-r)+.11*cos(a),z=(i<6?r-.11:.11-r)+.11*sin(a);
      pos.push(x,y,z);tones.push(t,t,t);uv.push(.5+x,.5+z);
      const p=start+i,q=start+(i+1)%12;
      if(start)ids.push(p-12,p,q-12,q-12,p,q);
    }
  }
  // A gently stuffed centre keeps the long edges out of the highlight.
  pos.push(0,.58,0);tones.push(1.18,1.18,1.18);uv.push(.5,.5);
  for(let i=0;i<12;i++)ids.push(48,36+(i+1)%12,36+i);
  pad.setIndex(ids);
  for(const [name,values,size] of [['position',pos,3],['color',tones,3],['uv',uv,2]])pad.setAttribute(name,new T.Float32BufferAttribute(values,size));
  pad.computeVertexNormals();
  const hide=canvas(192,192,(c,w,h)=>{
    c.fillStyle='#f4f2ee';c.fillRect(0,0,w,h);
    for(const [i,tone,width] of [[17,'#302419',4],[15,'#fff',2],[21,'#8b7261',1]]){
      c.strokeStyle=tone;c.lineWidth=width;c.beginPath();c.roundRect(i,i,w-2*i,h-2*i,17);c.stroke();
    }
  });
  const leather=new T.MeshStandardMaterial({map:hide,vertexColors:true,roughness:.51});
  // Millimetres. A bead above each foot and a cove under the neck catch the window light.
  const polish=new T.MeshStandardMaterial({map:grain,roughness:.23,envMapIntensity:.76});
  const turn=profile=>new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r/1000,h/1000)),12);
  const pawn=turn([[27,0],[28,5],[26,9],[19,12],[22,15],[15,18],[10,33],[19,37],[18,41],[10,44],[16,50],[18,59],[13,71],[0,76]]);
  const bishop=turn([[34,0],[35,6],[32,11],[23,16],[27,20],[18,25],[11,53],[10,66],[25,71],[24,76],[11,81],[21,95],[19,105],[6,120],[5,126],[0,129]]);
  const king=turn([[39,0],[40,7],[37,12],[28,17],[32,22],[23,28],[15,61],[14,80],[30,86],[28,92],[16,97],[24,117],[29,121],[27,129],[0,132]]);
  const ivory=new T.Color(0xfff9e7),rosewood=new T.Color(0x3b1d12);
  const green=new T.Color(0x245146),saddle=new T.Color(0xac5635),port=new T.Color(0x6e3530),ebony=new T.Color(0x271c18);
  return function fitClubBay(x,z,library,side){
    const skin=library?green:saddle;
    box(x,.006,z,3.38,.012,4.4,library?new T.Color(0xb08366):new T.Color(0x68817a),area,wool);
    for(const s of [-1,1]){
      const seat=z+1.43*s,back=z+1.78*s;
      box(x,.11,seat,2.54,.195,.72,ebony);
      box(x,.212,seat,2.71,.024,.85,brass,area,trim);
      box(x,.286,seat,2.78,.124,.91,walnut,area,timber);
      box(x,.66,back-.08*s,2.74,.645,.05,ebony);
      box(x,.977,back,2.78,.086,.21,walnut,area,timber);
      box(x,.93,back,2.76,.014,.2,brass,area,trim);
      for(const end of [-1,1]){
        box(x+end*1.34,.635,back,.1,.59,.2,walnut,area,timber);
        box(x+end*1.34,.419,seat,.1,.142,.91,walnut,area,timber);
        box(x+end*1.34,.44,seat-.449*s,.061,.018,.018,brass,area,trim);
      }
      const count=library?3:2,channels=library?8:2;
      for(let i=0;i<count;i++)instance(area,pad,leather,x+((i+.5)/count-.5)*2.58,.418,z+s*1.335,2.56/count,.141,.72,skin);
      for(let i=0;i<channels;i++)instance(area,pad,leather,x+((i+.5)/channels-.5)*2.58,.697,z+s*1.631,.536,.164,2.55/channels,skin,PI/2,s*(.105-PI/2));

      // The approach from the lobby sees the cabinet backs first.
      const face=back+.067*s;
      box(x,.47,face,2.59,.235,.06,walnut,area,timber);
      box(x,.605,back,2.6,.04,.2,walnut,area,timber);
      for(const end of [-1,1]){
        const mid=x+end*.86;
        box(mid,.779,face,.826,.297,.05,walnut,area,timber);
        box(mid,.774,face+.029*s,.736,.209,.012,ebony);
        box(mid,.774,face+.035*s,.692,.17,.004,bronze,area,timber);
        box(mid,.79,face+.042*s,.19,.024,.021,brass,area,trim);
      }
      box(x,.775,face,.85,.29,.05,walnut,area,timber);
      box(x,.79,face+.031*s,.19,.018,.021,brass,area,trim);
    }

    tube(x,.042,z,.71,.06,bronze);tube(x,.08,z,.64,.022,brass);
    tube(x,.27,z,.32,.36,walnut);tube(x,.45,z,.47,.04,bronze);
    if(library){
      tube(x,.503,z,1.08,.07,walnut);
      tube(x,.542,z,1.04,.012,brass);tube(x,.556,z,1,.018,green);
      // A splayed folio, ribbon and two cloth-bound volumes.
      for(const s of [-1,1]){
        box(x+.122*s,.572,z+.09,.244,.014,.34,port);
        instance(area,cube,solid,x+.117*s,.599,z+.09,.23,.036,.324,stone,0,s*.094);
      }
      box(x,.61,z+.202,.012,.006,.218,port);
      box(x+.09*side,.586,z-.235,.32,.042,.205,bronze);
      instance(area,cube,solid,x+.083*side,.625,z-.235,.27,.038,.185,port,.14*side);
    }else{
      // A shadow rebate, a fine brass line and a boxwood string around the playing field.
      box(x,.499,z,1.052,.07,1.052,ebony,area,timber);
      box(x,.54,z,1.08,.016,1.08,walnut,area,timber);
      box(x,.548,z,1.046,.006,1.046,brass,area,trim);
      box(x,.552,z,1.038,.006,1.038,walnut,area,timber);
      box(x,.556,z,.888,.006,.888,ebony);
      box(x,.559,z,.868,.004,.868,stone,area,timber);
      box(x,.561,z,.858,.003,.858,ebony);
      box(x,.562,z,.84,.004,.84,stone,area,timber);
      for(let i=0;i<8;i++)for(let j=1-i%2;j<8;j+=2)box(x+(i-3.5)*.105,.564,z+(j-3.5)*.105,.105,.002,.105,walnut,area,timber);
      // Spassky–Fischer, Reykjavík 1972, game 1. From the aisle outwards:
      // 29.b5, then 29...Bxh2 30.g3. White faces north on both boards.
      const trapped=side>0;
      for(const [piece,finish,squares] of [
        [king,ivory,'d3'],[bishop,ivory,'c1'],[pawn,ivory,trapped?'a3 b5 e3 f2 g3':'a3 b5 e3 f2 g2 h2'],
        [king,rosewood,'f8'],[bishop,rosewood,trapped?'h2':'d6'],[pawn,rosewood,'a7 b7 e6 f6 g7 h7']
      ])for(const square of squares.split(' ')){
        const px=x+('abcdefgh'.indexOf(square[0])-3.5)*.105,pz=z+(4.5-Number(square[1]))*.105;
        instance(area,piece,polish,px,.565,pz,1,1,1,finish);
        if(piece===king){
          box(px,.714,pz,.012,.044,.012,finish);
          box(px,.721,pz,.038,.012,.012,finish);
        }
      }
    }
  };
})();
