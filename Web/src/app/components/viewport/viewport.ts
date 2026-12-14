import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  viewChild,
} from '@angular/core';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { easeInOut } from '../../core/poses';
import { ThemeName } from '../../core/stickboy';
import { I18n } from '../../i18n/i18n';
import { CameraBus, ViewKey } from '../../services/camera-bus';
import { Layout } from '../../services/layout';
import { Playback } from '../../services/playback';
import { SkeletonStore } from '../../services/skeleton-store';
import { Theme } from '../../services/theme';

const SCENE_THEME: Record<
  ThemeName,
  { bg: number; floor: number; grid: [number, number]; arrow: number }
> = {
  dark: { bg: 0x0b0f1a, floor: 0x141a2e, grid: [0x34406a, 0x222b4a], arrow: 0x5566a0 },
  light: { bg: 0xeef1f7, floor: 0xffffff, grid: [0xaab4cc, 0xc6cee0], arrow: 0x7f8fb5 },
};

/** Where the camera flies: a point to look at, how far to sit from it, and optionally from which direction. */
type ViewSpec = () => [THREE.Vector3, number, THREE.Vector3?];

interface Focus {
  t: number;
  dur: number;
  dir: THREE.Vector3;
  where: ViewSpec;
  fromTarget: THREE.Vector3;
  fromPos: THREE.Vector3;
}

/**
 * The 3D view: scene, camera, joint picking and the floating labels.
 *
 * Everything that has to follow the camera every frame (labels, tooltip) is written straight to
 * the DOM from the animation loop — signals are kept for what changes on a user action.
 */
@Component({
  selector: 'app-viewport',
  imports: [],
  templateUrl: './viewport.html',
})
export class Viewport {
  protected readonly i18n = inject(I18n);
  protected readonly layout = inject(Layout);
  protected readonly playback = inject(Playback);
  protected readonly skeleton = inject(SkeletonStore);
  private readonly theme = inject(Theme);
  private readonly cameraBus = inject(CameraBus);

  private readonly viewportRef = viewChild.required<ElementRef<HTMLElement>>('viewport');
  private readonly canvasRef = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly labelsRef = viewChild.required<ElementRef<HTMLElement>>('labels');
  private readonly tooltipRef = viewChild.required<ElementRef<HTMLElement>>('tooltip');

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private controls!: OrbitControls;
  private floor!: THREE.Mesh<THREE.CircleGeometry, THREE.MeshStandardMaterial>;
  private front!: THREE.ArrowHelper;
  private grid: THREE.GridHelper | null = null;
  private ready = false;

  private focus: Focus | null = null;
  private frameId = 0;
  private last = 0;
  private observer?: ResizeObserver;

  private readonly tags = new Map<string, HTMLElement>();
  private selTag!: HTMLElement;

  private readonly tmp = new THREE.Vector3();
  private readonly dirTmp = new THREE.Vector3();
  private readonly world = new THREE.Vector3();

  private readonly views: Record<ViewKey, ViewSpec> = {
    body: () => [new THREE.Vector3(0, 0.9, 0), 4.2],
    head: () => [this.pos('head').add(new THREE.Vector3(0, 0.1, 0)), 0.9],
    handL: () => [this.pos('middle_mcp_L'), 0.5],
    handR: () => [this.pos('middle_mcp_R'), 0.5],
    // Feet are seen from above and in front, where the parallel toes fan out instead of hiding each other.
    footL: () => [
      this.pos('midfoot_L').add(new THREE.Vector3(0, 0, 0.04)),
      0.45,
      new THREE.Vector3(0.3, 0.85, 0.5).normalize(),
    ],
    footR: () => [
      this.pos('midfoot_R').add(new THREE.Vector3(0, 0, 0.04)),
      0.45,
      new THREE.Vector3(-0.3, 0.85, 0.5).normalize(),
    ],
    feet: () => [this.pos('ankle_L').add(this.pos('ankle_R')).multiplyScalar(0.5), 1.8],
  };

  /** The ▶ button fullscreen shows for the move on screen (a plain pose has none). */
  protected readonly fullscreenMove = computed(() =>
    this.layout.isFullscreen() ? this.playback.fullscreenMove() : null,
  );
  protected readonly fsTitle = computed(() =>
    this.i18n.t(this.layout.isFullscreen() ? 'fs_exit' : 'fs_enter'),
  );
  protected readonly fsPlayTitle = computed(() =>
    this.i18n.t('mv_play_title', { name: this.fullscreenMove()?.label() ?? '' }),
  );

  constructor() {
    afterNextRender(() => this.init());
    // Theme and language only change on a click, so a plain effect is enough.
    effect(() => {
      const theme = this.theme.theme();
      if (this.ready) this.applySceneTheme(theme);
    });
    effect(() => {
      this.i18n.lang();
      if (this.ready) for (const [name, tag] of this.tags) tag.textContent = this.tagText(name);
    });
    inject(DestroyRef).onDestroy(() => this.dispose());
  }

  /* -------------------------------------------------------------- scene */

  private init() {
    const canvas = this.canvasRef().nativeElement;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b0f1a);
    this.scene.fog = new THREE.Fog(0x0b0f1a, 9, 22);

    this.camera = new THREE.PerspectiveCamera(40, 1, 0.01, 60);
    this.camera.position.set(2.3, 1.5, 3.6);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.target.set(0, 0.9, 0);
    this.controls.enableDamping = true;
    this.controls.minDistance = 0.12;
    this.controls.maxDistance = 12;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.addEventListener('start', () => (this.focus = null));

    this.scene.add(new THREE.HemisphereLight(0xbcd0ff, 0x1a1d2b, 1.1));
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(2.5, 5, 3.5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, {
      left: -2.5,
      right: 2.5,
      top: 2.5,
      bottom: -2.5,
      near: 1,
      far: 14,
    });
    sun.shadow.bias = -0.0004;
    this.scene.add(sun);

    this.floor = new THREE.Mesh(
      new THREE.CircleGeometry(7, 72),
      new THREE.MeshStandardMaterial({ color: 0x141a2e, roughness: 1 }),
    );
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.receiveShadow = true;
    this.scene.add(this.floor);

    // Floor arrow = the direction the character faces (+Z).
    this.front = new THREE.ArrowHelper(
      new THREE.Vector3(0, 0, 1),
      new THREE.Vector3(0, 0.004, 0.75),
      0.45,
      0x5566a0,
      0.14,
      0.1,
    );
    this.scene.add(this.front);
    this.scene.add(this.skeleton.stickboy.root);

    this.buildTags();
    this.ready = true;
    this.applySceneTheme(this.theme.theme());
    this.cameraBus.register({
      view: (key) => this.flyTo(this.views[key]),
      focus: (name) => this.focusJoint(name),
    });

    canvas.addEventListener('pointerdown', (e) => this.onPointerDown(e));
    canvas.addEventListener('pointermove', (e) => this.onPointerMove(e));
    canvas.addEventListener('pointerleave', () => this.skeleton.hover(null));
    canvas.addEventListener('pointerup', (e) => this.onPointerUp(e));
    canvas.addEventListener('dblclick', (e) => this.onDoubleClick(e));

    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(this.viewportRef().nativeElement);
    this.resize();

    this.last = performance.now();
    this.frameId = requestAnimationFrame((now) => this.frame(now));
  }

  private applySceneTheme(theme: ThemeName) {
    const t = SCENE_THEME[theme];
    (this.scene.background as THREE.Color).set(t.bg);
    this.scene.fog!.color.set(t.bg);
    this.floor.material.color.set(t.floor);
    if (this.grid) {
      this.scene.remove(this.grid);
      this.grid.geometry.dispose();
      (this.grid.material as THREE.Material).dispose();
    }
    this.grid = new THREE.GridHelper(14, 28, ...t.grid);
    this.grid.position.y = 0.002;
    this.scene.add(this.grid);
    this.front.setColor(new THREE.Color(t.arrow));
  }

  private dispose() {
    cancelAnimationFrame(this.frameId);
    this.observer?.disconnect();
    this.controls?.dispose();
    this.renderer?.dispose();
  }

  /* ------------------------------------------------------------ camera */

  private pos(name: string) {
    return this.skeleton.stickboy.worldPosition(name, new THREE.Vector3());
  }

  private focusDistance(name: string) {
    return Math.max(0.35, this.skeleton.stickboy.nodes.get(name)!.def.radius * 20);
  }

  private focusJoint(name: string) {
    this.flyTo(() => [this.pos(name), this.focusDistance(name)]);
  }

  /** `where` is re-read every frame, so the camera follows a moving pose. */
  private flyTo(where: ViewSpec, duration = 0.7) {
    this.dirTmp.copy(this.camera.position).sub(this.controls.target).normalize();
    this.focus = {
      t: 0,
      dur: duration,
      dir: this.dirTmp.clone(),
      where,
      fromTarget: this.controls.target.clone(),
      fromPos: this.camera.position.clone(),
    };
  }

  /* ----------------------------------------- picking (screen space) */
  // Finger joints are a few pixels wide, so instead of ray-casting against tiny
  // spheres we pick the joint whose *projected centre* is closest to the cursor.

  private pickJoint(clientX: number, clientY: number): string | null {
    const canvas = this.canvasRef().nativeElement;
    const rect = canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const pxPerMetre = rect.height / 2 / Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    let best: string | null = null;
    let bestKey: [number, number] | null = null;
    // Candidate = a joint ball near the cursor. Balls the cursor is actually ON beat
    // merely-near ones, and among those the one closest to the camera wins (so a big
    // joint behind a hand can't steal the click from the finger in front of it).
    const consider = (name: string, centre: THREE.Vector3, radius: number) => {
      const dist = centre.distanceTo(this.camera.position);
      const radiusPx = (radius * pxPerMetre) / dist;
      centre.project(this.camera);
      if (centre.z > 1) return;
      const d = Math.hypot(
        (centre.x * 0.5 + 0.5) * rect.width - px,
        (-centre.y * 0.5 + 0.5) * rect.height - py,
      );
      const score = d / (radiusPx * 1.3 + 8);
      if (score >= 1) return;
      const key: [number, number] = d <= radiusPx ? [0, dist] : [1, score];
      if (!bestKey || key[0] < bestKey[0] || (key[0] === bestKey[0] && key[1] < bestKey[1])) {
        bestKey = key;
        best = name;
      }
    };
    const stickboy = this.skeleton.stickboy;
    for (const [name, { def }] of stickboy.nodes)
      consider(name, stickboy.worldPosition(name, this.world), def.radius);
    // The skull is drawn as a big ball above the 'head' joint: clicking it should pick 'head' too.
    const head = stickboy.nodes.get('head')!.object;
    consider('head', this.world.set(0, 0.125, 0).applyMatrix4(head.matrixWorld), 0.115);
    return best;
  }

  private downAt: { x: number; y: number } | null = null;

  private onPointerDown(e: PointerEvent) {
    this.downAt = { x: e.clientX, y: e.clientY };
    this.focus = null;
  }

  private onPointerMove(e: PointerEvent) {
    if (e.buttons === 0) this.skeleton.hover(this.pickJoint(e.clientX, e.clientY));
  }

  private onPointerUp(e: PointerEvent) {
    if (!this.downAt || Math.hypot(e.clientX - this.downAt.x, e.clientY - this.downAt.y) > 5)
      return; // it was an orbit drag
    this.skeleton.select(this.pickJoint(e.clientX, e.clientY));
  }

  private onDoubleClick(e: PointerEvent | MouseEvent) {
    const name = this.pickJoint(e.clientX, e.clientY);
    if (name) this.focusJoint(name);
  }

  /* ------------------------------------------------------------ labels */

  /** Compact translated tag text, e.g. "Épaule (D)", "Index · bout du doigt (G)". */
  private tagText(name: string) {
    const def = this.skeleton.stickboy.nodes.get(name)!.def;
    const short = this.i18n.jointText(def).short;
    return def.side === 'C' ? short : `${short} (${this.i18n.sideLetter(def.side)})`;
  }

  private buildTags() {
    const layer = this.labelsRef().nativeElement;
    for (const [name] of this.skeleton.stickboy.nodes) {
      const tag = Object.assign(document.createElement('span'), {
        className: 'tag',
        textContent: this.tagText(name),
        hidden: true,
      });
      layer.append(tag);
      this.tags.set(name, tag);
    }
    this.selTag = Object.assign(document.createElement('span'), {
      className: 'tag sel',
      hidden: true,
    });
    layer.append(this.selTag);
  }

  /** Project a joint to stage pixels; null if it's behind the camera. */
  private screenOf(name: string) {
    this.skeleton.stickboy.worldPosition(name, this.tmp).project(this.camera);
    if (this.tmp.z > 1) return null;
    const r = this.canvasRef().nativeElement.getBoundingClientRect();
    return { x: (this.tmp.x * 0.5 + 0.5) * r.width, y: (-this.tmp.y * 0.5 + 0.5) * r.height };
  }

  private placeTag(el: HTMLElement, name: string, dx = 0, dy = 0) {
    const s = this.screenOf(name);
    el.hidden = !s;
    if (s) el.style.transform = `translate(${s.x + dx}px, ${s.y + dy}px) translate(-50%, -100%)`;
  }

  private updateLabels() {
    const stickboy = this.skeleton.stickboy;
    const selected = this.skeleton.selected();
    const hovered = this.skeleton.hovered();
    const showAll = this.skeleton.showAllLabels();
    // Finger labels only make sense once you're close; at body distance they'd be a smear.
    const close = this.camera.position.distanceTo(this.controls.target) < 1.6;
    for (const [name, tag] of this.tags) {
      const region = stickboy.nodes.get(name)!.def.region;
      const legible = close || !(region.endsWith('hand') || region.endsWith('foot'));
      if (showAll && name !== selected && legible) this.placeTag(tag, name, 0, -9);
      else tag.hidden = true;
    }

    if (selected && selected !== hovered) {
      this.selTag.textContent = this.tagText(selected);
      this.placeTag(this.selTag, selected, 0, -14);
    } else {
      this.selTag.hidden = true;
    }

    const tooltip = this.tooltipRef().nativeElement;
    const s = hovered ? this.screenOf(hovered) : null;
    tooltip.hidden = !s;
    if (!s || !hovered) return;
    const def = stickboy.nodes.get(hovered)!.def;
    tooltip.replaceChildren(
      Object.assign(document.createElement('b'), { textContent: this.i18n.jointText(def).label }),
      Object.assign(document.createElement('small'), { textContent: def.name }),
    );
    const viewport = this.viewportRef().nativeElement;
    const tw = tooltip.offsetWidth;
    const th = tooltip.offsetHeight;
    let x = s.x + 16;
    let y = s.y - 12;
    if (x + tw > viewport.clientWidth - 4) x = s.x - 16 - tw; // flip to the left of the joint
    if (y < 4) y = s.y + 16;
    if (y + th > viewport.clientHeight - 4) y = viewport.clientHeight - 4 - th;
    tooltip.style.transform = `translate(${Math.max(4, x)}px, ${y}px)`;
  }

  /* -------------------------------------------------------------- loop */

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.viewportRef().nativeElement;
    if (!w || !h) return;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); // also follows browser zoom / monitor changes
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private frame(now: number) {
    const dt = Math.min((now - this.last) / 1000, 0.1);
    this.last = now;
    this.playback.advance(dt);
    this.advanceFocus(dt);

    this.controls.update();
    this.camera.updateMatrixWorld(); // labels project with the camera as it is NOW, not last frame
    this.updateLabels();
    this.renderer.render(this.scene, this.camera);
    this.frameId = requestAnimationFrame((next) => this.frame(next));
  }

  private advanceFocus(dt: number) {
    if (!this.focus) return;
    this.focus.t = Math.min(1, this.focus.t + dt / this.focus.dur);
    const k = easeInOut(this.focus.t);
    const [target, dist, dir = this.focus.dir] = this.focus.where(); // a view may bring its own viewing direction
    this.controls.target.lerpVectors(this.focus.fromTarget, target, k);
    this.camera.position.lerpVectors(
      this.focus.fromPos,
      this.tmp.copy(target).addScaledVector(dir, dist),
      k,
    );
    if (this.focus.t >= 1) this.focus = null;
  }
}
