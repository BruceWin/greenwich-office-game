// Azure supplies a different pseudonym on every join. Only the envelope's
// fromUserId identifies a visitor; no player can update another player's rig.
function shareOffice(access) {
  const group='office', peers=new Map();
  const looks=wardrobe.list.map(item=>item.id);
  const desksById=suites.flatMap(suite=>suite.desks);
  let socket,pending,joined=false,attempt=0,retry,deadline,tick,previous,lastSent=0,arrived;
  const round=n=>Math.round(n*100)/100;

  function send(data){
    socket.send(JSON.stringify({type:'sendToGroup',group,noEcho:true,dataType:'json',data}));
  }
  function publish(hello=false){
    if(!joined||socket.readyState!==WebSocket.OPEN||socket.bufferedAmount>4096)return;
    const now=performance.now();
    for(const [id,peer] of peers)if(now-peer.seen>15000){peers.delete(id);visitors.remove(id)}
    // A new arrival asks everyone for a fresh snapshot. Alone, we need no
    // motion traffic. Idle peers exchange just one heartbeat in five seconds.
    if(!hello&&!peers.size)return;
    const {x,y,z}=player.position;
    const {primary,secondary,accent}=wardrobe.colors;
    const awake=[];
    desksById.forEach((desk,i)=>{if(desk.awake)awake.push(i)});
    const data=[hello?1:0,round(x),round(y+carrier.position.y),round(z),level,
      round(Math.atan2(Math.sin(facing),Math.cos(facing))),wardrobe.current,
      primary,secondary,accent,!!seating.active,gate.hold>0&&Math.abs(x)<2.2&&Math.abs(z-12)<2.2,awake];
    const key=JSON.stringify(data);
    if(key===previous&&now-lastSent<5000)return;
    send(data);previous=key;lastSent=now;
  }
  function receive({fromUserId:id,data}){
    if(typeof id!=='string'||!id||id.length>128)return;
    if(data==='leave'){peers.delete(id);visitors.remove(id);return}
    if(!Array.isArray(data)||data.length!==13)return;
    const [hello,x,y,z,floor,angle,look,primary,secondary,accent,seated,open,awake]=data;
    if((hello!==0&&hello!==1)||![x,y,z,angle].every(Number.isFinite)||
       Math.abs(x)>25||Math.abs(y)>15||Math.abs(z)>40||Math.abs(angle)>3.15||
       !Number.isInteger(floor)||!suites[floor]||!looks.includes(look)||
       ![primary,secondary,accent].every(c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c))||
       typeof seated!=='boolean'||typeof open!=='boolean'||!Array.isArray(awake)||
       awake.length>desksById.length||!awake.every(i=>Number.isInteger(i)&&desksById[i]))return;
    const seen=performance.now();
    peers.set(id,{seen,x,z,floor});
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
    visitors.set(id,{x,y,z,level:floor,facing:angle,look,colors:{primary,secondary,accent},seated});
    if(open&&level===floor&&Math.abs(x)<2.2&&Math.abs(z-12)<2.2)gate.hold=3;
    for(const i of awake)desksById[i].awake=true;
    if(hello)previous=null;
  }
  function disconnect(){
    clearTimeout(retry);clearTimeout(deadline);clearInterval(tick);
    if(joined&&socket.readyState===WebSocket.OPEN)send('leave');
    joined=false;pending=null;socket?.close();socket=null;
    peers.clear();visitors.clear();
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
          ws.send(JSON.stringify({type:'joinGroup',group,ackId:1}));
        }else if(m?.type==='ack'&&m.ackId===1&&!joined){
          if(!m.success)return reconnect();
          clearTimeout(deadline);joined=true;attempt=0;
          arrived=performance.now();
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
