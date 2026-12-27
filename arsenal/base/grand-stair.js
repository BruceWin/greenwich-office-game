function fitGrandStair(){
  const champagne=brass.clone().lerp(stone,.52),shadow=bronze.clone().multiplyScalar(.42);
  const rise=half/12,going=(stairStart-landing)/12;
  const marble=hallMarble(8,6),metal=trim.clone(),timber=new T.MeshStandardMaterial({roughness:.36});
  marble.roughness=.34;
  const glass=glazing.clone();glass.opacity=.13;glass.forceSinglePass=true;

  // One indexed surface per finish, shared by the three independently culled runs.
  const surfaces=new Map();
  function face(mat,points,tint,uv=[]){
    if(!surfaces.has(mat))surfaces.set(mat,{xyz:[],rgb:[],uv:[],index:[]});
    const data=surfaces.get(mat),base=data.xyz.length/3;
    for(const point of points){data.xyz.push(...point);data.rgb.push(tint.r,tint.g,tint.b)}
    data.uv.push(...uv);
    for(let i=2;i<points.length;i++)data.index.push(base,base+i-1,base+i);
  }
  function span(a,b,z,y,end,top){return [[a,y,z],[b,y,z],[b,top,end],[a,top,end]]}

  // Cut each tread and its folded riser from a strip inside the hall atlas's grout.
  // Start at the low end of each run so both sets of nosings face downhill.
  for(const s of [-1,1]){
    const x=spine+s*1.25,start=s<0?stairStart:landing,base=s<0?0:half;
    const left=x-1.133,right=x+1.133; // inside faces of the 94 mm stringers
    for(let i=0;i<12;i++){
      const z=start+s*i*going,y=base+(i+1)*rise;
      const tile=Math.floor(i/3)+(s<0?0:8),u=(tile%4)*.25+.004,v=Math.floor(tile/4)*.25+.004+(i%3)*.08;
      function strip(mat,tint,d,h,end,top){
        const a=z+s*d,b=z+s*end,p=v+(d+h+rise)*.14,q=v+(end+top+rise)*.14;
        face(mat,span(left,right,a,y+h,b,y+top),tint,
          mat===marble?[u,p,u+.242,p,u+.242,q,u,q]:[]);
      }
      strip(marble,stone,0,-rise,0,-.052);
      strip(metal,shadow,0,-.052,0,-.04);
      strip(marble,white,0,-.04,0,-.006);
      strip(marble,white,0,-.006,.006,0);
      strip(marble,white,.006,0,.032,0);
      // Read as one dark bronze inlay even when the edge is only a pixel deep.
      strip(metal,bronze,.032,0,.065,0);
      strip(marble,white,.065,0,going,0);
    }
    // A satin soffit sits up inside the two bronze stringers. Keep its
    // narrow champagne reveals flush, even looking up from the floor below.
    for(const [a,b,tint] of [[-1.14,-1.05,bronze],[-1.05,-1.025,champagne],[-1.025,1.025,stone],
                             [1.025,1.05,champagne],[1.05,1.14,bronze]]){
      face(metal,span(x+a,x+b,start,base-.16,start+s*12*going,base+half-.16),tint);
    }
    const y=s<0?0:storey;
    face(metal,span(left,right,stairStart,y-.16,stairStart,y),bronze);
  }

  // Bookmatch the same slab as the cabin across the centre of the half landing.
  for(const s of [-1,1]){
    const edge=spine+2.5*s;
    face(marble,span(spine,edge,12,half,landing,half),white,[.504,.746,.746,.746,.746,.504,.504,.504]);
    face(metal,[[edge,half,12],[edge,half,landing],[edge,half-.16,landing],[edge,half-.16,12]],bronze);
    face(metal,span(edge,edge-.023*s,landing,half-.16,landing,half),bronze);
  }
  const west=spine-2.5,east=spine+2.5;
  face(metal,span(spine-.023,spine+.023,landing,half-.16,landing,half),bronze);
  face(metal,span(west,east,12,half-.16,landing,half-.16),stone);
  face(metal,span(west,east,12,half-.16,12,half-.028),bronze);
  face(metal,span(west,east,12,half-.028,12,half),champagne);

  // Keep the lining proud of the cut ceiling panels to avoid coplanar
  // faces at the turn. The east window bay needs a soffit as well.
  const front=12.005,back=stairStart-.005;
  for(const [bottom,top,tint] of [[4,4.078,bronze],[4.078,4.102,champagne],[4.102,storey,stone]]){
    for(const z of [front,back])face(metal,span(west,east,z,bottom,z,top),tint);
    for(const x of [west+.005,east-.005])face(metal,[[x,bottom,front],[x,top,front],
      [x,top,back],[x,bottom,back]],tint);
  }
  face(metal,span(east-.005,14,12,4,stairStart,4),stone);

  // Sweep the shoe, laminated glass, cap channel and eased walnut grip on
  // exactly the same stations. The inner return stays inside the blocked spine.
  for(const inner of [false,true]){
    const radius=inner?.07:.23,offset=inner?0:2.43-radius,back=inner?landing:12.11+radius;
    const path=[];
    function station(x,y,z,a){path.push((w,h)=>[x+w*cos(a),y+h,z+w*sin(a)])}
    station(spine-offset-radius,0,stairStart,PI);
    if(!inner)station(spine-2.43,half,landing,PI);
    for(let j=0;j<=8;j++){
      const a=PI+j*PI/8;
      station(spine+(j<=4?-offset:offset)+radius*cos(a),half,back+radius*sin(a),a);
      if(!inner&&j===4)station(spine+offset,half,12.11,a);
    }
    if(!inner)station(spine+2.43,half,landing,2*PI);
    station(spine+offset+radius,storey,stairStart,2*PI);
    function sweep(mat,tint,profile){
      for(let i=1;i<path.length;i++){
        const a=path[i-1],b=path[i];
        // A cast champagne elbow joins the two sloping walnut grips at the turn.
        const elbow=inner&&mat===timber&&i>1&&i<path.length-1;
        for(let j=0;j<profile.length;j++){
          const p=profile[j],q=profile[(j+1)%profile.length];
          face(elbow?metal:mat,[a(...p),b(...p),b(...q),a(...q)],elbow?champagne:tint);
        }
      }
      for(const end of [path[0],path.at(-1)])face(mat,profile.map(p=>end(...p)),champagne);
    }
    sweep(metal,bronze,[[-.047,-.18],[.047,-.18],[.047,.19],[-.047,.19]]);
    sweep(metal,champagne,[[-.05,.19],[.05,.19],[.05,.214],[-.05,.214]]);
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i];
      face(glass,[a(0,.214),b(0,.214),b(0,1.04),a(0,1.04)],white);
    }
    // Exposed glass edges at the open ends and two butt joints per flight.
    for(const s of [-1,1])for(const k of [0,4,8]){
      const x=spine+s*(offset+radius),z=stairStart-k*going,y=half+s*(12-k)*rise;
      face(glass,span(x-.011,x+.011,z,y+.214,z,y+1.04),glass.color);
    }
    sweep(metal,champagne,[[-.024,1.04],[.024,1.04],[.024,1.064],[-.024,1.064]]);
    sweep(timber,walnut,[[-.028,1.064],[.028,1.064],[.038,1.074],[.038,1.104],
      [.026,1.118],[0,1.122],[-.026,1.118],[-.038,1.104],[-.038,1.074]]);
  }
  const run=new T.Group();
  for(const [mat,{xyz,rgb,uv,index}] of surfaces){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    if(uv.length)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(index);g.computeVertexNormals();
    mat.vertexColors=true;mat.side=T.DoubleSide;
    const mesh=new T.Mesh(g,mat);mesh.castShadow=mesh.receiveShadow=mat!==glass;run.add(mesh);
  }
  for(let i=0;i<directory.length-1;i++){
    const copy=run.clone();copy.position.y=i*storey;stairs.add(copy);
  }

  // Only the ground slab and roof span the entire well.
  const depth=stairStart-12,centre=12+depth/2;
  box(spine,-.2,centre,5,.4,depth,stone,stairs,trim);
  box(spine+.5,(directory.length-1)*storey+4.2,centre,6,.4,depth,stone,stairs,trim);
}
