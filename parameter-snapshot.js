import {glassParamIds} from './liquid-params.js'
const groups={
 display:['outside','follow','wallChoice','brand','caption','showStatus','statusTime','statusDate','statusFollow','statusClock','statusDay','wifiIcon','batteryPercent','batteryIcon','batteryLevel','charge','snowIcon'],
 lighting:['int','envAngle','temp','tint','night','warm'],
 camera:['preset','iris','focal','aperture','focusMode','focus','ev','handheld','shakeStrength',
  'autoExposure','autoWhite','screenOutput','autoScreen','lensGlow','shutter'],
 note:['showNoteWindow','styleSelect','paperW','paperH',...glassParamIds],
 render:['renderMode','bounces','spp','traceScale','ptFilter','stage','quality'],
 video:['videoRatio','videoSize','videoFPS','videoDuration','videoRenderer','videoSamples','videoCodec','videoContainer'],
}
// Keys added after snapshot version 1 shipped: older snapshots fall back to the control's default.
const addedControls=new Set([...glassParamIds,'videoContainer','statusTime','statusDate','statusFollow','statusClock','statusDay',
 'wifiIcon','batteryPercent','batteryIcon','batteryLevel'])

function validText(type,value){
 if(type==='time')return /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
 const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
 if(!match)return false
 const date=new Date(+match[1],+match[2]-1,+match[3])
 return date.getFullYear()===+match[1]&&date.getMonth()===+match[2]-1&&date.getDate()===+match[3]
}

export function readParameters(get){
 return Object.fromEntries(Object.entries(groups).map(([group,ids])=>[
  group,Object.fromEntries(ids.map(id=>{
   const input=get(id)
   return [id,input.type==='checkbox'?input.checked:input.value]
  })),
 ]))
}


export function validateParameters(get,parameters){
 const result=[]
 for(const [group,ids] of Object.entries(groups)){
  for(const id of ids){
   const input=get(id)
   let value=parameters?.[group]?.[id]
   if(value===undefined&&addedControls.has(id)){
    value=input.tagName==='SELECT'?Array.from(input.options).find(option=>option.defaultSelected)?.value:
     input.type==='checkbox'?input.defaultChecked:input.defaultValue
   }
   const valid=input.type==='checkbox'?typeof value==='boolean':
    input.type==='date'||input.type==='time'?typeof value==='string'&&validText(input.type,value):
    input.type==='color'?typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value):
    typeof value==='string'&&(input.tagName==='SELECT'
     ?Array.from(input.options).some(option=>option.value===value)
     :value.trim()!==''&&Number.isFinite(+value)&&+value>=+input.min&&+value<=+input.max)
   if(!valid)throw Error('参数无效：'+id)
   result.push([input,value])
  }
 }
 return result
}

export function encodeImage(canvas){
 return canvas?.toDataURL('image/png')??null
}

export async function decodeImage(data,loadPhoto){
 if(data===null)return undefined
 if(typeof data!=='string'||!data.startsWith('data:image/png;base64,'))throw Error('图片数据无效')
 const response=await fetch(data)
 return loadPhoto(await response.blob())
}
