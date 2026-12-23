// Adapted from iyinchao/liquid-glass-studio, MIT, Charles Yin.
// 7635cc9ea0eb6507d68e6e7e2129d124a91d40f8
// src/shaders/lib/sdf.glsl, lib/math.glsl, lib/color.glsl and fragment-main.glsl
// Cubic endpoint on the unit circle, with a matching tangent.
const vec4 u_cornerHorizontal=vec4(.17222222,.18461538,.07692308,.31666667);
const vec4 u_cornerVertical=u_cornerHorizontal;

// asin with domain-clamped input (lib/math.glsl). Plain asin(x) is undefined
// for |x| > 1 and would corrupt the refraction edge just outside the shape.
float safeAsin(float x) {
  return asin(clamp(x, -1.0, 1.0));
}

float sdCircle(vec2 p, float r) {
  return length(p) - r;
}

// Cubic transition in unit-radius coordinates. k=(b,c,d,extra extent).
vec2 transitionPosition(float t, vec4 k) {
  return vec2(k.x * (6.0 * t - 3.0 * t * t) + k.y * t * t * t, k.z * t * t * t);
}

vec2 transitionTangent(float t, vec4 k) {
  return vec2(6.0 * k.x * (1.0 - t) + 3.0 * k.y * t * t, 3.0 * k.z * t * t);
}

// Squared distance and outward signed projection; endpoints remain candidates.
vec2 transitionDistance(vec2 p, vec4 k) {
  vec2 end = vec2(3.0 * k.x + k.y, k.z);
  float low = 0.0;
  float high = 1.0;
  float t = 0.0;
  float best = 1e30;
  vec2 previous = vec2(0.0);
  // A short coarse search also handles points inside the curve's evolute.
  // A single endpoint derivative can miss the closest stationary point there.
  for (int i = 0; i < 8; i++) {
    float from = float(i) / 8.0;
    vec2 nextPoint = transitionPosition(from + 0.125, k);
    vec2 edge = nextPoint - previous;
    float along = clamp(dot(p - previous, edge) / max(dot(edge, edge), 1e-12), 0.0, 1.0);
    vec2 delta = p - mix(previous, nextPoint, along);
    float distance = dot(delta, delta);
    if (distance < best) {
      best = distance;
      t = from + along / 8.0;
      low = max(0.0, from - 0.125);
      high = min(1.0, from + 0.25);
    }
    previous = nextPoint;
  }
  for (int i = 0; i < 10; i++) {
    vec2 offset = transitionPosition(t, k) - p;
    vec2 tangent = transitionTangent(t, k);
    float f = dot(offset, tangent);
    if (f > 0.0) high = t;
    else low = t;
    vec2 second = vec2(-6.0 * k.x + 6.0 * k.y * t, 6.0 * k.z * t);
    float derivative = dot(tangent, tangent) + dot(offset, second);
    float next = t - f / max(derivative, 0.00000001);
    if (abs(next - t) < 0.0000005) break;
    if (next <= low || next >= high || derivative <= 0.0) next = 0.5 * (low + high);
    t = next;
  }
  vec2 offset = p - transitionPosition(t, k);
  vec2 tangent = transitionTangent(t, k);
  vec2 result = vec2(dot(offset, offset), dot(offset, vec2(tangent.y, -tangent.x)));
  if (dot(p, p) < result.x) result = vec2(dot(p, p), -p.y);
  vec2 endOffset = p - end;
  if (dot(endOffset, endOffset) < result.x) {
    result = vec2(dot(endOffset, endOffset), dot(endOffset, vec2(k.z, -k.y)));
  }
  return result;
}

float continuousRoundedRectSDF(vec2 p, vec2 halfSize, float radius) {
  p = abs(p);
  if (radius < 0.0000001) {
    vec2 d = p - halfSize;
    return min(max(d.x, d.y), 0.0) + length(max(d, 0.0));
  }
  // Every candidate is measured in the same Euclidean metric, including fusion/shadows.
  p /= radius;
  halfSize /= radius;
  vec4 top = u_cornerHorizontal;
  vec4 side = u_cornerVertical;
  vec2 start = max(halfSize - vec2(1.0) - vec2(top.w, side.w), vec2(0.0));
  vec2 topOffset = p - vec2(clamp(p.x, 0.0, start.x), halfSize.y);
  vec2 nearest = vec2(dot(topOffset, topOffset), topOffset.y);
  vec2 sideOffset = p - vec2(halfSize.x, clamp(p.y, 0.0, start.y));
  if (dot(sideOffset, sideOffset) < nearest.x) nearest = vec2(dot(sideOffset, sideOffset), sideOffset.x);

  vec2 radial = p - (halfSize - vec2(1.0));
  vec2 sideNormal = vec2(1.0, 0.0);
  vec2 topNormal = vec2(0.0, 1.0);
  if (side.z > 0.0) sideNormal = normalize(vec2(side.y, side.z));
  if (top.z > 0.0) topNormal = normalize(vec2(top.z, top.y));
  bool inArcCone = radial.x >= 0.0 && radial.y >= 0.0 &&
    sideNormal.x * radial.y - sideNormal.y * radial.x > 0.0 &&
    radial.x * topNormal.y - radial.y * topNormal.x > 0.0;
  vec2 circlePoint = inArcCone && dot(radial, radial) >= 0.000000000001
    ? radial / max(length(radial), 0.0000001)
    : (dot(radial, sideNormal) >= dot(radial, topNormal) ? sideNormal : topNormal);
  vec2 circleOffset = radial - circlePoint;
  vec2 circleCandidate = vec2(dot(circleOffset, circleOffset), dot(circleOffset, circlePoint));
  if (circleCandidate.x < nearest.x) nearest = circleCandidate;

  if (top.z > 0.0) {
    vec2 query = vec2(p.x - start.x, halfSize.y - p.y);
    vec2 extent = vec2(3.0 * top.x + top.y, top.z);
    vec2 boxOffset = max(max(-query, query - extent), vec2(0.0));
    if (dot(boxOffset, boxOffset) < nearest.x) {
      vec2 candidate = transitionDistance(query, top);
      if (candidate.x < nearest.x) nearest = candidate;
    }
  }
  if (side.z > 0.0) {
    vec2 query = vec2(p.y - start.y, halfSize.x - p.x);
    vec2 extent = vec2(3.0 * side.x + side.y, side.z);
    vec2 boxOffset = max(max(-query, query - extent), vec2(0.0));
    if (dot(boxOffset, boxOffset) < nearest.x) {
      vec2 candidate = transitionDistance(query, side);
      if (candidate.x < nearest.x) nearest = candidate;
    }
  }
  return sqrt(max(nearest.x, 0.0)) * (nearest.y < 0.0 ? -1.0 : 1.0) * radius;
}

float smin(float a, float b, float k) {
  if (k <= 0.0) return min(a, b);
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

const float N_R = 1.0 - 0.02;
const float N_G = 1.0;
const float N_B = 1.0 + 0.02;

vec4 getTextureDispersion(
  vec2 v_uv, sampler2D tex1,
  sampler2D tex2,
  float mixRate,
  vec2 offset,
  float factor
) {
  vec4 pixel = vec4(1.0);

  float bgR = textureLod(tex1, v_uv + offset * (1.0 - (N_R - 1.0) * factor), 0.).r;
  float bgG = textureLod(tex1, v_uv + offset * (1.0 - (N_G - 1.0) * factor), 0.).g;
  float bgB = textureLod(tex1, v_uv + offset * (1.0 - (N_B - 1.0) * factor), 0.).b;

  float blurR = textureLod(tex2, v_uv + offset * (1.0 - (N_R - 1.0) * factor), 0.).r;
  float blurG = textureLod(tex2, v_uv + offset * (1.0 - (N_G - 1.0) * factor), 0.).g;
  float blurB = textureLod(tex2, v_uv + offset * (1.0 - (N_B - 1.0) * factor), 0.).b;

  pixel.r = mix(bgR, blurR, mixRate);
  pixel.g = mix(bgG, blurG, mixRate);
  pixel.b = mix(bgB, blurB, mixRate);

  return pixel;
}


// Color space conversions: HSV / sRGB / linear RGB / XYZ / Lab / LCH
// (lib/color.glsl, MIT, Charles Yin; LCH stack from
// https://github.com/Rachmanin0xFF/GLSL-Color-Functions, MIT).
vec3 hsv2rgb(vec3 c) {
  vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
  vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
  return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
}

const vec3 D65_WHITE = vec3(0.95045592705, 1.0, 1.08905775076);
const mat3 RGB_TO_XYZ_M = mat3(
  0.4124, 0.3576, 0.1805,
  0.2126, 0.7152, 0.0722,
  0.0193, 0.1192, 0.9505
);
const mat3 XYZ_TO_RGB_M = mat3(
   3.2406255, -1.537208 , -0.4986286,
  -0.9689307,  1.8757561,  0.0415175,
   0.0557101, -0.2040211,  1.0569959
);

float UNCOMPAND_SRGB(float a) {
  return a > 0.04045 ? pow((a + 0.055) / 1.055, 2.4) : a / 12.92;
}
float COMPAND_RGB(float a) {
  return a <= 0.0031308 ? 12.92 * a : 1.055 * pow(a, 0.41666666666) - 0.055;
}
vec3 SRGB_TO_RGB(vec3 srgb) {
  return vec3(UNCOMPAND_SRGB(srgb.x), UNCOMPAND_SRGB(srgb.y), UNCOMPAND_SRGB(srgb.z));
}
vec3 RGB_TO_SRGB(vec3 rgb) {
  return vec3(COMPAND_RGB(rgb.x), COMPAND_RGB(rgb.y), COMPAND_RGB(rgb.z));
}
vec3 SRGB_TO_XYZ(vec3 srgb) {
  return SRGB_TO_RGB(srgb) * RGB_TO_XYZ_M;
}
float XYZ_TO_LAB_F(float x) {
  return x > 0.00885645167 ? pow(x, 0.333333333) : 7.78703703704 * x + 0.13793103448;
}
vec3 XYZ_TO_LAB(vec3 xyz) {
  vec3 scaled = xyz / D65_WHITE;
  scaled = vec3(XYZ_TO_LAB_F(scaled.x), XYZ_TO_LAB_F(scaled.y), XYZ_TO_LAB_F(scaled.z));
  return vec3(
    116.0 * scaled.y - 16.0,
    500.0 * (scaled.x - scaled.y),
    200.0 * (scaled.y - scaled.z)
  );
}
vec3 LAB_TO_LCH(vec3 Lab) {
  return vec3(Lab.x, sqrt(dot(Lab.yz, Lab.yz)), atan(Lab.z, Lab.y) * 57.2957795131);
}
vec3 SRGB_TO_LCH(vec3 srgb) {
  return LAB_TO_LCH(XYZ_TO_LAB(SRGB_TO_XYZ(srgb)));
}
vec3 XYZ_TO_RGB(vec3 xyz) {
  return xyz * XYZ_TO_RGB_M;
}
vec3 XYZ_TO_SRGB(vec3 xyz) {
  return RGB_TO_SRGB(XYZ_TO_RGB(xyz));
}
float LAB_TO_XYZ_F(float x) {
  return x > 0.206897 ? x * x * x : 0.12841854934 * (x - 0.137931034);
}
vec3 LAB_TO_XYZ(vec3 Lab) {
  float w = (Lab.x + 16.0) / 116.0;
  return D65_WHITE * vec3(LAB_TO_XYZ_F(w + Lab.y / 500.0), LAB_TO_XYZ_F(w), LAB_TO_XYZ_F(w - Lab.z / 200.0));
}
vec3 LAB_TO_SRGB(vec3 lab) {
  return XYZ_TO_SRGB(LAB_TO_XYZ(lab));
}
vec3 LCH_TO_LAB(vec3 LCh) {
  return vec3(LCh.x, LCh.y * cos(LCh.z * 0.01745329251), LCh.y * sin(LCh.z * 0.01745329251));
}
vec3 LCH_TO_SRGB(vec3 lch) {
  return LAB_TO_SRGB(LCH_TO_LAB(lch));
}
