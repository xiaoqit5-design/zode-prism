/* Zcode Prism · 2026-12-31. Canvas characters and locally bundled photo-inspired pet atlases.
 * Real cats use transparent painted animation frames; procedural art remains an offline fallback. */
const animePets=(()=>{
  const crawlKinds=new Set(['pikachu','xiaoman','xiaohu','xiaoxin','xiaokui','shijiu']);
  const atlasSources=typeof ZCODE_PET_ATLASES==='object'?ZCODE_PET_ATLASES:{};
  const atlases=new Map(),atlasBounds=new Map();
  function measureAtlas(img,columns=4,rows=2){
    const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0);
    const pixels=ctx.getImageData(0,0,c.width,c.height).data,sw=c.width/columns,sh=c.height/rows;
    return Array.from({length:columns*rows},(_,cell)=>{const x0=Math.ceil(cell%columns*sw),x1=Math.floor((cell%columns+1)*sw),y0=Math.ceil(Math.floor(cell/columns)*sh),y1=Math.floor((Math.floor(cell/columns)+1)*sh);let l=x1,r=x0,t=y1,b=y0;
      for(let y=y0;y<y1;y+=2)for(let x=x0;x<x1;x+=2)if(pixels[(y*c.width+x)*4+3]>150){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}
      return r>l?{x:Math.max(x0,l-2),y:Math.max(y0,t-2),w:Math.min(x1,r+3)-Math.max(x0,l-2),h:Math.min(y1,b+3)-Math.max(y0,t-2)}:{x:x0,y:y0,w:x1-x0,h:y1-y0};
    });
  }
  if(typeof Image!=='undefined')for(const [kind,url]of Object.entries(atlasSources)){
    const img=new Image();img.onload=()=>{atlasBounds.set(kind,measureAtlas(img,kind==='cat-jumps'?8:4,kind==='cat-jumps'?5:2));if(typeof doc!=='undefined')doc.dispatchEvent(new Event('zcode-prism-pet-art-ready'));};img.src=url;atlases.set(kind,img);
  }
  function idlePose(elapsed){
    return !Number.isFinite(elapsed)||elapsed<2500?'idle':'crawl';
  }
  function bounceStep(x,dir,lo,hi,step){
    dir=dir<0?-1:1;x=Math.max(lo,Math.min(hi,x));
    if(hi-lo<2)return {x:(lo+hi)/2,dir,edge:null};
    const next=x+dir*Math.max(0,step);
    // Turn only while travelling OUTWARD into an endpoint, never merely
    // because the current position is still within a tolerance band.
    if(dir<0&&next<=lo)return {x:lo,dir:1,edge:'left'};
    if(dir>0&&next>=hi)return {x:hi,dir:-1,edge:'right'};
    return {x:next,dir,edge:null};
  }
  function stepPatrol(state,{x,dir,lo,hi,dt=100,speed=1.2}){
    dt=Math.max(0,Math.min(500,dt));
    if(!state.phase){Object.assign(state,{phase:'cruise',legs:0,walkMs:0,sleepLeftMs:0,sleepMs:0});if(x<=lo)dir=1;else if(x>=hi)dir=-1;}
    if(hi-lo<2)return {x:(lo+hi)/2,dir:dir<0?-1:1,pose:'loaf'};
    if(state.phase==='sleep'){
      state.sleepLeftMs=Math.max(0,state.sleepLeftMs-dt);
      if(state.sleepLeftMs>0)return {x,dir,pose:'sleep'};
      Object.assign(state,{phase:'cruise',legs:0,walkMs:0});
    }
    const step=speed*dt/100;
    state.walkMs+=dt;
    const next=bounceStep(x,dir,lo,hi,step);
    if(next.edge){
      state.legs=1;state.phase='sleep';state.sleepMs=state.sleepLeftMs=Math.max(100,state.walkMs);
      return {...next,pose:'sleep'};
    }
    return {...next,pose:'crawl'};
  }
  function planCrabHop({x,dir,lo,hi,crabs}){
    dir=dir<0?-1:1;
    const candidates=crabs.map(c=>({...c,gap:(c.x-x)*dir,closing:12-(c.v||0)*dir}))
      .filter(c=>c.gap>42&&c.gap<125&&c.closing>0&&(c.gap-50)/c.closing<2.5).sort((a,b)=>a.gap-b.gap);
    const crab=candidates[0];if(!crab)return null;
    const predicted=crab.x+(crab.v||0)*1.22;
    const endX=Math.max(lo,Math.min(hi,predicted+dir*56));
    if((endX-predicted)*dir<40)return {kind:'yield',crabId:crab.id,dir};
    return {kind:'hop',crabId:crab.id,dir,startX:x,prepX:Math.max(lo,Math.min(hi,x-dir*2)),endX,elapsed:0,peak:44};
  }
  function sampleCrabHop(hop,dt){
    hop.elapsed+=Math.max(0,Math.min(120,dt));const t=hop.elapsed,dir=hop.dir,prepX=hop.prepX??hop.startX-dir*2;
    if(t<320){const p=t/320;return {x:hop.startX+(prepX-hop.startX)*p,y:0,rot:0,pose:'jumpCrouch',progress:p,done:false};}
    if(t<1220){const p=(t-320)/900,start=prepX;return {x:start+(hop.endX-start)*p,y:-4*hop.peak*p*(1-p),rot:dir*(-9+18*p),pose:p<.18?'jumpLaunch':'jumpAir',progress:p,done:false};}
    const p=Math.min(1,(t-1220)/220);return {x:hop.endX,y:0,rot:dir*9*(1-p)||0,pose:'jumpLand',progress:p,done:p>=1};
  }
  const palettes={
    doraemon:{'#':'#00a4e3',s:'#0087bd',o:'#273642'},
    pikachu:{'#':'#ffda43',s:'#dcaa30',o:'#59412e'},
    totoro:{'#':'#90988e',s:'#69786e',o:'#36433d'},
    xiaohu:{'#':'#a49a8c',s:'#857a6d',o:'#2e2824'},
    xiaoman:{'#':'#dca15d',s:'#bb7940',o:'#70482e'},
    xiaokui:{'#':'#f5f0e6',s:'#d69350',o:'#353238'},
    xiaoxin:{'#':'#f4f1e7',s:'#968271',o:'#4c403c'},
    shijiu:{'#':'#ead0a2',s:'#cda56c',o:'#725b42'},
  };
  const cache=new Map();
  function brush(ctx){
    const path=(d,fill,stroke='#293b44',width=2.2)=>{
      const p=new Path2D(d);if(fill){ctx.fillStyle=fill;ctx.fill(p);}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke(p);}
    };
    const oval=(x,y,rx,ry,fill,stroke='#293b44',width=2.2)=>{
      ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);
      if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}
    };
    return {path,oval};
  }
  function doraemon(ctx,s){
    const {path,oval}=brush(ctx),blue='#04a5e3',shade='#0089c5',ink='#2d3c47',white='#fffef9';
    // Feet, torso and arms sit behind the broad circular head.
    oval(69,s.walking&&s.step?176:181,23,9,white,ink);oval(112,s.walking&&!s.step?176:181,23,9,white,ink);
    path('M55 117 C49 132 51 159 58 173 Q89 188 123 173 C131 152 130 130 121 117Z',blue,ink);
    path('M116 126 Q130 146 119 171 Q112 177 104 178 L107 128Z',shade,null);
    if(s.happy){
      path('M58 126 Q43 111 30 101 L19 112 Q32 140 54 145Z',blue,ink);oval(22,101,13,13,white,ink);
      path('M121 126 Q138 111 151 101 L163 112 Q150 139 128 144Z',blue,ink);oval(158,101,13,13,white,ink);
    }else{
      path('M56 125 Q39 125 32 146 L48 154 Q57 145 62 139Z',blue,ink);oval(35,151,13,12,white,ink);
      path('M123 125 Q141 127 147 146 L131 154 Q125 145 119 139Z',blue,ink);oval(145,151,13,12,white,ink);
    }
    oval(90,146,32,29,white,ink,1.8);
    path('M68 143 H113 Q111 165 91 166 Q71 165 68 143Z',white,ink,2.1);
    // A wide blue disk with a large white lower face, rather than stacked ovals.
    oval(90,66,55,54,blue,ink,2.4);
    path('M118 20 C149 39 151 81 128 105 Q118 115 102 118 C137 104 146 59 118 20Z',shade,null);
    path('M49 53 C54 38 72 37 90 39 C109 36 127 39 133 54 C146 82 126 114 90 115 C54 114 34 84 49 53Z',white,ink,1.8);
    if(s.closed){
      path('M68 51 Q77 42 85 51',null,ink,2.5);path('M95 51 Q104 42 113 51',null,ink,2.5);
    }else{
      oval(78,46,12,16,white,ink,1.8);oval(102,46,12,16,white,ink,1.8);
      oval(82,49,3,5,ink,null);oval(98,49,3,5,ink,null);
    }
    oval(90,65,8,7.5,'#ed4c50',ink,1.8);oval(87.5,62.5,2.2,1.8,'#fff7ec',null);
    path('M90 73 V89',null,ink,1.8);
    if(s.happy){
      path('M59 85 Q90 101 121 85 Q115 110 90 111 Q65 110 59 85Z','#9a2636',ink,1.8);
      path('M74 105 Q90 94 107 105 Q90 115 74 105Z','#f77f83',null);
    }else path('M59 85 Q67 105 90 105 Q113 105 121 85',null,ink,2.1);
    for(const d of ['M48 72 L73 79','M45 84 H72','M49 96 L73 89','M107 79 L132 72','M108 84 H136','M107 89 L132 96'])path(d,null,ink,1.6);
    path('M55 117 Q89 125 125 117 L125 123 Q90 132 55 123Z','#ee5158',ink,1.8);
    oval(90,128,9.5,9.5,'#ffd447',ink,1.7);
    path('M82 125 H98 M89 131 V137',null,'#906c27',1.4);oval(90,130,2.2,1.6,'#65582e',null);
    if(s.winter){
      path('M43 34 Q57 3 106 9 Q126 8 139 25 L128 38 Q86 22 45 43Z','#df5865',ink,1.7);
      path('M44 33 Q83 20 129 32 L130 42 Q85 30 43 44Z',white,ink,1.5);oval(137,22,7,7,white,ink,1.4);
    }
  }
  function pikachu(ctx,s){
    const {path,oval}=brush(ctx),yellow='#ffdd48',shade='#e6b431',ink='#59452f';
    // The angular bolt is drawn first and remains visible beside the torso.
    path('M115 155 L139 131 L126 116 L153 92 L173 106 L155 126 L168 141 L138 164 L126 176Z',yellow,ink,2.2);
    path('M115 155 L129 147 L141 159 L126 176 L118 174Z','#a76c43',ink,1.8);
    path('M48 76 C38 59 26 29 31 8 C49 18 61 45 65 67Z',yellow,ink,2.3);
    path('M31 8 Q45 15 52 32 Q44 39 36 34 Q29 18 31 8Z','#493b31',null);
    path('M102 66 C105 42 115 15 132 7 C135 28 124 56 115 77Z',yellow,ink,2.3);
    path('M132 7 Q135 24 127 39 Q118 37 113 31 Q122 13 132 7Z','#493b31',null);
    oval(84,141,39,43,yellow,ink,2.3);
    path('M109 109 Q131 143 112 174 Q103 184 91 184 Q119 167 109 109Z',shade,null);
    path('M64 172 Q54 173 47 183 Q48 190 68 186 L76 177Z',yellow,ink,2.1);
    path('M102 173 Q115 172 126 182 Q125 190 105 186 L95 178Z',yellow,ink,2.1);
    path('M51 184 L55 179 M59 185 L62 180 M114 185 L111 180 M122 183 L117 179',null,'#b58932',1.2);
    if(s.walking){ctx.save();ctx.translate(s.step?1:-1,-1);}
    // Rounded cheeks and a slightly tapered crown preserve the anime silhouette.
    path('M41 94 C36 75 50 58 68 57 Q83 51 99 57 C120 55 132 74 127 94 Q131 111 111 122 Q84 133 59 122 Q36 112 41 94Z',yellow,ink,2.3);
    path('M121 74 Q134 102 111 118 Q100 125 89 125 Q119 116 121 74Z','#f5ca3d',null);
    if(s.closed){
      path('M61 89 Q68 83 75 89 M95 89 Q102 83 109 89',null,ink,2.8);
    }else{
      oval(68,87,5.5,7,'#38312c',null);oval(102,87,5.5,7,'#38312c',null);
      oval(66.5,84.5,1.9,2.5,'#fffef8',null);oval(100.5,84.5,1.9,2.5,'#fffef8',null);
    }
    oval(49,105,9,8.5,'#ed654b',null);oval(120,105,9,8.5,'#ed654b',null);
    path('M81 97 Q85 94 89 97 L85 100Z',ink,null);
    if(s.happy){
      path('M74 106 Q85 113 97 106 Q93 123 85 124 Q77 122 74 106Z','#954339',ink,1.6);
      path('M79 120 Q85 112 92 120 Q85 127 79 120Z','#f69683',null);
    }else path('M74 107 Q79 113 85 107 Q91 113 97 107',null,ink,1.9);
    if(s.walking)ctx.restore();
    if(s.happy){
      path('M55 130 Q38 117 29 128 Q30 140 48 148 Q58 146 60 138Z',yellow,ink,2.1);
      path('M113 131 Q129 116 138 126 Q137 140 119 149 Q109 146 108 138Z',yellow,ink,2.1);
    }else{
      path('M58 127 Q46 131 53 147 Q58 153 64 149 L69 137',yellow,ink,2.1);
      path('M108 127 Q121 131 115 147 Q110 153 104 149 L99 137',yellow,ink,2.1);
    }
    if(s.winter){path('M54 124 Q85 137 116 123 L118 131 Q84 144 52 133Z','#d95d64',ink,1.6);path('M101 134 L115 133 L118 158 L107 160Z','#d95d64',ink,1.6);}
  }
  function totoro(ctx,s){
    const {path,oval}=brush(ctx),grey='#929a90',shade='#788579',ink='#36453e',cream='#efe9cf';
    // Narrow pointed ears flow into one continuous pear-shaped body.
    path('M49 68 Q48 35 59 9 Q71 24 72 63Z',grey,ink,2.4);
    path('M108 62 Q110 32 122 8 Q132 31 131 69Z',grey,ink,2.4);
    path('M55 55 Q55 29 60 19 Q65 36 66 54Z','#aeb5a4',null);
    path('M116 53 Q117 31 122 20 Q127 36 126 58Z','#aeb5a4',null);
    path('M47 68 Q57 49 90 49 Q123 49 135 70 C158 93 166 145 145 170 Q129 188 90 188 Q51 188 34 170 C13 145 23 94 47 68Z',grey,ink,2.5);
    path('M129 62 Q164 89 160 139 Q158 171 137 181 Q127 186 115 187 Q150 159 143 118 Q142 84 129 62Z',shade,null);
    oval(90,135,46,44,cream,ink,1.8);
    path('M126 111 Q148 138 126 165 Q110 180 90 179 Q126 168 126 111Z','#e2dcc0',null);
    const chevron=(x,y,size)=>path(`M${x-size} ${y+4} Q${x-2} ${y-2} ${x} ${y-3} Q${x+2} ${y-2} ${x+size} ${y+4}`,null,'#7d8977',3.7);
    for(const x of [69,90,111])chevron(x,112,5.5);
    for(const x of [59,80,101,122])chevron(x,131,5);
    if(s.happy){
      path('M39 107 Q23 98 17 113 Q19 136 37 146',grey,ink,2.3);path('M141 107 Q156 98 163 113 Q161 136 143 146',grey,ink,2.3);
    }else{
      path('M37 111 Q23 127 29 148 Q32 156 39 158',grey,ink,2.3);path('M143 111 Q158 127 151 148 Q148 156 141 158',grey,ink,2.3);
    }
    if(s.closed){path('M60 81 Q67 77 74 81 M106 81 Q113 77 120 81',null,ink,2.2);}
    else{oval(67,79,7.2,7,'#fbfbef',ink,1.3);oval(113,79,7.2,7,'#fbfbef',ink,1.3);oval(67.5,80,2.1,2.6,ink,null);oval(112.5,80,2.1,2.6,ink,null);}
    path('M82 91 Q90 87 98 91 L90 97Z',ink,null);
    for(const d of ['M49 94 L24 89','M49 99 L20 100','M50 104 L26 111','M131 94 L156 89','M131 99 L160 100','M130 104 L154 111'])path(d,null,ink,1.4);
    if(s.happy){
      path('M57 100 Q90 112 123 100 Q116 121 90 120 Q64 121 57 100Z','#faf9ec',ink,1.8);
      for(const x of [69,80,91,102,113])path(`M${x} 106 L${x-1} 116`,null,'#747b6d',1);
    }else path('M81 103 Q90 106 99 103',null,ink,1.3);
    oval(59,s.walking&&s.step?180:185,16,5,shade,ink,1.9);oval(121,s.walking&&!s.step?180:185,16,5,shade,ink,1.9);
    if(s.winter){path('M48 106 Q90 120 132 106 L133 115 Q89 130 47 115Z','#c96165',ink,1.6);path('M113 118 L127 117 L133 142 L120 145Z','#c96165',ink,1.6);}
  }
  // 小虎: a grey-brown mackerel tabby kitten drawn from the owner's photograph, with a cream muzzle and
  // chest, ringed tail and a pink ruffled collar. Proportions and lines are newly authored.
  function xiaohu(ctx,s){
    const {path,oval}=brush(ctx),coat='#a49a8c',shade='#857a6d',stripe='#574e47',cream='#f1e9dc',ink='#2e2824',pink='#e3a7a4';
    const stroke=(d,color,width)=>{ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke(new Path2D(d));};
    // A rounded limb: an ink under-stroke yields a continuous outline around the round caps.
    const limb=(d,color)=>{stroke(d,ink,14);stroke(d,color,10);};
    if(s.walking){ctx.save();ctx.translate(0,s.step?-2:0);}
    // Ears sit behind the head.
    path('M52 54 C44 36 40 22 42 10 C56 16 68 26 76 36Z',coat,ink,2.4);path('M54 46 C49 34 47 26 48 18 C57 24 63 30 68 37Z',pink,null);
    path('M128 54 C136 36 140 22 138 10 C124 16 112 26 104 36Z',coat,ink,2.4);path('M126 46 C131 34 133 26 132 18 C123 24 117 30 112 37Z',pink,null);
    // Sitting torso: narrow shoulders, wide haunches, tabby bars on the flanks.
    path('M66 112 C46 128 30 160 40 186 C56 194 124 194 140 186 C150 160 134 128 114 112Z',coat,ink,2.5);
    path('M112 114 C132 130 146 160 138 184 Q130 190 118 190 C134 170 130 140 112 114Z',shade,null);
    for(const d of ['M40 152 Q50 154 58 160','M36 166 Q48 168 56 174','M140 152 Q130 154 122 160','M144 166 Q132 168 124 174'])stroke(d,stripe,3.6);
    // A ringed tail loops around the right hind foot; its start hides behind that foot and the tip rests in front.
    const tail=[['M122 170 C140 170 150 176 146 182',coat],['M146 182 C140 186 130 186 122 184',stripe]];
    for(const [d] of tail)stroke(d,ink,15);
    for(const [d,color] of tail)stroke(d,color,11);
    oval(62,188,9.5,4.5,coat,ink,2);oval(122,184,10,4.5,coat,ink,2);
    for(const [d,color] of [['M122 184 C116 183 111 182 107 180',coat],['M107 180 Q104 178 103 175',stripe]]){stroke(d,ink,15);stroke(d,color,11);}
    path('M74 112 Q90 104 106 112 Q112 140 90 150 Q68 140 74 112Z',cream,ink,1.6);
    if(s.happy){
      // Both front paws lift beside the chest.
      limb('M70 138 Q58 134 52 126',coat);limb('M110 138 Q122 134 128 126',coat);
      oval(50,124,8,8,cream,ink,2.2);oval(130,124,8,8,cream,ink,2.2);
    }else{
      for(const l of [72,108]){
        const r=l+14;
        path(`M${l} 136 C${l-2} 158 ${l-2} 176 ${l+1} 188 Q${l+7} 192 ${r} 188 C${r+2} 170 ${r+1} 150 ${r} 136Z`,coat,ink,2.3);
        path(`M${l+1} 180 Q${l+7} 184 ${r} 180 L${r} 188 Q${l+7} 192 ${l+1} 188Z`,cream,null);
        stroke(`M${l+2} 150 H${r-2}`,stripe,3);stroke(`M${l+2} 162 H${r-2}`,stripe,3);
      }
    }
    // The ruffled collar is the recognisable detail from the photograph: a pink band behind a row of
    // overlapping scallops.
    path('M60 104 Q90 122 120 104 L124 114 Q90 136 56 114Z','#ee9cb7',ink,2);
    for(const [x,y] of [[62.8,117.8],[73.7,122.5],[84.6,124.7],[95.4,124.7],[106.3,122.5],[117.2,117.8]]){
      oval(x,y+2,7,5.5,'#fbd3e0',ink,1.4);
    }
    // Round head with a wide forehead; the chin rests just above the collar.
    path('M90 24 C118 24 138 44 140 68 C142 94 124 112 90 113 C56 112 38 94 40 68 C42 44 62 24 90 24Z',coat,ink,2.5);
    path('M118 30 C140 46 146 86 124 104 Q112 111 100 112 C134 98 138 58 118 30Z',shade,null);
    for(const d of ['M68 32 Q76 36 82 48','M112 32 Q104 36 98 48','M90 24 L90 42'])stroke(d,stripe,4);
    for(const d of ['M42 66 Q52 68 60 68','M42 78 Q52 80 60 80','M138 66 Q128 68 120 68','M138 78 Q128 80 120 80'])stroke(d,stripe,3.4);
    oval(70,66,17,14,'#c9c0b2',null);oval(110,66,17,14,'#c9c0b2',null);
    path('M64 82 Q90 74 116 82 Q120 102 90 109 Q60 102 64 82Z',cream,null);
    if(s.closed){
      path('M58 70 Q70 78 82 70',null,ink,2.6);path('M98 70 Q110 78 122 70',null,ink,2.6);
    }else if(s.happy){
      path('M58 72 Q70 60 82 72',null,ink,2.8);path('M98 72 Q110 60 122 72',null,ink,2.8);
    }else{
      for(const x of [70,110]){
        oval(x,70,12.5,13.5,'#f7f2e9',ink,2);oval(x+1,71,9,10.5,'#7b5533',null);oval(x+1,71,4.5,7,'#1d1815',null);
        oval(x-3,66,2.8,3.2,'#fff',null);oval(x+5,75,1.3,1.5,'#ffffffaa',null);
      }
    }
    path('M84 88 Q90 84 96 88 L90 95Z','#d98a86',ink,1.8);oval(88,87,1.5,1.1,'#f6c9c5',null);
    if(s.happy){
      path('M74 98 Q90 92 106 98 Q102 112 90 112 Q78 112 74 98Z','#a03d48',ink,1.8);oval(90,108,6,3.6,'#f4908f',null);
    }else{path('M90 95 Q84 102 78 98',null,ink,1.9);path('M90 95 Q96 102 102 98',null,ink,1.9);}
    for(const d of ['M60 88 L38 84','M60 93 L36 93','M60 98 L38 102','M120 88 L142 84','M120 93 L144 93','M120 98 L142 102'])path(d,null,ink,1.4);
    if(s.winter){
      // A knitted scarf takes the place of the collar in winter.
      path('M58 104 Q90 122 122 104 L126 114 Q90 134 54 114Z','#d95d64',ink,2);path('M104 122 L118 120 L124 150 L110 152Z','#d95d64',ink,2);
      path('M112 152 L112 158 M118 151 L118 157',null,'#d95d64',2.6);
    }
    if(s.walking)ctx.restore();
  }
  // 小满: orange mackerel tabby, authored from the owner's two photo collections.
  // Long ears, olive amber eyes, a pale muzzle and belly, M forehead and ringed tail.
  function xiaoman(ctx,s){
    const {path,oval}=brush(ctx),coat='#dda35f',shade='#bd7c42',stripe='#a16333',cream='#f7dfb4',ink='#754b32',pink='#db9b94';
    const line=(d,color=ink,w=2)=>path(d,null,color,w);
    const tail=(d)=>{line(d,ink,14);line(d,coat,10);};
    function face(cx,cy,scale=1){
      ctx.save();ctx.translate(cx,cy);ctx.scale(scale,scale);
      path('M-37 -13 Q-48 -38 -42 -57 Q-20 -50 -12 -33Z',coat,ink,2);
      path('M37 -13 Q48 -38 42 -57 Q20 -50 12 -33Z',coat,ink,2);
      path('M-36 -24 L-38 -47 Q-24 -42 -20 -30Z',pink,null);
      path('M36 -24 L38 -47 Q24 -42 20 -30Z',pink,null);
      path('M0 -37 C27 -39 45 -20 47 2 Q49 29 24 37 Q0 48 -24 37 Q-49 29 -47 2 C-45 -20 -27 -39 0 -37Z',coat,ink,2);
      path('M32 -23 Q54 6 34 27 Q23 38 11 39 Q43 13 32 -23Z',shade,null);
      // Distinct pale eye rims and M-shaped forehead, with tapered cheek markings.
      for(const d of ['M-25 -31 L-15 -14 L-8 -27','M25 -31 L15 -14 L8 -27','M-3 -36 L-1 -18','M3 -36 L1 -18'])line(d,stripe,3.4);
      for(const d of ['M-44 -3 L-30 4 L-42 5','M-44 11 L-29 16 L-40 19','M44 -3 L30 4 L42 5','M44 11 L29 16 L40 19'])path(d,stripe,null);
      for(const x of [-19,19]){
        if(s.closed)line(`M${x-10} 5 Q${x} 12 ${x+10} 5`,ink,2.5);
        else if(s.happy)line(`M${x-10} 7 Q${x} -3 ${x+10} 7`,ink,2.5);
        else{
          path(`M${x-12} 4 Q${x} -9 ${x+12} 3 Q${x+4} 17 ${x-12} 4Z`,'#fff3dc',ink,1.6);
          oval(x,4,8,8.5,'#9b975f',null);oval(x+1,4,4.3,7.4,'#302c23',null);
          oval(x-2,0,2.5,2.2,'#fff',null);
        }
      }
      oval(-9,23,13,9,cream,null);oval(9,23,13,9,cream,null);oval(0,33,14,5,cream,null);
      path('M-6 19 Q0 15 6 19 L0 25Z',pink,ink,1.1);
      line('M0 25 L0 29 M0 28 Q-5 34 -10 29 M0 28 Q5 34 10 29',ink,1.3);
      for(const d of ['M-20 23 L-51 18','M-20 27 L-52 28','M20 23 L51 18','M20 27 L52 28'])line(d,'#f9e7cc',1.5);
      ctx.restore();
    }
    if(s.sleep){
      // Curled, low sleeping silhouette, rather than a compressed standing cat.
      oval(96,157,54,30,coat,ink,2.2);oval(100,158,31,20,cream,null);
      for(const d of ['M103 131 L98 141','M120 137 L112 148','M134 148 L124 157'])line(d,stripe,4);
      tail('M140 157 C157 179 114 191 91 176');
      for(const d of ['M138 174 L135 181','M120 180 L118 185','M102 179 L100 183'])line(d,stripe,5);
      face(61,151,.70);oval(63,182,16,5,coat,ink,1.5);return;
    }
    tail(s.step?'M121 169 C159 169 161 143 149 132':'M121 169 C155 175 168 151 158 137');
    for(const d of (s.step?['M145 168 L151 172','M154 153 L161 153','M150 136 L156 133']:['M147 170 L150 176','M159 156 L165 158','M157 140 L163 137']))line(d,stripe,5);
    path('M70 107 Q49 127 45 169 Q43 186 61 189 L122 189 Q139 181 131 162 Q126 126 108 107Z',coat,ink,2.2);
    path('M114 120 Q133 149 128 178 L113 186 Q121 151 114 120Z',shade,null);
    path('M77 115 Q90 108 103 115 Q115 142 103 172 L77 172 Q65 142 77 115Z',cream,null);
    for(const d of ['M50 142 Q60 142 68 149','M46 156 Q58 157 67 163','M124 141 L113 148','M130 156 L116 162'])line(d,stripe,4);
    for(const [i,x] of [[0,70],[1,98]]){
      if(s.happy&&i===1){
        path('M105 141 Q121 136 125 117 L136 119 Q140 146 113 156Z',coat,ink,2);
        oval(132,115,9,11,coat,ink,1.7);oval(132,116,4,5,pink,null);
      }else{
        const y=s.walking&&s.step===i?181:188;
        path(`M${x} 137 Q${x-3} 166 ${x} ${y} Q${x+8} ${y+5} ${x+17} ${y} L${x+14} 139`,coat,ink,2);
        line(`M${x+1} 152 L${x+14} 155 M${x} 164 L${x+14} 167`,stripe,3);
        line(`M${x+5} ${y-2} L${x+5} ${y+1} M${x+10} ${y-2} L${x+10} ${y+1}`,shade,1);
      }
    }
    face(90,77,1);
    if(s.winter){path('M58 111 Q90 125 122 111 L122 119 Q90 136 58 119Z','#6e9f8b',ink,1.5);path('M106 124 L117 121 L123 148 L111 150Z','#6e9f8b',ink,1.5);}
  }
  // Owner's calico 小葵 and long-haired bicolor 小新. Coat patches are deliberately
  // asymmetric for 小葵; 小新 has a symmetrical mask, inverted V blaze and mane.
  function portraitCat(ctx,s,longhair){
    const {path,oval}=brush(ctx),white='#f7f3e9',shade='#ded8ca',dark=longhair?'#65554d':'#303039',orange='#cc904c',ink=longhair?'#72645d':'#68605a',pink='#dba3a1';
    const line=(d,color=ink,w=2)=>path(d,null,color,w);
    function head(x,y,k=1){
      ctx.save();ctx.translate(x,y);ctx.scale(k,k);
      path('M-37 -15 Q-47 -43 -39 -57 Q-20 -50 -10 -31Z',longhair?dark:orange,ink,1.8);
      path('M37 -15 Q47 -43 39 -57 Q20 -50 10 -31Z',dark,ink,1.8);
      path('M-35 -25 L-36 -47 L-19 -29Z',pink,null);path('M35 -25 L36 -47 L19 -29Z',pink,null);
      const silhouette=longhair?'M0 -34 Q29 -38 41 -15 L47 -13 L43 -4 L52 3 L46 9 L53 17 L43 21 L46 28 Q24 43 0 41 Q-24 43 -46 28 L-43 21 L-53 17 L-46 9 L-52 3 L-43 -4 L-47 -13 L-41 -15 Q-29 -38 0 -34Z':'M0 -35 C28 -36 44 -19 46 4 Q47 32 21 39 Q0 45 -21 39 Q-47 32 -46 4 C-44 -19 -28 -36 0 -35Z';
      path(silhouette,longhair?'#c8b9a4':white,ink,2);
      if(longhair){
        path('M-7 -30 Q-32 -37 -42 -9 L-47 8 L-40 17 L-43 27 Q-25 33 -12 15Z',dark,null);
        path('M7 -30 Q32 -37 42 -9 L47 8 L40 17 L43 27 Q25 33 12 15Z',dark,null);
        // Inverted V rises between the eyes and opens into the white muzzle.
        path('M0 -32 L-7 -10 L-15 13 L-27 24 Q-30 39 0 40 Q30 39 27 24 L15 13 L7 -10Z',white,null);
      }else{
        path('M-3 -34 Q-33 -37 -44 -11 L-44 16 Q-29 25 -12 18 L-9 -6Z',orange,null);
        path('M4 -35 Q33 -36 44 -12 L45 19 Q32 30 17 22 L12 4Z',dark,null);
        path('M0 -34 L-7 -8 L-13 13 L-21 24 Q0 34 21 24 L13 13 L7 -8Z',white,null);
        for(const d of ['M-30 -25 L-20 -10','M-43 -4 L-31 0','M-43 9 L-32 12'])line(d,'#9a6436',2.4);
      }
      for(const x of [-21,21]){
        const eyeInk=x>0||longhair?'#27272c':'#65482d';
        if(s.closed)line(`M${x-10} 6 Q${x} 13 ${x+10} 6`,longhair?'#d4c9b7':x>0?'#e8dfce':eyeInk,2.3);
        else if(s.happy)line(`M${x-10} 7 Q${x} -4 ${x+10} 7`,longhair?'#d4c9b7':x>0?'#e8dfce':eyeInk,2.3);
        else{
          oval(x,5,longhair?11:12,longhair?11:13,'#f5efdd',eyeInk,1.4);
          oval(x,5,longhair?8:9,longhair?9:11,longhair?'#90bbd1':'#b7ba65',null);
          oval(x+1,5,4.5,8,longhair?'#303a47':'#232a22',null);oval(x-3,1,2.8,2.4,'#fff',null);
          if(longhair)line(`M${x-11} -1 Q${x} -5 ${x+10} 1`,dark,2);
        }
      }
      oval(-9,26,14,9,white,null);oval(9,26,14,9,white,null);
      // 小葵's small ginger mark is on the viewer's left of the muzzle.
      if(!longhair)path('M-20 24 Q-12 20 -8 27 L-12 31 Q-21 31 -20 24Z',orange,null);
      path('M-6 21 Q0 17 6 21 L0 28Z',pink,ink,1.2);line('M0 28 V31 M0 30 Q-5 35 -10 31 M0 30 Q5 35 10 31',ink,1.2);
      for(const d of ['M-23 27 L-52 23','M-23 31 L-53 33','M23 27 L52 23','M23 31 L53 33'])line(d,'#eee8dc',1.3);
      ctx.restore();
    }
    const tail=s.sleep?'M132 167 Q163 185 112 183':s.step?'M121 175 C153 184 165 163 154 145':'M121 175 Q163 194 157 154';
    line(tail,ink,longhair?25:17);line(tail,dark,longhair?21:13);
    if(!longhair){line(s.sleep?'M135 177 L134 184':s.step?'M151 170 L159 173':'M148 179 L150 187',orange,12);}
    if(s.sleep){
      oval(98,160,50,28,white,ink,2);
      path('M94 133 Q122 132 139 148 Q147 163 137 174 Q119 173 111 159Z',longhair?'#a7927f':dark,null);
      if(!longhair)oval(91,143,15,10,orange,null);
      head(63,150,.72);oval(64,183,16,5,white,ink,1.3);return;
    }
    const body=longhair?'M66 108 Q50 116 44 137 L38 141 L42 151 L35 160 L40 167 L36 178 L45 179 L43 187 Q88 199 137 187 L135 178 L142 173 L137 165 L142 155 L135 150 L137 140 L130 137 Q125 116 114 108Z':'M65 107 Q44 127 41 165 Q37 188 61 190 L121 190 Q144 185 136 162 Q130 126 114 107Z';
    path(body,white,ink,2);
    path(longhair?'M52 128 Q41 147 44 179 L57 185 L66 153Z':'M48 140 Q40 151 43 174 L58 183 L66 158Z',longhair?'#bba58c':orange,null);
    path('M122 130 Q138 151 135 177 L120 187 L112 163Z',dark,null);
    if(longhair){
      path('M61 108 L71 117 L77 111 L88 119 L98 112 L107 119 L120 108 L120 131 L128 139 L119 143 L123 154 L112 154 L111 166 L100 161 L91 175 L82 164 L72 169 L69 156 L58 158 L61 143 L52 140 L60 131Z','#fffdf5',null);
      for(const d of ['M73 126 L69 141','M91 132 L88 157','M108 128 L113 145'])line(d,'#e7e1d5',1.1);
    }
    for(const [i,x]of [[0,68],[1,98]]){
      if(s.happy&&i===1){path('M108 142 Q126 138 128 116 L139 118 Q141 148 115 157Z',white,ink,1.7);oval(134,115,9,11,white,ink,1.5);oval(134,117,4,5,pink,null);}
      else{const y=s.walking&&s.step===i?181:188;path(`M${x} 142 L${x-1} ${y} Q${x+8} ${y+7} ${x+18} ${y} L${x+15} 143`,white,ink,1.7);line(`M${x+5} ${y-1} V${y+2} M${x+11} ${y-1} V${y+2}`,'#c2b9ac',1);}
    }
    head(90,77);
    if(s.winter){const color=longhair?'#7799b5':'#d2a954';path('M58 112 Q90 125 122 112 L123 120 Q90 137 57 120Z',color,ink,1.5);path('M108 126 L119 122 L126 149 L114 153Z',color,ink,1.4);}
  }
  const xiaokui=(ctx,s)=>portraitCat(ctx,s,false);
  // 小新 has its own ragdoll anatomy: a broad soft face, low rounded ears,
  // a full flowing ruff, feathered legs and a thick plume tail.
  function xiaoxin(ctx,s){
    const {path,oval}=brush(ctx),white='#fcfaf2',cream='#e9e2d2',fur='#c2b19a',seal='#66574f',deep='#493e39',edge='#8d8173';
    const line=(d,color='#d9d0bf',w=1.3)=>path(d,null,color,w);
    function face(x,y,k=1){
      ctx.save();ctx.translate(x,y);ctx.scale(k,k);
      path('M-36 -15 C-43 -26 -44 -39 -40 -43 Q-25 -43 -14 -26Z',seal,edge,1.4);
      path('M36 -15 C43 -26 44 -39 40 -43 Q25 -43 14 -26Z',seal,edge,1.4);
      path('M-35 -23 Q-39 -32 -36 -37 Q-26 -35 -22 -26Z','#c7b4af',null);
      path('M35 -23 Q39 -32 36 -37 Q26 -35 22 -26Z','#c7b4af',null);
      // Soft rounded cheek volumes replace the sharp triangular tufts.
      path('M0 -31 C23 -33 41 -20 44 -2 Q52 7 48 16 Q53 24 43 29 Q40 38 28 38 Q15 46 0 42 Q-15 46 -28 38 Q-40 38 -43 29 Q-53 24 -48 16 Q-52 7 -44 -2 C-41 -20 -23 -33 0 -31Z',fur,edge,1.5);
      path('M-3 -29 C-25 -34 -42 -17 -44 1 Q-47 15 -37 24 L-20 23 Q-9 4 -3 -29Z',seal,null);
      path('M3 -29 C25 -34 42 -17 44 1 Q47 15 37 24 L20 23 Q9 4 3 -29Z',seal,null);
      // White blaze: narrow at the forehead, wide across both cheeks and chin.
      path('M0 -28 C-6 -17 -10 -1 -18 8 Q-27 18 -37 23 Q-42 33 -26 36 Q-15 44 0 40 Q15 44 26 36 Q42 33 37 23 Q27 18 18 8 C10 -1 6 -17 0 -28Z',white,null);
      for(const x of [-21,21]){
        if(s.closed)line(`M${x-10} 2 Q${x} 10 ${x+10} 2`,'#d6c7b7',2.1);
        else if(s.happy)line(`M${x-10} 4 Q${x} -6 ${x+10} 4`,'#e5d8c6',2.1);
        else{
          path(`M${x-12} 0 Q${x} -10 ${x+12} 0 Q${x+7} 13 ${x} 13 Q${x-8} 12 ${x-12} 0Z`,'#fff9ee',deep,1.3);
          oval(x,3,8.6,10,'#8ac8e1',null);oval(x,4,6.7,8,'#5b99bf',null);
          oval(x+.5,4,4,7.3,'#2c3c4e',null);oval(x-2.7,-.5,3,2.5,'#fff',null);oval(x+3.5,8,1.5,1.4,'#ccecf7',null);
          line(`M${x-12} 0 Q${x} -9 ${x+12} 0`,deep,1.6);
        }
      }
      oval(-10,26,15,10,white,null);oval(10,26,15,10,white,null);
      path('M-6 20 Q0 17 6 20 Q5 24 0 27 Q-5 24 -6 20Z','#dda9a5','#a88b84',1);
      line('M0 27 V30 M0 30 Q-5 34 -10 31 M0 30 Q5 34 10 31','#9b8b80',1.2);
      for(const d of ['M-24 25 Q-39 21 -53 22','M-24 29 Q-42 29 -54 33','M24 25 Q39 21 53 22','M24 29 Q42 29 54 33'])line(d,'#efe8da',1.1);
      for(const d of ['M-44 18 Q-38 24 -32 23','M-39 29 Q-31 35 -26 33','M44 18 Q38 24 32 23','M39 29 Q31 35 26 33'])line(d,'#ddd2bf',.8);
      ctx.restore();
    }
    if(s.sleep){
      path('M52 151 C58 128 112 122 139 143 Q156 155 146 171 Q136 187 104 188 L65 185 Q39 180 52 151Z',cream,edge,1.6);
      path('M108 132 Q132 132 142 147 Q145 159 137 166 Q125 160 117 151Z',fur,null);
      path('M141 160 C168 180 126 194 91 181 Q82 174 96 170 Q126 183 141 160Z',seal,edge,1.4);
      face(65,150,.72);oval(65,182,17,5,white,edge,1.2);
      for(const d of ['M106 137 Q115 143 119 152','M120 176 Q135 180 144 175'])line(d,'#b3a18a',1);return;
    }
    // Long broad plume, softly feathered rather than a thin upright loop.
    path('M57 160 C38 167 21 163 13 146 Q7 140 12 134 Q7 128 13 126 Q18 130 23 131 Q29 144 45 140 Q61 141 65 152Z',seal,edge,1.6);
    for(const d of ['M17 135 Q24 151 41 150','M18 145 Q28 160 44 156','M29 143 Q39 149 48 147'])line(d,'#8e7a68',1.2);
    path('M64 94 C49 104 42 124 39 143 Q33 154 38 161 Q32 170 39 174 Q35 183 47 185 Q62 195 90 191 Q118 195 135 184 Q144 182 139 175 Q147 169 141 161 Q148 153 141 145 C139 122 126 101 115 94Z',cream,edge,1.6);
    path('M48 125 Q39 151 43 175 Q48 186 62 187 L73 142Z',fur,null);
    path('M124 121 Q142 145 136 173 Q130 186 117 188 L109 139Z','#ad9981',null);
    // Broad white ruff with overlapping rounded locks, spreading onto the shoulders.
    path('M60 89 Q90 103 120 89 Q128 102 129 115 Q141 124 134 131 Q144 140 134 145 Q141 156 130 157 Q134 166 121 165 Q118 177 107 170 Q99 181 90 175 Q80 183 73 172 Q60 178 58 166 Q45 168 49 157 Q36 155 45 145 Q35 138 45 131 Q37 123 49 116 Q51 101 60 89Z',white,edge,1.1);
    // Front paws emerge from the long chest hair and remain white.
    for(const [i,x]of [[0,68],[1,99]]){
      if(s.happy&&i===1){path('M108 145 Q124 134 125 118 Q130 110 137 118 Q142 139 118 158Z',white,edge,1.3);oval(132,119,8,10,white,edge,1.2);oval(132,121,3.5,4,'#e2b4b0',null);}
      else{const y=s.walking&&s.step===i?181:188;path(`M${x} 151 Q${x-3} 173 ${x-1} ${y} Q${x+7} ${y+6} ${x+18} ${y} Q${x+19} 170 ${x+15} 152`,white,edge,1.2);line(`M${x+4} ${y-1} V${y+2} M${x+10} ${y-1} V${y+2}`,'#c7bfae',.9);}
    }
    for(const d of ['M60 112 Q54 126 55 141','M71 117 Q66 136 70 153','M83 122 Q77 147 83 164','M98 119 Q104 144 97 165','M112 116 Q122 132 117 153','M125 113 Q132 128 129 140'])line(d,'#e1d9c8',1.1);
    face(90,66);
    if(s.winter){path('M58 108 Q90 121 122 108 L121 116 Q90 130 59 116Z','#8aafc4',edge,1.2);path('M107 121 L118 118 L123 142 L112 145Z','#8aafc4',edge,1.2);}
  }
  function shijiu(ctx,s){
    const {path,oval}=brush(ctx),gold='#e8c896',light='#fff1d7',ink='#917451';
    oval(138,157,24,24,gold,ink,1.8);oval(90,153,49,38,gold,ink,1.8);oval(90,139,35,33,light,null);
    path('M50 60 L48 25 Q72 28 78 51 M130 60 L132 25 Q108 28 102 51',gold,ink,1.8);
    oval(90,79,49,42,gold,ink,1.8);oval(90,103,35,19,light,null);
    for(const x of [68,112])if(s.closed)path(`M${x-12} 79 Q${x} 87 ${x+12} 79`,null,ink,2);else{oval(x,78,13,14,'#74917c',ink,1.6);oval(x,78,10,12,'#202b2a',null);oval(x-3,74,3.2,3,'#fff',null);}
    path('M84 97 Q90 93 96 97 L90 104Z','#d5998e',ink,1.2);path('M90 104 Q84 112 78 107 M90 104 Q96 112 102 107',null,ink,1.2);
    oval(71,185,13,6,light,ink,1.5);oval(109,185,13,6,light,ink,1.5);
  }
  const painters={doraemon,pikachu,totoro,xiaohu,xiaoman,xiaokui,xiaoxin,shijiu};
  function crawlDrawing(ctx,s){
    const {path,oval}=brush(ctx),pika=s.kind==='pikachu',coat=pika?'#ffda43':palettes[s.kind]['#'],ink=pika?'#70532d':'#73604c',shade=palettes[s.kind].s;
    const wave=Math.sin(s.step*Math.PI/2);
    if(pika)path('M56 143 L27 133 L37 120 L16 109 L23 94 L57 116 L46 128 L66 135Z',coat,ink,2);
    else{path('M60 148 Q22 153 18 127 Q17 119 24 117 Q31 120 28 129 Q35 142 59 136Z',coat,ink,2);}
    // Far paws move in the opposite diagonal to the near paws.
    for(const [x,phase]of [[68,0],[113,Math.PI]]){
      const swing=Math.sin(s.step*Math.PI/2+phase),foot=x+swing*10,lift=Math.max(0,Math.cos(s.step*Math.PI/2+phase))*7;
      path(`M${x-5} 148 Q${x-11} 165 ${foot-5} ${179-lift} Q${foot+4} ${184-lift} ${foot+11} ${179-lift} L${x+7} 149Z`,shade,ink,1.7);
    }
    oval(88,145+wave,43,22,coat,ink,2);
    if(pika){path('M65 126 L71 137 M77 125 L82 136',null,'#b47b32',4);}
    for(const [x,phase]of [[63,Math.PI],[115,0]]){
      const swing=Math.sin(s.step*Math.PI/2+phase),foot=x+swing*11,lift=Math.max(0,Math.cos(s.step*Math.PI/2+phase))*6;
      path(`M${x-5} 148 Q${x-5} 166 ${foot-6} ${181-lift} Q${foot+5} ${187-lift} ${foot+12} ${180-lift} L${x+9} 149Z`,coat,ink,1.8);
    }
    if(pika){
      path('M116 126 Q107 107 113 83 Q122 98 124 119Z',coat,ink,1.6);path('M113 83 Q121 91 121 101 L111 98Z','#4c4031',null);
      path('M131 122 Q131 98 144 84 Q149 103 140 128Z',coat,ink,1.6);path('M144 84 Q150 97 145 105 L136 99Z','#4c4031',null);
      oval(130,137,23,21,coat,ink,1.8);oval(135,145,7,6,'#e96c4f',null);oval(142,132,3.2,4,'#41392b',null);oval(141,131,1,1.3,'#fff',null);
      path('M151 136 L157 138 L151 140Z','#41392b',null);path('M144 148 Q150 152 154 145',null,ink,1.3);
    }else{oval(132,140,23,20,coat,ink,1.8);path('M117 125 L117 106 L132 123 M136 123 L145 106 L149 131',coat,ink,1.6);oval(143,136,3,4,ink,null);path('M152 143 L157 145 L151 147Z','#d99b97',null);}
  }
  function paint(ctx,part,x,y,width,height){
    const s=part.vector;ctx.save();ctx.imageSmoothingEnabled=true;ctx.lineCap='round';ctx.lineJoin='round';
    const baseAtlas=atlases.get(s.kind),bounds=atlasBounds.get(s.kind),jumpRows={xiaohu:0,xiaoman:1,xiaokui:2,xiaoxin:3,shijiu:4};
    const dedicatedJump=s.jump&&Object.hasOwn(jumpRows,s.kind)&&atlasBounds.has('cat-jumps');
    const atlas=dedicatedJump?atlases.get('cat-jumps'):baseAtlas;
    if(atlas?.complete&&atlas.naturalWidth&&bounds){
      const p=s.jumpProgress/12;
      const jumpColumn=s.pose==='jumpCrouch'?(p<.45?0:1):s.pose==='jumpLaunch'?2:s.pose==='jumpAir'?(p<.5?3:4):p<.45?5:p<.85?6:7;
      const cell=dedicatedJump?jumpRows[s.kind]*8+jumpColumn:s.jump?({jumpCrouch:4,jumpLaunch:5,jumpAir:6,jumpLand:7}[s.pose]??4):s.crawl||s.walking?4+s.step%4:s.sleep?(s.pose==='loaf'?3:2):s.happy?1:0;
      const box=dedicatedJump?atlasBounds.get('cat-jumps')[cell]:bounds[cell];
      const scale=Math.min(height*.98/Math.max(bounds[0].h,bounds[1].h),width*.98/Math.max(...bounds.map(b=>b.w)))*(dedicatedJump?(baseAtlas.naturalWidth/4)/(atlas.naturalWidth/8):1);
      const squash=dedicatedJump?0:s.pose==='jumpCrouch'?-.18*p:s.pose==='jumpLaunch'?.1*(1-p):s.pose==='jumpAir'?-.10:s.pose==='jumpLand'?-.13*Math.sin(p*Math.PI):0;
      const dw=box.w*scale*(1-squash*.4),dh=box.h*scale*(s.breath?1.004:1)*(1+squash),dx=x+(width-dw)/2,dy=y+height-dh;
      if((s.crawl||s.walking||s.jump)&&s.dir==='left'){ctx.translate(dx+dw,0);ctx.scale(-1,1);ctx.drawImage(atlas,box.x,box.y,box.w,box.h,0,dy,dw,dh);}
      else ctx.drawImage(atlas,box.x,box.y,box.w,box.h,dx,dy,dw,dh);
      if(s.winter&&!s.crawl&&!s.walking&&!s.sleep&&!s.jump){
        const cx=dx+dw*.5,sy=dy+dh*.40,band=dh*.055;ctx.fillStyle=s.kind==='xiaoxin'?'#7ba9c2':'#ca757b';
        ctx.beginPath();ctx.roundRect(cx-dw*.21,sy,dw*.42,band,band/2);ctx.fill();ctx.beginPath();ctx.roundRect(cx+dw*.10,sy+band*.6,dw*.08,dh*.17,band/3);ctx.fill();
      }
      ctx.restore();return;
    }
    ctx.translate(x,y);ctx.scale(width/180,height/192);
    if(s.crawl){if(s.dir==='left'){ctx.translate(180,0);ctx.scale(-1,1);}crawlDrawing(ctx,s);ctx.restore();return;}
    if(s.sleep){ctx.translate(0,19);ctx.scale(1,.90);}
    else if(s.breath){ctx.translate(90,188);ctx.scale(1.006,.993);ctx.translate(-90,-188);}
    painters[s.kind](ctx,s);ctx.restore();
  }
  function layers(kind,pose,tick,opts={},shared={}){
    const sleep=/sleep|loaf|doze|flat/.test(pose),happy=/happy|pet|poke|wave|greet|theater|squash/.test(pose),walking=/walk|march|run/.test(pose);
    const crawl=pose==='crawl',jump=/^jump/.test(pose),s={kind,pose,dir:opts.dir||'right',crawl,jump,jumpProgress:jump?Math.round(Math.max(0,Math.min(1,opts.jumpProgress||0))*12):0,closed:sleep||!!opts.blink||!!opts.blinkStage,happy,walking,step:(walking||crawl)&&!opts.reduced?Math.floor(tick/2)%4:0,winter:!!opts.winter,sleep,breath:!!opts.breath};
    const signature=JSON.stringify(s);let part=cache.get(signature);
    if(!part){const photo=Object.hasOwn(atlasSources,kind);part={rows:['.'],ox:photo?-7:-4,oy:-15,w:photo?30:24,h:25,vector:s,signature};cache.set(signature,part);}
    const out=[];if(!opts.noShadow)out.push({rows:['....hhhhhhhhhhhhhhhh....','......hhhhhhhhhhhh......'],ox:-4,oy:9,grounded:true});out.push(part);
    const prop=/[Dd]onut/.test(pose)?shared.props?.donut0:/[Cc]offee/.test(pose)?shared.props?.hotCup0:null;
    if(prop)out.push({...prop,ox:15,oy:3});
    const sym=opts.sym&&shared.syms?.[opts.sym];if(sym)out.push({...sym,ox:17,oy:-12});
    return out;
  }
  return {palettes,has:kind=>Object.hasOwn(palettes,kind),canCrawl:kind=>crawlKinds.has(kind),idlePose,bounceStep,stepPatrol,planCrabHop,sampleCrabHop,layers,paint,artReady:()=>[...atlases.values()].every(i=>i.complete&&i.naturalWidth>0&&atlasBounds.size===atlases.size)};
})();
