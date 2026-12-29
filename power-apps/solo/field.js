// Each Field wearer owns fitted cloth; the bind mesh stays immutable.
function createFieldFit(parts){
  // First vertex and count in each bound group of field.gz, before packing.
  const ranges={
    0:{cloth:[0,2476]},2:{cloth:[0,346]},7:{cloth:[0,400]},27:{cloth:[0,128]},
    4:{cloth:[0,169],dart:[169,148]},9:{cloth:[0,166],dart:[166,112]},
    5:{cap:[0,321],cloth:[321,201],dart:[522,180],pad:[702,208]},
    10:{cap:[0,319],cloth:[319,203],dart:[522,213],pad:[735,202]}
  };
  const batches=[],caps=[new T.Matrix4(),new T.Matrix4()];
  const p=new T.Vector3(),q=p.clone(),u=new T.Quaternion(),v=u.clone();
  const folds=[new T.Plane(),new T.Plane()];
  for(const [key,tags] of Object.entries(ranges)){
    const id=+key,src=field[id],g=src.clone(),points=[],inv=new T.Matrix4();
    const pos=src.attributes.position,nor=src.attributes.normal;
    for(const [tag,[start,count]] of Object.entries(tags))for(let j=start;j<start+count;j++){
      p.fromBufferAttribute(pos,j);
      const {x,y,z}=p,side=+(x<0),{id:f,knee}=feet[side],d=y-knee.y;
      let a,b,t,sleeve=0;
      if(tag==='cap'||tag==='pad'){
        a=b=60+side;t=0;
      }else if(y<.419){
        // Pin the hem inside the boot, then relax into the shin above it.
        a=f;b=f-1;t=smooth((y-.25)/.161);
      }else if(y<.79){
        // Keep the front under the rigid pad. The back closes more tightly.
        const front=smooth((z-knee.z-.01)/.041)*(1-smooth((Math.abs(d)-.074)/.095));
        a=f-1;b=f-2;t=smooth(.5+d/.274);
        if(front>0){
          a=t<.5?a:b;b=60+side;t=1-(1-front)*Math.abs(2*t-1);
        }
      }else if(y<1.025){
        a=27;b=f-2;t=(1-smooth((y-.875)/.15))*smooth(Math.abs(x)/.072);
      }else if(y<1.24){
        a=27;b=0;t=smooth((y-1.025)/.125);
      }else{
        a=0;b=f-4;t=smooth((Math.abs(x)-.175)/.117);
        // Carry the crown of the right sleeve into the press. Taper back
        // to the jacket and the plate before either attachment moves.
        if(b===7)sleeve=.15*smooth((y-1.78)/.055)*smooth((-x-.175)/.032)*smooth((x+.268)/.062);
      }
      const fold=tag==='cloth'&&Math.abs(d)<.31?folds[side]:null;
      if(!fold&&((a===id&&t===0)||(b===id&&t===1)))continue;
      points.push({j,a,b,t,fold,d,sleeve});
    }
    g.attributes.position.setUsage(T.DynamicDrawUsage);
    g.attributes.normal.setUsage(T.DynamicDrawUsage);
    batches.push({id,g,points,inv,pos,nor});
  }
  const mat=i=>i>=60?caps[i-60]:parts[i].matrix;
  return {update(reach=0){
    for(const [side,{id,knee}] of feet.entries()){
      const a=mat(id-2),b=mat(id-1),m=caps[side];
      a.decompose(p,u,q);b.decompose(p,v,q);
      m.makeRotationFromQuaternion(u.normalize().slerp(v.normalize(),.5));
      p.copy(knee).applyMatrix4(a).lerp(q.copy(knee).applyMatrix4(b),.5);
      folds[side].setFromNormalAndCoplanarPoint(q.setFromMatrixColumn(m,1),p);
      m.setPosition(p.sub(q.copy(knee).applyMatrix4(m)));
    }
    for(const {id,g,points,inv,pos,nor} of batches){
      const {position,normal}=g.attributes;
      parts[id].geometry=g;
      inv.copy(mat(id)).invert();
      for(const {j,a,b,t:rest,fold,d,sleeve} of points){
        const t=rest+reach*sleeve;
        p.fromBufferAttribute(pos,j);q.copy(p);
        p.applyMatrix4(mat(a)).lerp(q.applyMatrix4(mat(b)),t);
        // Squeeze the inside fold against the knee bisector before the
        // calf passes through the thigh. Identical rule on both cut edges.
        if(fold){
          const shift=.09*d-fold.distanceToPoint(p);
          if(shift*d>0)p.addScaledVector(fold.normal,shift);
        }
        p.applyMatrix4(inv);
        position.setXYZ(j,p.x,p.y,p.z);
        p.fromBufferAttribute(nor,j);q.copy(p);
        p.transformDirection(mat(a)).lerp(q.transformDirection(mat(b)),t).transformDirection(inv);
        normal.setXYZ(j,p.x,p.y,p.z);
      }
      position.needsUpdate=normal.needsUpdate=true;
    }
  },dispose(){for(const {g} of batches)g.dispose()}};
}
const fitField=(()=>{
  const cloth=createFieldFit(joints);
  // Include boots: the trouser hems follow them even though they have no cloth.
  const pose=[0,2,4,5,6,7,9,10,11,27].map(id=>({id,matrix:new T.Matrix4(),geometry:null}));
  let lastReach=-1;
  return ()=>{
    if(geometry!==field)return;
    const reach=pressing?.weight||0;
    // Wardrobe application restores bind meshes, so geometry must match too.
    if(reach===lastReach&&pose.every(({id,matrix,geometry})=>joints[id].geometry===geometry&&matrix.equals(joints[id].matrix)))return;
    cloth.update(reach);lastReach=reach;
    for(const state of pose){
      state.matrix.copy(joints[state.id].matrix);state.geometry=joints[state.id].geometry;
    }
  };
})();
