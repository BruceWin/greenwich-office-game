// The plinth and the player share the source. Only the player gets sliding edges.
const nestHipPlates=(()=>{
  const original=kestrel[27],pelvis=original.clone(),rest=original.attributes.position;
  const {position,color}=pelvis.attributes,local=new T.Matrix4(),knee=new T.Vector3();
  const lips=[[],[]],last=[0,0];
  // Cross-sections of the iliac guide in recon.py, with stride.py's lateral taper.
  const width=y=>.243-.056*Math.pow(Math.max(0,(y-1.11)/.13),1.4);
  const depth=y=>.1775-.0206*((y-1.09)/.15)**2;
  const pocket=1.204;
  for(let i=0;i<rest.count;i++){
    const x=rest.getX(i),y=rest.getY(i),z=rest.getZ(i);
    if(y>=pocket||Math.round(255*Math.sqrt(color.getX(i)))!==0x29)continue;
    lips[x>0?0:1].push({i,x,y,z,u:x/width(y),v:z/depth(y)});
  }
  const restAngle=feet.map(({knee,hip})=>Math.atan2(knee.z-hip.z,hip.y-knee.y));
  position.setUsage(T.DynamicDrawUsage);
  return function nestHipPlates(){
    if(isBryce)return;
    joints[27].geometry=pelvis;
    local.copy(joints[27].matrix).invert();
    for(let side=0;side<2;side++){
      const leg=feet[side];
      knee.copy(leg.knee).applyMatrix4(joints[leg.id-2].matrix).applyMatrix4(local).sub(leg.hip);
      const flex=(Math.atan2(knee.z,-knee.y)-restAngle[side])*180/Math.PI;
      const travel=clamp((flex-24)/55,0,1);
      if(travel===last[side])continue;
      last[side]=travel;
      // Let the lower rows take up the first part of the stroke. Don't
      // disturb the abdominal overlap on a shallow bend or a soft landing.
      const stroke=.174*travel,stop=Math.min(pocket,1.09+stroke);
      for(const {i,x,y,z,u,v} of lips[side]){
        if(!travel||y>=stop){position.setXYZ(i,x,y,z);continue}
        // The visible edge follows the guide. Fold the covered rows into
        // a shallow stack behind the fixed crest instead of lifting the crest.
        const lift=Math.min(stroke,(stop-y)*.955);
        const h=y+lift,inset=.03*smooth(lift/.021)*smooth((h-1.165)/.035);
        position.setXYZ(i,u*width(h)*(1-inset),h,v*depth(h)*(1-inset));
      }
      position.needsUpdate=true;
    }
  };
})();
