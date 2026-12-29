function studioModel(cx,z,side){
  // Face the two waterfronts into the central aisle. Heights start at the waterline.
  const front=z<0?1:-1,glass=new T.Color(0x345662),water=new T.Color(0x508990),leaf=new T.Color(0x688064);
  function part(x,y,v,w,h,d,c,roll=0,yaw=0){
    instance(area,cube,solid,cx+front*x,1.105+y+h/2,z+front*v,w,h,d,c,yaw+(front<0?PI:0),roll);
  }
  function disc(x,y,v,d,h,c){tube(cx+front*x,1.105+y+h/2,z+front*v,d,h,c)}
  function tree(x,v){
    part(x,.055,v,.019,.104,.019,bronze);
    disc(x,.134,v,.115,.092,leaf);
  }
  box(cx,1.043,z,2.29,.036,1.19,bronze);
  box(cx,1.078,z,2.35,.034,1.25,stone);
  part(0,-.01,0,2.13,.01,.96,water);
  // Seven etched reflections take the old fourteen seed samples per bench.
  const bridge=z>0&&side>0,brick=directory[1].accent;
  for(let i=-3;i<=3;i++){
    const x=i*(bridge ? .17 : .28),v=.315+.13*random(),length=.055+.1*random();
    part(x,0,bridge?v-.05:v,length,.002,.012,stone,0,bridge?PI/2:0);
  }
  if(bridge){
    // Tied twin ribs with brass hangers, bearing on stepped abutments.
    for(const s of [-1,1]){
      part(s*.887,0,0,.354,.056,.96,stone);
      part(s*.825,.056,0,.23,.079,.43,bronze);
      tree(s*.9,s*.33);
      for(let i=-4;i<4;i++){
        const a=.405*(1-i*i/16),b=.405*(1-(i+1)**2/16);
        part((i+.5)*.19,.15+(a+b)/2,s*.156,hypot(.19,b-a)+.012,.035,.042,brick,atan2(b-a,.19));
        if(i!==-4)part(i*.19,.166,s*.156,.015,a,.016,brass);
      }
    }
    part(0,.135,0,1.96,.033,.37,brass);
    part(0,.168,0,1.95,.008,.25,walnut);
    for(const x of [-.38,0,.38])part(x,.166+.405*(1-(x/.76)**2),0,.025,.012,.29,brick);
    return;
  }

  part(0,0,-.103,2.13,.056,.754,stone);
  part(0,.024,.279,2.13,.032,.012,brass);
  part(.59,.024,.362,.28,.025,.154,walnut);
  if(z>0){
    // East section at 1:34. Keep the HQ coordinates in metres: the glazed
    // hall is on the left and the studio projects from the cut on level 1.
    function section(x,y,z,w,h,d,c,roll=0){
      part((9-z)/34,.056+y/34,(x-4)/34,d/34,h/34,w/34,c,roll);
    }
    const roof=directory.length*storey,run=stairStart-landing;
    section(-11.4,0,9,.4,roof,41.6,glass);
    // Unfold the lobby elevation onto the cut. In a straight section the
    // lift, doors and both ground-floor exhibits hide behind the stair.
    section(-2,0,29.45,19.6,roof,.4,water);
    section(6,0,28,3.4,roof,4,stone);
    section(7.6,0,22.6,.24,roof,6.8,water);
    section(7.8,0,22.6,.2,roof,2.92,glass);
    const limestone=new T.Color(0x938b7c);
    for(const s of [-1,1]){
      section(7.85,0,22.6+s*1.58,.28,roof,.24,bronze);
      const p=22.6+s*2.35,suit=s>0?graphite:ink;
      section(11.5,.48,p,1.25,.82,1.6,limestone);
      section(11.5,1.3,p,1.29,.14,1.65,brass);
      for(const foot of [-1,1])section(11.5,1.44,p+foot*.24,.4,.92,.27,suit);
      section(11.5,2.36,p,.53,.84,1.04,suit);
      section(11.5,3.2,p,.46,.44,.47,suit);
    }
    for(let i=0;i<6;i++)section(-11.75,0,14+i*3,.35,roof,.3,brass);
    section(7.8,0,15.6,.2,roof,7.2,glass);
    section(8,0,12,.54,roof,.54,brass);
    for(const [i,floor] of directory.entries()){
      const y=i*storey,c=i===1?brick:plaster;
      section(-2,y,9.15,20,.48,41.7,c);
      section(10.5,y,i?19.7:24.6,5,.48,i?1:10.8,c);
      section(.5,y,-11.85,25,.48,.3,c);
      // Meeting seam in the lift doors; bronze lintel and frost on the glass.
      section(7.78,y+.48,28,.2,3.16,2.54,bronze);
      for(const s of [-1,1])section(7.97,y+.48,28+s*.62,.2,3,1,brass);
      section(7.96,y+3.48,22.6,.3,.86,4.16,bronze);
      section(7.86,y+1.97,22.6,.22,.15,6.7,stone);
      section(7.96,y+.48,22.6,.16,3,.14,brass);
      for(const bay of [-3.43,3.43]){
        section(5.58,y+.48,bay,.52,storey-.48,.52,stone);
        if(i===1){
          section(9,y,bay,2,.48,4.4,brick);
          for(const x of [3.6,7.56]){
            section(x,y+.48,bay,2.9,1,1.56,walnut);
            section(x,y+1.48,bay,2.35,.4,1.25,plaster);
          }
        }else section(5.58,y+.48,bay,5,1.36,.65,floor.accent);
      }
      if(i===directory.length-1)continue;
      section(spine,y+half,13.35,5,.4,2.7,stone);
      // Pair adjacent treads at model scale so each nosing survives the camera.
      for(const s of [-1,1]){
        const x=spine+s*.46,base=y+(s<0?0:half);
        section(x,base+half/2,landing+run/2,.88,.34,hypot(run,half),brass,-s*atan2(half,run));
        for(let j=0;j<6;j++)section(x,base+(j+1)*half/6,(s<0?stairStart:landing)+s*(j+.5)*run/6,
          .82,.45,run/6,plaster);
      }
    }
    // A partial roof keeps the upper rooms open to a high camera.
    section(-3,roof,9,18,.42,42,stone);
    section(7.25,roof,21,2.5,.42,18,stone);
    section(9.5,roof,-11,7,.42,2,stone);
    section(.5,0,-11.5,24.6,roof,.4,glass);
    for(let x=-10;x<=10;x+=4)section(x,0,-11.87,.35,roof,.46,brass);
    for(const v of [-.32,-.1,.12])tree(.92,v);

    // A silent cutaway car in front of the landing doors. Keep the moving
    // detail out of the cached reflection and off the table outside inspection.
    const cab=new T.InstancedMesh(cube,solid,6),m=new T.Matrix4();
    cab.visible=false;cab.layers.set(1);cab.scale.setScalar(1/34);
    cab.position.set(cx+19/34,0,z-4.1/34);area.add(cab);
    function panel(i,x,y,v,w,h,d,c){
      cab.setMatrixAt(i,m.makeScale(w,h,d).setPosition(x,y,-v));
      cab.setColorAt(i,c);
    }
    panel(0,0,1.78,.76,3.68,3.56,1.5,brick);
    panel(1,0,1.56,1.54,2.8,2.88,.1,plaster);
    panel(2,0,.89,1.65,.78,1.52,.12,ink);
    panel(3,0,2.04,1.65,.57,.57,.12,ink);
    cab.setColorAt(4,glass);cab.setColorAt(5,glass);
    let last;
    return t=>{
      cab.visible=t>=0;
      if(!cab.visible)return;
      // Brake at the top, part the leaves, then return on the same curve.
      const phase=4-Math.abs(4-t%8),rise=smooth((phase-.4)/2.4),open=smooth((phase-2.9)/.45);
      cab.position.y=1.161+(.5+rise*(roof-storey))/34;
      if(last===open)return;
      last=open;
      const offset=.72+open*.6;
      m.makeScale(1.32-open*.36,2.88,.14);
      cab.setMatrixAt(4,m.setPosition(-offset,1.56,-1.8));
      cab.setMatrixAt(5,m.setPosition(offset,1.56,-1.8));
      cab.instanceMatrix.needsUpdate=true;
    };
  }else if(side<0){
    // A ribbed rotunda with a recessed roof lantern and low entrance gallery.
    part(.44,.056,-.116,.83,.156,.36,glass);
    part(.44,.212,-.116,.92,.032,.465,plaster);
    for(let i=0;i<4;i++)part(.29+i*.16,.056,.101,.022,.156,.022,brass);
    disc(-.335,.056,-.103,.62,.38,glass);
    for(let i=0;i<20;i++){
      const a=i*PI/10;
      part(-.335+.327*sin(a),.056,-.103+.327*cos(a),.028,.38,.046,brass,0,a);
    }
    disc(-.335,.436,-.103,.742,.035,plaster);
    disc(-.335,.471,-.103,.433,.058,brass);
    disc(-.335,.529,-.103,.371,.005,glass);
    for(const v of [-.24,.056])tree(-.9,v);
  }else{
    // Retained brick chimney and four folded northlights over the wharf hall.
    part(-.134,.056,-.1,1.44,.228,.5,glass);
    part(-.134,.284,-.1,1.52,.034,.57,brick);
    for(let i=0;i<=8;i++)part(-.854+.18*i,.056,-.1,.042,.228,.558,brick);
    for(let i=0;i<4;i++){
      const x=-.854+.36*i;
      part(x+.134,.378,-.1,.319,.024,.57,plaster,.493);
      part(x+.314,.378,-.1,.173,.024,.543,glass,-1.006);
    }
    disc(.756,.056,-.208,.139,.48,brick);
    disc(.756,.536,-.208,.168,.035,brass);
    disc(.756,.571,-.208,.113,.004,bronze);
    tree(.903,.109);tree(.719,.109);
  }
}
