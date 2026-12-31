import * as THREE from 'three';
import { createChrome, createStudio, type ChromeUniforms } from './chrome';
import { ARM, extrude, halfCorners, wholeCorners, type Side } from './geometry';
import { mixPoses, readPlace, type Pose, type View } from './places';

const FIELD_OF_VIEW = 24;
const DISTANCE = 24;
const WORLD_HEIGHT = 2 * DISTANCE * Math.tan(((FIELD_OF_VIEW / 2) * Math.PI) / 180);
/** Depth of the wall that catches the shadow. */
const WALL = -1.6;
const FULL_TURN = Math.PI * 2;

/** Seconds: pulling the halves apart or shutting them, snapping them after a scroll, waiting before the first lock. */
const LOCK_TIME = 0.5;
const SNAP_TIME = 0.18;
const FIRST_LOCK = 0.7;
/** Halves closer than this snap together. */
const SNAP_DISTANCE = 1.7;

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const lerp = (from: number, to: number, t: number) => from + (to - from) * t;
const smooth = (value: number) => {
  const t = clamp(value);
  return t * t * t * (t * (t * 6 - 15) + 10);
};
/** Share of a distance to cover in `dt` seconds, the same at every frame rate. */
const chase = (dt: number, speed: number) => 1 - Math.exp(-dt * speed);

/** Lets the browser handle taps and scrolling between two heavy steps. */
const pause = () => new Promise((resolve) => setTimeout(resolve));

interface Solid {
  mesh: THREE.Mesh;
  uniforms: ChromeUniforms;
}

interface Half extends Solid {
  side: Side;
  now: Pose | null;
  goal: Pose;
}

interface StageOptions {
  canvas: HTMLCanvasElement;
  /** Graphics context of the canvas. */
  context: WebGL2RenderingContext;
  /** Sections in page order. The halves fly between their places. */
  sections: HTMLElement[];
  /** Called when the page should turn dark or light. */
  onNight: (night: boolean) => void;
}

/** The chrome mark, whose halves "<" and ">" fly between the places that the page keeps for them. */
export class ChromeStage {
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, 1, 80);
  private readonly sun = new THREE.DirectionalLight('#fff', 2.2);
  private readonly shadow = new THREE.ShadowMaterial({ opacity: 0.2 });
  private readonly halves: [Half, Half];
  private readonly whole: Solid;
  private readonly resizer = new ResizeObserver(() => this.resize());
  private readonly listeners = new AbortController();

  private view: View = { width: 1, height: 1, unit: 1 };
  private frame = 0;
  private last = 0;
  private time = 0;
  private aim = { x: 0, y: 0 };
  private tilt = { x: 0, y: 0 };
  private spin = 0;
  private spinSpeed = 0;
  /** 1 when the halves are pulled apart, and the direction in which that changes. */
  private gap = this.calm ? 0 : 1;
  private gapDirection = 0;
  private join = 0;
  private darkness = 0;

  constructor(private readonly options: StageOptions) {
    this.renderer = new THREE.WebGLRenderer({
      canvas: options.canvas,
      context: options.context,
      alpha: true,
    });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.camera.position.z = DISTANCE;
    this.addWallAndSun();
    this.halves = [this.createHalf(1), this.createHalf(-1)];
    this.whole = this.createSolid(wholeCorners());

    this.resizer.observe(options.canvas);
    this.resize();
    addEventListener('pointermove', (event) => this.look(event), {
      passive: true,
      signal: this.listeners.signal,
    });
    this.start();
  }

  /** Prepares light and shaders in separate steps before the first frame, so that the page stays responsive. */
  private async start(): Promise<void> {
    const { signal } = this.listeners;
    await pause();
    if (signal.aborted) return;
    this.scene.environment = createStudio(this.renderer);
    await pause();
    if (signal.aborted) return;
    await this.renderer.compileAsync(this.scene, this.camera);
    if (signal.aborted) return;
    this.frame = requestAnimationFrame(this.tick);
  }

  /** Lets a finger or the mouse spin the mark on an element, and a tap pull it apart for a moment. */
  grab(element: HTMLElement): void {
    const { signal } = this.listeners;
    let drag: { x: number; travelled: number } | null = null;
    const drop = () => {
      drag = null;
    };

    element.addEventListener(
      'pointerdown',
      (event) => (drag = { x: event.clientX, travelled: 0 }),
      { signal },
    );
    element.addEventListener(
      'pointermove',
      (event) => {
        if (!drag) return;
        const moved = event.clientX - drag.x;
        drag = { x: event.clientX, travelled: drag.travelled + Math.abs(moved) };
        this.spin += moved * 0.009;
        this.spinSpeed = moved * 0.45;
      },
      { signal },
    );
    element.addEventListener(
      'pointerup',
      () => {
        if (drag && drag.travelled < 6) this.pullApart();
        drop();
      },
      { signal },
    );
    element.addEventListener('pointercancel', drop, { signal });
    element.addEventListener('pointerleave', drop, { signal });
  }

  /** Stops the animation and frees the graphics memory. */
  dispose(): void {
    cancelAnimationFrame(this.frame);
    this.resizer.disconnect();
    this.listeners.abort();
    this.scene.environment?.dispose();
    this.scene.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      node.geometry.dispose();
      node.material.dispose();
    });
    this.renderer.dispose();
  }

  private pullApart(): void {
    this.gapDirection = 1;
    setTimeout(() => {
      this.gapDirection = -1;
    }, 900);
  }

  private look(event: PointerEvent): void {
    if (event.pointerType !== 'mouse') return;
    this.aim = {
      x: (event.clientX / this.view.width) * 2 - 1,
      y: (event.clientY / this.view.height) * 2 - 1,
    };
  }

  private addWallAndSun(): void {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), this.shadow);
    wall.position.z = WALL;
    wall.receiveShadow = true;

    this.sun.position.set(-4, 7, 12);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.setScalar(innerWidth < 800 ? 1024 : 2048);
    this.sun.shadow.radius = 8;
    this.sun.shadow.normalBias = 0.04;
    this.scene.add(wall, this.sun);
  }

  private createSolid(corners: ReturnType<typeof wholeCorners>): Solid {
    const { material, uniforms } = createChrome();
    const mesh = new THREE.Mesh(extrude(corners), material);
    mesh.castShadow = true;
    this.scene.add(mesh);
    return { mesh, uniforms };
  }

  private createHalf(side: Side): Half {
    const goal: Pose = { x: 0, y: 0, scale: 1, arm: ARM, turn: 0 };
    return { ...this.createSolid(halfCorners(side)), side, now: null, goal };
  }

  private resize(): void {
    const width = document.documentElement.clientWidth;
    const height = this.options.canvas.clientHeight;
    if (!width || !height) return;

    this.view = { width, height, unit: WORLD_HEIGHT / height };
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, width < 800 ? 2 : 1.5));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    const reach = (WORLD_HEIGHT / 2) * Math.max(1, this.camera.aspect) + 2;
    Object.assign(this.sun.shadow.camera, {
      left: -reach,
      right: reach,
      top: reach,
      bottom: -reach,
      near: 1,
      far: 50,
    });
    this.sun.shadow.camera.updateProjectionMatrix();
  }

  /** Finds the two sections that the scroll is between, and how far it got from the first to the second. */
  private progress(): { from: HTMLElement; to: HTMLElement; k: number } {
    const { sections } = this.options;
    let index = 0;
    let k = 0;
    for (let next = 1; next < sections.length; next++) {
      const entered = this.view.height * 0.92 - sections[next].getBoundingClientRect().top;
      if (entered <= 0) break;
      index = next - 1;
      k = smooth(entered / (this.view.height * 0.72));
    }
    if (k === 1) {
      index++;
      k = 0;
    }
    return { from: sections[index], to: sections[Math.min(index + 1, sections.length - 1)], k };
  }

  private readonly tick = (now: number): void => {
    this.frame = requestAnimationFrame(this.tick);
    const dt = Math.min(0.05, (now - this.last) / 1000 || 0.016);
    this.last = now;
    if (document.hidden) return;

    this.time += dt;
    this.updateMotion(dt);
    this.updateGoals(dt);
    this.updateJoin(dt);
    this.placeSolids();
    this.renderer.render(this.scene, this.camera);
  };

  /** Moves the tilt towards the mouse, turns the spin back home and opens or shuts the gap. */
  private updateMotion(dt: number): void {
    this.tilt.x += (this.aim.x - this.tilt.x) * chase(dt, 5);
    this.tilt.y += (this.aim.y - this.tilt.y) * chase(dt, 5);

    if (this.time > FIRST_LOCK && !this.gapDirection) this.gapDirection = -1;
    this.gap = clamp(this.gap + this.gapDirection * (dt / LOCK_TIME));

    this.spin += this.spinSpeed * dt;
    this.spinSpeed *= Math.exp(-dt * 2.6);
    const home = Math.round(this.spin / FULL_TURN) * FULL_TURN;
    this.spin += (home - this.spin) * chase(dt, 0.9);
  }

  /** Reads the places from the page and moves the halves and the light towards them. */
  private updateGoals(dt: number): void {
    const { from, to, k } = this.progress();
    const night = lerp(from.dataset.dark ? 1 : 0, to.dataset.dark ? 1 : 0, k);
    this.options.onNight(night > 0.5);
    this.darkness += (night - this.darkness) * chase(dt, 8);
    this.shadow.opacity = 0.2 * (1 - this.darkness);

    const flight = Math.sin(k * Math.PI);
    for (const half of this.halves) {
      const goal = mixPoses(
        readPlace(from, half.side, this.view),
        readPlace(to, half.side, this.view),
        k,
      );
      goal.turn += flight * half.side * 0.9;
      goal.y += flight * half.side * 0.5;
      half.goal = goal;
      half.now = mixPoses(half.now ?? goal, goal, this.calm ? 1 : chase(dt, 13));
    }
  }

  /** Snaps the halves together near the goal, so that they never rest half joined. */
  private updateJoin(dt: number): void {
    const [a, b] = this.halves.map((half) => half.goal);
    const distance =
      Math.hypot(a.x - b.x, a.y - b.y) / a.scale +
      Math.abs(a.turn - b.turn) +
      (ARM * 2 - a.arm - b.arm) * 2;
    const near = distance < SNAP_DISTANCE;
    this.join = this.calm ? Number(near) : clamp(this.join + (near ? 1 : -1) * (dt / SNAP_TIME));
  }

  /** Shows either the whole mark or its two halves, each in its pose. */
  private placeSolids(): void {
    const [a, b] = this.halves;
    const open = 1 - (1 - this.gap) ** 3;
    const locked = this.join === 1 && open < 0.08;
    const middle: Pose = { ...mixPoses(a.now!, b.now!, 0.5), arm: ARM };

    this.whole.mesh.visible = locked;
    this.pose(this.whole, middle, 0, open);
    for (const half of this.halves) {
      half.mesh.visible = !locked;
      this.pose(half, mixPoses(half.now!, middle, this.join * this.join), half.side, open);
    }
  }

  /** Moves one solid to a pose. `side` is 0 for the whole mark. */
  private pose({ mesh, uniforms }: Solid, pose: Pose, side: Side | 0, open: number): void {
    const sway = this.calm ? 0 : Math.sin(this.time * 0.6) * 0.3;
    mesh.rotation.set(
      this.tilt.y * 0.3 + 0.05,
      pose.turn + sway * (0.4 + pose.arm) + this.tilt.x * 0.45 + this.spin,
      0,
    );

    const split = side ? open * (pose.arm / ARM) : 0;
    const offset = new THREE.Vector3(-1.6 * side * split, side * pose.arm * (1 - split), 0)
      .applyEuler(mesh.rotation)
      .multiplyScalar(pose.scale);

    // Small solids stand closer to the wall, so that their shadow stays near them.
    const z = WALL * (1 - Math.min(1, pose.scale));
    const perspective = (DISTANCE - z) / DISTANCE;
    const size = pose.scale * perspective * (1 - 0.2 * split);

    mesh.position.set(
      (pose.x + offset.x) * perspective,
      (pose.y + offset.y) * perspective,
      z + offset.z,
    );
    mesh.scale.set(size, size, size * (side < 0 ? 0.985 : 1));
    uniforms.uArm.value = side * pose.arm * (1 - split);
    uniforms.uNight.value = this.darkness;
  }
}
