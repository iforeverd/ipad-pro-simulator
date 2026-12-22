 uniform vec3 ambient;
 uniform float night,azimuth;
 uniform vec3 albedo;
 uniform float phase;
 uniform sampler2D envMap,wear;
 centroid varying vec3 localPos;
 vec3 studio(vec3 r,float lod){
   vec3 d=normalize(r);
   vec2 uv=vec2(.554+azimuth+atan(d.x,d.z)*.15915494,.5-asin(clamp(d.y,-1.,1.))*.31830989);
   return textureLod(envMap,uv,lod).rgb;
 }
 // Progressive GGX half-vector importance sampling for rough metal.
 vec3 roughReflection(vec3 N,vec3 V,float lod){
   vec3 result=studio(reflect(-V,N),lod);
   if(phase>=0.){
   vec3 T=normalize(cross(abs(N.z)<.99?vec3(0.,0.,1.):vec3(1.,0.,0.),N));
   vec3 B=cross(N,T);
   vec3 sum=vec3(0.);
   float weight=0.;
   for(int i=0;i<8;i++){
     float phi=6.2831853*fract(float(i)*.61803399+phase*.381966);
     float xi=(float(i)+fract(.5+phase*.75487767))/8.;
     float slope=.145*sqrt(xi/max(.0001,1.-xi));
     vec3 H=normalize(N+slope*(cos(phi)*T+sin(phi)*B));
     vec3 L=reflect(-V,H);
     float w=max(0.,dot(N,L));
     sum+=studio(L,max(4.6,lod-1.6))*w;
     weight+=w;
   }
   result=sum/max(.0001,weight);
   }
   return result;
 }
 void main(){
 vec3 N=normalize(n),V=normalize(v),R=reflect(-V,N);
 float nv=clamp(dot(N,V),0.,1.);
 float f=pow(1.-nv,5.);
 float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;
 vec3 col;
 // A curved bevel can reflect an entire softbox within one pixel.
 // Filter by the angular footprint, without differentiating across the panorama seam.
 float spread=max(length(dFdx(R)),length(dFdy(R)));
 float footprint=clamp(log2(max(1.,326.*spread)),0.,8.);
 #if MODE == 3
 vec3 normal=gl_FrontFacing?N:-N;
 vec3 diffuse=studio(normal,7.7);
 vec3 glossy=studio(reflect(-V,normal),max(4.4,footprint));
 col=ambient*(albedo*(.19*diffuse+.07*glossy)+.002*glossy);
 #elif MODE == 0
 float unresolved=smoothstep(4.,7.8,footprint);
 vec3 light=roughReflection(N,V,max(6.9,footprint));
 vec3 base=studio(N,8.);
 vec3 spec=(.0018+.19*f)*studio(R,max(3.8,footprint));
 // Limit grazing-angle peaks before MSAA resolves partially covered pixels.
 spec/=1.+spec*mix(6.,22.,unresolved);
 col=vec3(.88,.92,1.)*(.012*base+.009*light)+spec;
 col*=ambient*(1.+grain*.045);
 #else
 vec2 uv=localPos.xy/vec2(8.53,6.53)+.5;
 vec2 marks=texture2D(wear,uv).rg;
 float slope=sin(localPos.x*5.8+localPos.y)*.0006+sin(localPos.y*38.)*.00015;
 vec3 ray=normalize(R+vec3(slope,marks.r*.003,0.));
 vec3 sharp=studio(ray,max(footprint,1.1+marks.r*2.));
 vec3 blurred=studio(ray,5.9);
 vec3 reflection=mix(sharp,blurred,.018+.34*marks.r)+marks.g*(.16+blurred*.52);
 float fresnel=.034+.88*f;
 col=vec3(0.);
 #if MODE == 2
 vec4 layer=texture2D(wall,st);
 vec3 rgb=showNote?composeNote(layer):layer.rgb;
 vec3 emit=pow(rgb,vec3(2.2))*exp2(night*vec3(0.,-.39,-1.08));
 col+=power*emit*(.95-.28*(1.-nv))*(1.-fresnel);
 #endif
 col+=ambient*reflection*fresnel*.109;
 #endif
 gl_FragColor=vec4(col,1.);
