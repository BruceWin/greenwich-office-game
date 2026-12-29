// Sixteen different 2 × 1.5 m slabs. Cut the veins once, not in the frame loop.
let hallStone;
function hallMarble(spanX,spanY){
  if(!hallStone)hallStone=canvas(1536,1536,(ctx,w,h)=>{
    // A separate seed keeps material choices from moving the desk chairs.
    const field=new Float32Array(65536);
    let seed=2026;
    for(let i=0;i<field.length;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      field[i]=seed/4294967296-.5;
    }
    function noise(x,y){
      const ix=Math.floor(x),iy=Math.floor(y),p=(ix+256*iy)&65535;
      let u=x-ix,v=y-iy;
      u*=u*(3-2*u);v*=v*(3-2*v);
      return (1-v)*((1-u)*field[p]+u*field[(p+1)&65535])+v*((1-u)*field[(p+256)&65535]+u*field[(p+257)&65535]);
    }
    const image=ctx.createImageData(w,h),pixels=image.data;
    const cream=light('yellow',.86).convertLinearToSRGB().multiplyScalar(235);
    const slate=colour('muted').convertLinearToSRGB().multiplyScalar(220);
    const size=w/4;
    for(let y=0,p=0;y<h;y++)for(let x=0;x<w;x++,p+=4){
      const i=x%size,j=y%size,k=Math.floor(x/size)+4*Math.floor(y/size);
      const u=i/size+13*k,v=j/size+7*k;
      const cloud=noise(u*2,v*2),silk=noise(u*6,v*6),grain=noise(u*53,v*53);
      // Mineral bands pinch, split and fade within a milky calcite ground.
      const bend=.36*cloud+.11*silk+.042*noise(u*17,v*17)+.016*grain+.007*noise(u*131,v*131);
      const t=j/size-(.52+field[k]*.53)*i/size+bend+field[k+20];
      const a=Math.abs(t-Math.round(t)),b=Math.abs(t+.12*silk-.04-Math.round(t-.04));
      const vein=(.48+.72*noise(v*4,u*4))*(.30/(1+270*a*a)+.50/(1+22000*a*a)+.31/(1+95000*b*b));
      const warmth=vein*(.34+noise(u*3,3+v*3));
      const value=field[k+60]*8+cloud*14+silk*8+grain*5+field[p/4&65535]*4;
      const joint=i===0||j===0?.68:i===1||j===1?1.06:1;
      pixels[p]=(cream.r+value+vein*(slate.r-cream.r)+warmth*42)*joint;
      pixels[p+1]=(cream.g+value+vein*(slate.g-cream.g)+warmth*16)*joint;
      pixels[p+2]=(cream.b+value+vein*(slate.b-cream.b)-warmth*30)*joint;
      pixels[p+3]=255;
    }
    ctx.putImageData(image,0,0);
  });
  const map=hallStone.clone();
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.repeat.set(spanX/8,spanY/6);
  return new THREE.MeshStandardMaterial({map,color:white.clone().multiplyScalar(.70),roughness:.21,envMapIntensity:.48});
}
