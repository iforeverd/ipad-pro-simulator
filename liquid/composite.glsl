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
// Base tint of the sheet, before sampling any wallpaper. Controls are on
// this layer and receive its tint independently of the material behind it.
const vec3 noteTint=vec3(.155,.148,.139);
vec3 sheetColor(vec2 p,float d,vec2 normal,float aa,vec3 under){
 float depth=max(-d,0.);
 float width=17.;
 float rim=1.-smoothstep(0.,width,depth);
 float incidence=dot(normal,keyDir);
 float highlight=pow(abs(incidence),5.)*(incidence>0.?1.:.78);
 float fresnel=pow(rim,3.);
 vec3 body=noteTint;
 if(transmission>0.){
  float distancePx=bend(depth,width)*24.*strength;
  vec2 delta=-normal*distancePx/vec2(1600.,-1200.);
  vec3 light=getTextureDispersion(st,backdrop,frosted,1.-rim*.93,delta,1.55*strength).rgb;
  body+=transmission*light/(1.+.62*max(light.r,max(light.g,light.b)));
 }
 float lipWidth=length(vec2(1.2,aa));
 float lip=(1.2/lipWidth)*exp(-pow(abs(d+.9)/lipWidth,2.));
 body+=strength*(lip*(.09+.20*highlight)+fresnel*(.014+.035*highlight)-.011*rim);

 if(quick&&!photoMode){
  float top=1.-smoothstep(90.-aa,90.+aa,p.y);

  body+=vec3(.044+top*.096);
  float line=exp(-pow(abs(d+.65)/max(1.1,aa),2.));
  body+=strength*(.33+.12*highlight)*line;
 }
 float shadow=.55*exp(-max(d,0.)/15.);
 return mix(under*(1.-shadow),body,1.-smoothstep(-aa,aa,d));
}
vec3 buttonColor(vec2 p,float d,vec2 normal,float aa,vec3 sheet){
 float depth=max(-d,0.);
 float rim=1.-smoothstep(0.,11.,depth);
 float lightDirection=dot(normal,keyDir);
 float shine=pow(abs(lightDirection),5.)*(lightDirection>0.?1.:.78);
 float y=p.y>380.?(p.y-716.)/33.:(p.y-52.)/35.;
 vec3 body=mix(noteTint,vec3(.66,.64,.61),.37)+vec3(.033*clamp(y,-1.,1.));
 body+=strength*(.04*rim*(.5+.5*lightDirection)+.025*pow(rim,3.));
 if(p.x<105.&&p.y<90.)body+=.062;
 float lipWidth=length(vec2(1.2,aa));
 float lip=(1.2/lipWidth)*exp(-pow(abs(d+.8)/lipWidth,2.));
 body+=strength*lip*(.13+.23*shine);
 // A faint contact shadow falls mainly below the glass controls.
 float shadow=(.045+.075*smoothstep(-.25,.85,normal.y))*exp(-max(d,0.)/2.6);
 return mix(sheet*(1.-shadow),body,1.-smoothstep(-aa,aa,d));
}
vec3 composeNoteBackdrop(){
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
 if(paperD<65.)rgb=sheetColor(p,paperD,n,aa,rgb);
 if(!quick&&!photoMode&&toolD<24.)rgb=buttonColor(tools,toolD,dn,at,rgb);
 return rgb;
}
// Canvas text coverage is premultiplied in display space. Composite the
// glyph edge in linear light so its brightness stays stable as it shrinks.
vec3 screenRadiance(vec4 foreground){
 if(!showNote)return pow(max(foreground.rgb,vec3(0.)),vec3(2.2));
 vec3 ink=clamp(foreground.rgb/max(foreground.a,.001),0.,1.);
 vec3 background=pow(max(composeNoteBackdrop(),vec3(0.)),vec3(2.2));
 return mix(background,pow(ink,vec3(2.2)),foreground.a);
}
