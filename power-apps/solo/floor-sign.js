// Roman capitals drawn on a 100-unit cap height. Curves overshoot the
// baseline and cap line; the second loop, where present, is a stone island.
const floorCaps={
  G:[[[83,73],[78,73],[75,94,55,94],[20,94,20,51],[20,6,54,6],[65,6,70,10],[70,37],[70,43,58,43],[58,48],[96,48],[96,43],[87,43,87,37],[87,8],[72,-2,52,-2],[1,-2,1,49],[1,102,53,102],[70,102,83,96]]],
  R:[[[0,0],[0,5],[11,5,11,12],[11,88],[11,95,0,95],[0,100],[41,100],[76,100,76,75],[76,55,54,49],[74,17],[81,6,90,5],[90,0],[78,0],[64,0,57,13],[37,45],[28,45],[28,12],[28,5,40,5],[40,0]],
     [[28,53],[38,53],[58,53,58,74],[58,92,38,92],[28,92]]],
  O:[[[49,-2],[20,-2,1,18,1,49],[1,81,22,102,50,102],[79,102,98,82,98,51],[98,19,77,-2,49,-2]],
     [[51,6],[69,6,79,22,79,48],[79,77,68,94,48,94],[30,94,20,78,20,52],[20,23,31,6,51,6]]],
  U:[[[0,100],[40,100],[40,95],[28,95,28,87],[28,36],[28,9,53,9],[78,9,78,36],[78,83],[78,95,65,95],[65,100],[101,100],[101,95],[89,95,89,83],[89,36],[89,-2,48,-2],[11,-2,11,35],[11,87],[11,95,0,95]]],
  N:[[[0,0],[0,5],[12,5,12,17],[12,86],[10,95,0,95],[0,100],[28,100],[82,28],[82,83],[82,95,69,95],[69,100],[105,100],[105,95],[93,95,93,83],[93,-1],[85,-1],[23,79],[23,17],[23,5,36,5],[36,0]]],
  D:[[[0,0],[0,5],[11,5,11,12],[11,88],[11,95,0,95],[0,100],[42,100],[77,100,96,83,96,52],[96,20,76,0,42,0]],
     [[28,9],[40,8],[66,8,77,23,77,50],[77,77,64,92,39,92],[28,92]]],
  F:[[[0,0],[0,5],[11,5,11,12],[11,88],[11,95,0,95],[0,100],[73,100],[75,77],[70,77],[67,92,53,92],[28,92],[28,55],[48,55],[57,55,58,67],[63,67],[63,34],[58,34],[57,46,48,46],[28,46],[28,13],[28,5,42,5],[42,0]]],
  L:[[[0,0],[0,5],[11,5,11,12],[11,88],[11,95,0,95],[0,100],[41,100],[41,95],[28,95,28,88],[28,16],[28,8,36,8],[52,8],[67,8,72,27],[77,27],[73,0]]],
  I:[[[0,0],[0,5],[12,5,12,12],[12,88],[12,95,0,95],[0,100],[41,100],[41,95],[29,95,29,88],[29,12],[29,5,41,5],[41,0]]],
  S:[[[66,75],[61,75],[58,94,39,94],[27,94,20,88,20,79],[20,57,71,61,71,28],[71,8,55,-2,34,-2],[16,-2,4,5],[2,27],[7,27],[12,6,34,6],[48,6,56,13,56,23],[56,46,6,42,6,74],[6,91,19,102,40,102],[55,102,65,97]]],
  T:[[[22,0],[22,5],[35,5,35,13],[35,92],[21,92],[8,92,5,75],[0,75],[2,100],[85,100],[87,75],[82,75],[79,92,66,92],[52,92],[52,13],[52,5,65,5],[65,0]]],
  E:[[[0,0],[0,5],[11,5,11,12],[11,88],[11,95,0,95],[0,100],[73,100],[75,78],[70,78],[66,92,54,92],[28,92],[28,56],[47,56],[56,56,57,67],[62,67],[62,35],[57,35],[56,47,47,47],[28,47],[28,16],[28,8,37,8],[54,8],[68,8,73,26],[78,26],[74,0]]],
  C:[[[83,73],[78,73],[75,94,53,94],[32,94,20,77,20,51],[20,23,33,6,54,6],[75,6,81,28],[86,28],[83,6],[70,-2,52,-2],[21,-2,1,18,1,49],[1,81,22,102,53,102],[71,102,83,96]]],
  H:[[[0,0],[0,5],[11,5,11,12],[11,88],[11,95,0,95],[0,100],[39,100],[39,95],[28,95,28,88],[28,57],[73,57],[73,88],[73,95,62,95],[62,100],[101,100],[101,95],[90,95,90,88],[90,12],[90,5,101,5],[101,0],[62,0],[62,5],[73,5,73,12],[73,48],[28,48],[28,12],[28,5,39,5],[39,0]]]
};

// One continuous cut of dark green marble. Warp two families of fissures
// at successively finer scales so that the pale seams split into threads.
let signStone,signGold;
function verdeMarble(ctx,w,h){
  let seed=163;
  const field=Float32Array.from({length:65536},()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296-.5);
  function noise(x,y){
    const a=Math.floor(x),b=Math.floor(y),p=(a+256*b)&65535;
    let u=x-a,v=y-b;u*=u*(3-2*u);v*=v*(3-2*v);
    return (1-v)*((1-u)*field[p]+u*field[(p+1)&65535])+v*((1-u)*field[(p+256)&65535]+u*field[(p+257)&65535]);
  }
  const image=ctx.createImageData(w,h),data=image.data;
  for(let j=0,p=0;j<h;j++)for(let i=0;i<w;i++,p+=4){
    const x=i/h,y=j/h,cloud=noise(x*3,y*2),silk=noise(x*11,y*9),grain=noise(x*59,y*64);
    const fold=.32*cloud+.098*silk+.035*noise(x*27,y*25)+.017*grain+.007*noise(x*136,y*136);
    const t=.83*x+.61*y+fold+.16*noise(x,y),a=t-Math.round(t),b=a+.056*silk-.028;
    const s=x*.43-y+fold*.55+.28*noise(y*4,x*4),c=s-Math.round(s);
    const quartz=(.62+noise(y*4,x*5))*(51/(1+330*a*a)+128/(1+28000*a*a)+96/(1+58000*b*b));
    const ochre=(.52+cloud)*105/(1+44000*c*c);
    const tone=cloud*28+silk*14+grain*9+field[p/4&65535]*7;
    data[p]=10+tone*.59+quartz+ochre;
    data[p+1]=43+tone*1.15+quartz*.95+ochre*.71;
    data[p+2]=39+tone+quartz*.89+ochre*.33;
    data[p+3]=255;
  }
  ctx.putImageData(image,0,0);
}

function floorSign(index){
  const label=['GROUND','FIRST','SECOND','THIRD'][index]+' FLOOR';
  const slab=new T.Group();slab.name=label;slab.position.set(0,3.45,12.19);
  signStone??=new T.MeshStandardMaterial({map:canvas(2048,352,verdeMarble),roughness:.29,envMapIntensity:.35});
  signGold??=new T.MeshStandardMaterial({color:0xffcf72,metalness:.63,roughness:.29,emissive:0x946421,envMapIntensity:1.7});
  const stone=[],gold=[];
  // All outer loops run anticlockwise looking at +Z. Counters run clockwise.
  function face(out,rim,holes,z,back=false){
    // Bridge holes vertically so that collinear serifs on the baseline
    // stay separate. Triangulate at the same precision as the GPU buffer.
    const turn=loop=>loop.map(p=>new T.Vector2(Math.fround(p.y),-Math.fround(p.x)));
    const triangles=T.ShapeUtils.triangulateShape(turn(rim),holes.map(turn)),points=rim.concat(...holes);
    for(const tri of triangles)for(const n of back?tri.reverse():tri)out.push(points[n].x,points[n].y,z);
  }
  function band(out,outer,z,inner,depth){
    for(let i=0,j=outer.length-1;i<outer.length;j=i++){
      const a=outer[j],b=outer[i],c=inner[i],d=inner[j];
      out.push(a.x,a.y,z,b.x,b.y,z,c.x,c.y,depth, a.x,a.y,z,c.x,c.y,depth,d.x,d.y,depth);
    }
  }
  function rim(inset){
    const x=2.19-inset,y=.36-inset,d=.083-.586*inset;
    return [[x-d,y],[-x+d,y],[-x,y-d],[-x,d-y],[d-x,-y],[x-d,-y],[x,d-y],[x,y-d]].map(([x,y])=>new T.Vector2(x,y));
  }
  // Eased arris and a narrow, recessed gold fillet inside the perimeter.
  face(stone,rim(0),[],-.09,true);
  band(stone,rim(0),-.09,rim(0),-.021);
  band(stone,rim(0),-.021,rim(.021),0);
  band(stone,rim(.021),0,rim(.054),0);
  band(stone,rim(.054),0,rim(.058),-.004);
  band(gold,rim(.058),-.004,rim(.066),-.004);
  band(stone,rim(.066),-.004,rim(.07),0);

  const letters=[],mouths=[];
  let width=0;
  for(const ch of label){
    if(ch===' '){width+=49;continue}
    const loops=floorCaps[ch].map(([start,...segments],i)=>{
      const path=new T.Path();path.moveTo(...start);
      for(const s of segments){
        if(s.length===2)path.lineTo(...s);
        else if(s.length===4)path.quadraticCurveTo(...s);
        else path.bezierCurveTo(...s);
      }
      const points=path.getPoints(8);
      if(points[0].equals(points.at(-1)))points.pop();
      if(T.ShapeUtils.isClockWise(points)!==!!i)points.reverse();
      return points;
    });
    letters.push({loops,x:width});
    width+=Math.max(...loops[0].map(p=>p.x))+14;
  }
  width-=14;
  const scale=Math.min(.00352,3.76/width);
  for(const {loops,x} of letters){
    for(const [i,cut] of loops.entries()){
      for(const p of cut)p.set((p.x+x-width/2)*scale,(p.y-50)*scale);
      // Preserve the outline on the bed of the cut. Offset its mouth
      // towards the marble, mitring at each corner as on the plinths.
      const mouth=cut.map((p,k)=>{
        const a=p.clone().sub(cut.at(k-1)).normalize(),b=cut[(k+1)%cut.length].clone().sub(p).normalize();
        return new T.Vector2(a.y+b.y,-a.x-b.x).multiplyScalar(.006/(1+a.dot(b))).add(p);
      });
      if(i)face(stone,mouth,[],0);else mouths.push(mouth);
      band(stone,mouth,0,mouth,-.005);
      band(gold,mouth,-.005,cut,-.014);
    }
    face(gold,loops[0],loops.slice(1),-.014);
  }
  face(stone,rim(.07),mouths,0);
  for(const [vertices,material] of [[stone,signStone],[gold,signGold]]){
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    if(vertices===stone){
      const uv=[];
      for(let n=0;n<vertices.length;n+=3){
        const u=vertices[n]/4.4,v=vertices[n+1]/.76;
        uv.push(.5+(index&1?-u:u),.5+(index&2?-v:v));
      }
      geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    }
    geometry.computeVertexNormals();
    put(slab,geometry,material,0,0,0);
  }
  return slab;
}
