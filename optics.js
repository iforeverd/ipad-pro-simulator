import * as T from 'three'
import {cameraResponse} from './camera-processing.js'
// Thin lens model in view space. Focus at the tablet centre, adjustable focal length, focus offset and f-stop.
export function makeCameraPass(renderer,cam,tone,sensor){
 const floatOK=renderer.extensions.has('EXT_color_buffer_float')
 // Resolve geometry before the lens pass. Both attachments need the same sample count.
 const gl=renderer.getContext()
 const supported=format=>gl.getInternalformatParameter(gl.RENDERBUFFER,format,gl.SAMPLES)
 const color=supported(floatOK?gl.RGBA16F:gl.RGBA8)
 const depth=supported(gl.DEPTH_COMPONENT24)
 const samples=[4,2].find(n=>color.includes(n)&&depth.includes(n))??0
 const high={value:false},prior={value:null},sampleIndex={value:0},lensParams={value:new T.Vector4(50,11,0,0)},aa={value:1}
 const target=new T.WebGLRenderTarget(1,1,{
  samples,resolveDepthBuffer:true,
  type:floatOK?T.HalfFloatType:T.UnsignedByteType,
  generateMipmaps:true,minFilter:T.LinearMipMapLinearFilter,
  depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)
 })
 const resolution=new T.Vector2(),ratio={value:1},display=new T.Vector2()
 const camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const lens=new T.ShaderMaterial({
  uniforms:{...sensor.uniforms,high,prior,sampleIndex,ratio,lensParams,aa,tone,frame:{value:target.texture},depth:{value:target.depthTexture},resolution:{value:resolution},
    limits:{value:new T.Vector2(cam.near,cam.far)}},
  vertexShader:`varying vec2 st;
  void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`
  varying vec2 st;
  uniform sampler2D frame,depth,prior;uniform bool high;uniform float sampleIndex;
  uniform float tone,aa,ratio;uniform vec4 lensParams;
  uniform vec2 resolution,limits;
  ${cameraResponse}
  vec4 resolvePixel(vec2 uv){
    vec4 resolved=vec4(0.);
    if(ratio<1.05){resolved=textureLod(frame,uv,0.);}else{
    // Four bilinear footprints at 2x, nine at 3x.
    vec2 stepUV=vec2(ratio*.25)/resolution;
    vec2 alt=vec2(stepUV.x,-stepUV.y);
    if(ratio<2.1){resolved=.25*(textureLod(frame,uv+stepUV,0.)+textureLod(frame,uv-stepUV,0.)+
      textureLod(frame,uv+alt,0.)+textureLod(frame,uv-alt,0.));}else{
    vec4 sum=vec4(0.);
    for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)
      sum+=textureLod(frame,uv+vec2(float(i),float(j))*ratio/(3.*resolution),0.);
    resolved=sum/9.;
    }}
    return resolved;
  }
  vec4 diskBlur(vec2 uv,float diameter){
    int count=high?48:16;
    float lod=max(0.,log2(diameter*(high?.12:.21)));
    vec4 sum=vec4(0.);
    for(int i=0;i<count;i++){
      float a=float(i)*2.399963+sampleIndex*1.32472;
      vec2 d=vec2(cos(a),sin(a))*sqrt((float(i)+.5)/float(count));
      sum+=textureLod(frame,uv+d*diameter*.5/resolution,lod);
    }
    return sum/float(count);
  }
  float blurDiameter(float z){
    float dist=limits.x*limits.y/(limits.y-z*(limits.y-limits.x));
    float mm=lensParams.x;
    float focus=lensParams.z;
    float coc=resolution.y*(mm/lensParams.y)/24.93*mm/max(1.,focus-mm)*abs(1.-focus/(33.02*dist));
    return min(coc,42.*ratio);
  }
  float silhouetteBlur(vec2 uv){
    // Empty pixels have no subject depth. Find a nearby covered pixel
    // whose circle of confusion can reach this point.
    for(int ring=0;ring<5;ring++){
      float distancePx=(1.+float(ring)*(1.+float(ring)))*ratio;
      float diameter=0.;
      for(int i=0;i<8;i++){
        float angle=float(i)*.78539816;
        vec2 tap=uv+vec2(cos(angle),sin(angle))*distancePx/resolution;
        float z=texture2D(depth,tap).x;
        if(z<1.&&textureLod(frame,tap,0.).a>.5)diameter=max(diameter,blurDiameter(z));
      }
      if(diameter*.5+ratio>=distancePx&&diameter>.65*ratio)return diameter;
    }
    return 0.;
  }
  vec4 accumulate(vec4 current){
    if(sampleIndex<.5)return current;
    return mix(texture2D(prior,st),current,1./(sampleIndex+1.));
  }
  void main(){
    vec2 q=sensorUV(st)-.5;
    float rr=dot(q,q);
    vec2 uv=distortedUV(st);
    float z=texture2D(depth,uv).x;
    vec4 original=resolvePixel(uv);
    // Resolve fractional coverage after lens distortion, including the outside
    // of the silhouette. Keep RGB premultiplied throughout the filter.
    vec2 dx=vec2(.82,0.)/resolution,dy=vec2(0.,.82)/resolution;
    vec4 l=textureLod(frame,uv-dx,0.),r=textureLod(frame,uv+dx,0.);
    vec4 t=textureLod(frame,uv-dy,0.),b=textureLod(frame,uv+dy,0.);
    vec4 filtered=mix(original,.44*original+.14*(l+r+t+b),aa*(1.-smoothstep(1.,2.,ratio)));
    float diameter=0.;
    if(z<1.&&filtered.a>.5){
      diameter=blurDiameter(z);
    }else{
      // A coarse coverage lookup limits the depth search to the silhouette.
      float coarseLod=log2(42.*ratio);
      if(textureLod(frame,uv,coarseLod).a>.001)diameter=silhouetteBlur(uv);
    }
    vec3 contrast=max(abs(l.rgb-r.rgb),abs(t.rgb-b.rgb));
    float edge=smoothstep(.018,.18,max(contrast.r,max(contrast.g,contrast.b)));
    vec4 src=mix(original,filtered,edge*.38);
    if(diameter>.65*ratio)src=mix(src,diskBlur(uv,diameter),smoothstep(.65*ratio,2.*ratio,diameter));
    if(src.a<.001){gl_FragColor=accumulate(vec4(0.));return;}
    vec3 bloom=highlightLift*(textureLod(frame,uv,3.1).rgb*.036+textureLod(frame,uv,5.1).rgb*.018);
    vec3 c=photoResponse(src.rgb/src.a+bloom,lensParams.w,tone,rr);
    gl_FragColor=accumulate(vec4(c*src.a,src.a));
  }`
 })
 const plane=new T.Mesh(new T.PlaneGeometry(2,2),lens)
 const history=[0,1].map(()=>new T.WebGLRenderTarget(1,1,{depthBuffer:false,type:floatOK?T.HalfFloatType:T.UnsignedByteType}))
 const preview=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
 const copy=new T.ShaderMaterial({uniforms:{image:{value:null}},vertexShader:lens.vertexShader,
   fragmentShader:'varying vec2 st;uniform sampler2D image;void main(){gl_FragColor=texture2D(image,st);}'})
 function render(scene,focus,index,total,savePreview=false,meterTime=null){
   lensParams.value.z=focus
   lens.uniforms.limits.value.set(cam.near,cam.far)
   high.value=total>1
   sampleIndex.value=index
   renderer.getDrawingBufferSize(display)
   ratio.value=resolution.x/display.x
   target.setSize(resolution.x,resolution.y)
   // Stratified subpixel offsets, always restoring the picking projection.
   if(total>1){
    const side=Math.sqrt(total)
    const dx=((index%side+.5)/side-.5)*2/display.x
    const dy=((Math.floor(index/side)+.5)/side-.5)*2/display.y
    cam.projectionMatrix.elements[8]+=dx
    cam.projectionMatrix.elements[9]+=dy
   }
   renderer.setRenderTarget(target);renderer.render(scene,cam)
   if(total>1)cam.updateProjectionMatrix()
   if(meterTime!==null)sensor.measure(target.texture,meterTime)
   plane.material=lens
   prior.value=null
   if(total>1||savePreview){
     const out=total>1?history[index%2]:preview
     out.setSize(display.x,display.y)
     if(index)prior.value=history[1-index%2].texture
     renderer.setRenderTarget(out);renderer.render(plane,camera)
     plane.material=copy;copy.uniforms.image.value=out.texture
   }
   sensor.begin();renderer.render(plane,camera);sensor.present()
 }
 render.preview=preview.texture
 render.meter=now=>sensor.measure(target.texture,now)
 render.configure=(quality,mm,stop,offset,ev,width,height)=>{
   if(quality<4)for(const h of history)h.setSize(1,1)
   resolution.set(width,height)
   lensParams.value.set(mm,stop,offset,ev)
   const count=quality?samples:0
   if(target.samples!==count){target.dispose();target.samples=count}
   aa.value=quality?1:0
   return count
 }
 return render
}
