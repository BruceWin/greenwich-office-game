const {initUI,drawLobby,drawUI,uiError,copyInvite,copyAI}=(()=>{
  const root=document.createElement('div');
  root.id='pvp';
  const get=id=>root.querySelector('#pvp-'+id);
  const text=(node,value)=>{if(node.textContent!==String(value))node.textContent=value};
  const still=matchMedia('(prefers-reduced-motion: reduce)');
  let lobby,play,results,status,form,room,clock,points,health,gun,mag,weapon,action,hint,notice,leaveButton;
  let screen,started,hit,damage,noticeUntil=0,confirmUntil=0;
  let separation,replay,replayStatus,lastVote,revote;
  let rift,passageAt,ghost;
  let incoming,damageUntil=0;
  let roster,count,lastPlayers;
  const away=new Map();
  let arrival,arrivalUntil=0;
  let sight,identity;

  const roomCode=/^[A-HJ-NP-Z2-9]{6}$/;
  function syncInvite(){
    const invited=launchParam('room')?.toUpperCase();
    const valid=roomCode.test(invited);
    if(!valid&&get('back').hidden)return;
    form.classList.toggle('pvp-invited',valid);
    get('back').hidden=!valid;
    get('code').value=valid?invited:'';
    status.textContent='';
    if(valid)get('name').focus({preventScroll:true});
  }

  function clearInvite(){
    if(get('back').hidden)return;
    history.replaceState(null,'',location.pathname+location.search);
    syncInvite();
  }

  async function copyInvite(){
    if(!match||match.ended)return;
    const code=match.code;
    try{
      await navigator.clipboard.writeText(`${location.origin}/#room=${code}`);
      if(match?.code!==code||match.ended)return;
      if(document.pointerLockElement){
        text(arrival,'Invite copied');arrivalUntil=performance.now()+2100;
      }else uiError('Invite copied');
    }catch{
      if(match?.code!==code||match.ended)return;
      release();
      // Reveal the code before selecting it, even if pointer lock releases next frame.
      play.classList.remove('pvp-locked');
      getSelection().selectAllChildren(room);
      text(get('invite').lastElementChild,'Ctrl+C to copy');
    }
  }

  async function copyAI({pass,until,message}){
    if(!match||match.ended)return;
    if(!pass)return uiError(message);
    const code=match.code;
    const expiry=new Date(until);
    const invite=`${location.origin}/ai#join=${pass}`;
    try{
      await navigator.clipboard.writeText(invite);
      if(match?.code===code&&!match.ended)uiError(`AI link copied · Share privately before ${expiry.toLocaleTimeString()}`);
    }catch{
      if(match?.code!==code||match.ended||document.pointerLockElement)return;
      const field=get('invite-text');
      field.value=invite;field.hidden=false;field.select();
      uiError('Ctrl+C to copy · Share privately');
    }
  }

  function initUI({create,join,leave,rematch}){
    renderer.domElement.setAttribute('aria-label',document.title);
    root.innerHTML=`
      <section id="pvp-lobby">
        <div class="pvp-shade"></div>
        <form id="pvp-form" aria-labelledby="pvp-title" autocomplete="off" novalidate>
          <h1 id="pvp-title">Greenwich Office</h1>
          <div class="pvp-rule">PvP</div>
          <label class="pvp-field pvp-name">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 6 0 0 1 16 0v2"/></svg>
            <input id="pvp-name" aria-label="Player name" placeholder="Player name" maxlength="20" spellcheck="false" required>
          </label>
          <div class="pvp-field pvp-length">
            <button type="button" id="pvp-less" aria-label="One minute less">−</button>
            <label><input type="number" id="pvp-time" aria-label="Match minutes" min="1" max="30" value="5" required> min</label>
            <button type="button" id="pvp-more" aria-label="One minute more">+</button>
          </div>
          <button class="pvp-stone" id="pvp-create">Create room</button>
          <input class="pvp-field" id="pvp-code" aria-label="Room code" placeholder="Room code" autocapitalize="characters" spellcheck="false" maxlength="6">
          <button class="pvp-stone" id="pvp-join">Join</button>
          <button type="button" id="pvp-back" hidden>Back to lobby</button>
          <div id="pvp-status" role="status"></div>
        </form>
      </section>
      <section id="pvp-play" aria-labelledby="pvp-title" hidden>
        <canvas id="pvp-rift" aria-hidden="true" hidden></canvas>
        <div class="pvp-head">
          <div>
            <div id="pvp-duration" class="pvp-rule"></div>
            <div class="pvp-sharing">
              <small>Room <svg class="pvp-people" viewBox="0 0 24 20" aria-label="Players online"><circle cx="9" cy="6" r="4"/><path d="M2 18v-1a7 5 0 0 1 14 0v1M16 3a3.5 3.5 0 0 1 0 7m2 2q4 1 4 5v1"/></svg> <span id="pvp-count"></span></small>
              <b id="pvp-room"></b><button id="pvp-invite" aria-keyshortcuts="I"><kbd aria-hidden="true">I</kbd><span>Copy invite</span></button>
              <button id="pvp-assistant" title="Copy a fresh, single-use link for an assistant">Invite AI</button>
              <textarea id="pvp-invite-text" aria-label="Private AI invitation" readonly hidden></textarea>
            </div>
            <span id="pvp-arrival" role="status" hidden></span>
            <ol id="pvp-roster" aria-label="Live scores" hidden></ol>
            <button id="pvp-start" class="pvp-stone" hidden>Start match</button>
            <div id="pvp-wait" role="status" hidden>Waiting for host</div>
          </div>
          <time id="pvp-clock"></time>
          <div><span id="pvp-fps" hidden></span><small>Points</small><b id="pvp-points"></b></div>
        </div>
        <div id="pvp-damage" aria-hidden="true">
          <svg viewBox="-50 -50 100 100">
            <path d="M-32 -31 Q0 -59 32 -31 Q0 -47 -32 -31Z"/>
          </svg>
        </div>
        <div class="pvp-reticle"></div>
        <svg id="pvp-hit" viewBox="-26 -26 52 52" aria-hidden="true">
          <path d="M-14 -14L-6 -6M6 6L14 14M-14 14L-6 6M6 -6L14 -14"/>
          <circle r="23"/>
        </svg>
        <div id="pvp-notice" role="status" aria-labelledby="pvp-title"></div>
        <div class="pvp-context">
          <bdi id="pvp-identity"></bdi>
          <div id="pvp-action"><kbd>E</kbd><span></span></div>
        </div>
        <div class="pvp-foot">
          <div id="pvp-health"><span></span><b></b></div>
          <div id="pvp-hint"></div>
          <div id="pvp-gun"><small></small><b></b></div>
        </div>
        <button id="pvp-leave">Leave</button>
      </section>
      <section id="pvp-end" aria-labelledby="pvp-result-name pvp-result" hidden>
        <div class="pvp-totals">
          <h2 id="pvp-result">Time’s up</h2>
          <div class="pvp-rule" id="pvp-result-name">Greenwich Office</div>
          <div class="pvp-ranking" tabindex="0"><table aria-label="Final scores">
            <thead><tr><th>#</th><th>Player</th><th>Points</th><th>Deaths</th><th>Hits / shots</th><th>Accuracy</th></tr></thead>
            <tbody></tbody>
          </table></div>
          <details id="pvp-history" hidden>
            <summary>Score progression</summary>
            <div id="pvp-bars"></div>
            <div class="pvp-scrub">
              <button aria-label="Previous point">‹</button>
              <input type="range" min="0" aria-label="Scoring play">
              <button aria-label="Next point">›</button>
            </div>
            <output aria-live="polite"></output>
          </details>
          <div class="pvp-again">
            <button class="pvp-stone" id="pvp-rematch" hidden>Rematch</button>
            <button class="pvp-stone" id="pvp-return">Lobby</button>
          </div>
          <div id="pvp-replay-status" role="status"></div>
        </div>
      </section>`;
    document.body.append(root);
    lobby=get('lobby');play=get('play');results=get('end');status=get('status');form=get('form');
    rift=get('rift');
    room=get('room');clock=get('clock');points=get('points');action=get('action');hint=get('hint');notice=get('notice');
    identity=get('identity');
    health=get('health');gun=get('gun');mag=gun.lastElementChild;weapon=gun.firstElementChild;leaveButton=get('leave');
    hit=get('hit');damage=get('damage');
    roster=get('roster');count=get('count');
    arrival=get('arrival');
    sight=play.querySelector('.pvp-reticle');

    // Cut two faces from a single slab of the lobby's own marble, away from grout lines.
    const tile=document.createElement('canvas');tile.width=370;tile.height=300;
    tile.getContext('2d').drawImage(hallStone.image,-7,-30);
    root.style.setProperty('--slab',`url(${tile.toDataURL('image/jpeg',.94)})`);
    const name=get('name'),minutes=get('time'),code=get('code');
    const less=get('less'),more=get('more');
    minutes.oninput=()=>{
      less.disabled=minutes.valueAsNumber<=Number(minutes.min);
      more.disabled=minutes.valueAsNumber>=Number(minutes.max);
      status.textContent='';
    };
    less.onclick=()=>{minutes.stepDown();minutes.oninput()};
    more.onclick=()=>{minutes.stepUp();minutes.oninput()};
    minutes.oninput();
    const back=get('back');
    const invite=get('invite');
    invite.onclick=copyInvite;
    get('assistant').onclick=()=>{
      if(socket?.readyState!==WebSocket.OPEN)return uiError('Reconnecting…');
      send({type:'inviteAI'});
    };
    const field=get('invite-text');
    field.onkeydown=e=>e.stopPropagation();
    field.onblur=()=>{field.hidden=true;field.value=''};
    get('start').onclick=()=>{
      if(!match?.waiting||socket?.readyState!==WebSocket.OPEN)return;
      _unlockSound();send({type:'start',code:match.code});
    };
    document.addEventListener('selectionchange',()=>{
      if(!getSelection().containsNode(room,true))text(invite.lastElementChild,'Copy invite');
    });
    document.addEventListener('pointerlockchange',()=>{
      if(document.pointerLockElement){field.blur();text(invite.lastElementChild,'Copy invite')}
    });
    back.onclick=clearInvite;
    window.addEventListener('hashchange',()=>{
      if(screen===lobby&&!get('join').disabled)syncInvite();
    });
    // Read the whole clipboard before the six-character input truncates it.
    code.onpaste=e=>{
      const pasted=e.clipboardData.getData('text/plain').trim();
      if(pasted.length<6)return;
      e.preventDefault();
      const prefix=`${location.origin}/#room=`;
      const value=(pasted.startsWith(prefix)?pasted.slice(prefix.length):pasted).toUpperCase();
      code.value=roomCode.test(value)?value:'';
      status.textContent=code.value?'':'Enter a room code or invite link';
      if(code.value&&!name.value.trim())name.focus();
    };
    code.oninput=()=>{code.value=code.value.toUpperCase()};
    form.oninput=()=>{status.textContent=''};
    form.onsubmit=e=>{
      e.preventDefault();
      const joining=!back.hidden||e.submitter===get('join');
      if(!name.value.trim()){name.focus();return uiError('Enter a player name')}
      if(joining&&!roomCode.test(code.value)){code.select();return uiError('Enter the six-character code')}
      if(!joining&&!minutes.validity.valid){minutes.focus();return uiError('Choose 1–30 minutes')}
      status.textContent=joining?'Joining…':'Creating…';
      get('join').disabled=get('create').disabled=true;
      document.activeElement.blur();
      if(joining)join(name.value.trim(),code.value);
      else create(name.value.trim(),minutes.valueAsNumber);
    };
    form.onkeydown=e=>{
      if(e.key==='Enter'&&(e.target===code||e.target===name&&code.value)){
        e.preventDefault();get('join').click();
      }
    };
    leaveButton.onclick=()=>{
      if(performance.now()<confirmUntil){confirmUntil=0;leave();return}
      confirmUntil=performance.now()+3000;
    };
    replay=get('rematch');replayStatus=get('replay-status');
    replay.onclick=()=>rematch(replay.getAttribute('aria-pressed')!=='true');
    get('return').onclick=()=>leave();
  }

  function uiError(message){
    if(screen===play){
      notice.textContent=message;
      notice.hidden=!message;
      noticeUntil=message?performance.now()+3000:0;
      return;
    }
    get('join').disabled=get('create').disabled=false;
    status.textContent=message;
    if(get('code').value&&(message==='Game not found'||message==='Game over'))get('code').select();
  }

  // Slow tracking shots around the original exhibits. Pivot off-axis to keep the
  // carving clear of the form as the aspect ratio changes, without a second camera.
  const shots=[
    // level, subject x/y/z, radius, initial angle, sweep
    [0,-3.3,1.54,16,4.55,.34,-.52],
    [0,4.65,1.47,26.75,2.3,3.48,-.63],
    [1,3.3,1.54,16,4.65,-.47,.62],
    [3,0,1.41,-5,9.8,-.1,.2],
    [0,3.3,1.54,16,4.5,.25,-.55]
  ];
  function drawLobby(seconds){
    started??=seconds;
    const t=still.matches?0:(seconds-started)/13;
    const phase=t%1,[floor,x,y,z,r,a,sweep]=shots[Math.floor(t)%shots.length];
    if(level!==floor)selectLevel(floor);
    const angle=a+phase*sweep,portrait=camera.aspect<=1;
    const offset=portrait?0:Math.atan(.4*Math.min(camera.aspect,2.4)*Math.tan(camera.fov*Math.PI/360));
    const radius=portrait?r*1.75:r;
    camera.position.set(x+Math.sin(angle)*radius,1.29+.28*phase,z+Math.cos(angle)*radius);
    camera.lookAt(camera.position.x-Math.sin(angle+offset)*radius,y-(portrait?radius*.23:0),camera.position.z-Math.cos(angle+offset)*radius);
    const fade=Math.max(0,1-26*(1-phase),t>=1?1-26*phase:0);
    lobby.firstElementChild.style.opacity=fade;
    return fade===0;
  }

  function totals(snapshot,me){
    const rows=results.querySelector('tbody');rows.replaceChildren();
    let rank=0,lastScore;
    [...snapshot.players].sort((a,b)=>b.score-a.score).forEach((p,i)=>{
      if(lastScore!==p.score)rank=i+1;
      lastScore=p.score;
      const row=rows.insertRow();
      row.dataset.player=p.id;
      if(p.id===me.id)row.className='pvp-me';
      row.insertCell().textContent=rank;
      row.insertCell().textContent=p.name;
      row.insertCell().textContent=p.score;
      const s=p.stats;
      row.insertCell().textContent=s?.deaths??'–';
      row.insertCell().textContent=s?`${s.hits} / ${s.shots}`:'–';
      row.insertCell().textContent=s?.shots?`${Math.round(100*s.hits/s.shots)}%`:'–';
    });
    rows.closest('div').scrollTop=0;
    const history=get('history'),bars=get('bars'),plays=snapshot.timeline;
    history.open=false;
    history.hidden=!plays?.length;
    bars.replaceChildren();
    if(history.hidden)return;
    // Keep each player in the same lane, even when the lead changes.
    const maximum=Math.max(...snapshot.players.map(p=>p.score));
    const lanes=new Map();
    for(const row of rows.rows){
      const lane=document.createElement('div');
      lane.innerHTML='<bdi></bdi><span></span><b></b>';
      lane.firstChild.textContent=row.cells[1].textContent;
      if(row.dataset.player===me.id)lane.className='pvp-me';
      lanes.set(row.dataset.player,lane);
      bars.append(lane);
    }
    const range=history.querySelector('input'),[back,next]=history.querySelectorAll('button');
    range.max=plays.length;
    range.value=plays.length;
    range.oninput=()=>{
      const n=range.valueAsNumber,play=plays[n-1];
      const scores=new Map();
      for(let i=0;i<n;i++){
        const id=plays[i].killer;
        scores.set(id,(scores.get(id)??0)+1);
      }
      for(const [id,lane] of lanes){
        const score=scores.get(id)??0;
        text(lane.lastChild,score);
        lane.children[1].style.setProperty('--points',`${100*score/maximum}%`);
      }
      const seconds=Math.floor((play?.ms??0)/1000);
      const clock=`${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;
      const name=id=>lanes.get(id).firstChild.textContent;
      const label=play?`${clock} · ${name(play.killer)} eliminated ${name(play.victim)}`:'0:00 · Start';
      text(history.querySelector('output'),label);
      range.setAttribute('aria-valuetext',`${n} of ${plays.length} · ${label}`);
      back.disabled=!n;next.disabled=n===plays.length;
    };
    back.onclick=()=>{range.stepDown();range.oninput()};
    next.onclick=()=>{range.stepUp();range.oninput()};
    range.oninput();
  }

  function flash(node,duration){
    for(const animation of node.getAnimations())animation.cancel();
    node.animate([{opacity:1},{opacity:1,offset:.35},{opacity:0}],duration);
  }

  // Bryce at the Spruce Goose: Slipstream/rift.py's 4×6 staves, travelling
  // glass edge and splitting pen strokes, with Seedance/prism.py's drift.
  const stem=[0,0,0,6],staves=[
    [stem,[0,2,4,0],[0,4,4,2]], [stem,[0,0,4,2],[4,2,4,6]],
    [stem,[0,1,4,3],[4,3,0,5]], [stem,[0,0,4,2],[0,2,4,4]],
    [stem,[0,0,4,2],[4,2,0,3],[0,3,4,6]], [[0,0,4,6],[4,0,0,6]],
    [stem,[0,0,4,1],[4,1,0,3]], [stem,[0,1,4,5],[4,0,4,6]],
    [[2,0,2,6],[0,1,2,3],[2,3,4,1]], [[2,0,2,6],[0,2,2,0],[2,0,4,2]],
    [stem,[0,0,2,3],[2,3,4,0],[4,0,4,6]], [[0,6,4,2],[4,2,2,0],[2,0,0,2],[0,2,4,6]]
  ];
  const ice='#5cd6ff',pearl='#defffe',sun='#ffca6e';
  function lip(h,t,side){
    const arc=Math.max(0,1-h**4)**.61;
    const curl=12*sin(7*h+8*t)+6*sin(19*h-12*t)+2.7*sin(51*h+15*t);
    const width=1+.085*sin(12*h+8*t)+.04*cos(35*h-6*t);
    // In first person the camera passes between the lips. Leave aim clear.
    return arc*(curl+side*(236+530*t*t)*width);
  }
  function passage(t){
    const ctx=rift.getContext('2d'),{width:w,height:h}=rift;
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,w,h);
    ctx.translate(w/2,h/2);ctx.scale(w/1280,h/720);
    ctx.lineCap='round';ctx.globalCompositeOperation='lighter';
    const radius=424+258*t,energy=Math.min(1,t*10,(1-t)*3);
    for(const side of [-1,1]){
      for(let j=0;j<6;j++){
        ctx.beginPath();
        for(let y=-360;y<=360;y+=4){
          const v=y/radius,flicker=cos(13*v+side*4*t+j*2+.55*sin(35*v-5*t));
          const spread=(4+j*3.6)*sin(12*v+j*.8+4*t+side)+3*sin(42*v+6*t+j)+1.6*cos(83*v-7*t+j);
          const x=lip(v,t,side)+spread;
          if(flicker<-.22||y===-360)ctx.moveTo(x,y);else ctx.lineTo(x,y);
        }
        ctx.strokeStyle=j===5?sun:j%2?pearl:ice;
        ctx.globalAlpha=.045*energy;ctx.lineWidth=10;ctx.stroke();
        ctx.globalAlpha=.56*energy;ctx.lineWidth=1.25;ctx.stroke();
      }
    }
    ctx.globalCompositeOperation='source-over';
    for(let i=0;i<168;i++){
      const birth=.44*((i*.618034)%1),u=(t-birth)/(.56+.09*sin(i*17));
      if(u<=0||u>=1)continue;
      const side=i%2?1:-1,spin=i*2.4,v=1.34*((i*.414214)%1)-.67;
      const x=lip(v,birth,side)+side*((108+160*sin(spin)**2)*(u+.13*sin(5*u))+19*u*sin(spin+6*u));
      const y=v*(424+258*birth)+u*(78*cos(i*32)-31)+u*u*38+18*sin(spin+4*u)*u;
      const tint=i%5===1?sun:i%3?ice:pearl;
      ctx.globalAlpha=energy*sin(PI*u)**.8;
      if(i%7){
        const r=1.4+cos(spin);ctx.fillStyle=tint;ctx.fillRect(x-r,y-r,2*r,2*r);continue;
      }
      const split=T.MathUtils.smoothstep(u,.62,1),unit=5.7+1.25*cos(spin)+u;
      ctx.beginPath();
      for(const [j,[a,b,c,d]] of staves[i/7%12].entries()){
        const p=spin+2.4*j,s=split*(1+.31*cos(p)),angle=side*u*.8+s*sin(p)*1.9;
        const turn=.75+.25*cos(spin+4*u),extent=(1-.85*split)/2;
        for(const k of [-1,1]){
          const dx=((a+c)/2-2+k*extent*(c-a))*turn+5*s*cos(p),dy=(b+d)/2-3+k*extent*(d-b)+6*s*sin(p);
          const px=x+unit*(cos(angle)*dx-sin(angle)*dy),py=y+unit*(sin(angle)*dx+cos(angle)*dy);
          if(k<0)ctx.moveTo(px,py);else ctx.lineTo(px,py);
        }
      }
      // Keep the pen strokes readable as they pass over pale stone and glazing.
      const light=energy*Math.min(1,5*u,3*(1-u));
      ctx.strokeStyle='#062533';ctx.globalAlpha=light*.62;ctx.lineWidth=unit*.87;ctx.stroke();
      ctx.strokeStyle=tint;ctx.globalAlpha=light;ctx.lineWidth=unit*.48;ctx.stroke();
      ctx.globalAlpha*=.15;ctx.lineWidth=unit*1.6;ctx.stroke();
    }
  }

  function drawUI(snapshot,me,prompt){
    const next=!snapshot?lobby:snapshot.ended?results:play;
    if(next!==screen){
      if(next===lobby){
        // Enter must not rejoin the room we just left. Honour a newer link instead.
        get('code').value='';
      }else if(screen===lobby){
        // Restoring an existing match on refresh need not consume a different invite.
        if(get('join').disabled||launchParam('room')?.toUpperCase()===snapshot.code)clearInvite();
        uiError('');
      }
      if(screen===play)for(const animation of play.getAnimations({subtree:true}))animation.cancel();
      screen=next;started=null;noticeUntil=confirmUntil=0;
      lastPlayers=null;arrivalUntil=0;away.clear();
      separation=null;
      ghost=null;passageAt=null;rift.hidden=true;
      for(const panel of [lobby,play,results])panel.hidden=panel!==next;
      if(screen!==play)get('invite-text').onblur();
      if(screen===lobby)syncInvite();
      if(screen===results){totals(snapshot,me);lastVote=revote=false}
    }
    if(screen===results){
      const vote=snapshot.rematch;
      if(lastVote===vote)return;
      if(vote?.invited)revote=false;
      else if(lastVote?.invited&&!vote?.available)revote=true;
      lastVote=vote;
      replay.hidden=!vote?.available;
      replay.setAttribute('aria-pressed',String(!!vote?.ready));
      text(replay,vote?.ready?'Cancel':vote?.invited?'Accept':'Rematch');
      const group=vote?.invited&&snapshot.players.length>2;
      for(const row of results.querySelectorAll('tbody tr')){
        row.classList.toggle('pvp-ready',!!(group&&vote.voters?.includes(row.dataset.player)));
      }
      text(replayStatus,vote?.problem||(group?`${vote.votes} / ${snapshot.players.length} ready`:
        vote?.ready?'Waiting for opponent…':vote?.invited?'Rematch requested':
        revote&&vote?.available?'Everyone’s back · Vote again':''));
    }
    if(screen!==play)return;
    const now=performance.now(),locked=document.pointerLockElement===renderer.domElement;
    const waiting=!!snapshot.waiting;
    if(play.classList.contains('pvp-waiting')!==waiting){
      play.classList.toggle('pvp-waiting',waiting);
      roster.setAttribute('aria-label',waiting?'Players in lobby':'Live scores');
      noticeUntil=confirmUntil=0;
    }
    const wasGhost=ghost;
    ghost=!me.body;
    // The first snapshot on joining or reconnecting isn't a transition.
    if(wasGhost!==null&&wasGhost!==ghost){
      if(!ghost){
        // A quick rebind can beat the previous life's death notice and hit flash.
        noticeUntil=0;
        for(const animation of damage.getAnimations())animation.cancel();
      }
      if(!still.matches){
        rift.width=Math.min(1600,innerWidth);rift.height=Math.round(rift.width/camera.aspect);
        passageAt=now;rift.hidden=false;
      }
    }
    if(passageAt!==null){
      const t=(now-passageAt)/820;
      if(still.matches||t>=1){passageAt=null;rift.hidden=true}
      else passage(ghost?1-t:t);
    }
    const seconds=Math.max(0,Math.ceil((snapshot.endsAt-snapshot.now)/1000));
    text(clock,`${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`);
    clock.classList.toggle('pvp-low',seconds<=10);
    text(room,snapshot.code);text(points,me.score);
    play.classList.toggle('pvp-locked',locked);
    const showScores=!locked||keys.has('Tab');
    if(lastPlayers!==snapshot.players||showScores===roster.hidden){
      // Seats never reorder. Wait out brief reconnects before announcing a loss.
      const online=snapshot.players.filter(p=>p.online);
      if(lastPlayers)for(const [i,p] of snapshot.players.entries()){
        if(p.bot||p.id===me.id||!lastPlayers[i])continue;
        if(!p.online&&lastPlayers[i].online)away.set(p.id,now+1500);
        const due=away.get(p.id);
        if(due===undefined)continue;
        if(p.online){
          away.delete(p.id);
          if(due!==0)continue;
        }else{
          if(due===0||due>now)continue;
          away.set(p.id,0); // Only announce a return if we reported the absence.
        }
        text(arrival,`${p.online?'Back':'Offline'} · ${p.name}`);
        arrivalUntil=now+2500;
      }
      if(lastPlayers&&snapshot.players.length>lastPlayers.length){
        const joined=snapshot.players.slice(lastPlayers.length).filter(p=>p.online&&!p.bot);
        if(joined.length){
          text(arrival,joined.length===1?`Joined · ${joined[0].name}`:`${joined.length} players joined`);
          arrivalUntil=now+2500;
        }
      }
      lastPlayers=snapshot.players;
      text(count,online.length);
      roster.hidden=!showScores;
      if(showScores){
        while(roster.children.length>online.length)roster.lastElementChild.remove();
        online.sort((a,b)=>b.score-a.score).forEach((p,i)=>{
          let row=roster.children[i];
          if(!row){
            row=document.createElement('li');
            row.append(document.createElement('span'),document.createElement('b'));
            roster.append(row);
          }
          row.classList.toggle('pvp-me',p.id===me.id);
          text(row.firstElementChild,p.name);
          text(row.lastElementChild,waiting?(p.id===snapshot.host?'Host':p.id===me.id?'You':p.controlled?'AI':''):p.score);
        });
      }
    }
    arrival.hidden=showScores||now>=arrivalUntil;
    if(locked)confirmUntil=0;
    text(leaveButton,now<confirmUntil?(waiting?'Leave room?':'Leave match?'):'Leave');
    get('start').hidden=!waiting||snapshot.host!==me.id;
    get('wait').hidden=!waiting||snapshot.host===me.id;
    if(waiting){
      text(get('duration'),`Lobby · ${snapshot.minutes} min`);
      text(get('wait'),snapshot.players.some(p=>p.id===snapshot.host&&p.online)?'Waiting for host':'Host reconnecting…');
      notice.hidden=now>=noticeUntil;
      return;
    }
    play.classList.toggle('pvp-ghost',!me.body);
    play.classList.toggle('pvp-armed',!!me.weapon);
    health.classList.toggle('pvp-low',!!me.body&&me.hp<=25);
    text(health.lastElementChild,me.body?Math.ceil(me.hp):'');
    gun.hidden=!me.weapon&&(!me.body||!me.reserve);
    if(!me.weapon&&!gun.hidden){
      text(weapon,'Ammo');text(mag,me.reserve);mag.classList.remove('pvp-low');
    }
    if(me.weapon){
      const w=Arms.WEAPONS.find(w=>w.id===me.weapon),auto=w.mode==='auto';
      text(weapon,w.name);
      text(mag,`${me.mag} / ${me.reserve}`);
      mag.classList.toggle('pvp-low',!me.mag);
      // Leave the aiming point fixed. A held burst shouldn't pulse the sight.
      const cycling=!!me.reloadAt||(!auto&&me.fireAt>snapshot.now);
      sight.classList.toggle('cycling',cycling);
      sight.classList.toggle('empty',!me.mag&&!me.reloadAt);
      if(cycling&&!still.matches){
        const left=me.reloadAt?(me.reloadAt-snapshot.now)/(me.loading?.duration??w.reload):(me.fireAt-snapshot.now)/(me.fireAt-me.recoilAt);
        sight.style.setProperty('--gap',`${10+Math.round(9*clamp(left,0,1))}px`);
      }
    }
    action.hidden=!prompt;
    text(action.lastElementChild,prompt);
    text(identity,showScores||passageAt!==null?'':aimedName(snapshot,me));
    const inside=World.inCabin(me);
    play.classList.toggle('pvp-panel',interaction?.type==='floor');
    play.classList.toggle('pvp-loot',interaction?.type==='pickup'&&interaction.id.startsWith('drop-'));
    // A quiet duel can span four floors. Give both players a brief floor cue,
    // never a bearing or a live trail through the lift or stairs.
    let rival;
    for(const p of snapshot.players){
      if(!p.online||p.id===me.id)continue;
      if(rival||p.bot){rival=null;break}
      rival=p;
    }
    if(!socket||!me.weapon||!rival?.weapon||me.level===rival.level||inside||World.inCabin(rival)||
       onStairFlight(me)||onStairFlight(rival))separation=null;
    else if(separation?.id!==rival.id||separation.here!==me.level||separation.there!==rival.level){
      separation={id:rival.id,here:me.level,there:rival.level,since:now};
    }
    let help='',target=null;
    if(!me.body&&!prompt){
      let nearest=null,floors=Infinity,distance=Infinity,ready=Infinity;
      for(const b of snapshot.bodies){
        if(b.owner)continue;
        if(b.readyAt){ready=Math.min(ready,b.readyAt);continue}
        const gap=Math.abs(b.level-me.level),d=hypot(b.x-me.x,b.y+1-me.y,b.z-me.z);
        if(gap<floors||gap===floors&&d<distance){nearest=b;floors=gap;distance=d}
      }
      if(!nearest)help=ready<Infinity?`Statue · ${Math.max(1,Math.ceil((ready-snapshot.now)/1000))} s`:'Statues occupied';
      // The visible floor changes before a rising ghost can always reach its statue.
      else if(floors||World.canBind({...me,y:nearest.y+1},nearest)){
        help=nearest.y+1>me.y?'Space ↑  ·  Statue above':'C ↓  ·  Statue below';
      }else{
        target=nearest;
        help='Bind to a statue';
      }
    }
    else if(inside||World.atCallButton(me)||!me.body||(!me.weapon&&prompt))help='';
    else if(me.reloadAt>snapshot.now)help='Reloading…';
    else if(me.weapon&&!me.mag&&me.reserve)help='R  ·  Reload';
    else if(!me.weapon||!me.mag){
      // Never send a newcomer to a case another player just emptied.
      const items=me.weapon?snapshot.ammo:snapshot.weapons;
      // Outside, round the building before turning in through the open leaves.
      let from=me,first=null,approach=0;
      if(!me.level&&(Math.abs(me.x)>=14||me.z< -12||me.z>30)){
        const bay=World.QUAY_DOORS[me.x<0?0:1],side=Math.sign(bay.x);
        const entry={x:bay.x-side,z:(bay.start+bay.end)/2};
        const corner=Math.abs(me.x)<15&&(me.z< -12||me.z>30);
        if(corner)first={x:side*16,z:me.z<0?-14:32};
        else if(me.z<bay.start+1||me.z>bay.end-1)first={x:side*16,z:entry.z};
        else first=entry;
        approach=hypot(first.x-me.x,first.z-me.z)+hypot(first.x-entry.x,first.z-entry.z);
        from=entry;
      }
      const door=World.OFFICE_DOOR,toDoor=hypot(from.x-door.x,from.z-door.z);
      let distance=Infinity,ready=Infinity;
      for(const item of snapshot.drops??[]){
        if(item.level!==me.level||!(me.weapon?item.rounds:item.weapon&&(item.rounds||me.reserve)))continue;
        const viaDoor=!first&&toDoor>.5&&(item.z-door.z)*(me.z-door.z)<0;
        const d=viaDoor?toDoor+hypot(item.x-door.x,item.z-door.z):hypot(item.x-me.x,item.z-me.z);
        if(d<distance){distance=d;target=viaDoor?door:item}
      }
      if(!onStairFlight(me))for(const item of items){
        if(item.level!==me.level)continue;
        if(item.readyAt){ready=Math.min(ready,item.readyAt);continue}
        // A closer supply behind glass can be a longer trip. Turn towards
        // the item once we're in the opening, before passing its centre.
        const viaDoor=toDoor>.5&&(item.z-door.z)*(from.z-door.z)<0;
        const d=approach+(viaDoor?toDoor+hypot(item.x-door.x,item.z-door.z):hypot(item.x-from.x,item.z-from.z));
        if(d<distance){distance=d;target=first??(viaDoor?door:item)}
      }
      if(target)help=`${me.weapon?'Ammo':'Weapon'} · ${Math.ceil(distance)} m`;
      else if(!me.weapon&&ready<Infinity)help=`Weapon · ${Math.max(1,Math.ceil((ready-snapshot.now)/1000))} s`;
      else if(me.weapon)help='Find ammo';
    }
    // Tab recalls a cue only after its first pulse.
    const apart=separation?now-separation.since:0;
    if(locked&&me.mag&&!(me.reloadAt>snapshot.now)&&apart>=8000&&
       (keys.has('Tab')||(apart-8000)%20000<4000)){
      if(help)help+='\n';
      help+=`${rival.level>me.level?'↑':'↓'}  Rival · ${rival.level?'Floor '+rival.level:'Ground'}`;
    }
    if(target){
      const bearing=atan2(target.x-me.x,me.z-target.z)+me.yaw;
      hint.style.setProperty('--bearing',`${bearing}rad`);
    }
    hint.classList.toggle('pvp-bearing',!!target);
    text(hint,help);
    let dealt=false,lethal=false,hurt;
    for(const event of snapshot.events){
      if(event.owner===me.id&&(event.type==='health'||event.type==='ammo')){
        const heal=event.type==='health';
        (heal?health:mag).animate([{color:heal?'#40ffbb':'#ffb52e',offset:.3},{}],850);
      }
      if(event.type==='hit'&&event.damage>0){
        if(event.owner===me.id)dealt=true;
        if(!event.statue&&event.target===me.id)hurt=event;
      }
      if(event.type==='kill'&&(event.killer===me.id||event.victim===me.id)){
        const won=event.killer===me.id;
        if(won)lethal=true;
        const other=snapshot.players.find(p=>p.id===(won?event.victim:event.killer));
        text(notice,(won?'Eliminated ':'Killed by ')+(other?.name??'player'));
        noticeUntil=now+2300;
      }
    }
    if(lethal||dealt){
      hit.classList.toggle('pvp-lethal',lethal);
      flash(hit,lethal?600:300);
    }
    if(hurt){
      incoming=hurt.incoming;
      damageUntil=now+550;
      damage.classList.toggle('pvp-directional',Number.isFinite(incoming)&&!!me.body);
      flash(damage,550);
    }
    // Turning changes the bearing of this hit, never the point it came from.
    if(now<damageUntil&&Number.isFinite(incoming)){
      damage.firstElementChild.style.rotate=`${incoming+me.yaw}rad`;
    }
    notice.hidden=now>=noticeUntil;
  }
  return {initUI,drawLobby,drawUI,uiError,copyInvite,copyAI};
})();
