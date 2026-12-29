// Lossy encoding can disturb the wrap in an otherwise seamless room tone.
// Crossfade the decoded edges once, then loop from just after the overlap.
function joinBed(buffer,cut){
  const n=Math.round(buffer.sampleRate*.04);
  for(let ch=0;ch<buffer.numberOfChannels;ch++){
    const pcm=buffer.getChannelData(ch);
    for(let i=0;i<n;i++){
      const a=i/(n-1)*Math.PI/2,j=pcm.length-n+i;
      pcm[j]=pcm[j]*Math.cos(a)+pcm[i]*Math.sin(a);
    }
  }
  cut[1]=n/buffer.sampleRate;
  cut[2]=buffer.duration-cut[1];
}
const recordings=[],lastTake=new Map(),voices=new Set();
function loadRecordings(){
  const beds=new Map();
  if(soundCodec==='opus')for(const [key,takes] of Object.entries(soundMap)){
    if(key.startsWith('room/')||key==='lift/travel')for(const cut of takes)beds.set(cut[0],cut);
  }
  soundAssets.forEach((data,index)=>{
    const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(data):Uint8Array.from(atob(data),c=>c.charCodeAt(0));
    _audio.decodeAudioData(bytes.buffer).then(buffer=>{
      if(beds.has(index))joinBed(buffer,beds.get(index));
      recordings[index]=buffer;
    }).catch(error=>console.warn('Cannot decode sound bank',index,error));
  });
}
function cuePlaying(group){
  for(const voice of voices)if(!voice.fading&&voice.group===group)return voice;
  return false;
}
function stopCue(group){
  for(const voice of voices){
    if(group!==undefined&&(voice.fading||voice.group!==group))continue;
    const now=_audio.currentTime,fade=group==='room'||group==='river'?.38:.014;
    voice.fading=true;
    if(voice.gain.cancelAndHoldAtTime)voice.gain.cancelAndHoldAtTime(now);
    else voice.gain.cancelScheduledValues(now);
    voice.gain.setTargetAtTime(0,now,fade/5);
    voice.source.stop(now+fade);
  }
}
function cue(key,gain=1,pan=0,{group,loop=false,skip=0}={}){
  if(_muted||state!=='playing'||document.hidden||_audio?.state!=='running')return false;
  if(group)stopCue(group);
  const takes=soundMap[key];if(!takes?.length)return false;
  const last=lastTake.get(key),n=takes.length;
  const i=n===1?0:last===undefined?Math.floor(Math.random()*n):(last+1+Math.floor(Math.random()*(n-1)))%n;
  const [asset,offset,length]=takes[i],buffer=recordings[asset];
  if(!buffer||skip>=length)return false;
  lastTake.set(key,i);
  const source=_audio.createBufferSource(),volume=_audio.createGain(),now=_audio.currentTime;
  source.buffer=buffer;
  const level=.52*gain;
  volume.gain.value=level;
  if(pan){
    const panner=_audio.createStereoPanner();panner.pan.value=clamp(pan,-1,1);
    source.connect(panner).connect(volume);
  }else source.connect(volume);
  volume.connect(_audio.destination);
  const voice={group,source,gain:volume.gain};voices.add(voice);
  source.onended=()=>voices.delete(voice);
  if(loop){
    source.loop=true;source.loopStart=offset;source.loopEnd=offset+length;
    if(level){
      volume.gain.setValueAtTime(0,now);
      volume.gain.linearRampToValueAtTime(level,now+(group==='room'?.45:.04));
    }
    source.start(now,offset);
  }else{
    if(skip){
      volume.gain.setValueAtTime(0,now);
      volume.gain.linearRampToValueAtTime(level,now+.008);
    }
    source.start(now,offset+skip,length-skip);
  }
  return true;
}
let currentRoom;
function roomTone(){
  if(_muted||!_audio||state!=='playing')return;
  const threshold=currentRoom==='room/lobby'?11.8:12.2;
  const key=hotel.active?'room/lobby':insideLift()||lift.riding?'room/cabin':player.position.z>threshold?'room/lobby':'room/office';
  if(currentRoom!==key||!cuePlaying('room')){
    currentRoom=key;
    cue(key,.32,0,{group:'room',loop:true});
  }
  // Only the two glazed office walls admit river noise. Keep a single bed
  // at the corner and fade it under the ventilation as we leave the glass.
  const {x,z}=player.position,distance=Math.min(x+14,z+12);
  let river=cuePlaying('river');
  if(key!=='room/office'||distance>4.5){
    if(river)stopCue('river');
    return;
  }
  if(!river&&distance<4&&cue('room/river',0,0,{group:'river',loop:true}))river=cuePlaying('river');
  const level=.065*smooth((4-distance)/3.4);
  if(river&&river.target!==level){
    river.target=level;
    river.gain.setTargetAtTime(level,_audio.currentTime,.17);
  }
}
