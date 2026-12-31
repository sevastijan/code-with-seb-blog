import * as THREE from 'three';

/** Sky, hard horizon and floor that the chrome mirrors, from top to bottom. */
const ROOM_GRADIENT: [stop: number, color: string][] = [
  [0, '#ffffff'],
  [0.3, '#ffffff'],
  [0.42, '#c3c8d6'],
  [0.485, '#7d8498'],
  [0.5, '#0b0c12'],
  [0.55, '#1b1d28'],
  [0.62, '#7b8092'],
  [0.74, '#e3e5ee'],
  [1, '#ffffff'],
];

interface Panel {
  color: string;
  power: number;
  size: [width: number, height: number];
  at: [x: number, y: number, z: number];
}

/** Light panels around the mark. They give the chrome its red, blue and yellow edges. */
const PANELS: Panel[] = [
  { color: '#ff3d2e', power: 5, size: [3, 16], at: [-9, 0, 2] },
  { color: '#2b49ff', power: 7, size: [4, 16], at: [10, 0, 1] },
  { color: '#ffc42e', power: 5, size: [10, 1.6], at: [-3, -9, 3] },
  { color: '#ffffff', power: 5, size: [14, 1.6], at: [0, 5.2, 9] },
  { color: '#2b49ff', power: 5, size: [30, 0.9], at: [0, -1.3, 10] },
  { color: '#ff4a35', power: 4, size: [30, 0.45], at: [0, -2.6, 10] },
];

/** Draws the gradient of the room. */
function roomTexture(): THREE.CanvasTexture {
  const canvas = Object.assign(document.createElement('canvas'), { width: 4, height: 512 });
  const pen = canvas.getContext('2d')!;
  const gradient = pen.createLinearGradient(0, 0, 0, canvas.height);
  ROOM_GRADIENT.forEach(([stop, color]) => gradient.addColorStop(stop, color));
  pen.fillStyle = gradient;
  pen.fillRect(0, 0, canvas.width, canvas.height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Renders the studio into a texture that lights and colours the chrome. */
export function createStudio(renderer: THREE.WebGLRenderer): THREE.Texture {
  const room = new THREE.Scene();
  const texture = roomTexture();
  room.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(40, 32, 32),
      new THREE.MeshBasicMaterial({ map: texture, side: THREE.BackSide }),
    ),
  );
  for (const { color, power, size, at } of PANELS) {
    const panel = new THREE.Mesh(
      new THREE.PlaneGeometry(...size),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(color).multiplyScalar(power),
        side: THREE.DoubleSide,
      }),
    );
    panel.position.set(...at);
    panel.lookAt(0, 0, 0);
    room.add(panel);
  }

  const generator = new THREE.PMREMGenerator(renderer);
  const studio = generator.fromScene(room, 0.015).texture;
  generator.dispose();
  texture.dispose();
  room.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    node.geometry.dispose();
    node.material.dispose();
  });
  return studio;
}

/** Values that the stage changes in the shader of the chrome. */
export interface ChromeUniforms {
  /** Height of a solid inside the whole mark, so that reflections run through both halves. */
  uArm: THREE.IUniform<number>;
  /** 1 on a dark page, where black parts of the chrome need a trace of steel. */
  uNight: THREE.IUniform<number>;
}

/** Creates the chrome of one solid together with the values that steer it. */
export function createChrome(): { material: THREE.Material; uniforms: ChromeUniforms } {
  const material = new THREE.MeshPhysicalMaterial({
    color: '#f4f6fb',
    roughness: 0.085,
    metalness: 1,
  });
  const uniforms: ChromeUniforms = { uArm: { value: 0 }, uNight: { value: 0 } };

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    const shared =
      '#include <common>\nvarying vec2 vBend; varying float vFront; uniform float uArm;';

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', shared)
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvBend = position.xy + vec2(0.0, uArm); vFront = normal.z;',
      );

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `${shared}\nuniform float uNight;`)
      // A flat face would mirror a single colour, so the shader bows it slightly.
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        float front = smoothstep(0.7, 1.0, abs(vFront));
        normal = normalize(normal + vec3(vBend.x * 0.2, vBend.y * 0.17, 0.0) * front);`,
      )
      // No face may sink into the background: sides keep a steel tone, fronts a trace of it at night.
      .replace(
        '#include <opaque_fragment>',
        `vec3 steel = vec3(0.15, 0.165, 0.215) * (1.0 + 0.22 * vBend.y);
        outgoingLight = max(outgoingLight, steel * mix(1.0, 0.2 * uNight, front));
        #include <opaque_fragment>`,
      );
  };
  return { material, uniforms };
}
