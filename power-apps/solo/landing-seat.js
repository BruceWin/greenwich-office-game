// Shared across all six benches. The active suite batches the pair together.
const fitLandingSeat=(()=>{
  const {sin,cos,PI}=Math;
  // Each section specifies height, inset and tone. The two narrow pinches
  // and the raised cord between them form the welt around the cushion.
  function loft(w,d,radius,sections){
    const xyz=[],uv=[],colour=[],indices=[],ring=20;
    for(const [y,inset,tone] of sections){
      const base=xyz.length/3;
      for(let i=0;i<ring;i++){
        const corner=Math.floor(i/5),a=(corner+(i%5)/4)*PI/2;
        const x=(corner===0||corner===3?1:-1)*(w/2-inset-radius)+radius*cos(a);
        const z=(corner<2?1:-1)*(d/2-inset-radius)+radius*sin(a);
        // The short returns receive less light, particularly between pads.
        const shade=tone*(1-.62*cos(a)**2*Math.max(0,1-inset/.115));
        xyz.push(x,y,z);colour.push(shade,shade,shade);
        // Unfold the boxing onto the same cloth as the crown.
        const drop=sections.at(-1)[0]-y;
        uv.push(.5+x*(1+2*drop/w)/w,.5+z*(1+2*drop/d)/d);
        if(base){
          const p=base+i,q=base+(i+1)%ring;
          indices.push(p-ring,p,q-ring,q-ring,p,q);
        }
      }
    }
    const top=xyz.length/3-ring;
    for(let i=1;i<ring-1;i++)indices.push(0,i,i+1,top,top+i+1,top+i);
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colour,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(indices);g.computeVertexNormals();return g;
  }
  const cushion=loft(1.126,.898,.078,[
    [.35,.042,.36],[.36,.014,.63],[.383,.004,.84],[.435,0,.96],
    [.488,.004,1],[.493,.009,.18],[.5,.001,1.65],[.507,.009,.23],
    [.522,.017,1],[.54,.039,1],[.554,.088,1],[.56,.165,1]
  ]);
  const deck=loft(3.55,.95,.068,[[.231,.014,.52],[.245,0,.85],[.332,0,1],[.35,.012,1.12]]);
  // Short alternating yarns. Neither finish consumes the room's random seed.
  const weave=canvas(128,128,(c,w,h)=>{
    c.fillStyle='#dadada';c.fillRect(0,0,w,h);
    for(let i=0;i<h;i+=2)for(let j=0;j<w;j+=2){
      const warp=(i+j)%4===0;
      c.fillStyle=sin(i*41+j*j*9)>0?'#fff':'#bdbdbd';
      c.fillRect(j,i,warp?1:2,warp?2:1);
    }
  });
  weave.wrapS=weave.wrapT=T.RepeatWrapping;weave.repeat.set(3,2.4);
  const grain=canvas(512,128,(c,w,h)=>{
    c.fillStyle='#e7e2dd';c.fillRect(0,0,w,h);
    c.strokeStyle='#422611';
    for(let y=-4;y<h+4;y++){
      c.globalAlpha=.17+.15*sin(y*y*13);c.beginPath();
      for(let x=0;x<=w;x+=8)c.lineTo(x,y+1.8*sin(x*.026+y*.13)+.6*sin(x*.057+y*2.3));
      c.stroke();
    }
  });
  grain.wrapS=grain.wrapT=T.RepeatWrapping;
  const cloth=new T.MeshStandardMaterial({vertexColors:true,map:weave,roughness:.93});
  const timber=new T.MeshStandardMaterial({vertexColors:true,map:grain,roughness:.42});
  return function fitLandingSeat(x,accent){
    const fabric=accent.clone().lerp(stone,.135),edge=bronze.clone().lerp(brass,.62);
    const recess=bronze.clone().multiplyScalar(.29);
    box(x,.113,15.8,2.86,.226,.65,recess);
    for(const side of [-1,1])box(x+side*1.407,.119,15.8,.058,.212,.674,edge,area,trim);
    box(x,.214,15.8,3.4,.034,.89,edge,area,trim);
    instance(area,deck,timber,x,0,15.8,1,1,1,walnut);
    for(let j=-1;j<=1;j++)instance(area,cushion,cloth,x+j*1.15,0,15.8,1,1,1,fabric);
  };
})();
