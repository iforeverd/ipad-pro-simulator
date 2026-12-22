// Device coordinates are in 1600 x 1200 points, y down.
uniform sampler2D backdrop, frosted;
uniform vec2 origin, keyDir;
uniform float strength,transmission,uiScale;
uniform vec2 windowSize;
uniform bool photoMode;
uniform bool showNote,quick;
const vec2 sizePx=vec2(1600.,1200.);
float pill(vec2 p,vec2 center,float span,float radius){
 vec2 q=p-center;
 q.x-=clamp(q.x,-span,span);
 return sdCircle(q,radius);
}
float controls(vec2 p){
 float top=min(pill(p,vec2(63.,52.5),14.5,18.5),sdCircle(p-vec2(156.,52.),35.));
 top=min(top,smin(sdCircle(p-vec2(366.,52.),35.),pill(p,vec2(503.5,52.),48.5,35.),5.));
 return min(top,min(pill(p,vec2(146.,716.),96.,33.),sdCircle(p-vec2(554.,716.),33.)));
}
// Adapted Snell refraction from Liquid Glass Studio's final compositing pass.
float bend(float depth,float thickness){
 float x=clamp(1.-depth/thickness,0.,.9999);
 float incident=asin(x*x);
 float transmitted=asin(sin(incident)/1.48);
 return tan(incident-transmitted);
}
vec3 sheetColor(vec2 p,float d,vec2 normal,float aa,vec3 under,bool button){
 float depth=max(-d,0.);
 float width=button?11.:19.;
 float rim=1.-smoothstep(0.,width,depth);
 float distancePx=bend(depth,width)*(button?13.:29.)*strength;
 vec2 delta=-normal*distancePx/vec2(1600.,-1200.);
 vec3 light=getTextureDispersion(st,backdrop,frosted,1.-rim*.93,delta,1.55*strength).rgb;
 float incidence=dot(normal,keyDir);
 float highlight=pow(abs(incidence),5.)*(incidence>0.?1.:.78);
 float edge=exp(-depth/(button?1.85:1.45));
 float fresnel=pow(rim,3.);
 float tint=mix(.14,.038,transmission);
 vec3 body=light*transmission+vec3(tint);
 // Compress bright wallpaper highlights to maintain white text contrast.
 body/=1.+.62*max(body.r,max(body.g,body.b));
 if(button){
  float y=p.y>380.?(p.y-716.)/33.:(p.y-52.)/35.;
  float softbox=.5+.5*dot(normal,keyDir);
  body=under*.46+light*.25+vec3(.255+.038*y+.025*softbox*rim);
  body+=vec3(.010,.004,.004);
  body+=strength*.056*exp(-depth/6.)*softbox;
  if(p.x<105.&&p.y<90.)body+=.17;
 }
 float lip=exp(-pow(abs(d+.9)/max(1.1,aa),2.));
 body+=strength*(lip*(.14+.245*highlight)+fresnel*(.014+.04*highlight)-.011*rim);

 if(quick&&!photoMode){
  float top=1.-smoothstep(90.-aa,90.+aa,p.y);

  body+=vec3(.044+top*.096);
  float line=exp(-pow(abs(d+.65)/max(1.1,aa),2.));
  body+=strength*(.33+.12*highlight)*line;
 }
 float shadow=(button?.74:.66)*exp(-max(d,0.)/(button?5.:15.));
 return mix(under*(1.-shadow),body,1.-smoothstep(-aa,aa,d));
}
vec3 composeNote(vec4 foreground){
 vec2 p=vec2(st.x,1.-st.y)*sizePx-origin;
 p/=uiScale;
 vec2 halfBox=windowSize*.5/uiScale;
 vec2 q=p-halfBox;
 float paperD=continuousRoundedRectSDF(q,halfBox,52.);
 vec2 tools=p;
 // Stretch only the empty space between the two anchored tool groups.
 tools.x-=clamp(p.x-302.,0.,max(0.,2.*halfBox.x-604.));
 tools.y-=clamp(p.y-382.,0.,max(0.,2.*halfBox.y-764.));
 float toolD=controls(tools);
 // Normal reconstruction in local coordinates keeps the optical thickness
 // stable under perspective, even on a nearly edge-on display.
 vec2 corner=q-clamp(q,52.-halfBox,halfBox-52.);
 vec2 n=corner/max(length(corner),.001);
 vec2 dx=vec2(.4,0.);
 vec2 dn=vec2(controls(tools+dx)-controls(tools-dx),controls(tools+dx.yx)-controls(tools-dx.yx));
 dn/=max(length(dn),.001);
 float aa=max(.48,.6*fwidth(paperD)),at=max(.48,.6*fwidth(toolD));
 vec3 rgb=texture2D(backdrop,st).rgb;
 if(paperD<65.)rgb=sheetColor(p,paperD,n,aa,rgb,false);
 if(!quick&&!photoMode&&toolD<24.)rgb=sheetColor(tools,toolD,dn,at,rgb,true);
 return foreground.rgb+rgb*(1.-foreground.a);
}
