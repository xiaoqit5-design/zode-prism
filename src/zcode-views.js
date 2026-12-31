/* Preserve Prism's visual language and controls; omit unavailable Codex integrations. */
function appearanceView(ui) {
  const themes=el('div','theme-grid'),auto=config.themeMode==='auto';
  for(const [key,variant,name] of [['obsidian','dark',text('黑曜','Obsidian')],['warm','dark',text('暖炭','Charcoal')],['crystal','light',text('冷晶','Crystal')],['alabaster','light',text('暖白','Alabaster')]]) {
    const image=el('div','model',el('div','model-side',el('i'),el('i'),el('i')),el('div','model-chat',el('b'),el('i'),el('i'),el('div','model-input',el('span'))));
    const selected=palette()===key;
    const b=pressed(button('theme-card',name,()=>patchConfig({enabled:true,themeMode:auto&&mode()===variant?'auto':variant,[variant==='dark'?'darkPalette':'lightPreset']:key}),image,
      el('span','model-name',icon(variant==='dark'?'moon':'sun',14),name,selected&&el('span','checked',icon('check',13)))),selected);
    b.dataset.themeKey=key;themes.append(b);
  }
  const tone=el('div','swatches');
  for(const [key,label] of [['follow',text('随主题','Theme')],['cobalt',text('钴蓝','Cobalt')],['iris',text('鸢尾','Iris')],['amber',text('琥珀','Amber')],['mono',text('银灰','Silver')]]) {
    const b=pressed(button('dot',label,()=>patchConfig({accent:key}),config.accent===key?icon('check',14):el('i')),config.accent===key);b.dataset.tone=key;b.title=label;tone.append(b);
  }
  const follow=text('跟随 ZCode','Follow ZCode'),autoLabel=text('壁纸智能取色','Wallpaper colors'),glass=text('液态玻璃','Liquid glass');
  const bubble=text('气泡材质','Message style'),corner=text('圆角','Corners'),glow=text('环境光','Ambient light');
  return [
    el('section','themes',heading(text('配色方案','Palette'),el('label','mini-switch',follow,toggle(follow,auto,on=>patchConfig({themeMode:on?'auto':mode()})))),themes),
    card(heading(text('界面透明度','Transparency')),
      slider(text('侧栏浓度','Sidebar'),'sidebarAlpha',100,'wallpaper'),slider(text('面板浓度','Panels'),'panelAlpha',100,'wallpaper'),
      note(text('数值越小越透明。开启壁纸后生效，侧栏独立调节。','Lower values are more transparent. Applies when wallpaper is on.'))),
    card(heading(text('对话用量','Conversation usage')),
      line(text('上下文胶囊','Context capsule'),toggle(text('上下文胶囊','Context capsule'),config.contextCapsule,v=>patchConfig({contextCapsule:v}))),
      line(text('隐藏原生上下文圆环','Hide native context ring'),toggle(text('隐藏原生上下文圆环','Hide native context ring'),config.hideNativeRing,v=>patchConfig({hideNativeRing:v}))),
      line(text('缓存命中率','Cache hit rate'),toggle(text('缓存命中率','Cache hit rate'),config.cacheHitRate,v=>patchConfig({cacheHitRate:v}))),
      config.cacheHitRate&&segments(text('缓存统计范围','Cache scope'),[['session',text('会话累计','Session')],['request',text('本次请求','Latest request')]],config.cacheScope,v=>patchConfig({cacheScope:v}),'wide'),
      line(text('输出速度 · TPS','Output speed · TPS'),toggle(text('输出速度 · TPS','Output speed · TPS'),config.outputTps,v=>patchConfig({outputTps:v}))),
      note(text('读取当前会话的原生用量。缓存可悬停查看分子和分母。TPS 优先使用 ZCode 请求记录；缺少记录时显示 —。','Uses native session counters. Missing request speed is shown as —.'))),
    card(line(autoLabel,toggle(autoLabel,config.autoTint&&config.accent==='follow',on=>patchConfig(on?{accent:'follow',autoTint:true}:{autoTint:false}))),
      note(text('取样当前图片或视频，联动输入框、边光、玻璃和面板。','Sample the wallpaper to color the input, light and dock.')),
      line(text('强调色','Accent'),tone),line(glass,toggle(glass,config.liquidGlass,on=>patchConfig({liquidGlass:on}))),
      config.liquidGlass&&slider(text('折射强度','Refraction'),'glassStrength',100),
      line(bubble,segments(bubble,[['prism',text('棱镜','Prism')],['aura',text('柔雾','Mist')],['classic',text('经典','Classic')]],config.bubbleStyle,v=>patchConfig({bubbleStyle:v}))),
      line(corner,segments(corner,[['sharp',text('利落','Crisp')],['balanced',text('均衡','Balanced')],['soft',text('圆润','Soft')]],config.cornerStyle,v=>patchConfig({cornerStyle:v})))),
    card(line(glow,toggle(glow,config.ambientGlow,v=>patchConfig({ambientGlow:v}))),slider(text('光效强度','Intensity'),'intensity',100),
      line(text('字符波纹','Character ripples'),segments(text('字符波纹','Character ripples'),[['off',text('关闭','Off')],['home',text('新对话','New chat')],['all',text('全部','All')]],config.ripple,v=>patchConfig({ripple:v})))),
    card(line(text('沉浸式标题栏','Immersive title bar'),toggle(text('沉浸式标题栏','Immersive title bar'),config.immersiveTitle,v=>patchConfig({immersiveTitle:v}))),
      segments(text('标题栏样式','Title style'),[['clear',text('通透','Clear')],['mist',text('磨砂','Frosted')],['veil',text('沉浸','Focus')]],config.titleStyle,v=>patchConfig({titleStyle:v}),'wide bar-styles')),
    line(text('原生配色','Native colors'),toggle(text('原生配色','Native colors'),palette()==='host',on=>patchConfig(on?{themeMode:'auto',darkPalette:'host',lightPreset:'host'}:{darkPalette:'obsidian',lightPreset:'crystal'}))),
  ];
}
function motionView(ui) {
  const option=(key,label,hint='')=>line(label,toggle(label,config[key],v=>patchConfig({[key]:v}),hint));
  return [
    card(heading(text('动效节奏','Motion')),
      segments(text('动效级别','Motion level'),[['ultra',text('灵动','Ultra')],['smooth',text('顺滑','Smooth')],['reduced',text('轻柔','Reduced')],['off',text('关闭','Off')]],config.motionLevel,v=>patchConfig({motionLevel:v}),'wide'),
      option('smoothCaret',text('平滑光标','Smooth caret'))),
    card(heading(text('渲染性能','Rendering')),
      option('adaptiveFps',text('自适应帧率','Adaptive frame rate')),option('highRefresh',text('高刷新率适配','High refresh rate')),
      option('deepSleep',text('最小化时深度休眠','Sleep when hidden')),option('onDemand',text('空闲时暂停装饰','Pause idle effects'))),
    card(heading(text('视频与节能','Video and power')),
      option('smartVideo',text('阅读时降低视频帧率','Lower video FPS when idle')),option('freezeOnScroll',text('滚动时暂停视频','Pause video while scrolling')),
      option('blurSaver',text('切换窗口时暂停动效','Pause effects on blur')),option('inputPriority',text('打字时暂停视频','Pause video while typing'))),
    card(heading(text('轻量模式','Lightweight mode')),option('performanceMode',text('Prism 轻量模式','Lightweight Prism')),
      note(text('保留壁纸、静态光晕、光标和桌宠，关闭字符波纹、动态边光和玻璃折射。','Keep wallpaper, a static glow, caret and pets.'))),
  ];
}
function mascotView(ui) {
  return upstreamMascotView(ui).filter(node=>!node.querySelector('[aria-label="任务联动"],[aria-label="Task reactions"]'));
}
function systemView(ui) {
  const lang=text('界面语言','Language'),title=text('启用 Zcode Prism','Enable Zcode Prism');
  const conflict=doc.querySelector('#zcode-beautify-wallpaper,#zcode-beautify-theme,#zb-fab');
  return [
    card(line(title,prismSwitch(title)),line(lang,segments(lang,[['auto',text('自动','Auto')],['zh-CN','中文'],['en','EN']],config.language,v=>patchConfig({language:v}))),
      line(text('面板宽度','Dock width'),button('chip',config.dockWidth+' px',()=>patchConfig({dockWidth:424}),config.dockWidth+' px',icon('reload',13)))),
    updateCard(ui),
    conflict&&card(heading(text('外观冲突','Appearance conflict')),note(text('检测到 zcode-beautify，请暂停它的自动恢复并还原其样式，避免覆盖。','Pause zcode-beautify recovery to avoid conflicting themes.'))),
    card(heading(text('显示页签','Visible tabs')),...tabInfo().slice(0,-1).map(([id,label])=>line(label,toggle(label,!config.hiddenTabs.includes(id),v=>ui.hide(id,!v))))),
    card(heading(text('快捷键','Keyboard'),icon('keyboard')),line(text('开关面板','Toggle dock'),el('kbd','','Alt + Shift + P')),line(text('切换页签','Switch tab'),el('kbd','','1 – 5')),line(text('收起面板','Close'),el('kbd','','Esc'))),
    card(heading('Zcode Prism',el('span','metric','0.4.3 · GPL-3.0')),
      note(text('移植 Codex Prism 的原版 Dock、壁纸画廊和桌面伙伴。原始视觉与绘制核心来自 RMvdesi / Obsidian Prism。','Adapted from Codex Prism and RMvdesi / Obsidian Prism.')),
      note(text('任务联动保持关闭。用量仅在当前窗口内处理，不保存聊天内容。','Task reactions remain disabled. Usage is processed in this window only.'))),
    button('upload',text('重置界面设置','Reset appearance'),()=>ui.ask(text('恢复初始设置？保留壁纸图库和收藏。','Restore defaults and keep the gallery?'),text('重置','Reset'),preferences.reset)),
  ].filter(Boolean);
}
