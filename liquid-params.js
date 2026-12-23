// Parameter set ported 1:1 from iyinchao/liquid-glass-studio (MIT, Charles Yin).
// 7635cc9ea0eb6507d68e6e7e2129d124a91d40f8
// src/Controls.tsx / src/utils/languages.ts (zh-CN) / src/App.tsx uniform mapping.
// Ranges and steps follow the upstream controls; local defaults set tintAlpha
// and frost to 5% / 5 px for this project's glass look.
// Only the note's buttons are liquid glass, so the upstream shape/dynamics
// folders (width, height, radius, smoothing, merge, spring) are not exposed:
// the glass note sheet keeps its own measured 44.10 pt corners and dark glass look
// (quick notes retain their separate 52 pt style); see note-geometry.js.

export const GLASS_GROUPS=[
 {title:'玻璃材质',items:[
  {id:'refThickness',label:'折射厚度',unit:'',min:1,max:80,step:.01,value:20,uniform:'u_refThickness'},
  {id:'refDistance',label:'背景距离',unit:'',min:0,max:.2,step:.001,value:.05,uniform:'u_refDistance'},
  {id:'refFactor',label:'折射系数',unit:'',min:1,max:4,step:.01,value:1.4,uniform:'u_refFactor'},
  {id:'refDispersion',label:'色散增益',unit:'',min:0,max:50,step:.01,value:7,uniform:'u_refDispersion'},
  {id:'tintColor',label:'色调',kind:'color',value:'#ffffff'},
  {id:'tintAlpha',label:'染色不透明度',unit:'%',min:0,max:100,step:1,value:5},
  {id:'frost',label:'模糊半径',unit:' px',min:0,max:200,step:1,value:5,uniform:'u_blurRadius',out:'readF'},
  {id:'blurEdge',label:'模糊边缘',kind:'check',value:true,uniform:'u_blurEdge'},
 ]},
 {title:'光照',items:[
  {id:'glareAngle',label:'光照角度',unit:'°',min:-180,max:180,step:.01,value:0,uniform:'u_glareAngle'},
  {id:'glareFactor',label:'高光强度',unit:'',min:0,max:120,step:.01,value:90,uniform:'u_glareFactor',scale:.01},
  {id:'glareRange',label:'高光范围',unit:'',min:0,max:100,step:.01,value:30,uniform:'u_glareRange'},
  {id:'glareHardness',label:'高光硬度',unit:'',min:0,max:100,step:.01,value:20,uniform:'u_glareHardness',scale:.01},
  {id:'glareConvergence',label:'高光聚拢度',unit:'',min:0,max:100,step:.01,value:50,uniform:'u_glareConvergence',scale:.01},
  {id:'glareOppositeFactor',label:'高光对侧强度',unit:'',min:0,max:100,step:.01,value:80,uniform:'u_glareOppositeFactor',scale:.01},
 ]},
 {title:'反射',items:[
  {id:'refFresnelFactor',label:'菲涅尔强度',unit:'',min:0,max:100,step:.01,value:20,uniform:'u_refFresnelFactor',scale:.01},
  {id:'refFresnelRange',label:'菲涅尔范围',unit:'',min:0,max:100,step:.01,value:30,uniform:'u_refFresnelRange'},
  {id:'refFresnelHardness',label:'菲涅尔硬度',unit:'',min:0,max:100,step:.01,value:20,uniform:'u_refFresnelHardness',scale:.01},
 ]},
 {title:'暗边',items:[
  {id:'darkEdgeFactor',label:'强度',unit:'%',min:0,max:100,step:1,value:60,uniform:'u_darkEdgeFactor',scale:.01},
  {id:'darkEdgeWidth',label:'宽度',unit:' px',min:0,max:10,step:.1,value:1,uniform:'u_darkEdgeWidth'},
  {id:'darkEdgeRange',label:'截止范围',unit:'%',min:0,max:100,step:1,value:75,uniform:'u_darkEdgeRange',scale:.01},
  {id:'darkEdgeFade',label:'渐隐比例',unit:'%',min:0,max:100,step:1,value:67,uniform:'u_darkEdgeFade',scale:.01},
  {id:'darkEdgeSoftness',label:'边宽柔化',unit:' px',min:0,max:5,step:.1,value:0,uniform:'u_darkEdgeSoftness'},
  {id:'darkEdgeLighting',label:'受光权重',unit:'%',min:0,max:100,step:1,value:25,uniform:'u_darkEdgeLighting',scale:.01},
 ]},
 {title:'阴影',items:[
  {id:'shadowFactor',label:'阴影强度',unit:'',min:0,max:100,step:.01,value:15,uniform:'u_shadowFactor',scale:.01},
  {id:'shadowExpand',label:'阴影扩散',unit:'',min:2,max:100,step:.01,value:25,uniform:'u_shadowExpand'},
  {id:'shadowPosX',label:'阴影位置 X',unit:'',min:-20,max:20,step:.5,value:0},
  {id:'shadowPosY',label:'阴影位置 Y',unit:'',min:-20,max:20,step:.5,value:-10},
 ]},
]

export const GLASS_PARAMS=GLASS_GROUPS.flatMap(group=>group.items)
export const GLASS_DEFAULTS=Object.fromEntries(GLASS_PARAMS.map(p=>[p.id,p.value]))
export const glassParamIds=GLASS_PARAMS.map(p=>p.id)

// Markup rendered into #glassControls. Inputs keep the upstream ids so saved
// parameter snapshots and the panel controls stay in sync.
export function glassControlsHTML(){
 return GLASS_GROUPS.map(group=>`<details class="glassGroup" open><summary>${group.title}</summary>${group.items.map(p=>{
  if(p.kind==='check')return `<label>${p.label}<input type="checkbox" id="${p.id}" role="switch"${p.value?' checked':''}></label>`
  if(p.kind==='color')return `<label>${p.label}<input type="color" id="${p.id}" value="${p.value}"></label>`
  const out=p.out||p.id+'Out'
  return `<label>${p.label}<input type="range" id="${p.id}" min="${p.min}" max="${p.max}" step="${p.step}" value="${p.value}"><output id="${out}"></output></label>`
 }).join('')}</details>`).join('')
}
