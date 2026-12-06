// Three.js orthographic isometric town renderer reading SimState and ContentKit without mutating simulation state.
import * as THREE from 'three';
import type { ContentKit } from '../content/kits';
import {
  getTile,
  GRID_SIZE,
  type BuildingType,
  type Person,
  type SimState,
  type TileCoord,
} from '../sim';
import {
  buildBuildingMesh,
  buildPersonRig,
  createOutlineMaterial,
  type PersonRig,
} from './meshBuilders';
import {
  createCelGradientMap,
  createGroundTexture,
  createRoadTexture,
  createWallTexture,
  createWaterTexture,
} from './textures';

export type QualityLevel = 'low' | 'medium' | 'high';
export type MapOverlayMode = 'none' | 'education' | 'health' | 'happiness' | 'wealth';

export interface PickResult {
  personId: number | null;
  tile: TileCoord | null;
}

const ZOOM_HEIGHTS = [21, 13.5, 8.2] as const; // far, medium, close
const MAX_GRID_INSTANCES = GRID_SIZE * GRID_SIZE;

// Pre-allocated scratch objects to avoid GC in the render loop
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _sunColor = new THREE.Color();
const _skyColor = new THREE.Color();
const _hemiSky = new THREE.Color();
const _hemiGround = new THREE.Color();
const _v3 = new THREE.Vector3();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class TownRenderer {
  private container: HTMLElement;
  private kit: ContentKit;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.OrthographicCamera;
  private isSoftwareGl: boolean;
  private quality: QualityLevel;

  // Lighting
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private fillLight: THREE.DirectionalLight;

  // Shared materials / textures
  private gradientMap: THREE.DataTexture;
  private groundTex: THREE.CanvasTexture;
  private waterTex: THREE.CanvasTexture;
  private wallTex: THREE.CanvasTexture;
  private outlineMat: THREE.MeshBasicMaterial;
  private roadTexDry: THREE.CanvasTexture;
  private roadTexWet: THREE.CanvasTexture;
  private roadMat: THREE.MeshToonMaterial;
  private fireflies: THREE.Points;
  private fireflyMat: THREE.PointsMaterial;

  // Instanced meshes
  private landTilesMesh: THREE.InstancedMesh;
  private hillTilesMesh: THREE.InstancedMesh;
  private riverTilesMesh: THREE.InstancedMesh;
  private roadTilesMesh: THREE.InstancedMesh;
  private zoneTilesMesh: THREE.InstancedMesh;
  private overlayTilesMesh: THREE.InstancedMesh;
  private treeTrunkMesh: THREE.InstancedMesh;
  private treeCanopyMesh: THREE.InstancedMesh;
  private cropMesh: THREE.InstancedMesh;
  private lanternPostMesh: THREE.InstancedMesh;
  private lanternHeadMesh: THREE.InstancedMesh;
  private lanternGlowMesh: THREE.InstancedMesh;
  private lanternGlowMat: THREE.MeshBasicMaterial;

  // Dynamic buildings & people
  private buildingsGroup: THREE.Group;
  private buildingRecords = new Map<
    string,
    { key: string; group: THREE.Group; windowMats: THREE.MeshBasicMaterial[]; x: number; z: number }
  >();
  private peopleGroup: THREE.Group;
  private personRigs = new Map<number, PersonRig>();

  // Selection & bonds
  private selectionRing: THREE.Mesh;
  private selectionArrow: THREE.Mesh;
  private bondLines: THREE.LineSegments;
  private bondDotsMesh: THREE.InstancedMesh;

  // Tool preview & flash
  private previewMesh: THREE.InstancedMesh;
  private flashMesh: THREE.InstancedMesh;
  private flashUntilMs = 0;
  private previewTiles: TileCoord[] = [];
  private previewValid = true;

  // Rain weather
  private rainLines: THREE.LineSegments;
  private rainPositions: Float32Array;

  // Camera state
  private targetX = 9.5;
  private targetZ = 11.0;
  private camX = 9.5;
  private camZ = 11.0;
  private zoomLevel: 0 | 1 | 2 = 1;
  private currentFrustum: number = ZOOM_HEIGHTS[1];

  // State tracking
  private lastGridFingerprint = '';
  private lastWeather = 'clear';
  private overlayMode: MapOverlayMode = 'none';
  private selectedPersonId: number | null = null;
  private raycaster = new THREE.Raycaster();
  private ndc = new THREE.Vector2();
  private rafId = 0;
  private disposed = false;
  private lastFrameMs = performance.now();
  private fpsAccum = 0;
  private fpsFrames = 0;
  private onFps?: (fps: number) => void;
  private latestState: SimState | null = null;

  constructor(
    container: HTMLElement,
    kit: ContentKit,
    quality: QualityLevel,
    onFps?: (fps: number) => void
  ) {
    this.container = container;
    this.kit = kit;
    this.onFps = onFps;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.quality = this.isSoftwareGl ? 'low' : quality;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.quality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.applyQualityToRenderer();

    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(kit.palette.skyTintDusk);
    this.scene.fog = new THREE.Fog(kit.palette.skyTintDusk, 26, 56);

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    const aspect = w / h;
    this.camera = new THREE.OrthographicCamera(
      (-this.currentFrustum * aspect) / 2,
      (this.currentFrustum * aspect) / 2,
      this.currentFrustum / 2,
      -this.currentFrustum / 2,
      0.5,
      120
    );
    this.updateCameraTransform();

    // Lighting rig: warm key sun + cool indigo hemisphere + soft rim fill
    this.hemiLight = new THREE.HemisphereLight(0x8fa8d6, 0x151a3a, 0.75);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffdca8, 1.55);
    this.sunLight.position.set(16, 22, 10);
    this.sunLight.target.position.set(11, 0, 11);
    this.sunLight.castShadow = !this.isSoftwareGl && this.quality !== 'low';
    this.sunLight.shadow.mapSize.set(
      this.quality === 'high' ? 2048 : 1024,
      this.quality === 'high' ? 2048 : 1024
    );
    this.sunLight.shadow.camera.left = -18;
    this.sunLight.shadow.camera.right = 18;
    this.sunLight.shadow.camera.top = 18;
    this.sunLight.shadow.camera.bottom = -18;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 60;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.fillLight = new THREE.DirectionalLight(0x3a4878, 0.4);
    this.fillLight.position.set(-14, 10, -12);
    this.scene.add(this.fillLight);

    // Materials & Painterly Textures
    this.gradientMap = createCelGradientMap();
    this.groundTex = createGroundTexture();
    this.waterTex = createWaterTexture(kit.palette.water);
    this.wallTex = createWallTexture();
    this.outlineMat = createOutlineMaterial();
    this.roadTexDry = createRoadTexture(kit.palette.road, false);
    this.roadTexWet = createRoadTexture('#3c3947', true);
    this.roadMat = new THREE.MeshToonMaterial({
      map: this.roadTexDry,
      gradientMap: this.gradientMap,
    });

    // Extended surrounding world apron so town never floats in void
    const apronMat = new THREE.MeshToonMaterial({
      color: kit.palette.groundAlt,
      map: this.groundTex,
      gradientMap: this.gradientMap,
    });
    const apron = new THREE.Mesh(new THREE.PlaneGeometry(110, 110), apronMat);
    apron.rotation.x = -Math.PI / 2;
    apron.position.set(12, -0.06, 12);
    apron.receiveShadow = true;
    this.scene.add(apron);

    // Kit horizon landmark (e.g. Egyptian pyramids beyond the eastern hills)
    this.buildHorizonLandmarks();

    // Instanced ground/grid layers
    const tileGeo = new THREE.BoxGeometry(0.98, 0.12, 0.98);
    this.landTilesMesh = new THREE.InstancedMesh(
      tileGeo,
      new THREE.MeshToonMaterial({
        color: 0xffffff,
        map: this.groundTex,
        gradientMap: this.gradientMap,
      }),
      MAX_GRID_INSTANCES
    );
    this.landTilesMesh.receiveShadow = true;
    this.landTilesMesh.frustumCulled = false;

    const hillGeo = new THREE.BoxGeometry(1.02, 1.0, 1.02);
    this.hillTilesMesh = new THREE.InstancedMesh(
      hillGeo,
      new THREE.MeshToonMaterial({
        color: kit.palette.hill,
        map: this.groundTex,
        gradientMap: this.gradientMap,
      }),
      MAX_GRID_INSTANCES
    );
    this.hillTilesMesh.castShadow = true;
    this.hillTilesMesh.receiveShadow = true;
    this.hillTilesMesh.frustumCulled = false;

    const waterGeo = new THREE.BoxGeometry(1.02, 0.22, 1.02);
    this.riverTilesMesh = new THREE.InstancedMesh(
      waterGeo,
      new THREE.MeshToonMaterial({
        color: 0xffffff,
        map: this.waterTex,
        gradientMap: this.gradientMap,
      }),
      MAX_GRID_INSTANCES
    );
    this.riverTilesMesh.receiveShadow = true;
    this.riverTilesMesh.frustumCulled = false;

    const roadGeo = new THREE.BoxGeometry(0.96, 0.04, 0.96);
    this.roadTilesMesh = new THREE.InstancedMesh(roadGeo, this.roadMat, MAX_GRID_INSTANCES);
    this.roadTilesMesh.receiveShadow = true;
    this.roadTilesMesh.frustumCulled = false;

    const flatOverlayGeo = new THREE.PlaneGeometry(0.92, 0.92);
    flatOverlayGeo.rotateX(-Math.PI / 2);

    this.zoneTilesMesh = new THREE.InstancedMesh(
      flatOverlayGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
      }),
      MAX_GRID_INSTANCES
    );
    this.zoneTilesMesh.frustumCulled = false;

    this.overlayTilesMesh = new THREE.InstancedMesh(
      flatOverlayGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.56,
        depthWrite: false,
      }),
      MAX_GRID_INSTANCES
    );
    this.overlayTilesMesh.frustumCulled = false;
    this.overlayTilesMesh.count = 0;

    // Vegetation & Props (Instanced)
    const trunkGeo =
      kit.vegetation === 'palm'
        ? new THREE.CylinderGeometry(0.05, 0.08, 0.72, 6)
        : new THREE.CylinderGeometry(0.06, 0.08, 0.42, 6);
    this.treeTrunkMesh = new THREE.InstancedMesh(
      trunkGeo,
      new THREE.MeshToonMaterial({ color: kit.palette.trunk, gradientMap: this.gradientMap }),
      MAX_GRID_INSTANCES
    );
    this.treeTrunkMesh.castShadow = true;
    this.treeTrunkMesh.frustumCulled = false;

    const canopyGeo =
      kit.vegetation === 'palm'
        ? new THREE.OctahedronGeometry(0.36, 0)
        : kit.vegetation === 'cypress'
          ? new THREE.ConeGeometry(0.24, 0.78, 7)
          : new THREE.DodecahedronGeometry(0.28, 0);
    if (kit.vegetation === 'palm') {
      canopyGeo.scale(1.25, 0.42, 1.25);
    }
    this.treeCanopyMesh = new THREE.InstancedMesh(
      canopyGeo,
      new THREE.MeshToonMaterial({ color: kit.palette.foliage, gradientMap: this.gradientMap }),
      MAX_GRID_INSTANCES
    );
    this.treeCanopyMesh.castShadow = true;
    this.treeCanopyMesh.frustumCulled = false;

    const cropGeo = new THREE.BoxGeometry(0.75, 0.14, 0.22);
    this.cropMesh = new THREE.InstancedMesh(
      cropGeo,
      new THREE.MeshToonMaterial({ color: kit.palette.foliageDark, gradientMap: this.gradientMap }),
      MAX_GRID_INSTANCES
    );
    this.cropMesh.frustumCulled = false;

    const postGeo = new THREE.CylinderGeometry(0.035, 0.045, 0.52, 6);
    this.lanternPostMesh = new THREE.InstancedMesh(
      postGeo,
      new THREE.MeshToonMaterial({ color: '#1b1a24', gradientMap: this.gradientMap }),
      MAX_GRID_INSTANCES
    );
    this.lanternPostMesh.frustumCulled = false;

    const headGeo = new THREE.BoxGeometry(0.13, 0.15, 0.13);
    this.lanternHeadMesh = new THREE.InstancedMesh(
      headGeo,
      new THREE.MeshBasicMaterial({ color: 0xffb84d }),
      MAX_GRID_INSTANCES
    );
    this.lanternHeadMesh.frustumCulled = false;

    const glowGeo = new THREE.CircleGeometry(0.55, 12);
    glowGeo.rotateX(-Math.PI / 2);
    this.lanternGlowMat = new THREE.MeshBasicMaterial({
      color: 0xff9f33,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.lanternGlowMesh = new THREE.InstancedMesh(glowGeo, this.lanternGlowMat, MAX_GRID_INSTANCES);
    this.lanternGlowMesh.frustumCulled = false;

    this.scene.add(
      this.landTilesMesh,
      this.hillTilesMesh,
      this.riverTilesMesh,
      this.roadTilesMesh,
      this.zoneTilesMesh,
      this.overlayTilesMesh,
      this.treeTrunkMesh,
      this.treeCanopyMesh,
      this.cropMesh,
      this.lanternPostMesh,
      this.lanternHeadMesh,
      this.lanternGlowMesh
    );

    this.buildingsGroup = new THREE.Group();
    this.peopleGroup = new THREE.Group();
    this.scene.add(this.buildingsGroup, this.peopleGroup);

    // Selection ring & floating gold arrow
    const ringGeo = new THREE.RingGeometry(0.22, 0.31, 20);
    ringGeo.rotateX(-Math.PI / 2);
    this.selectionRing = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ color: 0xd9a441, side: THREE.DoubleSide })
    );
    this.selectionRing.visible = false;
    this.scene.add(this.selectionRing);

    const arrowGeo = new THREE.ConeGeometry(0.14, 0.26, 4);
    arrowGeo.rotateX(Math.PI);
    this.selectionArrow = new THREE.Mesh(
      arrowGeo,
      new THREE.MeshBasicMaterial({ color: 0xd9a441 })
    );
    this.selectionArrow.visible = false;
    this.scene.add(this.selectionArrow);

    // Phase 7 gold bond lines + endpoint dots
    const bondGeo = new THREE.BufferGeometry();
    bondGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(60 * 3), 3));
    this.bondLines = new THREE.LineSegments(
      bondGeo,
      new THREE.LineBasicMaterial({
        color: 0xd9a441,
        transparent: true,
        opacity: 0.85,
      })
    );
    this.bondLines.visible = false;
    this.bondLines.frustumCulled = false;
    this.scene.add(this.bondLines);

    const dotGeo = new THREE.CircleGeometry(0.16, 12);
    dotGeo.rotateX(-Math.PI / 2);
    this.bondDotsMesh = new THREE.InstancedMesh(
      dotGeo,
      new THREE.MeshBasicMaterial({ color: 0xf3e5c0 }),
      30
    );
    this.bondDotsMesh.count = 0;
    this.bondDotsMesh.frustumCulled = false;
    this.scene.add(this.bondDotsMesh);

    // Tool ghost preview & invalid flash
    const previewGeo = new THREE.BoxGeometry(0.92, 0.16, 0.92);
    this.previewMesh = new THREE.InstancedMesh(
      previewGeo,
      new THREE.MeshBasicMaterial({
        color: 0x3cd070,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      }),
      128
    );
    this.previewMesh.count = 0;
    this.previewMesh.frustumCulled = false;

    this.flashMesh = new THREE.InstancedMesh(
      previewGeo,
      new THREE.MeshBasicMaterial({
        color: 0xe63946,
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
      }),
      64
    );
    this.flashMesh.count = 0;
    this.flashMesh.frustumCulled = false;
    this.scene.add(this.previewMesh, this.flashMesh);

    // Rain particle streaks
    const rainCount = 180;
    this.rainPositions = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      const rx = Math.random() * 28 - 2;
      const ry = Math.random() * 14 + 1;
      const rz = Math.random() * 28 - 2;
      this.rainPositions[i * 6] = rx;
      this.rainPositions[i * 6 + 1] = ry;
      this.rainPositions[i * 6 + 2] = rz;
      this.rainPositions[i * 6 + 3] = rx - 0.12;
      this.rainPositions[i * 6 + 4] = ry - 0.65;
      this.rainPositions[i * 6 + 5] = rz + 0.08;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainLines = new THREE.LineSegments(
      rainGeo,
      new THREE.LineBasicMaterial({ color: 0xaec8e8, transparent: true, opacity: 0.45 })
    );
    this.rainLines.visible = false;
    this.rainLines.frustumCulled = false;
    this.scene.add(this.rainLines);

    // Dusk/Night floating golden fireflies / lantern motes
    const ffCount = 42;
    const ffPos = new Float32Array(ffCount * 3);
    for (let i = 0; i < ffCount; i++) {
      ffPos[i * 3] = 4 + ((i * 5.7) % 15);
      ffPos[i * 3 + 1] = 0.45 + (i % 5) * 0.22;
      ffPos[i * 3 + 2] = 4 + ((i * 7.3) % 16);
    }
    const ffGeo = new THREE.BufferGeometry();
    ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
    this.fireflyMat = new THREE.PointsMaterial({
      color: 0xf3c969,
      size: 0.14,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.fireflies = new THREE.Points(ffGeo, this.fireflyMat);
    this.scene.add(this.fireflies);

    this.handleResize();
    window.addEventListener('resize', this.handleResize);
    this.startLoop();
  }

  private buildHorizonLandmarks(): void {
    if (this.kit.landmark === 'pyramid') {
      const pyramidMat = new THREE.MeshToonMaterial({
        color: '#d4b06a',
        gradientMap: this.gradientMap,
      });
      const addPyramid = (x: number, z: number, radius: number, height: number) => {
        const geo = new THREE.ConeGeometry(radius, height, 4);
        const mesh = new THREE.Mesh(geo, pyramidMat);
        mesh.position.set(x, height / 2 - 0.05, z);
        mesh.rotation.y = Math.PI / 4;
        this.scene.add(mesh);
        const outline = new THREE.Mesh(geo, this.outlineMat);
        outline.scale.setScalar(1.03);
        mesh.add(outline);
      };
      addPyramid(28.5, 8.5, 4.4, 5.2);
      addPyramid(30.5, 16.5, 2.8, 3.3);
    }
  }

  private applyQualityToRenderer(): void {
    const dpr =
      this.isSoftwareGl || this.quality === 'low'
        ? 1
        : this.quality === 'medium'
          ? Math.min(window.devicePixelRatio || 1, 1.5)
          : Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(dpr);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.quality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }

  public setQuality(quality: QualityLevel): void {
    this.quality = this.isSoftwareGl ? 'low' : quality;
    this.applyQualityToRenderer();
    this.sunLight.castShadow = !this.isSoftwareGl && this.quality !== 'low';
    this.handleResize();
  }

  public handleResize = (): void => {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    const aspect = w / h;
    this.camera.left = (-this.currentFrustum * aspect) / 2;
    this.camera.right = (this.currentFrustum * aspect) / 2;
    this.camera.top = this.currentFrustum / 2;
    this.camera.bottom = -this.currentFrustum / 2;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  };

  private updateCameraTransform(): void {
    // Fixed isometric ~35 deg pitch down, 45 deg azimuth (never rotates)
    this.camera.position.set(this.camX + 20, 19.6, this.camZ + 20);
    this.camera.lookAt(this.camX, 0, this.camZ);
  }

  public panByScreenDelta(dxPx: number, dyPx: number): void {
    const h = Math.max(1, this.container.clientHeight);
    const worldPerPx = this.currentFrustum / h;
    // Isometric camera sits at (+20, +19.6, +20):
    // screen right = (+1, 0, -1)/sqrt2, screen up = (-1, 0, -1)/sqrt2
    const invSqrt2 = 0.70710678;
    const moveRight = -dxPx * worldPerPx;
    const moveUp = dyPx * worldPerPx * 1.35;
    this.targetX = THREE.MathUtils.clamp(
      this.targetX + (moveRight - moveUp) * invSqrt2,
      2,
      21
    );
    this.targetZ = THREE.MathUtils.clamp(
      this.targetZ + (-moveRight - moveUp) * invSqrt2,
      2,
      21
    );
  }

  public setCameraTarget(x: number, z: number): void {
    this.targetX = THREE.MathUtils.clamp(x, 2, 21);
    this.targetZ = THREE.MathUtils.clamp(z, 2, 21);
  }

  public getCameraState(): { x: number; z: number; zoom: 0 | 1 | 2 } {
    return { x: this.targetX, z: this.targetZ, zoom: this.zoomLevel };
  }

  public setCameraState(x: number, z: number, zoom: 0 | 1 | 2): void {
    this.targetX = THREE.MathUtils.clamp(x, 2, 21);
    this.targetZ = THREE.MathUtils.clamp(z, 2, 21);
    this.camX = this.targetX;
    this.camZ = this.targetZ;
    this.zoomLevel = zoom;
    this.currentFrustum = ZOOM_HEIGHTS[zoom];
    this.handleResize();
    this.updateCameraTransform();
  }

  public adjustZoom(delta: -1 | 1): 0 | 1 | 2 {
    const next = Math.max(0, Math.min(2, this.zoomLevel + delta)) as 0 | 1 | 2;
    this.zoomLevel = next;
    return next;
  }

  public setZoomLevel(level: 0 | 1 | 2): void {
    this.zoomLevel = level;
  }

  public getZoomLevel(): 0 | 1 | 2 {
    return this.zoomLevel;
  }

  public setOverlayMode(mode: MapOverlayMode): void {
    this.overlayMode = mode;
    this.lastGridFingerprint = ''; // Force tile refresh
  }

  public setSelectedPerson(personId: number | null): void {
    this.selectedPersonId = personId;
  }

  public setToolPreview(tiles: TileCoord[], valid: boolean): void {
    this.previewTiles = tiles.slice(0, 128);
    this.previewValid = valid;
    (this.previewMesh.material as THREE.MeshBasicMaterial).color.setHex(
      valid ? 0x3cd070 : 0xe63946
    );
    for (let i = 0; i < this.previewTiles.length; i++) {
      _dummy.position.set(this.previewTiles[i].x, 0.08, this.previewTiles[i].z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      this.previewMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.previewMesh.count = this.previewTiles.length;
    this.previewMesh.instanceMatrix.needsUpdate = true;
  }

  public flashInvalidTiles(tiles: TileCoord[]): void {
    const slice = tiles.slice(0, 64);
    for (let i = 0; i < slice.length; i++) {
      _dummy.position.set(slice[i].x, 0.11, slice[i].z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      this.flashMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.flashMesh.count = slice.length;
    this.flashMesh.instanceMatrix.needsUpdate = true;
    this.flashUntilMs = performance.now() + 420;
  }

  public screenToGridTile(clientX: number, clientY: number): TileCoord | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.ndc, this.camera);
    if (this.raycaster.ray.intersectPlane(_groundPlane, _v3)) {
      const x = Math.round(_v3.x);
      const z = Math.round(_v3.z);
      if (x >= 0 && z >= 0 && x < GRID_SIZE && z < GRID_SIZE) {
        return { x, z };
      }
    }
    return null;
  }

  public pickAtScreen(clientX: number, clientY: number, state: SimState): PickResult {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.ndc, this.camera);

    // First check proximity to active people near ray ground point for effortless mobile tapping
    if (this.raycaster.ray.intersectPlane(_groundPlane, _v3)) {
      let bestId: number | null = null;
      let bestDist = 0.72; // Generous mobile tap radius
      for (const p of state.people) {
        if (!p.alive || p.leftTown) continue;
        const d = Math.hypot(p.pos.x - _v3.x, p.pos.z - _v3.z);
        if (d < bestDist) {
          bestDist = d;
          bestId = p.id;
        }
      }
      const gx = Math.round(_v3.x);
      const gz = Math.round(_v3.z);
      const tile =
        gx >= 0 && gz >= 0 && gx < GRID_SIZE && gz < GRID_SIZE
          ? { x: gx, z: gz }
          : null;
      return { personId: bestId, tile };
    }

    return { personId: null, tile: null };
  }

  public syncState(state: SimState): void {
    this.latestState = state;
  }

  private syncGridInstances(state: SimState): void {
    let landCount = 0;
    let hillCount = 0;
    let riverCount = 0;
    let roadCount = 0;
    let zoneCount = 0;
    let overlayCount = 0;
    let treeCount = 0;
    let cropCount = 0;
    let lanternCount = 0;

    const currentBuildingKeys = new Set<string>();
    const occupiedFamilies = new Set(
      state.people.filter((p) => p.alive && !p.leftTown).map((p) => p.familyId)
    );

    for (const tile of state.tiles) {
      if (tile.terrain === 'land') {
        _dummy.position.set(tile.x, -0.06, tile.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        this.landTilesMesh.setMatrixAt(landCount, _dummy.matrix);
        _color.set((tile.x + tile.z) % 2 === 0 ? this.kit.palette.ground : this.kit.palette.groundAlt);
        if (tile.x >= 15) _color.lerp(new THREE.Color(this.kit.palette.riverBank), 0.35);
        this.landTilesMesh.setColorAt(landCount, _color);
        landCount++;
      } else if (tile.terrain === 'hill') {
        const h = Math.max(0.4, tile.elevation);
        _dummy.position.set(tile.x, h / 2 - 0.1, tile.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1, h, 1);
        _dummy.updateMatrix();
        this.hillTilesMesh.setMatrixAt(hillCount++, _dummy.matrix);
      } else if (tile.terrain === 'river') {
        _dummy.position.set(tile.x, -0.15, tile.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        this.riverTilesMesh.setMatrixAt(riverCount++, _dummy.matrix);
      }

      if (tile.road) {
        _dummy.position.set(tile.x, 0.02, tile.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        this.roadTilesMesh.setMatrixAt(roadCount++, _dummy.matrix);
      }

      if (tile.zone !== 'none' && !tile.building && !tile.road) {
        _dummy.position.set(tile.x, 0.025, tile.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        this.zoneTilesMesh.setMatrixAt(zoneCount, _dummy.matrix);
        _color.setHex(
          tile.zone === 'homes' ? 0x3ab86b : tile.zone === 'work' ? 0xe0962b : 0x3b82d6
        );
        this.zoneTilesMesh.setColorAt(zoneCount, _color);
        zoneCount++;
      }

      if (this.overlayMode !== 'none' && tile.terrain === 'land') {
        _dummy.position.set(tile.x, 0.035, tile.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        this.overlayTilesMesh.setMatrixAt(overlayCount, _dummy.matrix);
        let score = 0.2;
        if (this.overlayMode === 'education') {
          score = tile.building === 'school' ? 1 : state.townConditions.schoolAvailability;
        } else if (this.overlayMode === 'health') {
          score = tile.building === 'clinic' || tile.building === 'well'
            ? 1
            : state.townConditions.clinicAvailability * 0.7 + 0.2;
        } else if (this.overlayMode === 'happiness') {
          score = Math.min(1, 0.35 + tile.localHappinessBonus / 16);
        } else if (this.overlayMode === 'wealth') {
          score =
            tile.wealthTier === 'rich'
              ? 1
              : tile.wealthTier === 'comfortable'
                ? 0.72
                : tile.wealthTier === 'modest'
                  ? 0.45
                  : tile.building === 'market'
                    ? 0.9
                    : 0.2;
        }
        _color.setRGB(1 - score * 0.7, 0.25 + score * 0.65, 0.22 + score * 0.2);
        this.overlayTilesMesh.setColorAt(overlayCount, _color);
        overlayCount++;
      }

      if (tile.decor === 'tree') {
        const s = 0.85 + ((tile.x * 7 + tile.z * 13) % 4) * 0.1;
        _dummy.position.set(tile.x, 0.36 * s, tile.z);
        _dummy.rotation.set(0, (tile.x + tile.z) * 0.7, 0);
        _dummy.scale.set(s, s, s);
        _dummy.updateMatrix();
        this.treeTrunkMesh.setMatrixAt(treeCount, _dummy.matrix);

        _dummy.position.set(tile.x, (this.kit.vegetation === 'palm' ? 0.74 : 0.66) * s, tile.z);
        _dummy.updateMatrix();
        this.treeCanopyMesh.setMatrixAt(treeCount, _dummy.matrix);
        treeCount++;
      } else if (tile.decor === 'crop') {
        _dummy.position.set(tile.x, 0.08, tile.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        this.cropMesh.setMatrixAt(cropCount++, _dummy.matrix);
      } else if (tile.decor === 'lantern') {
        _dummy.position.set(tile.x, 0.26, tile.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        this.lanternPostMesh.setMatrixAt(lanternCount, _dummy.matrix);
        _dummy.position.set(tile.x, 0.56, tile.z);
        _dummy.updateMatrix();
        this.lanternHeadMesh.setMatrixAt(lanternCount, _dummy.matrix);
        _dummy.position.set(tile.x, 0.03, tile.z);
        _dummy.updateMatrix();
        this.lanternGlowMesh.setMatrixAt(lanternCount, _dummy.matrix);
        lanternCount++;
      }

      if (tile.building) {
        const key = `${tile.x},${tile.z}:${tile.building}`;
        currentBuildingKeys.add(key);
        if (!this.buildingRecords.has(key)) {
          const isOccupied =
            tile.familyId === null ? true : occupiedFamilies.has(tile.familyId);
          const built = buildBuildingMesh(
            tile.building,
            this.kit,
            this.gradientMap,
            this.wallTex,
            this.outlineMat,
            isOccupied
          );
          built.group.position.set(tile.x, 0, tile.z);
          this.buildingsGroup.add(built.group);
          this.buildingRecords.set(key, {
            key,
            group: built.group,
            windowMats: built.windowMats,
            x: tile.x,
            z: tile.z,
          });
        }
      }
    }

    // Remove bulldozed buildings
    for (const [key, rec] of this.buildingRecords.entries()) {
      if (!currentBuildingKeys.has(key)) {
        this.buildingsGroup.remove(rec.group);
        this.buildingRecords.delete(key);
      }
    }

    const finalize = (mesh: THREE.InstancedMesh, count: number, hasColor = false) => {
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
      if (hasColor && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };

    finalize(this.landTilesMesh, landCount, true);
    finalize(this.hillTilesMesh, hillCount);
    finalize(this.riverTilesMesh, riverCount);
    finalize(this.roadTilesMesh, roadCount);
    finalize(this.zoneTilesMesh, zoneCount, true);
    finalize(this.overlayTilesMesh, overlayCount, true);
    finalize(this.treeTrunkMesh, treeCount);
    finalize(this.treeCanopyMesh, treeCount);
    finalize(this.cropMesh, cropCount);
    finalize(this.lanternPostMesh, lanternCount);
    finalize(this.lanternHeadMesh, lanternCount);
    finalize(this.lanternGlowMesh, lanternCount);
  }

  private syncPeople(state: SimState, elapsedSec: number): void {
    const aliveIds = new Set<number>();

    for (const p of state.people) {
      if (!p.alive || p.leftTown) continue;
      aliveIds.add(p.id);

      let rig = this.personRigs.get(p.id);
      if (!rig) {
        rig = buildPersonRig(p, this.kit, this.gradientMap, this.outlineMat);
        this.peopleGroup.add(rig.group);
        this.personRigs.set(p.id, rig);
      }

      rig.group.position.set(p.pos.x, 0.02, p.pos.z);
      rig.group.rotation.y = p.heading;

      // Scale by life stage; slight stoop for elders
      const scale =
        p.lifeStage === 'infant'
          ? 0.54
          : p.lifeStage === 'child'
            ? 0.7
            : p.lifeStage === 'school_age'
              ? 0.86
              : p.lifeStage === 'elder'
                ? 0.96
                : 1.0;
      rig.group.scale.setScalar(scale);
      rig.bodyPivot.rotation.x = p.lifeStage === 'elder' ? 0.16 : 0;

      // Walking limb swing (calm strolling tempo)
      if (p.isMoving) {
        const swing = Math.sin(elapsedSec * 6.0 + p.id) * 0.38;
        rig.leftLeg.rotation.x = swing;
        rig.rightLeg.rotation.x = -swing;
        rig.leftArm.rotation.x = -swing * 0.8;
        rig.rightArm.rotation.x = swing * 0.8;
        rig.bodyPivot.position.y = Math.abs(Math.sin(elapsedSec * 6.0 + p.id)) * 0.024;
      } else {
        rig.leftLeg.rotation.x = 0;
        rig.rightLeg.rotation.x = 0;
        rig.leftArm.rotation.x = 0;
        rig.rightArm.rotation.x = 0;
        rig.bodyPivot.position.y = 0;
      }
    }

    for (const [id, rig] of this.personRigs.entries()) {
      if (!aliveIds.has(id)) {
        this.peopleGroup.remove(rig.group);
        this.personRigs.delete(id);
      }
    }

    // Selection indicator & Phase 7 bond lines
    const selected: Person | undefined =
      this.selectedPersonId !== null
        ? state.people.find((p) => p.id === this.selectedPersonId && p.alive)
        : undefined;

    if (selected) {
      this.selectionRing.visible = true;
      this.selectionRing.position.set(selected.pos.x, 0.04, selected.pos.z);
      this.selectionArrow.visible = true;
      this.selectionArrow.position.set(
        selected.pos.x,
        0.95 + Math.sin(elapsedSec * 4.5) * 0.08,
        selected.pos.z
      );
      this.selectionArrow.rotation.y = elapsedSec * 1.8;

      // Draw thin gold lines to partner, children, and closest friends
      const targets = selected.bonds
        .filter((b) => b.type === 'partner' || b.type === 'child' || b.type === 'friend')
        .slice(0, 8)
        .map((b) => state.people.find((p) => p.id === b.personId && p.alive))
        .filter((p): p is Person => Boolean(p));

      const attr = this.bondLines.geometry.getAttribute('position') as THREE.BufferAttribute;
      let segIdx = 0;
      let dotIdx = 0;
      for (const other of targets) {
        if (segIdx * 2 + 1 >= 60) break;
        attr.setXYZ(segIdx * 2, selected.pos.x, 0.35, selected.pos.z);
        attr.setXYZ(segIdx * 2 + 1, other.pos.x, 0.35, other.pos.z);
        segIdx++;

        _dummy.position.set(other.pos.x, 0.045, other.pos.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        this.bondDotsMesh.setMatrixAt(dotIdx++, _dummy.matrix);
      }
      this.bondLines.geometry.setDrawRange(0, segIdx * 2);
      attr.needsUpdate = true;
      this.bondLines.visible = segIdx > 0;
      this.bondDotsMesh.count = dotIdx;
      this.bondDotsMesh.instanceMatrix.needsUpdate = true;
    } else {
      this.selectionRing.visible = false;
      this.selectionArrow.visible = false;
      this.bondLines.visible = false;
      this.bondDotsMesh.count = 0;
    }
  }

  private updateDayNightLighting(state: SimState, elapsedSec: number): void {
    const dt = state.dayTime; // 0..1
    const angle = (dt - 0.22) * Math.PI * 1.45;
    const sunElev = Math.sin(dt * Math.PI); // 0 at midnight, 1 at noon

    this.sunLight.position.set(
      12 + Math.cos(angle) * 20,
      Math.max(4, sunElev * 24 + 3),
      12 + Math.sin(angle) * 14
    );

    const isNight = dt < 0.2 || dt > 0.82;
    const isDusk = (dt >= 0.62 && dt <= 0.84) || (dt >= 0.16 && dt < 0.28);

    if (isNight) {
      _sunColor.setHex(0x4a62a8);
      _skyColor.set(this.kit.palette.skyTintNight);
      _hemiSky.setHex(0x283566);
      _hemiGround.setHex(0x0b0c16);
      this.sunLight.intensity = 0.55;
      this.hemiLight.intensity = 0.45;
    } else if (isDusk) {
      _sunColor.setHex(0xe8884c);
      _skyColor.set(this.kit.palette.skyTintDusk);
      _hemiSky.setHex(0xb85b52);
      _hemiGround.setHex(0x181930);
      this.sunLight.intensity = 1.25;
      this.hemiLight.intensity = 0.62;
    } else {
      _sunColor.setHex(0xffe6ba);
      _skyColor.set(this.kit.palette.skyTintDay);
      _hemiSky.setHex(0x9fc2eb);
      _hemiGround.setHex(0x30293d);
      this.sunLight.intensity = 1.55;
      this.hemiLight.intensity = 0.82;
    }

    if (state.weather === 'rain') {
      _skyColor.lerp(new THREE.Color('#27324a'), 0.55);
      this.sunLight.intensity *= 0.65;
    }

    this.sunLight.color.copy(_sunColor);
    (this.scene.background as THREE.Color).copy(_skyColor);
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.copy(_skyColor);
    }
    this.hemiLight.color.copy(_hemiSky);
    this.hemiLight.groundColor.copy(_hemiGround);

    // Lantern glow, fireflies & window warmth at dusk/night
    const nightGlow = isNight ? 1 : isDusk ? 0.65 : 0.08;
    const flicker = 0.88 + 0.12 * Math.sin(elapsedSec * 4.2);
    this.lanternGlowMat.opacity = nightGlow * 0.36 * flicker;
    this.fireflyMat.opacity = isNight || isDusk ? nightGlow * 0.65 : 0;
    this.fireflies.position.y = Math.sin(elapsedSec * 1.1) * 0.14;

    const winHex = isNight || isDusk ? 0xffb347 : 0x26293d;
    for (const rec of this.buildingRecords.values()) {
      for (const wm of rec.windowMats) {
        wm.color.setHex(winHex);
      }
    }

    // Flowing river ripple scroll
    this.waterTex.offset.y = -(elapsedSec * 0.06) % 1;
    this.waterTex.offset.x = Math.sin(elapsedSec * 0.5) * 0.02;
  }

  private updateRain(state: SimState, deltaSec: number): void {
    const raining = state.weather === 'rain';
    this.rainLines.visible = raining;
    if (this.lastWeather !== state.weather) {
      this.lastWeather = state.weather;
      this.roadMat.map = raining ? this.roadTexWet : this.roadTexDry;
      this.roadMat.needsUpdate = true;
    }
    if (!raining) return;

    const activeCount = this.quality === 'low' ? 60 : this.quality === 'medium' ? 120 : 180;
    this.rainLines.geometry.setDrawRange(0, activeCount * 2);
    const fall = deltaSec * 17;
    for (let i = 0; i < activeCount; i++) {
      const idx = i * 6;
      this.rainPositions[idx + 1] -= fall;
      this.rainPositions[idx + 4] -= fall;
      if (this.rainPositions[idx + 1] < 0) {
        const rx = this.camX + (Math.random() - 0.5) * 20;
        const ry = 12 + Math.random() * 4;
        const rz = this.camZ + (Math.random() - 0.5) * 20;
        this.rainPositions[idx] = rx;
        this.rainPositions[idx + 1] = ry;
        this.rainPositions[idx + 2] = rz;
        this.rainPositions[idx + 3] = rx - 0.12;
        this.rainPositions[idx + 4] = ry - 0.65;
        this.rainPositions[idx + 5] = rz + 0.08;
      }
    }
    (this.rainLines.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
  }

  private startLoop(): void {
    const tick = (nowMs: number) => {
      if (this.disposed) return;
      const dt = Math.min(0.1, (nowMs - this.lastFrameMs) / 1000);
      this.lastFrameMs = nowMs;
      const elapsedSec = nowMs / 1000;

      // FPS counter
      if (this.onFps) {
        this.fpsAccum += dt;
        this.fpsFrames++;
        if (this.fpsAccum >= 0.5) {
          this.onFps(Math.round(this.fpsFrames / this.fpsAccum));
          this.fpsAccum = 0;
          this.fpsFrames = 0;
        }
      }

      // Smooth damped camera pan & zoom
      this.camX = THREE.MathUtils.damp(this.camX, this.targetX, 10, dt);
      this.camZ = THREE.MathUtils.damp(this.camZ, this.targetZ, 10, dt);
      const targetFrustum = ZOOM_HEIGHTS[this.zoomLevel];
      if (Math.abs(this.currentFrustum - targetFrustum) > 0.01) {
        this.currentFrustum = THREE.MathUtils.damp(this.currentFrustum, targetFrustum, 10, dt);
        this.handleResize();
      }
      this.updateCameraTransform();

      if (this.flashMesh.count > 0 && nowMs > this.flashUntilMs) {
        this.flashMesh.count = 0;
      }

      const state = this.latestState;
      if (state) {
        let gridHash = state.year * 17;
        for (let i = 0; i < state.tiles.length; i++) {
          const t = state.tiles[i];
          if (t.road || t.building || t.zone !== 'none' || t.decor !== 'none') {
            gridHash =
              (gridHash +
                (i + 1) *
                  ((t.road ? 7 : 0) +
                    (t.building ? t.building.charCodeAt(0) * 13 : 0) +
                    t.zone.charCodeAt(0) * 3 +
                    t.decor.charCodeAt(0) * 5)) |
              0;
          }
        }
        const gridFp = `${gridHash}:${this.overlayMode}`;
        if (gridFp !== this.lastGridFingerprint) {
          this.lastGridFingerprint = gridFp;
          this.syncGridInstances(state);
        }
        this.syncPeople(state, elapsedSec);
        this.updateDayNightLighting(state, elapsedSec);
        this.updateRain(state, dt);
      }

      this.renderer.render(this.scene, this.camera);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).geometry) {
        (obj as THREE.Mesh).geometry.dispose();
      }
      const mat = (obj as THREE.Mesh).material;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else if (mat) mat.dispose();
    });
    this.gradientMap.dispose();
    this.groundTex.dispose();
    this.waterTex.dispose();
    this.wallTex.dispose();
    this.roadTexDry.dispose();
    this.roadTexWet.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
