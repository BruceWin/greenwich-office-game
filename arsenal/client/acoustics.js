// Remote point sources only. Collapse the stereo take before equal-power
// panning so its original left/right balance cannot pull it off bearing.
function connectSpatial(source,volume,pan,cutoff){
  const filter=_audio.createBiquadFilter(),panner=_audio.createStereoPanner();
  filter.channelCountMode='explicit';filter.channelCount=1;
  filter.type='lowpass';filter.frequency.value=Math.min(cutoff,_audio.sampleRate*.46);
  filter.Q.value=-3;
  panner.pan.value=pan;
  source.connect(filter).connect(panner).connect(volume);
}

function onStairFlight(p){
  return p.x>=8.5&&p.x<=12.5&&p.z>=12.65&&p.z<stairStart;
}

function worldCue(key,gain,source,listener,options){
  if(!source)return cue(key,gain,0,options);
  const dx=source.x-listener.x,dz=source.z-listener.z;
  // Player snapshots use feet; shots and impacts carry absolute world points.
  const dy=source.y-listener.y-(source.level===undefined?Arms.EYE:0);
  const d=hypot(dx,dy,dz),step=key.startsWith('movement/');
  const floors=Math.abs((source.level??Math.floor(source.y/storey))-listener.level);
  if(step&&(d>14||floors>1))return false;
  // Crossing the half landing changes level without crossing a slab.
  const slabs=onStairFlight(source)||onStairFlight(listener)?Math.max(0,Math.abs(dy)/half-1):floors;
  const c=cos(listener.yaw),s=sin(listener.yaw),range=Math.max(d,1);
  const pan=.8*(dx*c-dz*s)/range;
  const behind=Math.max(0,(dx*s+dz*c)/range);
  const cutoff=18000/(1+.012*d*d+2.8*behind+12*slabs);
  const level=gain*(step?.62:.36)**slabs/(1+(step?.045:.021)*d*d);
  return cue(key,level,pan,{...options,cutoff});
}
