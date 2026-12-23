import {Muxer, ArrayBufferTarget} from 'mp4-muxer'

const label = new TextEncoder()
const V = {
  ebml:0x1a45dfa3, segment:0x18538067, info:0x1549a966, tracks:0x1654ae6b,
  cluster:0x1f43b675, block:0xa3, timecode:0xe7,
}

function numberBytes(value) {
  const bytes=[value%256]
  while((value=Math.floor(value/256))>0)bytes.unshift(value%256)
  return Uint8Array.from(bytes)
}

function sizeBytes(size) {
  let width=1
  while(size>=2**(7*width)-1)width++
  const bytes=new Uint8Array(width)
  bytes.set(numberBytes(size),width-numberBytes(size).length)
  bytes[0]|=1<<(8-width)
  return bytes
}

function element(id,...payload) {
  const bytes=payload.flat(Infinity)
  const size=bytes.reduce((sum,part)=>sum+part.byteLength,0)
  return [numberBytes(id),sizeBytes(size),...bytes]
}

const uint=(id,n)=>element(id,numberBytes(n))
const str=(id,s)=>element(id,label.encode(s))
function float64(id,n) {
  const bytes=new Uint8Array(8)
  new DataView(bytes.buffer).setFloat64(0,n)
  return element(id,bytes)
}

function makeWebM(chunks,width,height,fps,codec) {
  const header=element(V.ebml,uint(0x4286,1),uint(0x42f7,1),uint(0x42f2,4),uint(0x42f3,8),
    str(0x4282,'webm'),uint(0x4287,2),uint(0x4285,2))
  const info=element(V.info,uint(0x2ad7b1,1_000_000),str(0x4d80,'iPad Studio'),
    str(0x5741,'iPad Studio'),float64(0x4489,chunks.length*1000/fps))
  const video=element(0xe0,uint(0xb0,width),uint(0xba,height))
  const tracks=element(V.tracks,element(0xae,uint(0xd7,1),uint(0x73c5,1),uint(0x83,1),
    uint(0x23e383,Math.round(1e9/fps)),str(0x86,codec==='vp8'?'V_VP8':'V_VP9'),video))
  const clusters=[]
  let blocks=[],base=0
  for(const chunk of chunks){
    const time=Math.round(chunk.timestamp/1000)
    if(chunk.key){
      if(blocks.length)clusters.push(element(V.cluster,uint(V.timecode,base),blocks))
      blocks=[];base=time
    }
    const relative=time-base
    const prefix=Uint8Array.of(0x81,relative>>8,relative&255,chunk.key?0x80:0)
    blocks.push(element(V.block,prefix,chunk.bytes))
  }
  if(blocks.length)clusters.push(element(V.cluster,uint(V.timecode,base),blocks))
  return new Blob([...header,...element(V.segment,info,tracks,clusters)],{type:'video/webm'})
}

export async function createVideoExport({width,height,fps,codec='auto',format='webm'}) {
  if(!globalThis.VideoEncoder||!globalThis.VideoFrame){
    throw Error('此浏览器不支持逐帧视频编码，请用新版 Chrome 或 Edge。')
  }
  if(format!=='webm'&&format!=='mp4')throw Error('不支持的封装格式：'+format)
  const settings={width,height,framerate:fps,bitrate:Math.round(width*height*fps*.24),alpha:'discard'}
  let config=null,muxer=null,target=null,avcMeta=null
  if(format==='mp4'){
    const candidates=['avc1.640033','avc1.640034','avc1.4d0033','avc1.4d0034','avc1.640028','avc1.4d0028']
    for(const candidate of candidates){
      const tested=await VideoEncoder.isConfigSupported({...settings,codec:candidate,avc:{format:'avc'}})
      if(tested.supported){config=tested.config;break}
    }
    if(!config)throw Error('此浏览器不支持 H.264/MP4 编码。')
    target=new ArrayBufferTarget()
    muxer=new Muxer({target,video:{codec:'avc',width,height,frameRate:fps},fastStart:'in-memory'})
  }else{
    const vp9=width*height*fps>=1920*1080*60?'vp09.00.62.08':'vp09.00.41.08'
    // VP8 is substantially faster than software VP9 up to 1080p, while VP9
    // scales better for 4K. 'auto' picks by output size; an explicit choice
    // still falls back to the other codec if the browser rejects it.
    const order=codec==='vp9'?[vp9,'vp8']:codec==='vp8'?['vp8',vp9]:
     Math.max(width,height)<=1920?['vp8',vp9]:[vp9,'vp8']
    for(const candidate of order){
      const tested=await VideoEncoder.isConfigSupported({...settings,codec:candidate})
      if(tested.supported){config=tested.config;break}
    }
    if(!config)throw Error('此设备无法编码所选大小和帧率。')
  }

  const chunks=[]
  let encoderError
  const capacityWaiters=new Set()
  function fail(error){
    if(encoderError)return
    encoderError=error
    for(const waiter of capacityWaiters)waiter.reject(error)
    capacityWaiters.clear()
  }
  const encoder=new VideoEncoder({
    output(chunk,metadata){
      if(muxer){
        if(metadata?.decoderConfig)avcMeta=metadata
        try{muxer.addVideoChunk(chunk,metadata??avcMeta??undefined)}
        catch(error){fail(error)}
        return
      }
      const bytes=new Uint8Array(chunk.byteLength)
      chunk.copyTo(bytes)
      chunks.push({bytes,timestamp:chunk.timestamp,key:chunk.type==='key'})
    },
    error(error){fail(error)},
  })
  try{encoder.configure(config)}catch(error){encoder.close();throw error}
  // Do not flush in the middle of an export: flush waits for every queued
  // frame and drains the encoder's pipelining. Use the dequeue event for
  // backpressure instead, so the encoder is always kept busy.
  const supportsDequeue='ondequeue' in encoder
  encoder.addEventListener('dequeue',()=>{
    for(const waiter of capacityWaiters){
      capacityWaiters.delete(waiter)
      waiter.resolve()
    }
  })
  async function waitForCapacity(){
    if(!supportsDequeue){
      await encoder.flush()
      if(encoderError)throw encoderError
      return
    }
    while(encoder.encodeQueueSize>8){
      if(encoderError)throw encoderError
      await new Promise((resolve,reject)=>capacityWaiters.add({resolve,reject}))
    }
    if(encoderError)throw encoderError
  }
  function close(){if(encoder.state!=='closed')encoder.close()}
  return {
    get codec(){return config.codec},
    async write(canvas,index){
      if(encoderError)throw encoderError
      const timestamp=Math.round(index*1e6/fps)
      const frame=new VideoFrame(canvas,{timestamp,duration:Math.round((index+1)*1e6/fps)-timestamp,alpha:'discard'})
      try{
        // Snapshot the canvas before waiting for encoder backpressure. The
        // WebGL drawing buffer may be cleared while this task is suspended.
        await waitForCapacity()
        encoder.encode(frame,{keyFrame:index%(fps*2)===0})
      }finally{frame.close()}
    },
    async finish(){
      await encoder.flush()
      if(encoderError)throw encoderError
      close()
      if(muxer){
        muxer.finalize()
        return new Blob([target.buffer],{type:'video/mp4'})
      }
      return makeWebM(chunks,width,height,fps,config.codec)
    },
    close,
  }
}
