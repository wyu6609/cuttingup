import { Camera, Mesh, PlaneGeometry, Scene, ShaderMaterial, Vector4 } from 'three'
import { centerInset } from './mirrorCapture.js'

// Display each housing's own road and body cameras. The glass curves outward
// to pick up the adjacent lane while keeping Pearl on the inner edge.
function glass({ wing, reflection, rearRoad, crop }) {
  return new ShaderMaterial({
    uniforms: { wing, reflection, rearRoad, crop, bounds: { value: new Vector4() } },
    transparent: true,
    depthTest: false,
    depthWrite: false,
    vertexShader: `
      uniform vec4 bounds;
      varying vec2 pane;
      void main() {
        pane = uv;
        gl_Position = vec4(bounds.xy + position.xy * bounds.zw, 0., 1.);
      }
    `,
    fragmentShader: `
      uniform float wing;
      uniform vec4 crop;
      uniform sampler2D reflection, rearRoad;
      varying vec2 pane;

      void main() {
        // The outer corners have a softer radius. Tilt the inside lip
        // slightly to echo the shape of the RAV4's mirror shell.
        bool center = wing == 0.;
        vec2 p = (pane - .5) * vec2(center ? 3.75 : 1.94, 1.);
        if (!center) {
          p.x *= wing;
          p.y += .025 * p.x;
          p.x += .066 * p.y;
        }
        float r = !center && p.x < 0. ? .28 : .154;
        vec2 edge = abs(p) - vec2(center ? 1.855 : .917, .459) + r;
        float d = length(max(edge, 0.)) + min(max(edge.x, edge.y), 0.) - r;
        float aa = max(fwidth(d), .001);
        float alpha = 1. - smoothstep(-aa, aa, d);
        if (alpha <= 0.) discard;

        // Convert the wide-angle window back to the original rear camera
        // before applying the same crop as the physical mirror.
        float across = (.5 - pane.x) * wing;
        float u = .619 + across * (.352 + .092 * across * across);
        vec2 full = vec2(wing > 0. ? u : 1. - u, .46 + (pane.y - .5) * .365);
        if (center) full = vec2(.508, .509) + (.5 - pane) * vec2(.23, -.123);
        vec2 uv = (full - crop.xy) / crop.zw;
        vec4 body = texture2D(reflection, uv, -.35);
        vec3 behind = texture2D(rearRoad, uv, -.35).rgb;
        vec3 color = body.rgb + behind * (1. - body.a);
        color = color * vec3(.80,.89,.98) + vec3(.014,.020,.028);
        vec3 rim = vec3(.013,.016,.024) + .026 * p.y;
        rim += .125 * smoothstep(.1, .46, p.y) * (1. - smoothstep(.004, .02, abs(d + .018)));
        float bevel = smoothstep(-.061 - aa, -.061 + aa, d);
        gl_FragColor = vec4(mix(color, rim, bevel), alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
}

export function makeWingViews(mirrors) {
  const camera = new Camera()
  // Read the safe area once per viewport size so a phone cutout never
  // covers the reflection, including when playing landscape in full screen.
  let previousWidth,
    previousHeight,
    cutout = 0,
    safeTop = 0
  const layer = new Scene()
  const plane = new PlaneGeometry(1, 1)
  for (const { mesh } of mirrors) {
    const panel = new Mesh(plane, glass(mesh.material.uniforms))
    panel.frustumCulled = false
    layer.add(panel)
  }
  return {
    draw(renderer, width, height) {
      const portrait = height >= width
      if (width !== previousWidth || height !== previousHeight) {
        const style = getComputedStyle(document.documentElement)
        const inset = (edge) => parseFloat(style.getPropertyValue('--safe-' + edge)) || 0
        cutout = Math.max(inset('left'), inset('right'))
        safeTop = inset('top')
        previousWidth = width
        previousHeight = height
      }
      const pad = Math.max(cutout, Math.min(24, width * 0.019))
      const w = Math.min(width * (portrait ? 0.3 : 0.19), height * 0.375)
      const h = w / 1.94
      const top = Math.max(safeTop + 53, portrait ? 80 : Math.max(60, height * 0.1))
      for (const panel of layer.children) {
        const { bounds, wing } = panel.material.uniforms
        if (wing.value === 0) {
          panel.visible = centerInset(width, height)
          const size = Math.min(0.252 * width, 0.414 * height)
          const depth = size / 3.75
          bounds.value.set(
            0,
            1 - (2 * top + depth) / height,
            (2 * size) / width,
            (2 * depth) / height,
          )
          continue
        }
        bounds.value.set(
          -wing.value * (1 - (2 * pad + w) / width),
          1 - (2 * top + h) / height,
          (2 * w) / width,
          (2 * h) / height,
        )
      }
      renderer.render(layer, camera)
    },
    dispose() {
      plane.dispose()
      for (const { material } of layer.children) material.dispose()
    },
  }
}
