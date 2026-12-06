// Composite multi-part Three.js builders for buildings, articulated people, trees, and props with dark ink outlines.
import * as THREE from 'three';
import type { ContentKit } from '../content/kits';
import type { BuildingType, Person } from '../sim';
import { createAwningTexture } from './textures';

export interface PersonRig {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  clothingMat: THREE.MeshToonMaterial;
  skinMat: THREE.MeshToonMaterial;
}

const OUTLINE_COLOR = 0x0b0b12;

export function addOutlineMesh(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  thickness = 1.07,
  outlineMat: THREE.Material
): void {
  const outline = new THREE.Mesh(geometry, outlineMat);
  outline.scale.setScalar(thickness);
  outline.castShadow = false;
  outline.receiveShadow = false;
  parent.add(outline);
}

export function buildBuildingMesh(
  type: BuildingType,
  kit: ContentKit,
  gradientMap: THREE.DataTexture,
  outlineMat: THREE.Material,
  isOccupied: boolean
): { group: THREE.Group; windowMats: THREE.MeshBasicMaterial[] } {
  const group = new THREE.Group();
  const windowMats: THREE.MeshBasicMaterial[] = [];

  const lookMap: Record<BuildingType, keyof ContentKit['buildings']> = {
    house_small: 'houseSmall',
    house_medium: 'houseMedium',
    house_large: 'houseLarge',
    workshop: 'workshop',
    school: 'school',
    clinic: 'clinic',
    market: 'market',
    well: 'well',
    temple: 'temple',
  };
  const look = kit.buildings[lookMap[type]];
  const wallMat = new THREE.MeshToonMaterial({ color: look.wallColor, gradientMap });
  const roofMat = new THREE.MeshToonMaterial({ color: look.roofColor, gradientMap });
  const accentMat = new THREE.MeshToonMaterial({ color: look.accentColor, gradientMap });
  const doorMat = new THREE.MeshToonMaterial({ color: '#1b1518', gradientMap });

  if (type === 'well') {
    const baseGeo = new THREE.CylinderGeometry(0.32, 0.36, 0.28, 10);
    const base = new THREE.Mesh(baseGeo, wallMat);
    base.position.y = 0.14;
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);
    addOutlineMesh(base, baseGeo, 1.08, outlineMat);

    const waterGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.04, 10);
    const water = new THREE.Mesh(
      waterGeo,
      new THREE.MeshToonMaterial({ color: kit.palette.water, gradientMap })
    );
    water.position.y = 0.27;
    group.add(water);

    const postGeo = new THREE.BoxGeometry(0.06, 0.45, 0.06);
    const p1 = new THREE.Mesh(postGeo, accentMat);
    p1.position.set(-0.26, 0.42, 0);
    const p2 = new THREE.Mesh(postGeo, accentMat);
    p2.position.set(0.26, 0.42, 0);
    group.add(p1, p2);

    const roofGeo = new THREE.ConeGeometry(0.42, 0.25, 4);
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = 0.72;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    group.add(roof);
    addOutlineMesh(roof, roofGeo, 1.08, outlineMat);

    return { group, windowMats };
  }

  if (type === 'market') {
    const stallGeo = new THREE.BoxGeometry(0.84, 0.32, 0.72);
    const stall = new THREE.Mesh(stallGeo, wallMat);
    stall.position.y = 0.16;
    stall.castShadow = true;
    stall.receiveShadow = true;
    group.add(stall);
    addOutlineMesh(stall, stallGeo, 1.06, outlineMat);

    const awningTex = createAwningTexture(look.roofColor, look.accentColor);
    const awningMat = new THREE.MeshToonMaterial({ map: awningTex, gradientMap });
    const awningGeo = new THREE.BoxGeometry(0.92, 0.09, 0.84);
    const awning = new THREE.Mesh(awningGeo, awningMat);
    awning.position.y = 0.56;
    awning.rotation.x = 0.14;
    awning.castShadow = true;
    group.add(awning);
    addOutlineMesh(awning, awningGeo, 1.05, outlineMat);

    // Corner posts
    const postGeo = new THREE.BoxGeometry(0.06, 0.52, 0.06);
    for (const sx of [-0.38, 0.38]) {
      for (const sz of [-0.32, 0.32]) {
        const post = new THREE.Mesh(postGeo, accentMat);
        post.position.set(sx, 0.26, sz);
        group.add(post);
      }
    }
    return { group, windowMats };
  }

  // Main boxy structure for houses, workshops, schools, clinics, temples
  const w = type === 'house_small' ? 0.62 : type === 'house_large' || type === 'temple' ? 0.86 : 0.76;
  const d = type === 'house_small' ? 0.6 : type === 'house_large' || type === 'temple' ? 0.84 : 0.72;
  const h = 0.58 * look.heightScale;

  const bodyGeo = new THREE.BoxGeometry(w, h, d);
  const body = new THREE.Mesh(bodyGeo, wallMat);
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);
  addOutlineMesh(body, bodyGeo, 1.055, outlineMat);

  // Roof treatment by kit style
  if (look.roofStyle === 'gabled') {
    const roofGeo = new THREE.ConeGeometry(Math.max(w, d) * 0.76, h * 0.62, 4);
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = h + h * 0.3;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    group.add(roof);
    addOutlineMesh(roof, roofGeo, 1.06, outlineMat);
  } else if (look.roofStyle === 'stepped') {
    const step1Geo = new THREE.BoxGeometry(w * 1.05, 0.1, d * 1.05);
    const step1 = new THREE.Mesh(step1Geo, roofMat);
    step1.position.y = h + 0.05;
    step1.castShadow = true;
    group.add(step1);
    addOutlineMesh(step1, step1Geo, 1.05, outlineMat);

    const step2Geo = new THREE.BoxGeometry(w * 0.72, 0.18, d * 0.72);
    const step2 = new THREE.Mesh(step2Geo, accentMat);
    step2.position.y = h + 0.18;
    step2.castShadow = true;
    group.add(step2);
    addOutlineMesh(step2, step2Geo, 1.06, outlineMat);
  } else {
    // Flat roof with raised mud-brick parapet rim
    const rimGeo = new THREE.BoxGeometry(w * 1.06, 0.09, d * 1.06);
    const rim = new THREE.Mesh(rimGeo, roofMat);
    rim.position.y = h + 0.04;
    rim.castShadow = true;
    group.add(rim);
    addOutlineMesh(rim, rimGeo, 1.045, outlineMat);
  }

  // Visible front door
  const doorGeo = new THREE.BoxGeometry(0.14, Math.min(0.24, h * 0.55), 0.04);
  const door = new THREE.Mesh(doorGeo, doorMat);
  door.position.set(0, Math.min(0.12, h * 0.27), d / 2 + 0.015);
  group.add(door);

  // Visible windows on two sides that glow warm orange at night
  const winGeo = new THREE.BoxGeometry(0.11, 0.11, 0.03);
  const winMat = new THREE.MeshBasicMaterial({
    color: isOccupied ? 0xffb347 : 0x25283d,
  });
  windowMats.push(winMat);

  const winFrontL = new THREE.Mesh(winGeo, winMat);
  winFrontL.position.set(-w * 0.26, h * 0.56, d / 2 + 0.016);
  const winFrontR = new THREE.Mesh(winGeo, winMat);
  winFrontR.position.set(w * 0.26, h * 0.56, d / 2 + 0.016);

  const winSideGeo = new THREE.BoxGeometry(0.03, 0.11, 0.11);
  const winSide1 = new THREE.Mesh(winSideGeo, winMat);
  winSide1.position.set(w / 2 + 0.016, h * 0.56, -d * 0.15);
  const winSide2 = new THREE.Mesh(winSideGeo, winMat);
  winSide2.position.set(w / 2 + 0.016, h * 0.56, d * 0.18);

  group.add(winFrontL, winFrontR, winSide1, winSide2);

  // Special civic emblem accents
  if (type === 'clinic') {
    const bar1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.06), accentMat);
    bar1.position.set(0, h + 0.16, 0);
    const bar2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.24), accentMat);
    bar2.position.set(0, h + 0.16, 0);
    group.add(bar1, bar2);
  } else if (type === 'school') {
    const pillarGeo = new THREE.CylinderGeometry(0.04, 0.05, h * 0.9, 6);
    const pL = new THREE.Mesh(pillarGeo, accentMat);
    pL.position.set(-w * 0.36, h * 0.45, d / 2 + 0.06);
    const pR = new THREE.Mesh(pillarGeo, accentMat);
    pR.position.set(w * 0.36, h * 0.45, d / 2 + 0.06);
    group.add(pL, pR);
  }

  return { group, windowMats };
}

export function buildPersonRig(
  person: Person,
  kit: ContentKit,
  gradientMap: THREE.DataTexture,
  outlineMat: THREE.Material
): PersonRig {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const clothColor = kit.clothingColors[person.clothingColorIndex % kit.clothingColors.length];
  const skinColor = kit.skinTones[person.skinToneIndex % kit.skinTones.length];
  const hairColor = kit.hairColors[person.hairColorIndex % kit.hairColors.length];

  const clothingMat = new THREE.MeshToonMaterial({ color: clothColor, gradientMap });
  const skinMat = new THREE.MeshToonMaterial({ color: skinColor, gradientMap });
  const hairMat = new THREE.MeshToonMaterial({ color: hairColor, gradientMap });

  // Torso capsule/cylinder
  const torsoGeo = new THREE.CapsuleGeometry(0.095, 0.18, 4, 8);
  const torso = new THREE.Mesh(torsoGeo, clothingMat);
  torso.position.y = 0.28;
  torso.castShadow = true;
  bodyPivot.add(torso);
  addOutlineMesh(torso, torsoGeo, 1.12, outlineMat);

  // Head
  const headGeo = new THREE.SphereGeometry(0.085, 10, 8);
  const head = new THREE.Mesh(headGeo, skinMat);
  head.position.y = 0.51;
  head.castShadow = true;
  bodyPivot.add(head);
  addOutlineMesh(head, headGeo, 1.12, outlineMat);

  // Hair cap
  const hairGeo = new THREE.SphereGeometry(0.09, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.58);
  const hair = new THREE.Mesh(hairGeo, hairMat);
  hair.position.y = 0.518;
  bodyPivot.add(hair);

  // Arms
  const armGeo = new THREE.CapsuleGeometry(0.032, 0.13, 3, 6);
  const leftArm = new THREE.Mesh(armGeo, skinMat);
  leftArm.position.set(-0.125, 0.31, 0);
  const rightArm = new THREE.Mesh(armGeo, skinMat);
  rightArm.position.set(0.125, 0.31, 0);
  bodyPivot.add(leftArm, rightArm);

  // Legs
  const legGeo = new THREE.CapsuleGeometry(0.038, 0.13, 3, 6);
  const leftLeg = new THREE.Mesh(legGeo, skinMat);
  leftLeg.position.set(-0.048, 0.1, 0);
  const rightLeg = new THREE.Mesh(legGeo, skinMat);
  rightLeg.position.set(0.048, 0.1, 0);
  bodyPivot.add(leftLeg, rightLeg);

  return {
    group,
    bodyPivot,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    clothingMat,
    skinMat,
  };
}

export function createOutlineMaterial(): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color: OUTLINE_COLOR,
    side: THREE.BackSide,
  });
}
