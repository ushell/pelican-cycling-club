import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

/* =========================================================================
   后期处理链：RenderPass -> UnrealBloomPass -> GoldenShader -> OutputPass
   GoldenShader 负责所有屏幕空间的「金光」：
     色散、径向体积光束、金色泛光晕、变形宽银幕拉丝、六芒星芒、
     沿太阳-画面中心轴排布的镜头鬼影、暗角、暖色调色与闪光抬亮。
   ========================================================================= */

const GoldenShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uFlash: { value: 0 },
    uSun: { value: new THREE.Vector2(0.6, 0.6) },
    uSunVis: { value: 1 },
    uAspect: { value: window.innerWidth / window.innerHeight },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uFlash;
    uniform float uSunVis;
    uniform float uAspect;
    uniform vec2 uSun;
    varying vec2 vUv;

    void main() {
      vec2 uv = vUv;
      vec2 center = vec2(0.5);

      // subtle chromatic split that grows with the flash
      vec2 caDir = uv - center;
      float ca = 0.0032 * uFlash;
      vec3 col;
      col.r = texture2D(tDiffuse, uv + caDir * ca).r;
      col.g = texture2D(tDiffuse, uv).g;
      col.b = texture2D(tDiffuse, uv - caDir * ca).b;

      vec2 d = uv - uSun;
      d.x *= uAspect;
      float dist = length(d);
      float ang = atan(d.y, d.x);
      float fl = clamp(uFlash, 0.0, 1.0);

      // ---- radial god rays from the sun ----
      float rays = 0.0;
      float a1 = ang * 13.0 + uTime * 0.32 + sin(ang * 3.0 + uTime * 0.2) * 1.6;
      float a2 = ang * 29.0 - uTime * 0.52 + sin(ang * 7.0 - uTime * 0.3) * 0.8;
      float a3 = ang * 5.0 + uTime * 0.11 + 0.6;
      rays += pow(0.5 + 0.5 * sin(a1), 8.0) * 0.85;
      rays += pow(0.5 + 0.5 * sin(a2), 16.0) * 0.55;
      rays += pow(0.5 + 0.5 * sin(a3), 5.0) * 0.6;
      rays *= smoothstep(0.0, 0.05, dist);
      float rayFall = exp(-dist * mix(3.3, 1.1, fl));
      col += vec3(1.0, 0.62, 0.18) * rays * rayFall * (0.045 + fl * 1.85) * uSunVis;

      // deep golden wash around the sun
      float wash = exp(-dist * 2.5);
      col += vec3(1.0, 0.55, 0.14) * wash * (0.018 + pow(fl, 1.7) * 0.42) * uSunVis;

      // anamorphic horizontal streak
      float hStreak = exp(-abs(d.y) * (52.0 / (0.55 + fl * 1.6))) * exp(-abs(d.x) * 1.55);
      col += vec3(1.0, 0.73, 0.32) * hStreak * (0.02 + fl * 1.0) * uSunVis;
      // faint vertical spike
      float vStreak = exp(-abs(d.x) * 78.0) * exp(-abs(d.y) * 4.2);
      col += vec3(1.0, 0.6, 0.2) * vStreak * (0.006 + fl * 0.42) * uSunVis;

      // 6-point star spikes
      float sp1 = pow(abs(cos(ang * 3.0 + 0.35 + uTime * 0.07)), 90.0) * exp(-dist * 9.0);
      float sp2 = pow(abs(cos(ang * 3.0 + 0.35 + 0.5236 + uTime * 0.07)), 140.0) * exp(-dist * 12.0);
      col += vec3(1.0, 0.9, 0.64) * sp1 * (0.025 + fl * 2.5) * uSunVis;
      col += vec3(1.0, 0.7, 0.3) * sp2 * (0.008 + fl * 1.35) * uSunVis;

      // ---- lens ghosts along the sun -> center -> beyond axis ----
      vec2 gv = center - uSun;
      for (int i = 0; i < 5; i++) {
        float fi = float(i);
        float t = -0.42 + fi * 0.46;
        vec2 gp = uSun + gv * t;
        vec2 gd = (uv - gp) * vec2(uAspect, 1.0);
        float gr = 0.032 + 0.028 * mod(fi * 1.7, 2.0);
        float rr = length(gd);
        float ring = smoothstep(gr, gr * 0.8, rr) * smoothstep(gr * 0.42, gr * 0.78, rr);
        float disc = smoothstep(gr * 0.95, gr * 0.15, rr) * 0.3;
        vec3 gc = mix(vec3(1.0, 0.55, 0.15), vec3(0.25, 0.72, 0.85), step(1.5, fi));
        gc = mix(gc, vec3(1.0, 0.8, 0.4), step(3.5, fi));
        col += gc * (ring * 0.55 + disc) * (0.012 + fl * 0.52) * uSunVis;
      }

      // warm cinematic grade
      float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(lum), col, 1.09);
      col *= vec3(1.03, 0.99, 0.93);

      // vignette
      float vig = smoothstep(1.12, 0.28, length((uv - center) * vec2(uAspect * 0.62, 1.0)));
      col *= mix(0.46, 1.0, vig);

      // flash lift
      col += vec3(1.0, 0.72, 0.34) * uFlash * uFlash * 0.17;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export function createPostProcessing(renderer, scene, camera) {

  const rt = new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight, {
    type: THREE.HalfFloatType,
    samples: 2,
  });
  const composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(renderer.getPixelRatio());

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.3, 0.62, 1.02);
  composer.addPass(bloomPass);

  const goldenPass = new ShaderPass(GoldenShader);
  composer.addPass(goldenPass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  return { composer, bloomPass, goldenPass };
}
