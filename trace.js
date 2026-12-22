import * as T from 'three'
import {PhysicalCamera,WebGLPathTracer} from 'three-gpu-pathtracer'
import core from './liquid/core.glsl'
import composite from './liquid/composite.glsl'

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
export function makeTrace(renderer,pad,screen,cam,tone){
 if(!renderer.extensions.has('EXT_color_buffer_float'))throw Error('此设备不支持浮点渲染')
 const scene=new T.Scene(),camera=new PhysicalCamera(),quadCam=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const tracer=new WebGLPathTracer(renderer)
 tracer.renderDelay=0;tracer.renderToCanvas=false;tracer.rasterizeScene=false
 tracer.multipleImportanceSampling=true;tracer.filterGlossyFactor=.25
 const uniforms=screen.material.uniforms
 let lastTint=null
 const panel=new T.WebGLRenderTarget(2048,1536,{depthBuffer:false,type:T.HalfFloatType})
 // v0.0.23 defaults to an 8-bit linear atlas, which clips dark OLED gradients.
 tracer._pathTracer.material.textures.type=T.HalfFloatType
 tracer.textureSize.set(panel.width,panel.height)
 // Bake only the emitting layer. Reflections and lighting come from path hits.
 const bake=full(uniforms,`varying vec2 st;uniform sampler2D wall;uniform float night;
 ${core}
 ${composite}
 void main(){
  vec4 layer=texture2D(wall,st);
  vec3 rgb=showNote?composeNote(layer):layer.rgb;
  vec3 radiance=pow(rgb,vec3(2.2))*exp2(night*vec3(0.,-.39,-1.08));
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
 const output=full({image:{value:null},tone,ev:{value:0},noise:{value:0}},`
 varying vec2 st;uniform sampler2D image;uniform float tone,ev,noise;
 vec4 filtered(vec2 uv){
   vec4 center=texture2D(image,uv);
   if(noise<=0.||center.a<.99)return center;
   vec2 pixel=1./vec2(textureSize(image,0));
   vec3 total=vec3(0.);
   float sum=0.;
   for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){
     vec2 delta=vec2(i,j);
     vec4 tap=textureLod(image,uv+pixel*delta,0.);
     vec3 diff=sqrt(max(tap.rgb,vec3(0.)))-sqrt(max(center.rgb,vec3(0.)));
     float k=tap.a*exp(-.23*dot(delta,delta)-dot(diff,diff)/noise);
     total+=tap.rgb*k;sum+=k;
   }
   return vec4(total/max(.00001,sum),center.a);
 }
 void main(){
   vec2 q=st-.5;float r=dot(q,q);
   vec4 sampleColor=filtered(st+q*(.009*r));
   vec3 c=max(sampleColor.rgb,vec3(0.))*exp2(ev)*(1.065-.69*r);
   float shade=1.-smoothstep(.005,.22,max(c.r,max(c.g,c.b)));
   c*=exp2(tone*mix(vec3(.11,-.035,-.31),vec3(.55,-.07,-.52),shade));
   vec3 over=max(c-.68,0.);
   c=min(c,vec3(.68))+over/(1.+over/.32);
   gl_FragColor=vec4(pow(c,vec3(1./2.2))*sampleColor.a,sampleColor.a);
 }`)
 let shown=0,smoothing=true
 function start({focus,stop,focal,ev,bounces,stage,scale,denoise}){
  smoothing=denoise
  if(stage&&!set.parent)scene.add(set)
  if(!stage)set.removeFromParent()
  model.position.copy(pad.position).multiplyScalar(metres)
  model.quaternion.copy(pad.quaternion)
  const bounds=new T.Box3().setFromObject(model,true)
  set.position.y=Math.min(0,bounds.min.y+.124)
  set.position.x=model.position.x
  camera.position.copy(cam.position).multiplyScalar(metres)
  camera.fov=cam.fov;camera.aspect=cam.aspect;camera.near=.0005;camera.far=150
  camera.focusDistance=focus*.001;camera.bokehSize=focal/stop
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
  oled.emissiveIntensity=uniforms.power.value*.95
  tracer.bounces=bounces
  const size=renderer.getDrawingBufferSize(new T.Vector2())
  tracer.renderScale=Math.min(scale,Math.sqrt(4800000/(size.x*size.y)))
  size.multiplyScalar(tracer.renderScale)
  tracer.tiles.set(Math.max(1,Math.ceil(size.x/400)),Math.max(1,Math.ceil(size.y/360)))
  output.material.uniforms.ev.value=ev
  tracer.setScene(scene,camera)
  tracer.reset();shown=0
 }
 function step(){
  tracer.renderSample()
  const count=Math.floor(tracer.samples)
  if(count>shown){
   output.material.uniforms.noise.value=smoothing ? .035/Math.sqrt(count) : 0
   output.material.uniforms.image.value=tracer.target.texture
   renderer.setRenderTarget(null);renderer.render(output,quadCam);shown=count
  }
  return shown
 }
 return {start,step}
}
