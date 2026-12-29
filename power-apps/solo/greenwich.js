// An invented riverside site. West is the long office view, north the stair side.
function greenwich(){
  let seed=1843;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const horizon=532;
  const panorama=canvas(6144,1024,(c,w,h)=>{
    const steel=colour('blue').lerp(graphite,.66),mist=light('yellow',.81);
    const blue=steel.clone().lerp(light('cyan',.5),.34),sunset=light('orange',.54);
    const wash=c.createLinearGradient(0,0,0,horizon);
    wash.addColorStop(0,steel.getStyle());wash.addColorStop(.67,blue.getStyle());
    wash.addColorStop(.92,mist.getStyle());wash.addColorStop(1,sunset.getStyle());
    c.fillStyle=wash;c.fillRect(0,0,w,h);
    const glow=c.createRadialGradient(2780,520,6,2780,520,680);
    glow.addColorStop(0,light('yellow',.92).getStyle());glow.addColorStop(.4,sunset.getStyle());
    glow.addColorStop(1,'transparent');c.globalAlpha=.65;c.fillStyle=glow;c.fillRect(2100,0,1360,horizon);
    for(let i=0;i<620;i++){
      c.globalAlpha=rand()*.06;c.fillStyle=i%2?mist.getStyle():steel.getStyle();
      c.beginPath();c.ellipse(rand()*w,220+rand()*270,8+rand()*148,1+rand()*5,-.02,0,2*PI);c.fill();
    }
    c.globalAlpha=1;
    function tower(x,y,b,tint,pitch,finish){
      const masonry=finish==='masonry',colour=steel.clone().lerp(mist,tint),glass=c.createLinearGradient(x,y,x+b*.1,horizon);
      // Warm dockside masonry sits in front of the cooler glass towers.
      if(masonry)colour.lerp(new T.Color(b>45?0xab8068:0xb5a18a),.78);
      glass.addColorStop(0,colour.clone().lerp(masonry?sunset:blue,masonry?.13:.56).getStyle());
      glass.addColorStop(.5,colour.getStyle());glass.addColorStop(1,colour.clone().multiplyScalar(.54).getStyle());
      c.fillStyle=glass;c.fillRect(x,y,b,horizon-y);
      c.fillStyle=graphite.getStyle();c.globalAlpha=.42;c.fillRect(x+.74*b,y,.26*b,horizon-y);
      if(finish==='pyramid'){
        c.globalAlpha=1;c.beginPath();c.moveTo(x,y);c.lineTo(x+b*.54,y-b*.42);c.lineTo(x+b,y);c.fill();
        c.fillStyle=mist.getStyle();c.beginPath();c.moveTo(x,y);c.lineTo(x+b*.54,y-b*.42);c.lineTo(x+b*.74,y);c.fill();
      }else c.fillRect(x+.11*b,y-3,.57*b,3);
      const warm=light('yellow',.62).getStyle(),cool=mist.getStyle(),shade=ink.getStyle();
      for(let j=y+2;j<horizon;j+=pitch){
        c.globalAlpha=masonry?.14:.41;c.fillStyle=shade;c.fillRect(x,j,b,.84);
        const lit=rand()<.16;
        for(let i=x+1;i<x+b-2;i+=pitch*.74){
          c.globalAlpha=.09+rand()*.28;c.fillStyle=rand()<.47?shade:cool;
          if(masonry){c.fillStyle='#304052';c.globalAlpha+=.46}
          if(rand()<(lit?.58:.073)){c.fillStyle=warm;c.globalAlpha=.38+rand()*.51}
          c.fillRect(i,j+1,pitch*(masonry?.43:.56),pitch*.52);
        }
      }
      c.globalAlpha=.44;c.fillStyle=masonry?'#edd0a8':cool;
      if(masonry){
        c.fillRect(x,y,b*.74,1.5);
        for(let i=x;i<x+b*.74;i+=pitch*2.22)c.fillRect(i,y,1.1,horizon-y);
      }else for(let i=0;i<4;i++)c.fillRect(x+i*b*.245,y,.8,horizon-y);
      c.globalAlpha=1;
    }
    for(let x=0;x<w;){const b=12+rand()*42;tower(x,horizon-18-rand()*60,b,.42+rand()*.16,4);x+=b-1}
    // Canary Wharf: broad office shoulders, the pyramid and slim residential towers.
    for(const [x,b,height] of [[2580,31,167],[2645,36,175],[2718,57,140],[2788,35,214],
      [2816,48,176],[2880,52,208],[2941,63,227],[2999,53,191],[3077,54,151],[3147,40,129],
      [3210,34,183],[3263,32,145],[3308,28,132],[3395,45,92]]){
      tower(x,horizon-height,b,.12+rand()*.21,4.5,x===2941?'pyramid':'glass');
    }
    for(let x=0;x<w;){
      const b=14+rand()*54,low=x>2450&&x<4260;
      const masonry=low?b>20:b>28&&b<61;
      tower(x,horizon-16-rand()*(low?47:108),b,.05+rand()*.26,5+rand()*2,masonry?'masonry':'glass');x+=b+rand()*9;
    }
    // Twelve raking yellow masts and the shallow tensile roof on the peninsula.
    const dome=3810,roof=c.createLinearGradient(0,horizon-95,0,horizon);
    roof.addColorStop(0,white.getStyle());roof.addColorStop(.7,stone.getStyle());roof.addColorStop(1,blue.getStyle());
    c.fillStyle=roof;c.beginPath();c.ellipse(dome,horizon,365,95,0,PI,2*PI);c.fill();
    for(let i=0;i<12;i++){
      const a=2*PI*(i+.21)/12,dx=sin(a)*271,y=horizon-129-25*cos(a);
      c.lineWidth=3.8;c.strokeStyle=brass.getStyle();c.beginPath();
      c.moveTo(dome+dx,horizon-(cos(a)<0?93*Math.sqrt(1-(dx/365)**2):0));c.lineTo(dome+dx*1.11,y);c.stroke();
      for(const side of [-1,1]){
        c.lineWidth=.95;c.strokeStyle=stone.getStyle();c.beginPath();c.moveTo(dome+dx*1.11,y+6);
        c.lineTo(dome+dx*1.1+side*83,horizon);c.stroke();
      }
    }
    for(let x=0;x<w;x+=34)tower(x,horizon-6-rand()*17,34,rand()*.11,5);
    // Broken reflections in horizontal bands, fixed in the world as the player moves.
    const shore=document.createElement('canvas');shore.width=w;shore.height=horizon;
    shore.getContext('2d').drawImage(c.canvas,0,0);
    c.fillStyle=steel.getStyle();c.fillRect(0,horizon,w,h-horizon);
    // Long, broken pools of amber and slate. Keep the two ends of the panorama continuous.
    const sheen=c.createLinearGradient(0,0,w,0);
    for(const [x,tint] of [[0,'#59778a'],[245,'#d4ab76'],[445,'#40637a'],[2380,'#456278'],
      [2790,'#deb084'],[3140,'#526e87'],[3850,'#87aab5'],[5180,'#47687c'],[5620,'#dfae72'],[w,'#59778a']])
      sheen.addColorStop(x/w,tint);
    for(let j=0;j<h-horizon;j++){
      const v=j/(h-horizon),ripple=rand()-.5,offset=ripple*(4+58*v);
      c.globalAlpha=.62*(1-v);c.drawImage(shore,0,horizon-1-Math.floor(.76*j),w,1,offset,horizon+j,w,1);
      c.fillStyle=sheen;c.globalAlpha=(.21+.32*ripple)*(1-.66*v);c.fillRect(0,horizon+j,w,1);
      for(let k=0;k<70;k++){
        c.fillStyle=k%3?ink.getStyle():mist.getStyle();c.globalAlpha=rand()*(.16+.12*v);
        c.fillRect(rand()*w,horizon+j,rand()*(10+v*72),1);
      }
    }
    c.globalAlpha=1;
  });
  panorama.wrapS=T.RepeatWrapping;
  // Project the far shore at a much greater distance than the stone quay.
  // One seamless view replaces four copies of the same block of offices.
  // The 101 m shell represents the far bank, beyond the ferry lane.
  const view=new T.MeshBasicMaterial({map:panorama,side:T.BackSide,fog:false,depthWrite:false});
  const tide={value:0};
  view.onBeforeCompile=shader=>{
    shader.uniforms.tide=tide;
    shader.vertexShader='varying vec3 sight; varying float eyeHeight;\n'+shader.vertexShader
      .replace('#include <project_vertex>',`#include <project_vertex>
        sight=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;
        eyeHeight=cameraPosition.y-modelMatrix[3].y;`);
    shader.fragmentShader=panoramaSampling+'uniform float tide; varying vec3 sight; varying float eyeHeight;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        float azimuth=atan(-sight.x,sight.z)/6.2831853;
        float altitude=atan(sight.y,length(sight.xz))+(eyeHeight+3.)/620.;
        // The last 492 rows cover just half a radian. Ease steeper water
        // rays into that range instead of stretching the final row upstairs.
        float depth=max(0.,-altitude-.12);
        altitude+=depth*depth/(depth+.47);
        vec2 uvRiver=vec2(azimuth,1.-${horizon}./1024.+altitude*.955);
        // Anchor the ripples to the panorama and keep its original mip footprint.
        vec2 sampleUV=uvRiver;
        if(altitude<-.004){
          float a=azimuth*6.2831853, y=-altitude*978.;
          float swell=sin(13.*a+.073*y-.46*tide);
          float ripple=sin(37.*a-.29*y+.83*tide+1.3*swell);
          float crossWave=sin(61.*a+.47*y+.57*tide-.8*swell);
          sampleUV+=smoothstep(4.,46.,y)*vec2((2.2*ripple+1.3*crossWave)/6144.,
            (.24*swell+.16*ripple)/1024.);
        }
        diffuseColor*=samplePanorama(map,sampleUV,uvRiver);`);
  };
  const river=put(sky,new T.SphereGeometry(101,48,24),view,0,0,0);
  river.onBeforeRender=()=>{tide.value=elapsed};
  river.name='Thames · Greenwich Peninsula';
  // The middle row of the broadside is the waterline, three metres below G.
  const cat=canvas(512,96,(c,w)=>{
    function shape(fill,points){
      c.fillStyle=fill;c.beginPath();
      for(const [x,y] of points)c.lineTo(x,y);
      c.closePath();c.fill();
    }
    shape('#607788',[[197,37],[487,34],[466,46],[205,46]]);
    shape('#e1e1d6',[[194,37],[218,19],[392,19],[426,32],[474,34],[460,43],[194,43]]);
    shape('#334f62',[[213,33],[224,22],[391,22],[414,32]]);
    c.fillStyle='#9cabb0';for(let x=238;x<391;x+=18)c.fillRect(x,22,2,11);
    c.fillStyle='#e7bd84';for(const x of [244,298,352])c.fillRect(x,23,8,4);
    shape('#e1e1d6',[[333,20],[339,12],[383,12],[395,20]]);
    c.fillStyle='#435b69';c.fillRect(345,13,39,5);c.fillRect(214,18,113,2);c.fillRect(312,8,3,11);
    shape('#354e63',[[187,37],[424,37],[470,35],[445,48],[198,48]]);
    c.fillStyle='#b78159';c.fillRect(198,37,228,2);
    for(let j=0;j<36;j++){
      c.globalAlpha=.32*(1-j/36);c.drawImage(c.canvas,0,47-j,w,1,7*sin(j*13),48+j,w,1);
    }
    c.globalAlpha=1;
    shape('#e2eff388',[[176,49],[197,45],[235,48],[202,50]]);
    shape('#f6f7ed99',[[398,49],[448,44],[458,47],[441,49]]);
  });
  const ferry=put(sky,plane,new T.MeshBasicMaterial({map:cat,transparent:true,depthWrite:false,fog:false}),0,-3,-111);
  ferry.scale.set(32,6,1);
  ferry.layers.set(1); // Keep it out of the cached floor mirror.
  // Only the wash envelope follows the stern. Crests slip back through it
  // in river coordinates, spreading across the horizontal water surface.
  const wash=put(sky,plane,new T.MeshBasicMaterial({color:0xe2eff3,transparent:true,depthWrite:false,fog:false}),0,-3,-111);
  wash.rotation.x=-PI/2;wash.scale.set(32,22,1);wash.layers.set(1);wash.renderOrder=-1;
  wash.material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 trail;\n'+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
      trail=vec3((.5-position.x)*32.,position.y*22.,(modelMatrix*vec4(position,1.)).x);`);
    shader.fragmentShader='varying vec3 trail;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      float d=trail.x, z=trail.y, x=trail.z+.14*d;
      float ripple=sin(1.7*x+.83*z)+.55*sin(3.3*x-2.1*z);
      float edge=abs(z)-.6-.27*d-.34*ripple;
      float crest=1.-smoothstep(.15,1.45,abs(edge));
      float churn=1.-smoothstep(.4,1.9+.16*d,abs(z+.36*ripple));
      float foam=clamp(.64+.29*ripple+.22*sin(4.7*z+.88*x),.06,1.);
      diffuseColor.a*=smoothstep(0.,1.8,d)*(1.-smoothstep(2.,32.,d))*foam*
        (.51*crest+.42*churn*(1.-smoothstep(0.,19.,d)));`);
  };
  // Use simulation time, before frustum culling. Both ends disappear in
  // haze well before the loop resets, including through the side windows.
  ferry.updateMatrix=function(){
    this.position.x=(elapsed*4.2+119)%300-150;
    this.material.opacity=.84*(1-T.MathUtils.smoothstep(Math.abs(this.position.x),76,98));
    this.visible=this.material.opacity>0;
    wash.position.x=this.position.x-18.5;
    wash.material.opacity=this.material.opacity;wash.visible=this.visible;
    T.Mesh.prototype.updateMatrix.call(this);
  };
  // Bake the staggered flags, sett margins and contact shadows once, at 16 px/m.
  const edge=new T.Group(),iron=new T.Color(0x26383c),teak=new T.Color(0xb47748);
  const ring=new T.TorusGeometry(.28,.066,6,24),band=new T.TorusGeometry(.28,.069,6,2,PI/6);
  const paving=canvas(768,960,(c,w,h)=>{
    c.fillStyle='#777670';c.fillRect(0,0,w,h);
    for(let y=0;y<h;y+=12)for(let x=y%24?-10:0;x<w;x+=20){
      c.fillStyle=stone.clone().multiplyScalar(.82+.16*rand()).getStyle();
      c.fillRect(x+.45,y+.45,19.55,11.55);
    }
    c.fillStyle=ink.getStyle();
    for(let i=0;i<26000;i++){c.globalAlpha=rand()*.12;c.fillRect(rand()*w,rand()*h,1,1)}
    c.globalAlpha=1;c.translate(w/2,h/2);c.scale(16,16);
    for(let side=0;side<4;side++){
      // Local +Z points out to the river. Return each course into the next corner.
      const a=side%2?30:24,b=side%2?24:30,run=new T.Group();
      run.rotation.y=side*PI/2;edge.add(run);
      function part(x,y,z,w,h,d,color,metalness=.48,roughness=.38){
        const m=put(run,cube,{color,metalness,roughness},x,y,b-z);
        m.scale.set(w,h,d);
      }
      c.fillStyle='#656764';c.fillRect(-a,b-2.875,2*a,.5);
      for(let i=-2*a;i<2*a;i++){
        c.fillStyle=rand()<.5?'#96938b':'#a4a096';c.fillRect(i/2,b-2.82,.45,.39);
      }
      c.fillStyle='#787670';c.fillRect(-a,b-.69,2*a,.25);
      for(let x=-a;x<a;x+=2){
        const cut=x===a-2?.5:0;
        part(x+1-cut/2,-.245,.25,1.98-cut,.27,.5,stone.clone().multiplyScalar(.56+.12*rand()),0,.84);
        part(x+.25,-.04,.25,.15,.14,.15,iron);
        part(x+.25,.43,.25,.066,.97,.066,iron);
        part(x+.25,.836,.25,.094,.044,.094,brass);
      }
      for(const y of [.16,.52])part(0,y,.25,2*a-.5,.031,.031,iron);
      part(0,.88,.25,2*a-.5,.057,.074,iron);
      // Slatted seats on cast feet, set back from the rail for the riverside walk.
      for(let x=-15;x<a-4;x+=12){
        c.save();c.translate(x,b-3.55);c.scale(1.54,.68);
        const shade=c.createRadialGradient(0,0,0,0,0,1);
        shade.addColorStop(0,'#171921b0');shade.addColorStop(1,'#17192100');
        c.fillStyle=shade;c.fillRect(-1,-1,2,2);c.restore();
        for(const dx of [-.79,.79]){
          part(x+dx,-.035,3.55,.095,.39,.46,iron);
          part(x+dx,.35,3.76,.058,.55,.09,iron);
          part(x+dx,.388,3.55,.065,.054,.46,iron);
          part(x+dx,.29,3.35,.047,.16,.047,iron);
        }
        for(let j=0;j<4;j++)part(x,.185,3.35+j*.12,2.12,.068,.104,teak,0,.68);
        for(let j=0;j<3;j++)part(x,.31+j*.137,3.82,2.12,.116,.045,teak,0,.68);
      }
      const buoy=put(run,ring,{color:new T.Color(0xde5929),roughness:.58,metalness:0},2.25,.48,b-.37);
      for(let i=0;i<4;i++)put(buoy,band,{color:white,roughness:.61,metalness:0},0,0,0).rotation.z=PI/6+i*PI/2;
      c.rotate(-PI/2);
    }
  });
  const quay=put(sky,quaySurface(),new T.MeshStandardMaterial({map:paving,color:metal,side:T.FrontSide}),0,0,9);
  quay.rotation.x=-PI/2;quay.scale.set(48,60,1);
  // A timber mooring dolphin off the gallery. Its white heads clear the
  // rail from G but stay below the distant shore. Local Z starts at 9 m.
  const berth=14,pile={color:new T.Color(0x201d1a),metalness:0,roughness:.86};
  for(const x of [berth-2,berth,berth+2]){
    put(edge,cylinder,pile,x,-1.28,42).scale.set(.46,3.44,.46);
    put(edge,cylinder,{...pile,color:stone},x,.63,42).scale.set(.47,.38,.47);
    put(edge,cylinder,{...pile,color:iron},x,.86,42).scale.set(.5,.08,.5);
  }
  for(const y of [-1.93,-.43])put(edge,cube,pile,berth,y,41.74).scale.set(4.8,.24,.21);
  for(const s of [-1,1]){
    const brace=put(edge,cube,{...pile,color:bronze},berth+s,-1.18,41.74);
    brace.rotation.z=s*.59;brace.scale.set(2.34,.165,.18);
  }
  // Static broken reflections on the river plane. At 32 × 24 px/m the
  // middle pile meets the patch at (160,104), 1 m from its far edge.
  const wake=canvas(256,128,(c,w,h)=>{
    for(let y=0;y<h;y++){
      const v=y/h;
      c.globalAlpha=rand()*.57*Math.min(1,4*v,6*(1-v));
      c.fillStyle=y<30?'#deb987':'#213647';
      for(const x of [96,160,224])c.fillRect(x+(y-104)*.72+rand()*20-21,y,10+rand()*23,1);
    }
  });
  const pool=put(sky,plane,new T.MeshBasicMaterial({map:wake,transparent:true,depthWrite:false,fog:false}),berth-1,-3,52-64/24);
  pool.rotation.x=-PI/2;pool.scale.set(8,128/24,1);
  // Share the display finish batcher; keep the quay out of the shadow pass.
  put(sky,caseGeometry(edge),steel,0,.23,9);
}
