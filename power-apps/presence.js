// Azure supplies a different pseudonym on every join. Only the envelope's
// fromUserId identifies a visitor; no player can update another player's rig.
function shareOffice(access) {
  const group='office', peers=new Map();
  const looks=wardrobe.list.map(item=>item.id);
  const desksById=suites.flatMap(suite=>suite.desks);
  let socket,pending,joined=false,attempt=0,retry,deadline,tick,previous,lastSent=0,arrived;
  let self,lastChair,returningChair;
  const round=n=>Math.round(n*100)/100;

  function remove(id){
    const chair=peers.get(id)?.chair;
    if(chair)chair.occupied=false;
    peers.delete(id);visitors.remove(id);
  }
  function send(data){
    socket.send(JSON.stringify({type:'sendToGroup',group,noEcho:true,dataType:'json',data}));
  }
  function publish(hello=false){
    if(!joined||socket.readyState!==WebSocket.OPEN||socket.bufferedAmount>4096)return;
    const now=performance.now();
    if(!hello&&!peers.size)return;
    // If both tabs stalled, each can expire the other on the same tick.
    // Send one last snapshot before going quiet so they can rediscover each other.
    for(const [id,peer] of peers)if(now-peer.seen>15000)remove(id);
    const {x,y,z}=player.position;
    const {primary,secondary,accent}=wardrobe.colors;
    const awake=[];
    desksById.forEach((desk,i)=>{if(desk.awake)awake.push(i)});
    // A returning player may still be seated locally. Let occupants already
    // in the room answer the hello before trying to reclaim their chair.
    const active=hello?null:seating.active;
    const data=[hello?1:0,round(x),round(y+carrier.position.y),round(z),level,
      round(Math.atan2(Math.sin(facing),Math.cos(facing))),wardrobe.current,
      primary,secondary,accent,!!active,gate.hold>0&&Math.abs(x)<2.2&&Math.abs(z-12)<2.2,awake];
    // Send the parked position once on standing. Keep full precision: rounding
    // a chair tucked up against a desk can put it inside the desk collider.
    const chair=active||lastChair;
    if(chair)data.push([chair.id,chair.x,chair.z]);
    const key=JSON.stringify(data);
    if(peers.size&&key===previous&&now-lastSent<5000)return;
    send(data);previous=key;lastSent=now;lastChair=active;
  }
  function receive({fromUserId:id,data}){
    if(typeof id!=='string'||!id||id.length>128||id===self)return;
    if(data==='leave')return remove(id);
    if(!Array.isArray(data)||(data.length!==13&&data.length!==14))return;
    const [hello,x,y,z,floor,angle,look,primary,secondary,accent,seated,open,awake,seat]=data;
    if((hello!==0&&hello!==1)||![x,y,z,angle].every(Number.isFinite)||
       Math.abs(x)>25||Math.abs(y)>15||Math.abs(z)>40||Math.abs(angle)>3.15||
       !Number.isInteger(floor)||!suites[floor]||!looks.includes(look)||
       ![primary,secondary,accent].every(c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c))||
       typeof seated!=='boolean'||typeof open!=='boolean'||!Array.isArray(awake)||
       awake.length>desksById.length||!awake.every(i=>Number.isInteger(i)&&desksById[i]))return;
    const seen=performance.now();
    const prior=peers.get(id)?.chair;
    let chair=null;
    if(seat!==undefined){
      if(!Array.isArray(seat)||seat.length!==3||!Number.isInteger(seat[0]))return;
      const [index,cx,cz]=seat,candidate=seating.seats[index];
      if(!candidate||![cx,cz].every(Number.isFinite))return;
      if(seated){
        if(candidate.level!==floor||Math.hypot(x-cx,z-cz)>1.55)return;
        // Resolve simultaneous claims identically on every client, using only
        // the pseudonyms assigned by Azure, never a name from the payload.
        const owner=candidate.occupied&&[...peers].find(([,p])=>p.chair===candidate);
        if(owner&&owner[0]<id)return;
        const returning=candidate===returningChair&&seen-arrived<1200;
        if(!seating.sync(index,cx,cz,true,returning||id<self))return;
        if(owner)owner[1].chair=null;
        chair=candidate;
      }else if(prior===candidate)seating.sync(index,cx,cz);
    }
    if(prior&&prior!==chair)prior.occupied=false;
    peers.set(id,{seen,x,z,floor,chair});
    // When reception is occupied, put the newcomer beside the first player.
    // Never move someone who has already walked away from the entrance.
    const p=player.position;
    if(!hello&&seen-arrived<1200&&level===0&&p.z===21&&p.y===0&&p.x===0&&
       floor===0&&Math.hypot(x,z-21)<1){
      const others=Array.from(peers.values());
      const free=[1.4,-1.4,2.8,-2.8,4.2,-4.2].filter(lane=>!blocked(lane,21)&&
        others.every(o=>o.floor!==0||Math.hypot(lane-o.x,21-o.z)>1));
      if(free.length)p.x=free[Math.floor(Math.random()*free.length)];
    }
    visitors.set(id,{x,y,z,level:floor,facing:angle,look,colors:{primary,secondary,accent},seated,chair});
    if(open&&level===floor&&Math.abs(x)<2.2&&Math.abs(z-12)<2.2)gate.hold=3;
    for(const i of awake)desksById[i].awake=true;
    if(hello)previous=null;
  }
  function disconnect(){
    clearTimeout(retry);clearTimeout(deadline);clearInterval(tick);
    if(joined&&socket.readyState===WebSocket.OPEN)send('leave');
    joined=false;pending=null;socket?.close();socket=null;
    lastChair=null;
    for(const id of peers.keys())remove(id);
  }
  function reconnect(){
    disconnect();
    if(!document.hidden)retry=setTimeout(connect,Math.min(60000,1000*2**attempt++));
  }
  async function connect(){
    if(document.hidden||socket||pending)return;
    clearTimeout(retry);
    const session=Symbol();
    pending=session;
    deadline=setTimeout(reconnect,15000);
    try{
      const url=new URL(await access());
      if(pending!==session)return;
      if(url.protocol!=='wss:'||!url.hostname.endsWith('.webpubsub.azure.com')||
         url.pathname!=='/client/hubs/greenwichOffice'||!url.searchParams.has('access_token'))throw new Error();
      const ws=new WebSocket(url,'json.webpubsub.azure.v1');
      pending=null;socket=ws;
      ws.onclose=()=>{if(ws===socket)reconnect()};
      ws.onmessage=event=>{
        if(ws!==socket||typeof event.data!=='string'||event.data.length>2048)return;
        let m;
        try{m=JSON.parse(event.data)}catch{return}
        if(m?.type==='system'&&m.event==='connected'){
          self=m.userId;
          ws.send(JSON.stringify({type:'joinGroup',group,ackId:1}));
        }else if(m?.type==='ack'&&m.ackId===1&&!joined){
          if(!m.success)return reconnect();
          clearTimeout(deadline);joined=true;attempt=0;
          arrived=performance.now();returningChair=seating.active;
          publish(true);tick=setInterval(publish,100);
        }else if(joined&&m?.type==='message'&&m.from==='group'&&m.group===group&&m.dataType==='json'){
          receive(m);
        }
      };
    }catch{if(pending===session)reconnect()}
  }
  document.addEventListener('visibilitychange',()=>document.hidden?disconnect():connect());
  addEventListener('pagehide',disconnect);
  addEventListener('pageshow',connect);
  connect();
}
