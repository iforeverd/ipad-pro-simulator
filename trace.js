import * as T from 'three'
import {PhysicalCamera,WebGLPathTracer} from 'three-gpu-pathtracer'
import core from './liquid/core.glsl'
import composite from './liquid/composite.glsl'
import {cameraResponse} from './camera-processing.js'
import {panelWidth,panelHeight,activeWidthMm} from './display.js'

const metres=.03302
const vertexShader='varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}'
const full=(uniforms,fragmentShader)=>new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
 uniforms,vertexShader,fragmentShader,depthWrite:false,depthTest:false
}))

// Match the source HDR panorama to the tracer's equirectangular convention.
// Leave the original texture intact for the live renderer.
function panorama(source,red,blue){
 const {width,height,data}=source.image
 const pixels=new Uint16Array(data.length)
 for(let i=0;i<data.length;i+=4){
  const j=data.length-4-i
  pixels[i]=T.DataUtils.toHalfFloat(T.DataUtils.fromHalfFloat(data[j])*red)
  pixels[i+1]=data[j+1]
  pixels[i+2]=T.DataUtils.toHalfFloat(T.DataUtils.fromHalfFloat(data[j+2])*blue);pixels[i+3]=data[j+3]
 }
 const map=new T.DataTexture(pixels,width,height,T.RGBAFormat,T.HalfFloatType)
 map.mapping=T.EquirectangularReflectionMapping
 map.wrapS=T.RepeatWrapping;map.magFilter=map.minFilter=T.LinearFilter
 map.needsUpdate=true
 return map
}
export function makeTrace(renderer,pad,screen,cam,tone,sensor){
 if(!renderer.extensions.has('EXT_color_buffer_float'))throw Error('此设备不支持浮点渲染')
 const scene=new T.Scene(),camera=new PhysicalCamera(),quadCam=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const tracer=new WebGLPathTracer(renderer)
 tracer.renderDelay=0;tracer.renderToCanvas=false;tracer.rasterizeScene=false
 tracer.multipleImportanceSampling=true;tracer.filterGlossyFactor=.25
 const pathMaterial=tracer._pathTracer.material
 // The library measures focus along each ray. Intersect a plane normal to
 // the optical axis to match the real-time pass, including off-axis edges.
 const rayFocus='normalize( ray.direction ) * physicalCamera.focusDistance'
 if(!pathMaterial.fragmentShader.includes(rayFocus))throw Error('路径追踪镜头着色器不兼容')
 pathMaterial.fragmentShader=pathMaterial.fragmentShader.replace(
  rayFocus,'ray.direction * ( physicalCamera.focusDistance / max( 0.001, dot( ray.direction, -normalize( cameraWorldMatrix[ 2 ].xyz ) ) ) )'
 )
 const uniforms=screen.material.uniforms
 let lastTint=null
 const panel=new T.WebGLRenderTarget(panelWidth,panelHeight,{
  depthBuffer:false,type:T.HalfFloatType,
  generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,
 })
 // The OLED is the only emissive map in this scene. Read its original HDR
 // texture directly so ray footprint filtering can use its mip chain.
 const emissiveSample='emission *= texture2D( textures, vec3( uvPrime.xy, material.emissiveMap ) ).xyz;'
 const surfaceMarker='\n\t\t\t\t\t\tSurfaceRecord surf;'
 if(!pathMaterial.fragmentShader.includes(emissiveSample)||!pathMaterial.fragmentShader.includes(surfaceMarker)){
  throw Error('路径追踪屏幕着色器不兼容')
 }
 pathMaterial.uniforms.oledEmission={value:panel.texture}
 pathMaterial.fragmentShader=pathMaterial.fragmentShader
  .replace('uniform sampler2DArray textures;', 'uniform sampler2DArray textures;\n uniform sampler2D oledEmission;\n float oledMip;')
  .replace(surfaceMarker,`
       float screenWidth = ${activeWidthMm / 1000};
       float texelsPerPixel = 2. * surfaceHit.dist * invProjectionMatrix[1][1] * float(textureSize(oledEmission,0).x)
         / (resolution.y * screenWidth * max(.22,abs(dot(ray.direction,surfaceHit.faceNormal))));
       oledMip = clamp(log2(max(1.,texelsPerPixel)),0.,6.);
       if(!state.firstRay)oledMip=max(oledMip,1.);
       SurfaceRecord surf;`)
  .replace(emissiveSample,'emission *= textureLod(oledEmission,clamp(uvPrime.xy,0.,1.),oledMip).rgb;')
 // The tracer still needs an atlas entry to detect the emissive material.
 tracer.textureSize.set(16,16)
 // Bake only the emitting layer. Reflections and lighting come from path hits.
 const bake=full(uniforms,`varying vec2 st;uniform sampler2D wall;uniform float night;
 ${core}
 ${composite}
 void main(){
  vec4 layer=texture2D(wall,st);
  vec3 radiance=screenRadiance(layer)*exp2(night*vec3(0.,-.39,-1.08));
  gl_FragColor=vec4(radiance,1.);
 }`)
 const oled=new T.MeshPhysicalMaterial({color:0x000000,emissive:0xffffff,emissiveMap:panel.texture,roughness:.035,ior:1.47})
 const materials=new Map()
 const model=pad.clone(true)
 model.scale.setScalar(metres);scene.add(model)
 model.traverse(obj=>{
  if(!obj.isMesh)return
  const m=obj.material,mode=m.defines.MODE
  if(mode===2){obj.material=oled;return}
  if(!materials.has(m)){
   const mat=mode===0?new T.MeshStandardMaterial({metalness:.88,color:0x393c42,roughness:.34}):
    mode===1?new T.MeshPhysicalMaterial({color:0x010102,roughness:.045,ior:1.47}):
    new T.MeshStandardMaterial({color:m.uniforms.albedo.value,metalness:.38,roughness:.28})
   mat.side=m.side
   materials.set(m,mat)
  }
  obj.material=materials.get(m)
 })
 // Optional real geometry for light to bounce from. In free space there is no
 // imaginary fill light or luminous bezel.
 const set=new T.Group()
 const board=new T.MeshStandardMaterial({color:0x999999,roughness:.82,side:T.DoubleSide})
 function wall(w,h,x,y,z,rx,ry){
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),board)
  mesh.position.set(x,y,z);mesh.rotation.set(rx,ry,0);set.add(mesh)
 }
 wall(.39,.62,0,-.13,.12,-Math.PI/2,0)
 for(const sign of [-1,1])wall(.42,.46,sign*.195,.10,.09,0,-sign*Math.PI/2)
 const output=full({...sensor.uniforms,image:{value:null},preview:{value:null},transition:{value:0},tone,ev:{value:0},noise:{value:0}},`
 varying vec2 st;uniform sampler2D image,preview;uniform float tone,ev,noise,transition;
 ${cameraResponse}
 vec4 coverage(vec2 uv){
   vec2 size=vec2(textureSize(image,0));
   vec2 pixel=uv*size-.5;
   vec2 base=floor(pixel);
   vec2 f=fract(pixel);
   vec4 sum=vec4(0.);
   for(int y=0;y<2;y++)for(int x=0;x<2;x++){
     vec2 p=vec2(float(x),float(y));
     vec2 w=mix(1.-f,f,p);
     vec4 tap=textureLod(image,(base+p+.5)/size,0.);
     sum+=vec4(tap.rgb*tap.a,tap.a)*w.x*w.y;
   }
   return sum;
 }
 vec4 filtered(vec2 uv){
   vec4 covered=coverage(uv);
   if(covered.a<.999){
     return vec4(covered.rgb/max(.00001,covered.a),covered.a);
   }
   vec4 center=texture2D(image,uv);
   if(noise<=0.||center.a<.99)return center;
   vec2 pixel=1./vec2(textureSize(image,0));
   const vec3 luma=vec3(.2126,.7152,.0722);
   vec3 guide=sqrt(max(center.rgb,vec3(0.)));
   float guideLuma=dot(guide,luma);
   float shadow=1.-smoothstep(.12,.48,guideLuma);
   // Keep a range floor in shadows. Otherwise, as sampling progresses
   // the bilateral weights isolate individual pixels and preserve grain.
   float lumaRange=mix(noise,max(.009,noise*2.0),shadow);
   float colorRange=lumaRange*mix(1.,2.4,shadow);
   vec3 total=vec3(0.);
   float sum=0.;
   for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){
     vec2 delta=vec2(i,j);
     vec4 tap=textureLod(image,uv+pixel*delta,0.);
     vec3 diff=sqrt(max(tap.rgb,vec3(0.)))-guide;
     float dl=dot(diff,luma);
     vec3 chroma=diff-vec3(dl);
     float distance=dl*dl/lumaRange+dot(chroma,chroma)/(3.*colorRange);
     // Localized stars and UI strokes retain their contrast even over a
     // dark background. Fractional coverage stays on the separate path.
     float k=tap.a*exp(-mix(.28,.20,shadow)*dot(delta,delta)-distance);
     total+=tap.rgb*k;sum+=k;
   }
   return vec4(total/max(.00001,sum),center.a);
 }
 void main(){
   vec2 q=sensorUV(st)-.5;float r=dot(q,q);
   vec4 sampleColor=filtered(distortedUV(st));
   vec3 c=photoResponse(sampleColor.rgb,ev,tone,r);
   vec4 traced=vec4(c*sampleColor.a,sampleColor.a);
   gl_FragColor=mix(texture2D(preview,st),traced,transition);
 }`)
 let shown=0,smoothing=true,readyAt=null,lastMix=0
 function start({focus,stop,focal,ev,bounces,stage,scale,denoise,preview}){
  smoothing=denoise
  if(stage&&!set.parent)scene.add(set)
  if(!stage)set.removeFromParent()
  model.position.copy(pad.position).multiplyScalar(metres)
  model.quaternion.copy(pad.quaternion)
  const bounds=new T.Box3().setFromObject(model,true)
  set.position.y=Math.min(0,bounds.min.y+.124)
  set.position.x=model.position.x
  camera.position.copy(cam.position).multiplyScalar(metres)
  camera.quaternion.copy(cam.quaternion)
  camera.fov=cam.fov;camera.aspect=cam.aspect;camera.near=.0005;camera.far=150
  if(cam.view?.enabled){
   const {fullWidth,fullHeight,offsetX,offsetY,width,height}=cam.view
   camera.setViewOffset(fullWidth,fullHeight,offsetX,offsetY,width,height)
  }else camera.clearViewOffset()
  camera.focusDistance=focus*.001-camera.near
  // Correct the tracer's pinhole projection for the thin lens image distance.
  camera.bokehSize=(focal/stop)*focus/Math.max(1,focus-focal)
  camera.updateProjectionMatrix()
  const light=uniforms.ambient.value
  const red=light.y?light.x/light.y:1,blue=light.y?light.z/light.y:1
  const tint=[red,blue].map(v=>v.toFixed(4)).join(',')
  if(!scene.environment||(light.y&&lastTint!==tint)){
   scene.environment?.dispose()
   scene.environment=panorama(uniforms.envMap.value,red,blue);lastTint=tint
  }
  scene.environmentIntensity=.14*light.y
  scene.environmentRotation.y=-(.304+uniforms.azimuth.value)*Math.PI*2
  renderer.setRenderTarget(panel);renderer.render(bake,quadCam);renderer.setRenderTarget(null)
  panel.texture.needsUpdate=true
  oled.emissiveIntensity=uniforms.power.value*.95*uniforms.screenBrightness.value
  tracer.bounces=bounces
  const size=renderer.getDrawingBufferSize(new T.Vector2())
  tracer.renderScale=Math.min(scale,Math.sqrt(4800000/(size.x*size.y)))
  size.multiplyScalar(tracer.renderScale)
  tracer.tiles.set(Math.max(1,Math.ceil(size.x/400)),Math.max(1,Math.ceil(size.y/360)))
  output.material.uniforms.ev.value=ev
  output.material.uniforms.preview.value=preview
  tracer.setScene(scene,camera)
  tracer.reset();shown=0;readyAt=null;lastMix=0
 }
 function step(limit,exportFrame=false){
  if(Math.floor(tracer.samples)<limit)tracer.renderSample()
  const count=Math.floor(tracer.samples)
  const now=performance.now()
  if(readyAt===null&&count>=Math.min(4,limit))readyAt=now
  const blend=exportFrame ? (count>=limit?1:0) : readyAt===null?0:T.MathUtils.smoothstep(now-readyAt,0,360)
  if(blend>0&&(count!==shown||blend!==lastMix)){
   output.material.uniforms.noise.value=smoothing ? .018/Math.sqrt(count) : 0
   output.material.uniforms.image.value=tracer.target.texture
   output.material.uniforms.transition.value=blend
   sensor.begin();renderer.render(output,quadCam);sensor.present()
   shown=count;lastMix=blend
  }
  return {count,presented:blend===1}
 }
 return {start,step}
}
