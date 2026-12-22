import * as T from 'three'

// Both renderers feed linear scene radiance through the same camera response.
export const cameraResponse = `
uniform vec3 whiteBalance;
uniform float autoGain, highlightLift;
uniform vec4 sensorCrop;
vec2 sensorUV(vec2 uv){return sensorCrop.xy+uv*sensorCrop.zw;}
vec2 distortedUV(vec2 uv){
 vec2 q=sensorUV(uv)-.5;
 return uv+q*(.009*dot(q,q))/sensorCrop.zw;
}
vec3 photoResponse(vec3 color,float ev,float tone,float radius){
 vec3 c=max(vec3(0.),color)*whiteBalance*exp2(ev+autoGain)*(1.065-.46*radius);
 float dark=1.-smoothstep(.005,.22,max(c.r,max(c.g,c.b)));
 c*=exp2(tone*mix(vec3(.11,-.035,-.31),vec3(.55,-.07,-.52),dark));
 float luminance=dot(c,vec3(.2126,.7152,.0722));
 c*=1.+highlightLift*smoothstep(.04,.68,luminance);
 vec3 excess=max(c-.68,0.);
 return pow(min(c,vec3(.68))+excess/(1.+excess/.32),vec3(1./2.2));
}
`

const vertexShader='varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}'
function pass(uniforms,fragmentShader) {
 return new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  uniforms,vertexShader,fragmentShader,depthTest:false,depthWrite:false,
 }))
}

export function makeCameraProcessing(renderer) {
 const uniforms={
  autoGain:{value:0},whiteBalance:{value:new T.Vector3(1,1,1)},highlightLift:{value:.32},
  sensorCrop:{value:new T.Vector4(0,0,1,1)},
 }
 const camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const meter=new T.WebGLRenderTarget(32,24,{depthBuffer:false})
 const pixels=new Uint8Array(32*24*4)
 const meterPoint={value:new T.Vector2(.5,.5)}
 const meterPass=pass({source:{value:null},meterPoint},`
 varying vec2 st;uniform sampler2D source;uniform vec2 meterPoint;
 void main(){
  vec2 square=vec2(st.x,fract(st.y*2.));
  float aspect=float(textureSize(source,0).y)/float(textureSize(source,0).x);
  vec2 local=clamp(meterPoint+(square-.5)*vec2(.16*aspect,.16),vec2(.001),vec2(.999));
  vec4 sampleColor=textureLod(source,st.y<.5?square:local,st.y<.5?2.:1.);
  vec3 c=max(vec3(0.),sampleColor.rgb/max(.01,sampleColor.a));
  gl_FragColor=vec4(log2(1.+c)/4.,sampleColor.a);
 }`)
 const photoTarget=new T.WebGLRenderTarget(1,1,{
  depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,
 })
 const motion={value:new T.Matrix3()}
 const motionStrength={value:0}
 const finalPass=pass({image:{value:photoTarget.texture},motion,motionStrength,glow:{value:.22}},`
 varying vec2 st;uniform sampler2D image;uniform mat3 motion;
 uniform float motionStrength,glow;
 vec4 exposed(vec2 uv){
   vec4 base=textureLod(image,uv,0.);
   vec4 halo=textureLod(image,uv,3.5);
   float light=dot(halo.rgb,vec3(.2126,.7152,.0722));
   float bloom=smoothstep(.39,.91,light)*glow;
   return clamp(base+vec4(halo.rgb*bloom,bloom*(1.-base.a)),0.,1.);
 }
 void main(){
   vec2 v=(motion*vec3(st,1.)).xy*motionStrength;
   vec2 pixel=vec2(textureSize(image,0));
   float len=length(v*pixel);
   v*=min(1.,48./max(.001,len));
   vec4 color=vec4(0.);
   if(len<.35){color=exposed(st);}
   else{
     for(int i=0;i<12;i++)color+=exposed(st+v*(float(i)+.5)/12.);
     color/=12.;
   }
   gl_FragColor=color;
 }`)
 let exposureTarget=0,lastMeter=-Infinity
 const whiteTarget=new T.Vector3(1,1,1),size=new T.Vector2()
 let settings={autoExposure:true,autoWhite:true,shutter:60}
 function configure(options){
  settings=options
  uniforms.highlightLift.value=options.glow*.55
  finalPass.material.uniforms.glow.value=options.glow*.42
  lastMeter=-Infinity
 }
 function meterAt(x,y){
  meterPoint.value.set(T.MathUtils.clamp(x,0,1),T.MathUtils.clamp(y,0,1))
 }
 function resetMeter(){lastMeter=-Infinity}
 function needsMeter(now){
  return (settings.autoExposure||settings.autoWhite)&&now-lastMeter>=240
 }
 function measure(texture,now){
  lastMeter=now
  const original=renderer.getRenderTarget()
  meterPass.material.uniforms.source.value=texture
  renderer.setRenderTarget(meter);renderer.render(meterPass,camera)
  renderer.readRenderTargetPixels(meter,0,0,32,24,pixels)
  renderer.setRenderTarget(original)
  const light=[],focusLight=[]
  let count=0,red=0,green=0,blue=0
  for(let i=0;i<pixels.length;i+=4){
   if(pixels[i+3]<170)continue
   const local=i>=pixels.length/2
   const r=2**(pixels[i]*4/255)-1,g=2**(pixels[i+1]*4/255)-1,b=2**(pixels[i+2]*4/255)-1
   const y=.2126*r+.7152*g+.0722*b
   if(local)focusLight.push(y)
   else if(y>=.012)light.push(y)
   if(y<.012)continue
   if(y>.10&&Math.max(r,g,b)<2.8*Math.max(.02,Math.min(r,g,b))){
    red+=r;green+=g;blue+=b;count++
   }
  }
  light.sort((a,b)=>a-b);focusLight.sort((a,b)=>a-b)
  const matrix=light[Math.floor(light.length*.63)]??.18
  const spot=focusLight[Math.floor(focusLight.length*.74)]??matrix
  const peak=light[Math.floor(light.length*.97)]??.35
  // Prioritize the focus neighborhood, with a whole-frame highlight guard.
  const metered=T.MathUtils.lerp(Math.log2(Math.max(.006,matrix)),Math.log2(Math.max(.006,spot)),focusLight.length>=48?.77:0)
  exposureTarget=light.length<8?0:T.MathUtils.clamp(Math.min(Math.log2(.18)-metered,Math.log2(1.03/peak)),-2.4,1.65)
  if(count>=6){
   const neutral=(red+green+blue)/3
   whiteTarget.set(red,green,blue)
   whiteTarget.set(
    T.MathUtils.clamp((neutral/Math.max(.01,red))**.54,.79,1.26),
    T.MathUtils.clamp((neutral/Math.max(.01,green))**.54,.86,1.17),
    T.MathUtils.clamp((neutral/Math.max(.01,blue))**.54,.76,1.32),
   )
  }else whiteTarget.set(1,1,1)
 }
 const neutralWhite=new T.Vector3(1,1,1)
 function adapt(dt){
  const target=settings.autoExposure?exposureTarget:0
  const current=uniforms.autoGain.value
  const delta=target-current
  uniforms.autoGain.value=Math.abs(delta)<.012?target:current+delta*-Math.expm1(-dt*(delta>0?3.4:6))
  const white=uniforms.whiteBalance.value,destination=settings.autoWhite?whiteTarget:neutralWhite
  if(white.distanceToSquared(destination)<.00004)white.copy(destination)
  else white.lerp(destination,-Math.expm1(-dt*2.8))
 }
 function begin(){
  renderer.getDrawingBufferSize(size)
  photoTarget.setSize(size.x,size.y)
  renderer.setRenderTarget(photoTarget)
 }
 function present(){
  renderer.setRenderTarget(null)
  renderer.render(finalPass,camera)
 }
 return {uniforms,configure,meterAt,resetMeter,needsMeter,measure,adapt,begin,present,motion,motionStrength,
  get shutter(){return settings.shutter}}
}
