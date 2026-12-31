/* Zcode Prism · 2026-12-31. Editable, resolution-independent cartoon drawings.
 * Character proportions, faces and expressions are drawn with native Canvas paths.
 * No downloaded artwork, generated bitmap, pixel-grid quantization or network dependency. */
const animePets=(()=>{
  const palettes={
    doraemon:{'#':'#00a4e3',s:'#0087bd',o:'#273642'},
    pikachu:{'#':'#ffda43',s:'#dcaa30',o:'#59412e'},
    totoro:{'#':'#90988e',s:'#69786e',o:'#36433d'},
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
  const painters={doraemon,pikachu,totoro};
  function paint(ctx,part,x,y,width,height){
    const s=part.vector;ctx.save();ctx.imageSmoothingEnabled=true;ctx.lineCap='round';ctx.lineJoin='round';
    ctx.translate(x,y);ctx.scale(width/180,height/192);
    if(s.sleep){ctx.translate(0,19);ctx.scale(1,.90);}
    else if(s.breath){ctx.translate(90,188);ctx.scale(1.006,.993);ctx.translate(-90,-188);}
    painters[s.kind](ctx,s);ctx.restore();
  }
  function layers(kind,pose,tick,opts={},shared={}){
    const sleep=/sleep|loaf|doze|flat/.test(pose),happy=/happy|pet|poke|wave|greet|theater|squash/.test(pose),walking=/walk|march|run/.test(pose);
    const s={kind,closed:sleep||!!opts.blink||!!opts.blinkStage,happy,walking,step:walking&&!opts.reduced?tick%2:0,winter:!!opts.winter,sleep,breath:!!opts.breath};
    const signature=JSON.stringify(s);let part=cache.get(signature);
    if(!part){part={rows:['.'],ox:-4,oy:-15,w:24,h:25,vector:s,signature};cache.set(signature,part);}
    const out=[];if(!opts.noShadow)out.push({rows:['....hhhhhhhhhhhhhhhh....','......hhhhhhhhhhhh......'],ox:-4,oy:9,grounded:true});out.push(part);
    const prop=/[Dd]onut/.test(pose)?shared.props?.donut0:/[Cc]offee/.test(pose)?shared.props?.hotCup0:null;
    if(prop)out.push({...prop,ox:15,oy:3});
    const sym=opts.sym&&shared.syms?.[opts.sym];if(sym)out.push({...sym,ox:17,oy:-12});
    return out;
  }
  return {palettes,has:kind=>Object.hasOwn(palettes,kind),layers,paint};
})();
