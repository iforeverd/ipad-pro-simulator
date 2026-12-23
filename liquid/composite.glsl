// Device coordinates are in 1600 x 1200 points, y down.
uniform sampler2D backdrop, frosted;
uniform vec2 origin, keyDir;
uniform float strength,transmission,uiScale;
uniform vec2 windowSize;
uniform bool photoMode;
uniform bool showNote,quick,canUndo;
const vec2 sizePx=vec2(1600.,1200.);
float pill(vec2 p,vec2 center,float span,float radius){
 vec2 q=p-center;
 q.x-=clamp(q.x,-span,span);
 return sdCircle(q,radius);
}
float controls(vec2 p){
 float top=min(pill(p,vec2(63.,52.5),14.5,18.5),sdCircle(p-vec2(156.,52.),35.));
 float right=pill(p,vec2(503.5,52.),48.5,35.);
 if(canUndo)right=smin(sdCircle(p-vec2(366.,52.),35.),right,5.);
 top=min(top,right);
 return min(top,min(pill(p,vec2(146.,716.),96.,33.),sdCircle(p-vec2(554.,716.),33.)));
}
// Adapted Snell refraction from Liquid Glass Studio's final compositing pass.
float bend(float depth,float thickness){
 float x=clamp(1.-depth/thickness,0.,.9999);
 float incident=asin(x*x);
 float transmitted=asin(sin(incident)/1.48);
 return tan(incident-transmitted);
}
const vec3 noteTint=vec3(.032,.035,.043);
vec3 sheetColor(vec2 p,float d,vec2 normal,float aa,vec3 under){
 bool glassNote=!quick&&!photoMode;
 float depth=max(-d,0.);
 float width=17.;
 float rim=1.-smoothstep(0.,width,depth);
 float incidence=dot(normal,keyDir);
 float highlight=pow(abs(incidence),5.)*(incidence>0.?1.:.78);
 float fresnel=pow(rim,3.);
 vec3 body=glassNote?noteTint:vec3(.155,.148,.139);
 if(transmission>0.){
  float distancePx=bend(depth,width)*24.*strength;
  vec2 delta=-normal*distancePx/vec2(1600.,-1200.);
  vec3 light=getTextureDispersion(st,backdrop,frosted,1.-rim*.93,delta,1.55*strength).rgb;
  body+=transmission*light/(1.+.62*max(light.r,max(light.g,light.b)));
 }
 float edge=glassNote?.95:1.2;
 float lipWidth=length(vec2(edge,aa));
 float lip=(edge/lipWidth)*exp(-pow(abs(d+.9)/lipWidth,2.));
 if(glassNote){
  body+=lip*(.075+strength*.10*highlight)+strength*fresnel*(.005+.018*highlight);
 }else{
  body+=strength*(lip*(.09+.20*highlight)+fresnel*(.014+.035*highlight)-.011*rim);
 }

 if(quick&&!photoMode){
  float top=1.-smoothstep(90.-aa,90.+aa,p.y);

  body+=vec3(.044+top*.096);
  float line=exp(-pow(abs(d+.65)/max(1.1,aa),2.));
  body+=strength*(.33+.12*highlight)*line;
 }
 float shadow=glassNote?.36*exp(-max(d,0.)/10.):.55*exp(-max(d,0.)/15.);
 return mix(under*(1.-shadow),body,1.-smoothstep(-aa,aa,d));
}
vec3 buttonColor(vec2 p,float d,vec2 normal,float aa,vec3 sheet){
 float depth=max(-d,0.);
 float rim=1.-smoothstep(0.,7.,depth);
 float lightDirection=dot(normal,keyDir);
 float shine=pow(abs(lightDirection),5.)*(lightDirection>0.?1.:.78);
 float y=p.y>380.?(p.y-716.)/33.:(p.y-52.)/35.;
 // Tint the sheet showing through the controls and keep the sheen at the rim.
 float tint=p.x<105.&&p.y<90.?.22:.40;
 vec3 body=mix(sheet,vec3(.127,.134,.149),tint);
 body+=vec3(.016)*(1.-smoothstep(-1.,.35,y))-.009*clamp(y,0.,1.);
 body+=strength*.022*rim*(.5+.5*lightDirection);
 float lipWidth=length(vec2(.95,aa));
 float lip=(.95/lipWidth)*exp(-pow(abs(d+.8)/lipWidth,2.));
 body+=lip*(.065+strength*.15*shine);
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
