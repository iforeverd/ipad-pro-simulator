// The reference has slow lateral drift, a small roll with each correction
// and very little vertical shake. Work in camera space so parallax survives.
export function handheldMotion(t, amount) {
 const sway = Math.sin(t*3.24) + .30*Math.sin(t*7.1+.8)
 const lift = .30*Math.sin(t*4.38+.4) + .13*Math.sin(t*12.2)
 const breath = Math.sin(t*2.32+.55) + .21*Math.sin(t*6.25)
 const roll = .0031*Math.sin(t*3.34+.22) + .0012*Math.sin(t*9.6)
 return {
  horizontal: .085*sway*amount,
  vertical: .085*lift*amount,
  depth: .103*breath*amount,
  yaw: .0022*sway*amount,
  pitch: .0036*lift*amount,
  roll: roll*amount,
 }
}
