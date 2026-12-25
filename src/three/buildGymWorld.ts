import * as THREE from 'three';
import type { ProceduralPBRPack } from './proceduralPBR';
import {
  attachForgeShader,
  createChalkHazeMaterial,
  createDoorLightShaftMaterial,
  createDustEmberMaterial,
  createForgeUniforms,
  type ForgeUniforms,
} from '../shaders/forgeShaders';

/**
 * True-scale 5 AM gym world (1 unit = 1 metre).
 * - 2.20 m competition barbell (1.31 m shaft × 29 mm dia, 0.415 m sleeves × 50 mm dia)
 * - 45 cm (0.45 m) beveled cast-iron plates × 4 per side = 160 kg plates + 20 kg bar = 180 kg total
 * - Competition power rack with drilled InstancedMesh holes, hex bolts, J-cups, safeties, pull-up bar
 * - 2.40 m × 2.40 m smoked oak & rubber lifting platform
 * - Dark architectural concrete shell with structural steel beams & warm 5 AM doorway
 */

export interface GymWorld {
  root: THREE.Group;
  barbellGroup: THREE.Group;
  shaftMesh: THREE.Mesh;
  shaftBasePositions: Float32Array;
  leftSleeveGroup: THREE.Group;
  rightSleeveGroup: THREE.Group;
  plateGroups: THREE.Group[];
  forgeUniforms: ForgeUniforms;
  doorShaftMat: THREE.ShaderMaterial;
  dustEmberMat: THREE.ShaderMaterial;
  chalkHazeMat: THREE.ShaderMaterial;
  applyBarBend: (bendAmount: number) => void;
  updateLift: (liftAmount: number) => void;
  dispose: () => void;
}

const PLATFORM_TOP_Y = 0.05; // 50 mm lifting platform thickness
const PLATE_RADIUS = 0.225; // 45 cm diameter
const BAR_REST_Y = PLATFORM_TOP_Y + PLATE_RADIUS; // 0.275 m flush on platform!

function createBeveledPlateGeometry(outerR: number, innerR: number, width: number): THREE.LatheGeometry {
  const hw = width * 0.5;
  const bevel = 0.006;
  const lipWidth = 0.036;
  const recessDepth = 0.011;

  // Authentic recessed competition iron plate cross-section with bevels on every edge
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(innerR, -hw + 0.002),
    new THREE.Vector2(innerR + 0.006, -hw),
    new THREE.Vector2(innerR + 0.058, -hw),
    new THREE.Vector2(innerR + 0.064, -hw + recessDepth),
    new THREE.Vector2(outerR - lipWidth, -hw + recessDepth),
    new THREE.Vector2(outerR - lipWidth + 0.008, -hw),
    new THREE.Vector2(outerR - bevel, -hw),
    new THREE.Vector2(outerR, -hw + bevel),
    new THREE.Vector2(outerR, hw - bevel),
    new THREE.Vector2(outerR - bevel, hw),
    new THREE.Vector2(outerR - lipWidth + 0.008, hw),
    new THREE.Vector2(outerR - lipWidth, hw - recessDepth),
    new THREE.Vector2(innerR + 0.064, hw - recessDepth),
    new THREE.Vector2(innerR + 0.058, hw),
    new THREE.Vector2(innerR + 0.006, hw),
    new THREE.Vector2(innerR, hw - 0.002),
  ];
  const geo = new THREE.LatheGeometry(pts, 56);
  geo.rotateZ(Math.PI / 2); // Align rotational axis along X (barbell shaft)
  geo.computeVertexNormals();
  return geo;
}

function buildPlate(
  ironMat: THREE.MeshPhysicalMaterial,
  faceMat: THREE.MeshStandardMaterial,
  edgeMat: THREE.MeshStandardMaterial,
  steelTrimMat: THREE.MeshPhysicalMaterial,
  width: number
): THREE.Group {
  const g = new THREE.Group();
  const hw = width * 0.5;
  const innerR = 0.0255;

  // Main beveled iron disc
  const body = new THREE.Mesh(createBeveledPlateGeometry(PLATE_RADIUS, innerR, width), ironMat);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Machined inner steel hub sleeve
  const hubGeo = new THREE.CylinderGeometry(0.036, 0.036, width + 0.002, 28);
  hubGeo.rotateZ(Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, steelTrimMat);
  g.add(hub);

  // Embossed plate faces ("SRUTHIKA REDDY'S GYM" + "20 KG") on both outer and inner sides
  const faceGeo = new THREE.CircleGeometry(PLATE_RADIUS - 0.008, 48);
  const faceR = new THREE.Mesh(faceGeo, faceMat);
  faceR.rotation.y = Math.PI / 2;
  faceR.position.x = hw - 0.0095;
  g.add(faceR);

  const faceL = new THREE.Mesh(faceGeo, faceMat);
  faceL.rotation.y = -Math.PI / 2;
  faceL.position.x = -hw + 0.0095;
  g.add(faceL);

  // Subtle rim band with embossed cast edge letters
  const edgeGeo = new THREE.CylinderGeometry(
    PLATE_RADIUS + 0.0005,
    PLATE_RADIUS + 0.0005,
    width - 0.012,
    56,
    1,
    true
  );
  edgeGeo.rotateZ(Math.PI / 2);
  const edge = new THREE.Mesh(edgeGeo, edgeMat);
  g.add(edge);

  return g;
}

function buildLockingCollar(
  steelMat: THREE.MeshPhysicalMaterial,
  darkMat: THREE.MeshStandardMaterial
): THREE.Group {
  const g = new THREE.Group();
  const bodyGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.052, 28);
  bodyGeo.rotateZ(Math.PI / 2);
  const body = new THREE.Mesh(bodyGeo, darkMat);
  body.castShadow = true;
  g.add(body);

  // Chamfer rings catching light
  const ringGeo = new THREE.TorusGeometry(0.042, 0.003, 10, 32);
  ringGeo.rotateY(Math.PI / 2);
  const r1 = new THREE.Mesh(ringGeo, steelMat);
  r1.position.x = -0.023;
  const r2 = new THREE.Mesh(ringGeo, steelMat);
  r2.position.x = 0.023;
  g.add(r1, r2);

  // Locking T-handle screw pin
  const stemGeo = new THREE.CylinderGeometry(0.005, 0.005, 0.036, 12);
  const stem = new THREE.Mesh(stemGeo, steelMat);
  stem.position.set(0, 0.052, 0);
  g.add(stem);

  const handleGeo = new THREE.CylinderGeometry(0.0045, 0.0045, 0.068, 12);
  handleGeo.rotateZ(Math.PI / 2);
  const handle = new THREE.Mesh(handleGeo, steelMat);
  handle.position.set(0, 0.072, 0);
  g.add(handle);

  return g;
}

export function buildGymWorld(pbr: ProceduralPBRPack, isMobile: boolean): GymWorld {
  const root = new THREE.Group();
  const forgeUniforms = createForgeUniforms();

  // ── PBR Materials (varied roughness & metalness >= 0.25 contrast) ─────────
  const concreteMat = new THREE.MeshStandardMaterial({
    map: pbr.concreteMap,
    bumpMap: pbr.concreteBump,
    bumpScale: 0.025,
    color: 0x3a3b40,
    roughness: 0.9,
    metalness: 0.04,
  });

  const rubberFloorMat = new THREE.MeshStandardMaterial({
    map: pbr.rubberMap,
    bumpMap: pbr.rubberBump,
    bumpScale: 0.015,
    color: 0x242529,
    roughness: 0.86,
    metalness: 0.04,
  });

  const oakMat = new THREE.MeshStandardMaterial({
    map: pbr.oakPlatformMap,
    bumpMap: pbr.oakPlatformBump,
    bumpScale: 0.018,
    color: 0x5c4738,
    roughness: 0.62,
    metalness: 0.05,
  });

  const rackSteelMat = new THREE.MeshStandardMaterial({
    map: pbr.brushedSteelMap,
    roughnessMap: pbr.brushedSteelRough,
    bumpMap: pbr.scratchedIronBump,
    bumpScale: 0.008,
    color: 0x23252a,
    metalness: 0.78,
    roughness: 0.44,
  });

  const boltSteelMat = new THREE.MeshPhysicalMaterial({
    color: 0x8a8f98,
    metalness: 0.94,
    roughness: 0.26,
    clearcoat: 0.15,
  });

  const shaftMat = new THREE.MeshPhysicalMaterial({
    map: pbr.brushedSteelMap,
    roughnessMap: pbr.knurlRough,
    bumpMap: pbr.knurlBump,
    bumpScale: 0.0045,
    color: 0x8a8f98,
    metalness: 0.92,
    roughness: 0.46,
    anisotropy: 0.45,
  });
  attachForgeShader(shaftMat, forgeUniforms, 1.25);

  const sleeveMat = new THREE.MeshPhysicalMaterial({
    map: pbr.brushedSteelMap,
    roughnessMap: pbr.brushedSteelRough,
    color: 0xbac0c9,
    metalness: 0.96,
    roughness: 0.2,
    anisotropy: 0.82,
    anisotropyRotation: Math.PI / 2,
  });
  attachForgeShader(sleeveMat, forgeUniforms, 1.0);

  const plateIronMat = new THREE.MeshPhysicalMaterial({
    map: pbr.brushedSteelMap,
    bumpMap: pbr.scratchedIronBump,
    bumpScale: 0.012,
    color: 0x2c2e34,
    metalness: 0.84,
    roughness: 0.46,
    clearcoat: 0.08,
  });
  attachForgeShader(plateIronMat, forgeUniforms, 1.35);

  const plateFaceMat = new THREE.MeshStandardMaterial({
    map: pbr.plateFaceMap,
    bumpMap: pbr.plateFaceBump,
    bumpScale: 0.016,
    color: 0xb0b5be,
    metalness: 0.78,
    roughness: 0.48,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  attachForgeShader(plateFaceMat, forgeUniforms, 1.35);

  const plateEdgeMat = new THREE.MeshStandardMaterial({
    map: pbr.brushedSteelMap,
    bumpMap: pbr.plateEdgeBump,
    bumpScale: 0.014,
    color: 0x3b3e46,
    metalness: 0.84,
    roughness: 0.4,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  attachForgeShader(plateEdgeMat, forgeUniforms, 1.45);

  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x16171a,
    metalness: 0.72,
    roughness: 0.52,
  });

  // ── 1. Dark 5 AM Concrete Gym Architecture ────────────────────────────────
  const roomW = 13.0;
  const roomD = 15.0;
  const roomH = 4.6;

  // Heavy speckled rubber floor spanning entire room at y = 0
  const floorGeo = new THREE.PlaneGeometry(roomW, roomD);
  floorGeo.rotateX(-Math.PI / 2);
  const floor = new THREE.Mesh(floorGeo, rubberFloorMat);
  floor.receiveShadow = true;
  root.add(floor);

  // Architectural concrete walls
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(roomW, roomH), concreteMat);
  backWall.position.set(0, roomH / 2, -6.2);
  backWall.receiveShadow = true;
  root.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(roomD, roomH), concreteMat);
  leftWall.rotation.y = Math.PI / 2;
  leftWall.position.set(-roomW / 2, roomH / 2, 1.3);
  leftWall.receiveShadow = true;
  root.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(roomD, roomH), concreteMat);
  rightWall.rotation.y = -Math.PI / 2;
  rightWall.position.set(roomW / 2, roomH / 2, 1.3);
  rightWall.receiveShadow = true;
  root.add(rightWall);

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(roomW, roomD), concreteMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, roomH, 1.3);
  root.add(ceiling);

  // Overhead structural steel I-beams running across the room
  for (let bz = -4.2; bz <= 4.2; bz += 2.8) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(roomW, 0.24, 0.16), darkMetalMat);
    beam.position.set(0, roomH - 0.12, bz);
    root.add(beam);
  }

  // Tall recessed steel door opening on back-left spilling warm 5 AM light
  const doorFrame = new THREE.Group();
  doorFrame.position.set(-3.1, 0, -6.12);
  const jambGeo = new THREE.BoxGeometry(0.14, 2.55, 0.28);
  const jambL = new THREE.Mesh(jambGeo, darkMetalMat);
  jambL.position.set(-0.62, 1.275, 0);
  const jambR = new THREE.Mesh(jambGeo, darkMetalMat);
  jambR.position.set(0.62, 1.275, 0);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.16, 0.3), darkMetalMat);
  lintel.position.set(0, 2.55, 0);
  const doorGlowPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(1.12, 2.46),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.45, 0.72, 0.36) })
  );
  doorGlowPanel.position.set(0, 1.23, -0.06);
  doorFrame.add(jambL, jambR, lintel, doorGlowPanel);
  root.add(doorFrame);

  // Diagonal 5 AM light shaft aimed mathematically from doorway center directly across the barbell
  const doorShaftMat = createDoorLightShaftMaterial();
  const doorStart = new THREE.Vector3(-3.1, 1.42, -5.95);
  const doorEnd = new THREE.Vector3(0.35, 0.2, 0.35);
  const shaftDir = new THREE.Vector3().subVectors(doorEnd, doorStart);
  const shaftLen = shaftDir.length();
  const shaftConeGeo = new THREE.CylinderGeometry(0.46, 2.05, shaftLen, 36, 1, true);
  const lightShaftCone = new THREE.Mesh(shaftConeGeo, doorShaftMat);
  lightShaftCone.position.copy(doorStart).addScaledVector(shaftDir, 0.5);
  lightShaftCone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), shaftDir.clone().normalize());
  lightShaftCone.renderOrder = 3;
  root.add(lightShaftCone);

  // Overhead warm fixture slit illuminating the lifting platform from above
  const stripGlow = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.03, 0.08),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.88, 0.52) })
  );
  stripGlow.position.set(0, roomH - 0.25, -0.25);
  root.add(stripGlow);

  // ── 2. Grounded 2.4 m × 2.4 m Lifting Platform (50 mm thick) ──────────────
  const platform = new THREE.Group();
  platform.position.set(0, 0, -0.35);

  const rubberWingGeo = new THREE.BoxGeometry(0.68, PLATFORM_TOP_Y, 2.4);
  const wingL = new THREE.Mesh(rubberWingGeo, rubberFloorMat);
  wingL.position.set(-0.86, PLATFORM_TOP_Y / 2, 0);
  wingL.receiveShadow = true;
  const wingR = new THREE.Mesh(rubberWingGeo, rubberFloorMat);
  wingR.position.set(0.86, PLATFORM_TOP_Y / 2, 0);
  wingR.receiveShadow = true;

  const oakCenter = new THREE.Mesh(new THREE.BoxGeometry(1.04, PLATFORM_TOP_Y, 2.4), oakMat);
  oakCenter.position.set(0, PLATFORM_TOP_Y / 2, 0);
  oakCenter.receiveShadow = true;

  // Beveled steel trim border frame
  const trimFront = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.052, 0.024), boltSteelMat);
  trimFront.position.set(0, 0.026, 1.21);
  const trimBack = trimFront.clone();
  trimBack.position.z = -1.21;
  const trimLeft = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.052, 2.44), boltSteelMat);
  trimLeft.position.set(-1.21, 0.026, 0);
  const trimRight = trimLeft.clone();
  trimRight.position.x = 1.21;

  platform.add(wingL, wingR, oakCenter, trimFront, trimBack, trimLeft, trimRight);
  root.add(platform);

  // ── 3. Competition Power Rack (1.22 m × 1.15 m × 2.38 m) ──────────────────
  const rack = new THREE.Group();
  rack.position.set(0, PLATFORM_TOP_Y, -1.02);

  const rackW = 1.22;
  const rackD = 1.1;
  const rackH = 2.36;
  const postSz = 0.075; // 75 mm square competition tubing

  const postPositions: [number, number][] = [
    [-rackW / 2, rackD / 2],
    [rackW / 2, rackD / 2],
    [-rackW / 2, -rackD / 2],
    [rackW / 2, -rackD / 2],
    [-rackW / 2 - 0.005, -rackD / 2 - 0.44],
    [rackW / 2 + 0.005, -rackD / 2 - 0.44],
  ];

  const postGeo = new THREE.BoxGeometry(postSz, rackH, postSz);
  const basePlateGeo = new THREE.BoxGeometry(0.18, 0.014, 0.18);

  postPositions.forEach(([px, pz], idx) => {
    const hScale = idx >= 4 ? 0.96 : 1.0;
    const post = new THREE.Mesh(postGeo, rackSteelMat);
    post.position.set(px, (rackH * hScale) / 2, pz);
    post.scale.y = hScale;
    post.castShadow = true;
    post.receiveShadow = true;
    rack.add(post);

    // Flanged steel foot plate resting flush on platform / floor
    const foot = new THREE.Mesh(basePlateGeo, darkMetalMat);
    foot.position.set(px, 0.007, pz);
    rack.add(foot);
  });

  // Top & bottom side crossmembers + rear beams
  const sideBeamGeo = new THREE.BoxGeometry(postSz, postSz, rackD + 0.44);
  [-rackW / 2, rackW / 2].forEach((px) => {
    const topB = new THREE.Mesh(sideBeamGeo, rackSteelMat);
    topB.position.set(px, rackH - postSz / 2, -0.22);
    topB.castShadow = true;
    rack.add(topB);

    const botB = new THREE.Mesh(sideBeamGeo, rackSteelMat);
    botB.position.set(px, postSz / 2 + 0.014, -0.22);
    rack.add(botB);
  });

  // Multi-grip front pull-up bar + rear stability beam
  const pullupBarGeo = new THREE.CylinderGeometry(0.017, 0.017, rackW - postSz, 20);
  pullupBarGeo.rotateZ(Math.PI / 2);
  const pullupBar = new THREE.Mesh(pullupBarGeo, boltSteelMat);
  pullupBar.position.set(0, rackH - 0.1, rackD / 2);
  pullupBar.castShadow = true;
  rack.add(pullupBar);

  const rearBeam = new THREE.Mesh(
    new THREE.BoxGeometry(rackW + postSz, 0.12, postSz),
    rackSteelMat
  );
  rearBeam.position.set(0, rackH - 0.12, -rackD / 2);
  rack.add(rearBeam);

  // Welded triangular gusset reinforcement plates at top rack corners
  const gussetShape = new THREE.Shape();
  gussetShape.moveTo(0, 0);
  gussetShape.lineTo(0.24, 0);
  gussetShape.lineTo(0, -0.24);
  gussetShape.closePath();
  const gussetGeo = new THREE.ExtrudeGeometry(gussetShape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 2,
  });
  [-rackW / 2, rackW / 2].forEach((px) => {
    const gFront = new THREE.Mesh(gussetGeo, darkMetalMat);
    gFront.rotation.y = Math.PI / 2;
    gFront.position.set(px - 0.006, rackH - postSz, rackD / 2 - postSz / 2);
    const gRear = new THREE.Mesh(gussetGeo, darkMetalMat);
    gRear.rotation.y = -Math.PI / 2;
    gRear.position.set(px + 0.006, rackH - postSz, -rackD / 2 + postSz / 2);
    rack.add(gFront, gRear);
  });

  // Drilled westside pin holes on uprights (InstancedMesh for low draw calls)
  const holeGeo = new THREE.CylinderGeometry(0.011, 0.011, postSz + 0.003, 12);
  holeGeo.rotateX(Math.PI / 2);
  const holeMat = new THREE.MeshBasicMaterial({ color: 0x050506 });
  const holesPerPost = 28;
  const holeInstanced = new THREE.InstancedMesh(holeGeo, holeMat, holesPerPost * 4);
  const dummy = new THREE.Object3D();
  let hi = 0;
  for (let p = 0; p < 4; p++) {
    const [px, pz] = postPositions[p];
    for (let row = 0; row < holesPerPost; row++) {
      dummy.position.set(px, 0.28 + row * 0.068, pz);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      holeInstanced.setMatrixAt(hi++, dummy.matrix);
    }
  }
  holeInstanced.instanceMatrix.needsUpdate = true;
  holeInstanced.computeBoundingSphere();
  rack.add(holeInstanced);

  // Hex bolt fasteners across gusset joints (InstancedMesh)
  const boltGeo = new THREE.CylinderGeometry(0.009, 0.009, postSz + 0.022, 6);
  boltGeo.rotateZ(Math.PI / 2);
  const boltCoords: [number, number, number][] = [];
  [-rackW / 2, rackW / 2].forEach((px) => {
    [0.06, 0.12, rackH - 0.06, rackH - 0.12].forEach((py) => {
      [rackD / 2, -rackD / 2, -rackD / 2 - 0.44].forEach((pz) => {
        boltCoords.push([px, py, pz]);
      });
    });
  });
  const boltInst = new THREE.InstancedMesh(boltGeo, boltSteelMat, boltCoords.length);
  boltCoords.forEach(([x, y, z], i) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    boltInst.setMatrixAt(i, dummy.matrix);
  });
  boltInst.instanceMatrix.needsUpdate = true;
  boltInst.computeBoundingSphere();
  rack.add(boltInst);

  // Competition J-cups with protective UHMW pads at squat height
  [-rackW / 2, rackW / 2].forEach((px) => {
    const jBracket = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.14, 0.1), darkMetalMat);
    jBracket.position.set(px, 1.38, rackD / 2 + 0.04);
    jBracket.castShadow = true;
    const jLip = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.08, 0.018), darkMetalMat);
    jLip.position.set(px, 1.345, rackD / 2 + 0.115);
    const jPad = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.014, 0.085), boltSteelMat);
    jPad.position.set(px, 1.32, rackD / 2 + 0.075);
    rack.add(jBracket, jLip, jPad);

    // Safety spotter arms lower down
    const spotter = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.068, rackD - 0.08), darkMetalMat);
    spotter.position.set(px, 0.78, 0);
    spotter.castShadow = true;
    rack.add(spotter);
  });

  // Rear weight storage pegs with spare beveled iron plates
  const pegGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.28, 20);
  pegGeo.rotateZ(Math.PI / 2);
  [-1, 1].forEach((side) => {
    [0.58, 1.18].forEach((py, rowIdx) => {
      const peg = new THREE.Mesh(pegGeo, boltSteelMat);
      peg.position.set(side * (rackW / 2 + 0.14), py, -rackD / 2 - 0.44);
      rack.add(peg);

      const sparePlate = buildPlate(plateIronMat, plateFaceMat, plateEdgeMat, boltSteelMat, 0.036);
      sparePlate.position.set(side * (rackW / 2 + 0.09), py, -rackD / 2 - 0.44);
      sparePlate.rotation.x = rowIdx * 0.4;
      rack.add(sparePlate);
    });
  });

  root.add(rack);

  // Secondary quiet weight tree silhouette far right for realistic studio depth
  const tree = new THREE.Group();
  tree.position.set(3.2, 0, -2.9);
  const treeBase = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.03, 0.58), darkMetalMat);
  treeBase.position.y = 0.015;
  const treeCol = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.18, 0.06), rackSteelMat);
  treeCol.position.y = 0.6;
  tree.add(treeBase, treeCol);
  root.add(tree);

  // ── 4. Hero 2.20 m Competition Barbell (Loaded 180 kg) ────────────────────
  const barbellGroup = new THREE.Group();
  barbellGroup.position.set(0, BAR_REST_Y, 0.15);

  // Subdivided 1.31 m shaft (44 segments along X for real parabolic whip bend!)
  const shaftGeo = new THREE.CylinderGeometry(0.0145, 0.0145, 1.31, 24, 44);
  shaftGeo.rotateZ(Math.PI / 2);
  const shaftMesh = new THREE.Mesh(shaftGeo, shaftMat);
  shaftMesh.castShadow = true;
  shaftMesh.receiveShadow = true;
  barbellGroup.add(shaftMesh);

  // Cache undeformed vertex coordinates for smooth reversible bar bend
  const shaftPosAttr = shaftMesh.geometry.attributes.position as THREE.BufferAttribute;
  const shaftBasePositions = new Float32Array(shaftPosAttr.array.length);
  shaftBasePositions.set(shaftPosAttr.array as Float32Array);

  // Subtle bronze/steel IPF grip mark rings along the knurled shaft
  const ringGeo = new THREE.CylinderGeometry(0.0149, 0.0149, 0.008, 24);
  ringGeo.rotateZ(Math.PI / 2);
  [-0.405, 0.405].forEach((rx) => {
    const r = new THREE.Mesh(ringGeo, boltSteelMat);
    r.position.x = rx;
    barbellGroup.add(r);
  });

  // Left and Right Sleeve + 4×20 kg Plate Groups (move/tilt slightly with whip bend!)
  const leftSleeveGroup = new THREE.Group();
  leftSleeveGroup.position.x = -0.655;
  const rightSleeveGroup = new THREE.Group();
  rightSleeveGroup.position.x = 0.655;

  const plateGroups: THREE.Group[] = [];

  ([-1, 1] as const).forEach((side) => {
    const targetSleeve = side === -1 ? leftSleeveGroup : rightSleeveGroup;

    // Machined inner shoulder collar (30 mm wide)
    const shoulderGeo = new THREE.CylinderGeometry(0.038, 0.038, 0.032, 32);
    shoulderGeo.rotateZ(Math.PI / 2);
    const shoulder = new THREE.Mesh(shoulderGeo, sleeveMat);
    shoulder.position.x = side * 0.016;
    shoulder.castShadow = true;
    targetSleeve.add(shoulder);

    // Inner chamfered flange groove
    const grooveGeo = new THREE.TorusGeometry(0.038, 0.0025, 10, 32);
    grooveGeo.rotateY(Math.PI / 2);
    const groove = new THREE.Mesh(grooveGeo, boltSteelMat);
    groove.position.x = side * 0.032;
    targetSleeve.add(groove);

    // 41.5 cm Olympic sleeve (50 mm diameter)
    const sleeveGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.415, 32);
    sleeveGeo.rotateZ(Math.PI / 2);
    const sleeve = new THREE.Mesh(sleeveGeo, sleeveMat);
    sleeve.position.x = side * 0.239;
    sleeve.castShadow = true;
    targetSleeve.add(sleeve);

    // Beveled end-cap medallion & retaining bolt
    const capGeo = new THREE.CylinderGeometry(0.0255, 0.0255, 0.012, 28);
    capGeo.rotateZ(Math.PI / 2);
    const cap = new THREE.Mesh(capGeo, boltSteelMat);
    cap.position.x = side * 0.448;
    targetSleeve.add(cap);

    // 4 × 20 kg beveled iron plates per side (total 160 kg plates + 20 kg bar = 180 kg)
    const plateWidth = 0.034;
    const plateGap = 0.003;
    for (let i = 0; i < 4; i++) {
      const p = buildPlate(plateIronMat, plateFaceMat, plateEdgeMat, boltSteelMat, plateWidth);
      p.position.x = side * (0.052 + i * (plateWidth + plateGap));
      // Slight natural rotational variation so embossed faces look authentically loaded
      p.rotation.x = side * (i === 3 ? 0.0 : i * 0.35);
      targetSleeve.add(p);
      plateGroups.push(p);
    }

    // Competition steel jaw collar locking the stack
    const collar = buildLockingCollar(boltSteelMat, darkMetalMat);
    collar.position.x = side * 0.212;
    targetSleeve.add(collar);
  });

  barbellGroup.add(leftSleeveGroup, rightSleeveGroup);
  root.add(barbellGroup);

  // ── 5. Grounded Contact Shadows beneath Barbell Plates & Platform ─────────
  const shadowGeo = new THREE.PlaneGeometry(0.62, 0.62);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMatL = new THREE.MeshBasicMaterial({
    map: pbr.contactShadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.78,
  });
  const shadowL = new THREE.Mesh(shadowGeo, shadowMatL);
  shadowL.position.set(-0.76, PLATFORM_TOP_Y + 0.002, 0.15);
  const shadowR = new THREE.Mesh(shadowGeo, shadowMatL);
  shadowR.position.set(0.76, PLATFORM_TOP_Y + 0.002, 0.15);
  root.add(shadowL, shadowR);

  // Subtle molten orange thermal bounce disc on oak platform during Stop 4 (The Fire)
  const heatBounceGeo = new THREE.PlaneGeometry(3.2, 1.9);
  heatBounceGeo.rotateX(-Math.PI / 2);
  const heatBounceMat = new THREE.MeshBasicMaterial({
    map: pbr.contactShadow,
    color: 0xff5a1f,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 0,
  });
  const heatBounce = new THREE.Mesh(heatBounceGeo, heatBounceMat);
  heatBounce.position.set(0, PLATFORM_TOP_Y + 0.004, 0.15);
  root.add(heatBounce);

  // ── 6. Dual-Mode Dust & Forge Ember Particle Field ────────────────────────
  const particleCount = isMobile ? 130 : 280;
  const pPos = new Float32Array(particleCount * 3);
  const pScale = new Float32Array(particleCount);
  const pPhase = new Float32Array(particleCount);
  const pSpeed = new Float32Array(particleCount);

  for (let i = 0; i < particleCount; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * 6.5;
    pPos[i * 3 + 1] = Math.random() * 3.8;
    pPos[i * 3 + 2] = (Math.random() - 0.5) * 7.5 - 1.0;
    pScale[i] = 0.55 + Math.random() * 1.35;
    pPhase[i] = Math.random() * Math.PI * 2;
    pSpeed[i] = 0.65 + Math.random() * 0.9;
  }

  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  dustGeo.setAttribute('aScale', new THREE.BufferAttribute(pScale, 1));
  dustGeo.setAttribute('aPhase', new THREE.BufferAttribute(pPhase, 1));
  dustGeo.setAttribute('aSpeed', new THREE.BufferAttribute(pSpeed, 1));

  const dustEmberMat = createDustEmberMaterial();
  const dustPoints = new THREE.Points(dustGeo, dustEmberMat);
  dustPoints.frustumCulled = false;
  root.add(dustPoints);

  // ── 7. Chalk Puff Release on Stop 5 (The Lift) ────────────────────────────
  const chalkCount = isMobile ? 18 : 34;
  const cPos = new Float32Array(chalkCount * 3);
  const cSeed = new Float32Array(chalkCount);
  for (let i = 0; i < chalkCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    cPos[i * 3] = side * (0.28 + Math.random() * 0.62);
    cPos[i * 3 + 1] = PLATFORM_TOP_Y + 0.08 + Math.random() * 0.14;
    cPos[i * 3 + 2] = 0.15 + (Math.random() - 0.5) * 0.18;
    cSeed[i] = Math.random();
  }
  const chalkGeo = new THREE.BufferGeometry();
  chalkGeo.setAttribute('position', new THREE.BufferAttribute(cPos, 3));
  chalkGeo.setAttribute('aSeed', new THREE.BufferAttribute(cSeed, 1));
  const chalkHazeMat = createChalkHazeMaterial();
  const chalkPoints = new THREE.Points(chalkGeo, chalkHazeMat);
  chalkPoints.frustumCulled = false;
  root.add(chalkPoints);

  // Parabolic realistic barbell whip bend (max deflection downward at outer sleeves)
  const applyBarBend = (bendAmount: number) => {
    const maxDroop = bendAmount * 0.068; // Realistic 180 kg competition whip under lift
    const halfLen = 0.655;
    const arr = shaftPosAttr.array as Float32Array;
    for (let i = 0; i < arr.length; i += 3) {
      const bx = shaftBasePositions[i];
      const by = shaftBasePositions[i + 1];
      const norm = bx / halfLen; // -1 to 1
      arr[i + 1] = by - norm * norm * maxDroop;
    }
    shaftPosAttr.needsUpdate = true;

    // Exact calculus tangent angle dy/dx = -2*droop/halfLen so sleeves join shaft seamlessly
    const droopAngle = Math.atan((2 * maxDroop) / halfLen);
    leftSleeveGroup.position.y = -maxDroop;
    leftSleeveGroup.rotation.z = droopAngle;
    rightSleeveGroup.position.y = -maxDroop;
    rightSleeveGroup.rotation.z = -droopAngle;
  };

  // Raises the entire 180 kg loaded bar smoothly from platform (0) to overhead lockout (1)
  const updateLift = (liftAmount: number) => {
    const eased = Math.min(Math.max(liftAmount, 0), 1);
    const barY = THREE.MathUtils.lerp(BAR_REST_Y, 1.92, eased);
    barbellGroup.position.y = barY;
    forgeUniforms.uForgeOrigin.value.set(0, barY, 0.15);
    heatBounceMat.opacity = forgeUniforms.uHeat.value * 0.22;

    // Contact shadows soften and widen as bar leaves the floor
    const shOpacity = THREE.MathUtils.lerp(0.78, 0.22, eased);
    shadowMatL.opacity = shOpacity;
    const shScale = THREE.MathUtils.lerp(1.0, 1.65, eased);
    shadowL.scale.setScalar(shScale);
    shadowR.scale.setScalar(shScale);

    // Subtle chalk puff as the bar clears the rubber floor
    chalkHazeMat.uniforms.uProgress.value = Math.min(Math.max(eased * 1.45, 0), 1);
  };

  const dispose = () => {
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).geometry) {
        (obj as THREE.Mesh).geometry.dispose();
      }
      const m = (obj as THREE.Mesh).material;
      if (Array.isArray(m)) m.forEach((x) => x.dispose());
      else if (m) m.dispose();
    });
  };

  return {
    root,
    barbellGroup,
    shaftMesh,
    shaftBasePositions,
    leftSleeveGroup,
    rightSleeveGroup,
    plateGroups,
    forgeUniforms,
    doorShaftMat,
    dustEmberMat,
    chalkHazeMat,
    applyBarBend,
    updateLift,
    dispose,
  };
}
