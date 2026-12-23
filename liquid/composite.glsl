// The note sheet keeps its own dark glass look; only the toolbar buttons are
// Liquid Glass Studio glass. Device coordinates are in 1600 x 1200 layout
// points, y down.
//
// Button material adapted from iyinchao/liquid-glass-studio (MIT, Charles Yin).
// 7635cc9ea0eb6507d68e6e7e2129d124a91d40f8
// src/shaders/fragment-main.glsl (STEP 9) and src/shaders/fragment-bg.glsl
// (shadow). The upstream contour-based dark edge is evaluated on each button's
// circular/capsule perimeter phase instead of the 128-point rectangle contour.
uniform sampler2D backdrop, frosted, u_noteContent;
uniform vec2 u_inkSize;
uniform vec2 keyDir;
uniform float transmission, strength;
uniform bool showNote;
uniform int noteCount;
// A negative width marks quick notes. Windows are ordered back to front.
uniform vec4 noteRects[16];
float uiScale;
bool quick, frontWindow;
// Liquid Glass Studio material parameters (button glass).
uniform float u_refThickness, u_refDistance, u_refFactor, u_refDispersion;
uniform vec4 u_tint;
uniform int u_blurEdge;
uniform float u_blurRadius;
uniform float u_glareAngle, u_glareFactor, u_glareRange, u_glareHardness, u_glareConvergence, u_glareOppositeFactor;
uniform float u_refFresnelFactor, u_refFresnelRange, u_refFresnelHardness;
uniform float u_darkEdgeFactor, u_darkEdgeWidth, u_darkEdgeRange, u_darkEdgeFade, u_darkEdgeSoftness, u_darkEdgeLighting;
uniform float u_shadowFactor, u_shadowExpand;
uniform vec2 u_shadowPosition;

const vec2 sizePx=vec2(1600.,1200.);
const float PI=3.14159265359;
const float RING_SCALE=1.41421356;
// Glass-note geometry, measured from the 904 x 1017 reference and scaled by
// 604 / 904 into the 604 x 764 layout-point sheet. Mirrored in note-geometry.js.
const float GLASS_SHEET_RADIUS=44.0973451327;
const float QUICK_SHEET_RADIUS=52.0;
const vec2 GLASS_COMPOSE_CENTER=vec2(558.5663716814,718.5663716814);
const float GLASS_COMPOSE_RADIUS=31.0685840708;
const float GLASS_GRIP_RADIUS=36.8146017699;
const float GLASS_GRIP_HALF_WIDTH=3.0734513274;
const float GLASS_GRIP_A0=0.2286381320;
const float GLASS_GRIP_A1=1.3473941825;
const vec2 GLASS_TRAFFIC_CENTER=vec2(59.4646017699,44.7654867257);
const float GLASS_TRAFFIC_SPAN=12.6946902655;
const float GLASS_TRAFFIC_RADIUS=16.0353982301;
const vec2 GLASS_UNDO_CENTER=vec2(399.8827433628,45.0995575221);
const float GLASS_ROUND_RADIUS=31.0685840708;
const vec2 GLASS_SHARE_CENTER=vec2(518.9121681416,45.0661504425);
const float GLASS_SHARE_SPAN=39.5539823009;
const float GLASS_SHARE_RADIUS=31.3692477876;
const vec2 GLASS_DOCK_CENTER=vec2(129.0181415929,718.9004424779);
const float GLASS_DOCK_SPAN=83.4174778761;
const float GLASS_DOCK_RADIUS=31.2356194690;

float pill(vec2 p,vec2 center,float span,float radius){
 vec2 q=p-center;
 q.x-=clamp(q.x,-span,span);
 return sdCircle(q,radius);
}
// The note sheet's own shading.
float bend(float depth,float thickness){
 float x=clamp(1.-depth/thickness,0.,.9999);
 float incident=asin(x*x);
 float transmitted=asin(sin(incident)/1.48);
 return tan(incident-transmitted);
}
const vec3 noteTint=vec3(.062,.065,.074);
vec3 sheetColor(vec2 p,float d,vec2 normal,float aa,vec3 under){
 bool glassNote=!quick;
 float depth=max(-d,0.);
 float width=17.;
 float rim=1.-smoothstep(0.,width,depth);
 float incidence=dot(normal,keyDir);
 float highlight=pow(abs(incidence),5.)*(incidence>0.?1.:.78);
 float fresnel=pow(rim,3.);
 vec3 body=glassNote?noteTint:vec3(.155,.148,.139);
 if(glassNote&&frontWindow)body+=vec3(.008,.012,.015);
 if(transmission>0.){
  float distancePx=bend(depth,width)*24.*strength;
  vec2 delta=-normal*distancePx/vec2(1600.,-1200.);
  vec3 light=getTextureDispersion(st,backdrop,frosted,1.-rim*.93,delta,1.55*strength).rgb;
  body+=transmission*light/(1.+.62*max(light.r,max(light.g,light.b)));
 }
 float edge=glassNote?.78:1.2;
 float lipWidth=length(vec2(edge,aa));
 float lip=(edge/lipWidth)*exp(-pow(abs(d+.9)/lipWidth,2.));
 if(glassNote){
  float lightSide=clamp(.5-.25*(normal.x+normal.y),0.,1.);
  body+=lip*(.105+.105*lightSide+strength*.07*highlight)+strength*fresnel*.012;
 }else{
  body+=strength*(lip*(.09+.20*highlight)+fresnel*(.014+.035*highlight)-.011*rim);
 }

 if(quick){
  float top=1.-smoothstep(90.-aa,90.+aa,p.y);

  body+=vec3(.044+top*.096);
  float line=exp(-pow(abs(d+.65)/max(1.1,aa),2.));
  body+=strength*(.33+.12*highlight)*line;
 }
 float shadow=glassNote?.36*exp(-max(d,0.)/10.):.55*exp(-max(d,0.)/15.);
 return mix(under*(1.-shadow),body,1.-smoothstep(-aa,aa,d));
}

// ---------------------------------------------------------------------------
// Refraction moves the ink. Only the explicit frost control may blur it.
vec4 noteInk(vec2 uv){
 return textureLod(u_noteContent,uv,0.);
}
// Screen-space interleaved gradient noise: rotates the tap pattern per pixel.
float noteGrain(vec2 p){
 return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));
}
vec3 noteDispersion(vec2 uv,vec2 offset,float factor,float blurMix,vec3 paper){
 vec2 oR=offset*(1.-(N_R-1.)*factor),oG=offset*(1.-(N_G-1.)*factor),oB=offset*(1.-(N_B-1.)*factor);
 vec4 r=noteInk(uv+oR),g=noteInk(uv+oG),b=noteInk(uv+oB);
 vec3 sharp=vec3(r.r,g.g,b.b)+paper*(1.-vec3(r.a,g.a,b.a));
 float radius=u_blurRadius;
 if(radius<.05||blurMix<.001)return sharp;
 // Gaussian importance sampling: tap i stands for the ring area 2*PI*sigma^2 /
 // (TAPS*(1-u)), so every tap carries the same weight and the kernel core is
 // covered as densely as its tail. Each tap reads the mip level whose texel
 // matches the area it represents, which pre-filters the tap and removes the
 // sharp duplicates a point-sampled kernel leaves behind.
 const int TAPS=24;
 float sigma=max(radius/3.,.35);
 float texelsPerUnit=u_inkSize.x/sizePx.x;
 vec2 stepUV=vec2(uiScale/sizePx.x,-uiScale/sizePx.y);
 // Per-pixel rotation turns the residual sampling error into fine grain.
 float spin=noteGrain(gl_FragCoord.xy)*2.*PI;
 vec3 sumRGB=vec3(0.),sumA=vec3(0.);
 for(int i=0;i<TAPS;i++){
  float u=(float(i)+.5)/float(TAPS);
  float rr=sigma*sqrt(-2.*log(1.-u));
  float a=float(i)*2.39996323+spin;
  vec2 d=vec2(cos(a),sin(a))*rr*stepUV;
  float spacing=sigma*sqrt(2.*PI/(float(TAPS)*(1.-u)));
  float lod=clamp(log2(max(spacing*texelsPerUnit,1.)),0.,9.);
  vec4 ir=textureLod(u_noteContent,uv+oR+d,lod),ig=textureLod(u_noteContent,uv+oG+d,lod),ib=textureLod(u_noteContent,uv+oB+d,lod);
  sumRGB+=vec3(ir.r,ig.g,ib.b);sumA+=vec3(ir.a,ig.a,ib.a);
 }
 vec3 blurred=sumRGB/float(TAPS)+paper*(1.-sumA/float(TAPS));
 return mix(sharp,blurred,blurMix);
}


// ---------------------------------------------------------------------------
// Liquid Glass Studio material evaluator (upstream STEP 9).
// d: signed distance in layout points (negative inside), n: outward unit
// normal in layout coordinates (y down), arcPhase: perimeter phase around the
// button, arcRate: progress change per layout point (antialias width).
// ---------------------------------------------------------------------------
vec2 doublePhase(vec2 v, float denominator) {
  return vec2(v.x * v.x - v.y * v.y, 2.0 * v.x * v.y) / max(denominator, 1e-12);
}

float vec2ToAngle(vec2 v) {
  if (dot(v, v) < 0.000000000001) return 0.0;
  float angle = atan(v.y, v.x);
  if (angle < 0.0) angle += 2.0 * PI;
  return angle;
}

vec3 tintMix(vec3 src, float amount) {
  return mix(src, u_tint.rgb, clamp(u_tint.a * amount, 0.0, 1.0));
}

float refEdgeFactor(float inside, out float edgeH) {
  float thickness = max(u_refThickness, 1e-4);
  edgeH = clamp(inside / thickness, 0.0, 1.0);
  float ratio = clamp(1.0 - inside / thickness, 0.0, 1.0);
  float thetaI = safeAsin(ratio * ratio);
  float thetaT = safeAsin(sin(thetaI) / u_refFactor);
  float edgeFactor = -tan(thetaT - thetaI);
  return inside >= thickness ? 0.0 : edgeFactor;
}

float fresnelFactor(float d) {
  float f = clamp(1.0 + d / 1500.0 * pow(500.0 / max(u_refFresnelRange, 0.001), 2.0) + u_refFresnelHardness, 0.0, 1.0);
  float f2 = f * f;
  return f2 * f2 * f;
}

float glareGeoFactor(float d) {
  float f = clamp(1.0 + d / 1500.0 * pow(500.0 / max(u_glareRange, 0.001), 2.0) + u_glareHardness, 0.0, 1.0);
  float f2 = f * f;
  return f2 * f2 * f;
}

// Preserve stroke edges but keep their contrast well below the toolbar glyphs.
vec3 buttonBase(vec3 sampleColor, vec3 sheet) {
  vec3 glass=mix(sheet,vec3(.49),frontWindow?.26:.16);
  return tintMix(glass+(sampleColor-sheet)*(frontWindow?.105:.075),.8);
}

vec3 shadeButton(float d, vec2 n, vec2 arcPhase, float arcRate, float cov, float radius, vec3 sheet) {
  vec2 nUV = vec2(n.x, -n.y);
  float inside = max(-d, 0.0);
  float edgeH;
  float edgeFactor = refEdgeFactor(inside, edgeH);
  vec3 col;
  if (edgeFactor > 0.0) {
    vec2 offset = -nUV * edgeFactor * u_refDistance * vec2(sizePx.y / sizePx.x, 1.0) * RING_SCALE;
    // The upstream offset assumes its window-sized shape; on pill buttons keep
    // the sampled note inside the glass footprint so refraction reads locally.
    vec2 shift = offset * sizePx / uiScale;
    float shiftLimit = max(radius * 0.23, 0.001);
    float shiftLength = length(shift);
    shift *= shiftLimit / (shiftLength + shiftLimit);
    offset = shift * uiScale / sizePx;
    vec3 disp = noteDispersion(st, offset, u_refDispersion * .22, u_blurEdge > 0 ? 1.0 : edgeH, sheet);
    col = buttonBase(disp,sheet);

    // Fresnel: LCH lightness lift around the tint.
    float fres = fresnelFactor(d);
    vec3 flch = SRGB_TO_LCH(mix(vec3(1.0), u_tint.rgb, u_tint.a * 0.5));
    flch.x += 20.0 * fres * u_refFresnelFactor;
    flch.x = clamp(flch.x, 0.0, 100.0);
    col = mix(col, clamp(LCH_TO_SRGB(flch), 0.0, 1.0), fres * u_refFresnelFactor * .34 * cov);

    // Glare: angle + geometric falloff, brightness/chroma lift in LCH.
    float glareGeo = glareGeoFactor(d);
    float glareAngle = (vec2ToAngle(nUV) - PI / 4.0 + u_glareAngle) * 2.0;
    bool farside = (glareAngle > PI * 1.5 && glareAngle < PI * 3.5) || glareAngle < -PI * 0.5;
    float gaf = (0.5 + sin(glareAngle) * 0.5) * (farside ? 1.2 * u_glareOppositeFactor : 1.2) * u_glareFactor;
    gaf = clamp(pow(max(gaf, 0.0), 0.1 + u_glareConvergence * 2.0), 0.0, 1.0);
    vec3 glch = SRGB_TO_LCH(mix(col, u_tint.rgb, u_tint.a * 0.5));
    glch.x += 150.0 * gaf * glareGeo;
    glch.y += 30.0 * gaf * glareGeo;
    glch.x = clamp(glch.x, 0.0, 120.0);
    col = mix(col, clamp(LCH_TO_SRGB(glch), 0.0, 1.0), gaf * glareGeo * cov * .17);
  } else {
    col = buttonBase(noteDispersion(st, vec2(0.), 0., 1., sheet),sheet);
  }

  // Dark edge: arclength coverage of the perimeter around the lighting angle.
  float darkEdge = 0.0;
  if (u_darkEdgeWidth > 0.0 && u_darkEdgeFactor > 0.0) {
    float edgeSoftness = max(u_darkEdgeSoftness, 0.5);
    if (abs(d) < u_darkEdgeWidth + edgeSoftness + 2.0) {
      vec2 physical = doublePhase(nUV, 1.0);
      vec2 phase = mix(arcPhase, physical, clamp(u_darkEdgeLighting, 0.0, 1.0));
      float signal = dot(phase, vec2(cos(2.0 * u_glareAngle), -sin(2.0 * u_glareAngle)));
      float progress = acos(clamp(signal, -1.0, 1.0)) / PI;
      float coverage = clamp(u_darkEdgeRange, 0.0, 1.0);
      float fade = coverage * clamp(u_darkEdgeFade, 0.0, 1.0);
      float antialias = max(arcRate, 0.00001);
      float rimShade = (1.0 - smoothstep(max(coverage - max(fade, antialias), 0.0), max(coverage, 0.00001), progress))
        * step(0.00001, coverage);
      darkEdge = u_darkEdgeFactor * rimShade * step(0.0001, u_darkEdgeWidth)
        * (1.0 - smoothstep(max(u_darkEdgeWidth - edgeSoftness, 0.0), u_darkEdgeWidth + edgeSoftness, inside));
    }
  }
  col *= 1.0 - darkEdge;
  return col;
}

// Capsule SDF; lc is the offset from the nearest spine point in y-up space.
float pillPart(vec2 p, vec2 c, float span, float radius) {
  vec2 q = p - c;
  q.x -= clamp(q.x, -span, span);
  return length(q) - radius;
}

vec2 pillLocal(vec2 p, vec2 c, float span) {
  vec2 q = p - c;
  q.x -= clamp(q.x, -span, span);
  return vec2(q.x, -q.y);
}

vec3 buttonPart(vec2 tools, vec3 sheet, vec3 rgb, vec2 c, float span, float radius, float aa, float shadowBand, float glaze) {
  float d = pillPart(tools, c, span, radius);
  if (d < shadowBand && u_shadowFactor > 0.0 && u_shadowExpand > 0.0) {
    float ds = pillPart(tools - u_shadowPosition, c, span, radius);
    rgb *= 1.0 - exp(-abs(ds) / u_shadowExpand) * u_shadowFactor;
  }
  if (d >= aa) return rgb;
  vec2 lc = pillLocal(tools, c, span);
  float len = length(lc);
  vec2 nUV = len > 1e-4 ? lc / len : vec2(0.0, 1.0);
  vec2 n = vec2(nUV.x, -nUV.y);
  vec2 phase = doublePhase(lc, dot(lc, lc));
  float rate = 2.0 / (PI * max(radius, 1.0));
  float cov = 1.0 - smoothstep(-aa, aa, d);
  vec3 col = shadeButton(d, n, phase, rate, cov, radius, sheet);
  if(!frontWindow)col=mix(buttonBase(sheet,sheet),col,.55);
  // Translucent white glaze (three-dot pill in the reference).
  col = mix(col, vec3(0.78, 0.78, 0.76), glaze);
  return mix(rgb, col, cov);
}

vec3 composeNoteBackdrop(){
 vec2 pixel=vec2(st.x,1.-st.y)*sizePx;
 float footprint=max(fwidth(pixel.x),fwidth(pixel.y));
 vec2 p=vec2(0.),halfBox=vec2(0.);
 float nearest=1e6,sheetR=QUICK_SHEET_RADIUS;
 uiScale=1.;
 quick=false;frontWindow=false;
 // Resolve the visible sheet once. The canvas layers have the same stacking order.
 for(int i=0;i<noteCount;i++){
  vec4 box=noteRects[i];
  bool isQuick=box.z<0.;
  vec2 dims=abs(box.zw);
  vec2 local=pixel-box.xy;
  vec2 outside=abs(local-.5*dims)-.5*dims;
  if(max(outside.x,outside.y)>65.)continue;
  vec2 halfSize=.5*dims;
  float candidateR=isQuick?QUICK_SHEET_RADIUS:GLASS_SHEET_RADIUS;
  float dist=continuousRoundedRectSDF(local-halfSize,halfSize,candidateR);
  if(dist<=0. || dist<nearest){
   frontWindow=i==noteCount-1;
   nearest=dist;uiScale=1.;quick=isQuick;p=local;halfBox=halfSize;sheetR=candidateR;
  }
 }
 vec3 rgb=texture2D(backdrop,st).rgb;
 vec4 content=texture2D(u_noteContent,st);
 if(nearest>65.)return rgb;
 vec2 q=p-halfBox;
 float paperD=nearest/uiScale;
 // Buttons keep their layout-point size at every note size; the right and
 // bottom groups follow the opposite edge instead of scaling down.
 float baseW=quick?724.:604., baseH=quick?788.:764.;
 vec2 edge=vec2(2.*halfBox.x-baseW,2.*halfBox.y-baseH);
 vec2 rightShift=vec2(edge.x,0.), bottomShift=vec2(0.,edge.y);
 vec2 composeCenter=(quick?vec2(669.,732.):GLASS_COMPOSE_CENTER)+edge;
 // Normal reconstruction in local coordinates keeps the optical thickness
 // stable under perspective, even on a nearly edge-on display.
 vec2 corner=q-clamp(q,sheetR-halfBox,halfBox-sheetR);
 vec2 n=corner/max(length(corner),.001);
 float aa=max(.48,.6*footprint/uiScale),at=max(.48,.75*footprint/uiScale);
 if(paperD<65.)rgb=sheetColor(p,paperD,n,aa,rgb);
 // Document ink sits on the sheet, under the glass buttons.
 vec3 sheet=rgb;
 rgb=content.rgb+rgb*(1.-content.a);
 float shadowBand=5.0*u_shadowExpand+length(u_shadowPosition);
 if(quick){
  rgb=buttonPart(p,sheet,rgb,vec2(52.,56.),19.,22.,at,shadowBand,0.);
  rgb=buttonPart(p,sheet,rgb,vec2(597.,56.)+rightShift,73.,29.,at,shadowBand,0.);
  rgb=buttonPart(p,sheet,rgb,composeCenter,0.,27.,at,shadowBand,0.);
 }else{
  rgb=buttonPart(p,sheet,rgb,GLASS_TRAFFIC_CENTER,GLASS_TRAFFIC_SPAN,GLASS_TRAFFIC_RADIUS,at,shadowBand,.62);
  rgb=buttonPart(p,sheet,rgb,vec2(133.,44.75),0.,GLASS_ROUND_RADIUS,at,shadowBand,0.);
  rgb=buttonPart(p,sheet,rgb,GLASS_SHARE_CENTER+rightShift,GLASS_SHARE_SPAN,GLASS_SHARE_RADIUS,at,shadowBand,0.);
  rgb=buttonPart(p,sheet,rgb,GLASS_UNDO_CENTER+rightShift,0.,GLASS_ROUND_RADIUS,at,shadowBand,0.);
  rgb=buttonPart(p,sheet,rgb,GLASS_DOCK_CENTER+bottomShift,GLASS_DOCK_SPAN,GLASS_DOCK_RADIUS,at,shadowBand,0.);
  rgb=buttonPart(p,sheet,rgb,composeCenter,0.,GLASS_COMPOSE_RADIUS,at,shadowBand,0.);
 }
 // Glass notes use the measured white arc, concentric with the compose button.
 // Quick notes keep their original outer-corner grip.
 if(frontWindow){
  float gripR,gripHW,gripA0,gripA1;
  vec2 gripCenter;
  if(quick){
   gripR=45.0;gripHW=2.2;gripA0=0.29670597;gripA1=1.27409035;
   gripCenter=halfBox-vec2(52.);
  }else{
   gripR=GLASS_GRIP_RADIUS;gripHW=GLASS_GRIP_HALF_WIDTH;gripA0=GLASS_GRIP_A0;gripA1=GLASS_GRIP_A1;
   gripCenter=composeCenter-halfBox;
  }
  vec2 pass=q-gripCenter;
  float radius=length(pass), ang=atan(pass.y,pass.x);
  float snapped=clamp(ang,gripA0,gripA1);
  float d=abs(radius-gripR);
  if(ang<gripA0||ang>gripA1)d=length(pass-gripR*vec2(cos(snapped),sin(snapped)));
  float gripCov=clamp((gripHW-d)/at+.5,0.,1.);
  rgb=mix(rgb,vec3(1.),gripCov*.94);
 }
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
