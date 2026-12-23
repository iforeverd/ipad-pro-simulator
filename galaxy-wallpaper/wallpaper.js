import * as THREE from 'three'
import { TreeParticles } from './scene/TreeParticles.js'
import { RibbonMesh } from './scene/RibbonMesh.js'
import { ShootingStar } from './scene/ShootingStar.js'
import { SparkBurst } from './scene/SparkBurst.js'
import { THEMES, QUALITY_PRESETS } from './config/themes.js'
import { QUAD_VS, EXTRACT_FS, BLUR_FS, COMPOSITE_FS } from './post.js'
import { panelWidth, panelHeight } from '../display.js'

// Run the original visual scene in the iPad renderer's WebGL context.
// These targets become the OLED wallpaper and its blurred glass input.
export function makeGalaxyWallpaper(renderer) {
  const theme = THEMES.auroraIce
  const width = 960, height = 720
  const hdrType = renderer.extensions.has('EXT_color_buffer_float')
    ? THREE.HalfFloatType : THREE.UnsignedByteType
  const target = (w, h, type = THREE.UnsignedByteType) =>
    new THREE.WebGLRenderTarget(w, h, { type, depthBuffer: false })
  const sceneTarget = target(width, height, hdrType)
  const bloomA = target(width / 4, height / 4, hdrType)
  const bloomB = target(width / 4, height / 4, hdrType)
  const display = target(panelWidth, panelHeight)
  const glassTemp = target(width / 2, height / 2)
  const glass = target(width / 2, height / 2)

  const camera = new THREE.PerspectiveCamera(47, width / height, .1, 180)
  camera.setViewOffset(width, height, -width * .20, 0, width, height)
  const scene = new THREE.Scene()
  const tree = new TreeParticles(theme)
  const { scaleDesktop, sizeBoost } = QUALITY_PRESETS.medium
  tree.rebuild(scaleDesktop, sizeBoost)
  const ribbon = new RibbonMesh(theme)
  const spark = new SparkBurst()
  const stars = [1.5, 4, 6.5].map(delay => new ShootingStar(delay))
  scene.add(tree.group, ribbon.mesh, spark.points, ...stars.map(star => star.mesh))

  const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const makePass = (fragmentShader, values) => new THREE.ShaderMaterial({
    vertexShader: QUAD_VS, fragmentShader, depthTest: false, depthWrite: false,
    uniforms: Object.fromEntries(Object.entries(values).map(([key, value]) => [key, { value }])),
  })
  const extract = makePass(EXTRACT_FS, { u_scene: sceneTarget.texture, u_threshold: .56 })
  const blur = makePass(BLUR_FS, { u_tex: null, u_step: new THREE.Vector2() })
  const sky = makePass(COMPOSITE_FS, {
    u_scene: sceneTarget.texture, u_bloom: bloomA.texture, u_bloomStrength: .44,
    u_exposure: .92, u_aspect: width / height, u_time: 0,
    u_skyBase: new THREE.Vector3(...theme.skyBase),
    u_skyGlow: new THREE.Vector3(...theme.skyGlow),
    u_floorHaze: new THREE.Vector3(...theme.floorHaze),
  })
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), sky)
  quad.frustumCulled = false
  const pixelScale = height / (2 * Math.tan(THREE.MathUtils.degToRad(47 / 2)))
  const ribbonColor = new THREE.Vector3(...theme.ribbonColor)
  const crown = new THREE.Vector3(0, 9.93, 0)
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
  let elapsed = reducedMotion ? 3.6 : 0
  let lastFrame = null, lastFrost = null, crownLit = reducedMotion

  function drawPass(material, output) {
    quad.material = material
    renderer.setRenderTarget(output)
    renderer.render(quad, postCamera)
  }

  function drawBlur(input, output, x, y) {
    blur.uniforms.u_tex.value = input.texture
    blur.uniforms.u_step.value.set(x, y)
    drawPass(blur, output)
  }

  function update(now, frost, animate, frameDelta) {
    const advance = animate && !reducedMotion
    const drawScene = lastFrame === null || (advance && (frameDelta!==undefined || now - lastFrame >= 32))
    if (!drawScene && frost === lastFrost) return false

    const previousTarget = renderer.getRenderTarget()
    const previousClear = renderer.autoClear
    try {
      renderer.autoClear = true
      if (drawScene) {
        const dt = frameDelta ?? (lastFrame === null ? .016 : Math.max(0,Math.min(.055, (now - lastFrame) / 1000)))
        lastFrame = now
        elapsed += dt
        const intro = Math.min(1, elapsed / 3.6)
        if (!crownLit && intro >= .74) {
          crownLit = true
          spark.trigger(crown, theme.sparkColors)
          tree.triggerPulse(crown)
        }
        const yaw = -Math.PI / 2 + elapsed * .08
        camera.position.set(19 * Math.cos(yaw), 9.6, 19 * Math.sin(yaw))
        camera.lookAt(0, 4.65, 0)
        tree.update(dt, elapsed, pixelScale, 0, intro)
        ribbon.update(elapsed, 0, ribbonColor, intro)
        spark.update(dt, pixelScale)
        for (const star of stars) star.update(dt, camera, intro, ribbonColor)
        renderer.setRenderTarget(sceneTarget)
        renderer.render(scene, camera)
        drawPass(extract, bloomA)
        drawBlur(bloomA, bloomB, 1 / bloomA.width, 0)
        drawBlur(bloomB, bloomA, 0, 1 / bloomB.height)
        sky.uniforms.u_time.value = elapsed
        drawPass(sky, display)
      }
      drawBlur(display, glassTemp, frost / 2400, 0)
      drawBlur(glassTemp, glass, 0, frost / 1800)
      lastFrost = frost
    } finally {
      renderer.setRenderTarget(previousTarget)
      renderer.autoClear = previousClear
    }
    return true
  }

  return {
    textures: [display.texture, glass.texture],
    get introComplete() { return elapsed >= 3.6 },
    get elapsed() { return elapsed },
    seek(seconds, now, frost) {
      elapsed = seconds
      crownLit = seconds >= 2.664
      lastFrame = null
      update(now, frost, false, 0)
    },
    update,
  }
}
