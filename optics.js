import * as T from 'three'
// Thin lens model in view space. Focus at the tablet centre, adjustable focal length, focus offset and f-stop.
export function makeCameraPass(renderer,cam,tone){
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
  uniforms:{high,prior,sampleIndex,ratio,lensParams,aa,tone,frame:{value:target.texture},depth:{value:target.depthTexture},resolution:{value:resolution},
    limits:{value:new T.Vector2(cam.near,cam.far)}},
  vertexShader:`varying vec2 st;
  void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`
  varying vec2 st;
  uniform sampler2D frame,depth,prior;uniform bool high;uniform float sampleIndex;
  uniform float tone,aa,ratio;uniform vec4 lensParams;
  uniform vec2 resolution,limits;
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
      sum+=textureLod(frame,uv+d*diameter*.46/resolution,lod);
    }
    return sum/float(count);
  }
  vec4 accumulate(vec4 current){
    if(sampleIndex<.5)return current;
    return mix(texture2D(prior,st),current,1./(sampleIndex+1.));
  }
  void main(){
    vec2 q=st-.5;
    float rr=dot(q,q);
    vec2 uv=st+q*(.009*rr);
    float z=texture2D(depth,uv).x;
    vec4 original=resolvePixel(uv);
    // Resolve fractional coverage after lens distortion, including the outside
    // of the silhouette. Keep RGB premultiplied throughout the filter.
    vec2 dx=vec2(.82,0.)/resolution,dy=vec2(0.,.82)/resolution;
    vec4 l=textureLod(frame,uv-dx,0.),r=textureLod(frame,uv+dx,0.);
    vec4 t=textureLod(frame,uv-dy,0.),b=textureLod(frame,uv+dy,0.);
    vec4 filtered=mix(original,.44*original+.14*(l+r+t+b),aa*(1.-smoothstep(1.,2.,ratio)));
    if(filtered.a<.001){gl_FragColor=accumulate(vec4(0.));return;}
    float dist=limits.x*limits.y/(limits.y-z*(limits.y-limits.x));
    float mm=lensParams.x;
    float focus=lensParams.z;
    float coc=resolution.y*(mm/lensParams.y)/24.93*mm/(focus-mm)*abs(1.-focus/(33.02*dist));
    // At a silhouette the resolved depth may come from an uncovered sample.
    float interior=smoothstep(.8,1.,filtered.a);
    float diameter=clamp(coc,1.,min(40.,resolution.y*.026))*interior;
    vec4 src=original;
    if(diameter>ratio)src=mix(src,diskBlur(uv,diameter),smoothstep(ratio,ratio*2.5,diameter));
    vec3 c=src.rgb;
    vec3 bloom=textureLod(frame,uv,3.1).rgb*.015+textureLod(frame,uv,5.1).rgb*.008;
    vec3 contrast=max(abs(l.rgb-r.rgb),abs(t.rgb-b.rgb));
    float edge=smoothstep(.018,.18,max(contrast.r,max(contrast.g,contrast.b)));
    float weight=max(1.-interior,edge*.38*(1.-smoothstep(1.,2.5,diameter)));
    c=mix(c/max(.001,src.a),filtered.rgb/filtered.a,weight)+bloom;
    c*=exp2(lensParams.w)*(1.065-.46*rr);
    // Stronger color cast in shadows, preserving near-white screen highlights.
    float shadows=1.-smoothstep(.005,.22,max(c.r,max(c.g,c.b)));
    c*=exp2(tone*mix(vec3(.11,-.035,-.31),vec3(.55,-.07,-.52),shadows));
    vec3 excess=max(c-.68,0.);
    c=min(c,vec3(.68))+excess/(1.+excess/.32);
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;
    c=pow(max(vec3(0.),c),vec3(.454545))+grain*.009*smoothstep(0.,.002,max(c.r,max(c.g,c.b)));
    gl_FragColor=accumulate(vec4(c*filtered.a,filtered.a));
  }`
 })
 const plane=new T.Mesh(new T.PlaneGeometry(2,2),lens)
 const history=[0,1].map(()=>new T.WebGLRenderTarget(1,1,{depthBuffer:false,type:floatOK?T.HalfFloatType:T.UnsignedByteType}))
 const copy=new T.ShaderMaterial({uniforms:{image:{value:null}},vertexShader:lens.vertexShader,
   fragmentShader:'varying vec2 st;uniform sampler2D image;void main(){gl_FragColor=texture2D(image,st);}'})
 function render(scene,focus,index,total){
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
   plane.material=lens
   prior.value=null
   if(total>1){
     const out=history[index%2]
     out.setSize(display.x,display.y)
     if(index)prior.value=history[1-index%2].texture
     renderer.setRenderTarget(out);renderer.render(plane,camera)
     plane.material=copy;copy.uniforms.image.value=out.texture
   }
   renderer.setRenderTarget(null);renderer.render(plane,camera)
 }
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
