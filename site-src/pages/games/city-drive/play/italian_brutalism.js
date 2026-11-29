// SPDX-License-Identifier: GPL-2.0-or-later
// Copyright (C) 2026 Abhishek Sengar

const FACADE_INLAY_PROUD_METERS = 0.03;
const ARCH_CURVE_STEPS = 6;

const ITALIAN_TONES = Object.freeze({
  travertine: [0.82, 0.79, 0.72],
  warmTravertine: [0.78, 0.72, 0.62],
  loggiaShadow: [0.13, 0.12, 0.12],
  rossiPlaster: [0.88, 0.86, 0.80],
  terracotta: [0.66, 0.32, 0.22],
  terraceGreen: [0.26, 0.44, 0.22],
  lobbyGlow: [0.95, 0.80, 0.56]
});

const VELASCA_CONCRETE_TONES = Object.freeze([
  [0.66, 0.55, 0.48],
  [0.60, 0.56, 0.52],
  [0.70, 0.62, 0.54]
]);

const CIVILTA_ARCADE = Object.freeze({
  frontLateralMeters: 11.6,
  depthMeters: 13.0,
  podiumHeightMeters: 1.2,
  podiumStepCount: 4,
  podiumTreadMeters: 0.45,
  stepsEndClearanceMeters: 4.0,
  storeyHeightMeters: 4.2,
  lowestStoreyCount: 4,
  storeyCountRange: 3,
  frontArchesPerRow: 5,
  sideArchesPerRow: 4,
  archWidthShare: 0.62,
  archSpringShare: 0.5,
  stringCourseMeters: 0.28,
  stringCourseProjectionMeters: 0.25,
  atticHeightMeters: 2.8,
  inscriptionHeightMeters: 0.5,
  statueScale: 1.35,
  statueSetbackMeters: 1.1,
  statueEndInsetMeters: 1.0
});

const EUR_PORTICO = Object.freeze({
  frontLateralMeters: 10.6,
  porticoDepthMeters: 3.4,
  hallDepthMeters: 10.6,
  podiumHeightMeters: 1.5,
  podiumStepCount: 6,
  podiumTreadMeters: 0.4,
  pillarCount: 6,
  pillarWidthMeters: 0.95,
  pillarFrontInsetMeters: 0.25,
  lowestPillarHeightMeters: 11.0,
  pillarHeightRangeMeters: 5.0,
  entablatureHeightMeters: 3.2,
  inscriptionHeightMeters: 0.6,
  crownHallHeightMeters: 6.5,
  crownHallLengthShare: 0.62,
  crownHallInsetMeters: 1.0,
  clerestoryHeightMeters: 1.4
});

const VELASCA_TOWER = Object.freeze({
  frontLateralMeters: 13.2,
  shaftDepthMeters: 10.0,
  shaftLengthMeters: 10.0,
  lobbyHeightMeters: 4.4,
  lobbyRecessMeters: 1.4,
  storeyHeightMeters: 3.3,
  lowestShaftStoreyCount: 13,
  shaftStoreyRange: 7,
  lowestCrownStoreyCount: 5,
  crownStoreyRange: 2,
  crownOverhangMeters: 2.2,
  strutRiseMeters: 6.6,
  strutHalfThicknessMeters: 0.28,
  strutEmbedMeters: 0.4,
  sideStrutLateralOffsets: Object.freeze([2.5, 7.5]),
  ribWidthMeters: 0.55,
  ribProjectionMeters: 0.4,
  shaftRibAlongMeters: Object.freeze([-4.7, -1.6, 1.6, 4.7]),
  crownRibAlongMeters: Object.freeze([-6.9, -2.3, 2.3, 6.9]),
  shaftWindowColumns: 3,
  shaftWindowBayMeters: 3.15,
  shaftWindowWidthMeters: 2.0,
  crownWindowColumns: 3,
  crownWindowBayMeters: 4.6,
  crownWindowWidthMeters: 3.0,
  windowHeightMeters: 1.6,
  chimneyHeightMeters: 3.4,
  chimneySizeMeters: 0.9
});

const ROSSI_PORTICO = Object.freeze({
  frontLateralMeters: 10.8,
  depthMeters: 11.0,
  porticoHeightMeters: 5.4,
  porticoDepthMeters: 2.8,
  bladeThicknessMeters: 0.32,
  bladeCount: 7,
  drumRadiusMeters: 1.05,
  drumSideCount: 10,
  bandHeightMeters: 0.55,
  bandProjectionMeters: 0.15,
  storeyHeightMeters: 3.1,
  lowestStoreyCount: 3,
  storeyCountRange: 3,
  windowsPerStorey: 6,
  windowSizeMeters: 1.2,
  doorWidthMeters: 1.6,
  doorHeightMeters: 2.6
});

const HABITAT_TERRACES = Object.freeze({
  frontLateralMeters: 10.6,
  moduleAcrossMeters: 4.4,
  moduleLengthMeters: 4.4,
  moduleHeightMeters: 3.2,
  tierSetbackMeters: 2.2,
  lowestTierCount: 4,
  tierCountRange: 3,
  columnCount: 3,
  moduleChance: 0.78,
  tierShiftMeters: 0.8,
  coreRecessMeters: 1.0,
  coreLengthShare: 0.6,
  windowWidthMeters: 2.6,
  windowHeightMeters: 1.7,
  planterChance: 0.6,
  planterHeightMeters: 0.55,
  planterDepthMeters: 0.7
});

const CORVIALE_SLAB = Object.freeze({
  frontLateralMeters: 11.4,
  depthMeters: 12.0,
  pilotisHeightMeters: 4.2,
  pilotisRecessMeters: 2.2,
  pierSpacingMeters: 4.5,
  pierWidthMeters: 1.0,
  storeyHeightMeters: 3.2,
  lowerStoreyCount: 4,
  lowestUpperStoreyCount: 3,
  upperStoreyRange: 2,
  openFloorHeightMeters: 3.4,
  openFloorRecessMeters: 2.6,
  ribbonHeightMeters: 1.1,
  ribbonSillMeters: 0.9,
  ribbonEndInsetMeters: 0.8,
  stairTowerWidthMeters: 3.6,
  stairTowerProjectionMeters: 1.2,
  stairTowerDepthMeters: 3.0,
  stairTowerRiseMeters: 4.0,
  stairTowerEndInsetMeters: 3.0
});

function pushCiviltaArcadeBlock(offset, lot, place) {
  const arcade = describeCiviltaArcade(lot, place);
  const { front, along, length, stone } = arcade;
  offset = pushLotFrontSteps(offset, lot, { frontLateral: front, along, length: length - CIVILTA_ARCADE.stepsEndClearanceMeters, topHeight: CIVILTA_ARCADE.podiumHeightMeters, stepCount: CIVILTA_ARCADE.podiumStepCount, treadDepth: CIVILTA_ARCADE.podiumTreadMeters, color: stone, material: MATERIAL.MARBLE });
  offset = pushLotMass(offset, lot, { front, depth: CIVILTA_ARCADE.depthMeters, along, length, top: arcade.top, color: stone, material: MATERIAL.ASHLAR, variant: 0.55 });
  offset = pushCiviltaArcadeRows(offset, lot, arcade);
  offset = pushCiviltaStringCourses(offset, lot, arcade);
  offset = pushCiviltaAttic(offset, lot, arcade);
  for (const end of [-1, 1]) {
    offset = pushRobedMarbleFigure(offset, lot, {
      lateral: front - CIVILTA_ARCADE.statueSetbackMeters,
      along: along + end * (length * 0.5 - CIVILTA_ARCADE.statueEndInsetMeters),
      height: LOT_GROUND,
      scale: CIVILTA_ARCADE.statueScale
    });
  }
  return offset;
}

function describeCiviltaArcade(lot, place) {
  const storeyCount = CIVILTA_ARCADE.lowestStoreyCount + Math.floor(lot.primarySeed * CIVILTA_ARCADE.storeyCountRange);
  const arcadeTop = CIVILTA_ARCADE.podiumHeightMeters + storeyCount * CIVILTA_ARCADE.storeyHeightMeters;
  return {
    front: lotFrontLateral(lot, CIVILTA_ARCADE.frontLateralMeters),
    along: place.along,
    length: place.length - 0.6,
    storeyCount,
    arcadeTop,
    top: arcadeTop + CIVILTA_ARCADE.atticHeightMeters,
    stone: lot.secondarySeed > 0.5 ? ITALIAN_TONES.travertine : ITALIAN_TONES.warmTravertine
  };
}

function pushCiviltaArcadeRows(offset, lot, { front, along, length, storeyCount }) {
  const frontPlane = lotFrontPlane(lot, front);
  const depth = CIVILTA_ARCADE.depthMeters;
  for (let storey = 0; storey < storeyCount; storey++) {
    const rowBottom = CIVILTA_ARCADE.podiumHeightMeters + storey * CIVILTA_ARCADE.storeyHeightMeters;
    offset = pushArchRow(offset, lot, frontPlane, { center: along, span: length, rowBottom, archCount: CIVILTA_ARCADE.frontArchesPerRow, glowsAtCenter: storey === 0 });
    for (const end of [-1, 1]) {
      const sidePlane = lotSidePlane(lot, along + end * length * 0.5, end);
      offset = pushArchRow(offset, lot, sidePlane, { center: front + depth * 0.5, span: depth, rowBottom, archCount: CIVILTA_ARCADE.sideArchesPerRow, glowsAtCenter: false });
    }
  }
  return offset;
}

function pushArchRow(offset, lot, plane, { center, span, rowBottom, archCount, glowsAtCenter }) {
  const bayWidth = span / archCount;
  const width = bayWidth * CIVILTA_ARCADE.archWidthShare;
  const springHeight = CIVILTA_ARCADE.storeyHeightMeters * CIVILTA_ARCADE.archSpringShare;
  const centerArch = Math.floor(archCount / 2);
  for (let arch = 0; arch < archCount; arch++) {
    const archCenter = center + (arch - (archCount - 1) * 0.5) * bayWidth;
    const isGlowing = glowsAtCenter && arch === centerArch;
    offset = pushPlaneOutline(offset, lot, plane, {
      outline: archOutline({ center: archCenter, bottom: rowBottom, width, springHeight }),
      color: isGlowing ? ITALIAN_TONES.lobbyGlow : ITALIAN_TONES.loggiaShadow,
      material: isGlowing ? MATERIAL.GLOW : MATERIAL.STONE
    });
  }
  return offset;
}

function pushCiviltaStringCourses(offset, lot, { front, along, length, storeyCount, stone }) {
  const projection = CIVILTA_ARCADE.stringCourseProjectionMeters;
  for (let storey = 1; storey <= storeyCount; storey++) {
    offset = pushLotBox(offset, lot, {
      lateral: front + CIVILTA_ARCADE.depthMeters * 0.5 - projection * 0.5,
      along,
      bottom: CIVILTA_ARCADE.podiumHeightMeters + storey * CIVILTA_ARCADE.storeyHeightMeters - CIVILTA_ARCADE.stringCourseMeters,
      height: CIVILTA_ARCADE.stringCourseMeters,
      across: CIVILTA_ARCADE.depthMeters + projection,
      length: length + projection * 2,
      color: stone,
      material: MATERIAL.STONE,
      occlusion: 1.0
    });
  }
  return offset;
}

function pushCiviltaAttic(offset, lot, { front, along, length, arcadeTop, top, stone }) {
  offset = pushLotBox(offset, lot, {
    lateral: front - 0.05,
    along,
    bottom: arcadeTop + (CIVILTA_ARCADE.atticHeightMeters - CIVILTA_ARCADE.inscriptionHeightMeters) * 0.5,
    height: CIVILTA_ARCADE.inscriptionHeightMeters,
    across: 0.12,
    length: length * 0.8,
    color: STONE_TONES.bronze,
    material: MATERIAL.METAL,
    occlusion: 0.95
  });
  offset = pushLotCornice(offset, lot, { front, depth: CIVILTA_ARCADE.depthMeters, along, length, height: top, thickness: 0.6, overhang: 0.3, color: stone });
  const roofCenter = lotPoint(lot, front + CIVILTA_ARCADE.depthMeters * 0.5, along, top + 0.6);
  return pushFlatConcreteRoof(lot.vertices, offset, { x: roofCenter[0], y: roofCenter[1], z: roofCenter[2], halfAcross: CIVILTA_ARCADE.depthMeters * 0.4, halfAlong: length * 0.4, yaw: lot.yaw, color: stone });
}

function pushEurPorticoHall(offset, lot, place) {
  const hall = describeEurPortico(lot, place);
  const { front, along, length, stone, pillarTop, entablatureTop } = hall;
  const fullDepth = EUR_PORTICO.porticoDepthMeters + EUR_PORTICO.hallDepthMeters;
  const hallFront = front + EUR_PORTICO.porticoDepthMeters;
  offset = pushLotFrontSteps(offset, lot, { frontLateral: front, along, length: length - 1.0, topHeight: EUR_PORTICO.podiumHeightMeters, stepCount: EUR_PORTICO.podiumStepCount, treadDepth: EUR_PORTICO.podiumTreadMeters, color: stone, material: MATERIAL.MARBLE });
  offset = pushLotMass(offset, lot, { front, depth: fullDepth, along, length, top: EUR_PORTICO.podiumHeightMeters, color: stone, material: MATERIAL.MARBLE, variant: 0.1 });
  offset = pushLotMass(offset, lot, { front: hallFront, depth: EUR_PORTICO.hallDepthMeters, along, length: length - 0.4, bottom: EUR_PORTICO.podiumHeightMeters, top: pillarTop, color: stone, material: MATERIAL.ASHLAR, variant: 0.55 });
  offset = pushPlaneOutline(offset, lot, lotFrontPlane(lot, hallFront), {
    outline: rectangleOutline({ center: along, bottom: EUR_PORTICO.podiumHeightMeters, width: length - 2.0, height: pillarTop - EUR_PORTICO.podiumHeightMeters - 0.6 }),
    color: STONE_TONES.darkGlass,
    material: MATERIAL.METAL
  });
  offset = pushEurPillars(offset, lot, hall);
  offset = pushLotMass(offset, lot, { front, depth: fullDepth, along, length, bottom: pillarTop, top: entablatureTop, color: stone, material: MATERIAL.ASHLAR, variant: 0.55 });
  offset = pushLotBox(offset, lot, {
    lateral: front - 0.05,
    along,
    bottom: pillarTop + (EUR_PORTICO.entablatureHeightMeters - EUR_PORTICO.inscriptionHeightMeters) * 0.5,
    height: EUR_PORTICO.inscriptionHeightMeters,
    across: 0.12,
    length: length * 0.7,
    color: STONE_TONES.bronze,
    material: MATERIAL.METAL,
    occlusion: 0.95
  });
  return pushEurCrownHall(offset, lot, hall);
}

function describeEurPortico(lot, place) {
  const pillarTop = EUR_PORTICO.podiumHeightMeters + EUR_PORTICO.lowestPillarHeightMeters + lot.primarySeed * EUR_PORTICO.pillarHeightRangeMeters;
  return {
    front: lotFrontLateral(lot, EUR_PORTICO.frontLateralMeters),
    along: place.along,
    length: place.length - 0.6,
    stone: lot.secondarySeed > 0.5 ? ITALIAN_TONES.travertine : STONE_TONES.paleLimestone,
    pillarTop,
    entablatureTop: pillarTop + EUR_PORTICO.entablatureHeightMeters
  };
}

function pushEurPillars(offset, lot, { front, along, length, stone, pillarTop }) {
  const { pillarCount, pillarWidthMeters, pillarFrontInsetMeters, podiumHeightMeters } = EUR_PORTICO;
  const spacing = (length - pillarWidthMeters) / (pillarCount - 1);
  for (let pillar = 0; pillar < pillarCount; pillar++) {
    offset = pushLotBox(offset, lot, {
      lateral: front + pillarFrontInsetMeters + pillarWidthMeters * 0.5,
      along: along - (length - pillarWidthMeters) * 0.5 + pillar * spacing,
      bottom: podiumHeightMeters,
      height: pillarTop - podiumHeightMeters,
      across: pillarWidthMeters,
      length: pillarWidthMeters,
      color: stone,
      material: MATERIAL.MARBLE,
      occlusion: 0.98
    });
  }
  return offset;
}

function pushEurCrownHall(offset, lot, { front, along, length, stone, entablatureTop }) {
  const crownFront = front + EUR_PORTICO.porticoDepthMeters + EUR_PORTICO.crownHallInsetMeters;
  const crownDepth = EUR_PORTICO.hallDepthMeters - EUR_PORTICO.crownHallInsetMeters * 2;
  const crownLength = length * EUR_PORTICO.crownHallLengthShare;
  const crownTop = entablatureTop + EUR_PORTICO.crownHallHeightMeters;
  const crownTone = [stone[0] * 0.94, stone[1] * 0.94, stone[2] * 0.94];
  offset = pushLotMass(offset, lot, { front: crownFront, depth: crownDepth, along, length: crownLength, bottom: entablatureTop, top: crownTop, color: crownTone, material: MATERIAL.ASHLAR, variant: 0.55 });
  offset = pushPlaneOutline(offset, lot, lotFrontPlane(lot, crownFront), {
    outline: rectangleOutline({ center: along, bottom: crownTop - EUR_PORTICO.clerestoryHeightMeters - 1.0, width: crownLength - 1.6, height: EUR_PORTICO.clerestoryHeightMeters }),
    color: STONE_TONES.darkGlass,
    material: MATERIAL.METAL
  });
  const roofCenter = lotPoint(lot, crownFront + crownDepth * 0.5, along, crownTop);
  return pushFlatConcreteRoof(lot.vertices, offset, { x: roofCenter[0], y: roofCenter[1], z: roofCenter[2], halfAcross: crownDepth * 0.5, halfAlong: crownLength * 0.5, yaw: lot.yaw, color: crownTone });
}

function pushVelascaTower(offset, lot, place) {
  const tower = describeVelascaTower(lot, place);
  offset = pushVelascaShaft(offset, lot, tower);
  offset = pushVelascaStruts(offset, lot, tower);
  offset = pushVelascaCrown(offset, lot, tower);
  return pushVelascaRoof(offset, lot, tower);
}

function describeVelascaTower(lot, place) {
  const { lobbyHeightMeters, storeyHeightMeters, lowestShaftStoreyCount, shaftStoreyRange, lowestCrownStoreyCount, crownStoreyRange, crownOverhangMeters } = VELASCA_TOWER;
  const shaftStoreyCount = lowestShaftStoreyCount + Math.floor(lot.primarySeed * shaftStoreyRange);
  const crownStoreyCount = lowestCrownStoreyCount + Math.floor(lot.secondarySeed * crownStoreyRange);
  const shaftTop = lobbyHeightMeters + shaftStoreyCount * storeyHeightMeters;
  const front = lotFrontLateral(lot, VELASCA_TOWER.frontLateralMeters);
  return {
    front,
    along: place.along,
    shaftStoreyCount,
    crownStoreyCount,
    shaftTop,
    crownTop: shaftTop + crownStoreyCount * storeyHeightMeters,
    crownFront: front - crownOverhangMeters,
    crownDepth: VELASCA_TOWER.shaftDepthMeters + crownOverhangMeters * 2,
    crownLength: VELASCA_TOWER.shaftLengthMeters + crownOverhangMeters * 2,
    concrete: pickFromList(VELASCA_CONCRETE_TONES, lot.secondarySeed)
  };
}

function pushVelascaShaft(offset, lot, { front, along, shaftTop, shaftStoreyCount, concrete }) {
  const { shaftDepthMeters, shaftLengthMeters, lobbyHeightMeters, lobbyRecessMeters, storeyHeightMeters, strutRiseMeters } = VELASCA_TOWER;
  offset = pushLotMass(offset, lot, { front: front + lobbyRecessMeters, depth: shaftDepthMeters - lobbyRecessMeters, along, length: shaftLengthMeters - 1.0, top: lobbyHeightMeters, color: STONE_TONES.darkGlass, material: MATERIAL.METAL, variant: 0.3 });
  offset = pushLotBox(offset, lot, { lateral: front + lobbyRecessMeters - 0.06, along, bottom: 0.4, height: 3.0, across: 0.1, length: shaftLengthMeters - 3.0, color: ITALIAN_TONES.lobbyGlow, material: MATERIAL.GLOW, occlusion: 1.0 });
  offset = pushLotMass(offset, lot, { front, depth: shaftDepthMeters, along, length: shaftLengthMeters, bottom: lobbyHeightMeters, top: shaftTop, color: concrete, material: MATERIAL.PLASTER, variant: PLASTER_PANEL_VARIANT });
  offset = pushLotWindowRows(offset, lot, lotFrontPlane(lot, front), {
    center: along,
    firstSill: lobbyHeightMeters + 0.9,
    storeyCount: shaftStoreyCount,
    storeyHeight: storeyHeightMeters,
    columnCount: VELASCA_TOWER.shaftWindowColumns,
    bayWidth: VELASCA_TOWER.shaftWindowBayMeters,
    windowWidth: VELASCA_TOWER.shaftWindowWidthMeters,
    windowHeight: VELASCA_TOWER.windowHeightMeters
  });
  for (const ribAlong of VELASCA_TOWER.shaftRibAlongMeters) {
    offset = pushVelascaRib(offset, lot, { faceLateral: front, along: along + ribAlong, bottom: 0, top: shaftTop - strutRiseMeters, concrete });
  }
  return offset;
}

function pushVelascaRib(offset, lot, { faceLateral, along, bottom, top, concrete }) {
  const { ribWidthMeters, ribProjectionMeters } = VELASCA_TOWER;
  return pushLotBox(offset, lot, { lateral: faceLateral - ribProjectionMeters * 0.5 + 0.05, along, bottom, height: top - bottom, across: ribProjectionMeters + 0.1, length: ribWidthMeters, color: concrete, material: MATERIAL.PLASTER, variant: PLASTER_PANEL_VARIANT, occlusion: 0.98 });
}

function pushVelascaStruts(offset, lot, { front, along, shaftTop, concrete }) {
  const { shaftLengthMeters, crownOverhangMeters, strutRiseMeters, strutHalfThicknessMeters, strutEmbedMeters, sideStrutLateralOffsets } = VELASCA_TOWER;
  const strutSurface = { color: concrete, material: MATERIAL.PLASTER, variant: PLASTER_PANEL_VARIANT };
  const strutBottom = shaftTop - strutRiseMeters;
  const strutTop = shaftTop + strutEmbedMeters;
  const half = strutHalfThicknessMeters;
  for (const ribAlong of VELASCA_TOWER.shaftRibAlongMeters) {
    offset = pushLotFrustum(offset, lot, {
      lower: { lateral: front - VELASCA_TOWER.ribProjectionMeters + half, along: along + ribAlong, height: strutBottom, halfAcross: half, halfLength: half },
      upper: { lateral: front - crownOverhangMeters + half + 0.1, along: along + ribAlong, height: strutTop, halfAcross: half, halfLength: half },
      ...strutSurface
    });
  }
  for (const end of [-1, 1]) {
    for (const lateralOffset of sideStrutLateralOffsets) {
      offset = pushLotFrustum(offset, lot, {
        lower: { lateral: front + lateralOffset, along: along + end * (shaftLengthMeters * 0.5 - half + 0.1), height: strutBottom, halfAcross: half, halfLength: half },
        upper: { lateral: front + lateralOffset, along: along + end * (shaftLengthMeters * 0.5 + crownOverhangMeters - half - 0.1), height: strutTop, halfAcross: half, halfLength: half },
        ...strutSurface
      });
    }
  }
  return offset;
}

function pushVelascaCrown(offset, lot, { along, shaftTop, crownTop, crownFront, crownDepth, crownLength, crownStoreyCount, concrete }) {
  offset = pushLotMass(offset, lot, { front: crownFront, depth: crownDepth, along, length: crownLength, bottom: shaftTop, top: crownTop, color: concrete, material: MATERIAL.PLASTER, variant: PLASTER_PANEL_VARIANT });
  offset = pushLotWindowRows(offset, lot, lotFrontPlane(lot, crownFront), {
    center: along,
    firstSill: shaftTop + 0.9,
    storeyCount: crownStoreyCount,
    storeyHeight: VELASCA_TOWER.storeyHeightMeters,
    columnCount: VELASCA_TOWER.crownWindowColumns,
    bayWidth: VELASCA_TOWER.crownWindowBayMeters,
    windowWidth: VELASCA_TOWER.crownWindowWidthMeters,
    windowHeight: VELASCA_TOWER.windowHeightMeters
  });
  for (const ribAlong of VELASCA_TOWER.crownRibAlongMeters) {
    offset = pushVelascaRib(offset, lot, { faceLateral: crownFront, along: along + ribAlong, bottom: shaftTop, top: crownTop + 0.6, concrete });
  }
  return offset;
}

function pushVelascaRoof(offset, lot, { along, crownTop, crownFront, crownDepth, crownLength, concrete }) {
  const roofCenter = lotPoint(lot, crownFront + crownDepth * 0.5, along, crownTop);
  offset = pushFlatConcreteRoof(lot.vertices, offset, { x: roofCenter[0], y: roofCenter[1], z: roofCenter[2], halfAcross: crownDepth * 0.5, halfAlong: crownLength * 0.5, yaw: lot.yaw, color: concrete });
  const chimneyTone = [concrete[0] * 0.7, concrete[1] * 0.7, concrete[2] * 0.7];
  for (const end of [-1, 1]) {
    offset = pushLotBox(offset, lot, {
      lateral: crownFront + crownDepth * 0.3,
      along: along + end * crownLength * 0.32,
      bottom: crownTop,
      height: VELASCA_TOWER.chimneyHeightMeters,
      across: VELASCA_TOWER.chimneySizeMeters,
      length: VELASCA_TOWER.chimneySizeMeters,
      color: chimneyTone,
      material: MATERIAL.PLASTER,
      variant: PLASTER_PANEL_VARIANT
    });
  }
  return offset;
}

function pushRossiPorticoBlock(offset, lot, place) {
  const block = describeRossiPortico(lot, place);
  offset = pushRossiPortico(offset, lot, block);
  offset = pushRossiUpperBody(offset, lot, block);
  const roofCenter = lotPoint(lot, block.front + ROSSI_PORTICO.depthMeters * 0.5, block.along, block.top);
  return pushFlatConcreteRoof(lot.vertices, offset, { x: roofCenter[0], y: roofCenter[1], z: roofCenter[2], halfAcross: ROSSI_PORTICO.depthMeters * 0.5, halfAlong: block.length * 0.5, yaw: lot.yaw, color: ITALIAN_TONES.rossiPlaster });
}

function describeRossiPortico(lot, place) {
  const storeyCount = ROSSI_PORTICO.lowestStoreyCount + Math.floor(lot.primarySeed * ROSSI_PORTICO.storeyCountRange);
  const upperBottom = ROSSI_PORTICO.porticoHeightMeters + ROSSI_PORTICO.bandHeightMeters;
  return {
    front: lotFrontLateral(lot, ROSSI_PORTICO.frontLateralMeters),
    along: place.along,
    length: place.length - 0.6,
    storeyCount,
    upperBottom,
    top: upperBottom + storeyCount * ROSSI_PORTICO.storeyHeightMeters,
    accent: lot.secondarySeed > 0.4 ? ITALIAN_TONES.terracotta : STONE_TONES.copper
  };
}

function pushRossiPortico(offset, lot, { front, along, length, accent }) {
  const { depthMeters, porticoHeightMeters, porticoDepthMeters, bladeThicknessMeters, bladeCount, drumRadiusMeters, drumSideCount, bandHeightMeters, bandProjectionMeters } = ROSSI_PORTICO;
  const recessFront = front + porticoDepthMeters;
  offset = pushLotMass(offset, lot, { front: recessFront, depth: depthMeters - porticoDepthMeters, along, length, top: porticoHeightMeters, color: ITALIAN_TONES.loggiaShadow, material: MATERIAL.STONE, variant: 0.1 });
  offset = pushPlaneOutline(offset, lot, lotFrontPlane(lot, recessFront), {
    outline: rectangleOutline({ center: along, bottom: 0, width: ROSSI_PORTICO.doorWidthMeters, height: ROSSI_PORTICO.doorHeightMeters }),
    color: ITALIAN_TONES.lobbyGlow,
    material: MATERIAL.GLOW
  });
  const bladeSpacing = length / (bladeCount - 1);
  for (let blade = 1; blade < bladeCount - 1; blade++) {
    offset = pushLotBox(offset, lot, { lateral: front + porticoDepthMeters * 0.5, along: along - length * 0.5 + blade * bladeSpacing, bottom: 0, height: porticoHeightMeters, across: porticoDepthMeters, length: bladeThicknessMeters, color: ITALIAN_TONES.rossiPlaster, material: MATERIAL.PLASTER, variant: 0.1, occlusion: 0.97 });
  }
  for (const end of [-1, 1]) {
    const drumCenter = lotPoint(lot, front + drumRadiusMeters + 0.1, along + end * (length * 0.5 - drumRadiusMeters), 0);
    offset = pushOctagonalPrism(lot.vertices, offset, { x: drumCenter[0], y: drumCenter[1], z: drumCenter[2], bottom: -FOUNDATION_DEPTH, top: porticoHeightMeters, radius: drumRadiusMeters, sideCount: drumSideCount, color: ITALIAN_TONES.rossiPlaster, material: MATERIAL.PLASTER, variant: 0.1 });
  }
  return pushLotMass(offset, lot, { front: front - bandProjectionMeters, depth: depthMeters + bandProjectionMeters, along, length: length + bandProjectionMeters * 2, bottom: porticoHeightMeters, top: porticoHeightMeters + bandHeightMeters, color: accent, material: MATERIAL.PLASTER, variant: 0.1, occlusion: 1.0 });
}

function pushRossiUpperBody(offset, lot, { front, along, length, storeyCount, upperBottom, top }) {
  offset = pushLotMass(offset, lot, { front, depth: ROSSI_PORTICO.depthMeters, along, length, bottom: upperBottom, top, color: ITALIAN_TONES.rossiPlaster, material: MATERIAL.PLASTER, variant: PLASTER_PANEL_VARIANT });
  const bayWidth = length / ROSSI_PORTICO.windowsPerStorey;
  return pushLotWindowRows(offset, lot, lotFrontPlane(lot, front), {
    center: along,
    firstSill: upperBottom + (ROSSI_PORTICO.storeyHeightMeters - ROSSI_PORTICO.windowSizeMeters) * 0.5,
    storeyCount,
    storeyHeight: ROSSI_PORTICO.storeyHeightMeters,
    columnCount: ROSSI_PORTICO.windowsPerStorey,
    bayWidth,
    windowWidth: ROSSI_PORTICO.windowSizeMeters,
    windowHeight: ROSSI_PORTICO.windowSizeMeters
  });
}

function pushHabitatTerraces(offset, lot, place) {
  const terraces = describeHabitatTerraces(lot, place);
  offset = pushHabitatCore(offset, lot, terraces);
  const rng = makeRng(lot.segIndex * 977 + (lot.side + 1) * 31);
  for (let tier = 0; tier < terraces.tierCount; tier++) {
    for (let column = 0; column < HABITAT_TERRACES.columnCount; column++) {
      const isPresent = tier === 0 || rng() < HABITAT_TERRACES.moduleChance;
      if (!isPresent) continue;
      offset = pushHabitatModule(offset, lot, terraces, { tier, column, rng });
    }
  }
  return offset;
}

function describeHabitatTerraces(lot, place) {
  return {
    front: lotFrontLateral(lot, HABITAT_TERRACES.frontLateralMeters),
    along: place.along,
    tierCount: HABITAT_TERRACES.lowestTierCount + Math.floor(lot.primarySeed * HABITAT_TERRACES.tierCountRange),
    concrete: pickFromList(BRUTALIST_CONCRETE_TONES, lot.secondarySeed)
  };
}

function pushHabitatCore(offset, lot, { front, along, tierCount, concrete }) {
  const { tierSetbackMeters, moduleAcrossMeters, moduleLengthMeters, moduleHeightMeters, columnCount, coreRecessMeters, coreLengthShare } = HABITAT_TERRACES;
  const coreBack = front + (tierCount - 1) * tierSetbackMeters + moduleAcrossMeters;
  const coreLength = columnCount * moduleLengthMeters * coreLengthShare;
  const coreTone = [concrete[0] * 0.9, concrete[1] * 0.9, concrete[2] * 0.9];
  for (let tier = 0; tier < tierCount; tier++) {
    const coreFront = front + tier * tierSetbackMeters + coreRecessMeters;
    offset = pushLotMass(offset, lot, { front: coreFront, depth: coreBack - coreFront, along, length: coreLength, top: (tier + 1) * moduleHeightMeters, color: coreTone, material: MATERIAL.PLASTER, variant: PLASTER_PANEL_VARIANT });
  }
  return offset;
}

function pushHabitatModule(offset, lot, { front, along, concrete }, { tier, column, rng }) {
  const { moduleAcrossMeters, moduleLengthMeters, moduleHeightMeters, tierSetbackMeters, columnCount, tierShiftMeters } = HABITAT_TERRACES;
  const moduleFront = front + tier * tierSetbackMeters;
  const tierShift = (tier % 2 === 0 ? -1 : 1) * tierShiftMeters;
  const moduleAlong = along + (column - (columnCount - 1) * 0.5) * moduleLengthMeters + tierShift;
  const bottom = tier === 0 ? -FOUNDATION_DEPTH : tier * moduleHeightMeters;
  const top = (tier + 1) * moduleHeightMeters;
  const tone = pickFromList(BRUTALIST_CONCRETE_TONES, rng());
  offset = pushLotMass(offset, lot, { front: moduleFront, depth: moduleAcrossMeters, along: moduleAlong, length: moduleLengthMeters - 0.1, bottom, top, color: tone, material: MATERIAL.PLASTER, variant: PLASTER_PANEL_VARIANT });
  offset = pushPlaneOutline(offset, lot, lotFrontPlane(lot, moduleFront), {
    outline: rectangleOutline({ center: moduleAlong, bottom: top - moduleHeightMeters + 0.7, width: HABITAT_TERRACES.windowWidthMeters, height: HABITAT_TERRACES.windowHeightMeters }),
    color: STONE_TONES.darkGlass,
    material: MATERIAL.METAL
  });
  if (rng() >= HABITAT_TERRACES.planterChance) return offset;
  return pushLotBox(offset, lot, {
    lateral: moduleFront + HABITAT_TERRACES.planterDepthMeters * 0.5 + 0.1,
    along: moduleAlong,
    bottom: top,
    height: HABITAT_TERRACES.planterHeightMeters,
    across: HABITAT_TERRACES.planterDepthMeters,
    length: moduleLengthMeters - 0.6,
    color: ITALIAN_TONES.terraceGreen,
    material: MATERIAL.FOLIAGE,
    variant: 0.1,
    occlusion: 0.9
  });
}

function pushCorvialeSlab(offset, lot, place) {
  const slab = describeCorvialeSlab(lot, place);
  offset = pushCorvialeRecessedFloor(offset, lot, slab, { bottom: 0, height: CORVIALE_SLAB.pilotisHeightMeters, recess: CORVIALE_SLAB.pilotisRecessMeters, recessColor: STONE_TONES.darkGlass, recessMaterial: MATERIAL.METAL });
  offset = pushCorvialeBody(offset, lot, slab, { bottom: CORVIALE_SLAB.pilotisHeightMeters, storeyCount: CORVIALE_SLAB.lowerStoreyCount, accent: MEGASTRUCTURE_TONES.ribbonBlue });
  offset = pushCorvialeRecessedFloor(offset, lot, slab, { bottom: slab.openFloorBottom, height: CORVIALE_SLAB.openFloorHeightMeters, recess: CORVIALE_SLAB.openFloorRecessMeters, recessColor: ITALIAN_TONES.loggiaShadow, recessMaterial: MATERIAL.STONE });
  offset = pushCorvialeBody(offset, lot, slab, { bottom: slab.upperBottom, storeyCount: slab.upperStoreyCount, accent: MEGASTRUCTURE_TONES.signalRed });
  offset = pushCorvialeStairTowers(offset, lot, slab);
  const roofCenter = lotPoint(lot, slab.front + CORVIALE_SLAB.depthMeters * 0.5, slab.along, slab.top);
  return pushFlatConcreteRoof(lot.vertices, offset, { x: roofCenter[0], y: roofCenter[1], z: roofCenter[2], halfAcross: CORVIALE_SLAB.depthMeters * 0.5, halfAlong: slab.length * 0.5, yaw: lot.yaw, color: slab.concrete });
}

function describeCorvialeSlab(lot, place) {
  const { pilotisHeightMeters, storeyHeightMeters, lowerStoreyCount, openFloorHeightMeters, lowestUpperStoreyCount, upperStoreyRange } = CORVIALE_SLAB;
  const openFloorBottom = pilotisHeightMeters + lowerStoreyCount * storeyHeightMeters;
  const upperBottom = openFloorBottom + openFloorHeightMeters;
  const upperStoreyCount = lowestUpperStoreyCount + Math.floor(lot.primarySeed * upperStoreyRange);
  return {
    front: lotFrontLateral(lot, CORVIALE_SLAB.frontLateralMeters),
    along: place.along,
    length: place.length - 0.6,
    openFloorBottom,
    upperBottom,
    upperStoreyCount,
    top: upperBottom + upperStoreyCount * storeyHeightMeters,
    concrete: pickFromList(BRUTALIST_CONCRETE_TONES, lot.secondarySeed)
  };
}

function pushCorvialeRecessedFloor(offset, lot, { front, along, length, concrete }, { bottom, height, recess, recessColor, recessMaterial }) {
  const { depthMeters, pierSpacingMeters, pierWidthMeters } = CORVIALE_SLAB;
  const recessBottom = bottom === 0 ? -FOUNDATION_DEPTH : bottom;
  offset = pushLotMass(offset, lot, { front: front + recess, depth: depthMeters - recess, along, length: length - 0.4, bottom: recessBottom, top: bottom + height, color: recessColor, material: recessMaterial, variant: 0.3 });
  const pierCount = Math.floor((length - pierWidthMeters) / pierSpacingMeters) + 1;
  const pierSpan = (pierCount - 1) * pierSpacingMeters;
  for (let pier = 0; pier < pierCount; pier++) {
    offset = pushLotBox(offset, lot, { lateral: front + depthMeters * 0.5, along: along - pierSpan * 0.5 + pier * pierSpacingMeters, bottom, height, across: depthMeters, length: pierWidthMeters, color: concrete, material: MATERIAL.PLASTER, variant: PLASTER_PANEL_VARIANT, occlusion: 0.97 });
  }
  return offset;
}

function pushCorvialeBody(offset, lot, slab, { bottom, storeyCount, accent }) {
  const { front, along, length, concrete } = slab;
  const { depthMeters, storeyHeightMeters, ribbonHeightMeters, ribbonSillMeters, ribbonEndInsetMeters } = CORVIALE_SLAB;
  offset = pushLotMass(offset, lot, { front, depth: depthMeters, along, length, bottom, top: bottom + storeyCount * storeyHeightMeters, color: concrete, material: MATERIAL.PLASTER, variant: PLASTER_PANEL_VARIANT });
  offset = pushLotWindowRows(offset, lot, lotFrontPlane(lot, front), {
    center: along,
    firstSill: bottom + ribbonSillMeters,
    storeyCount,
    storeyHeight: storeyHeightMeters,
    columnCount: 1,
    bayWidth: 0,
    windowWidth: length - ribbonEndInsetMeters * 2,
    windowHeight: ribbonHeightMeters
  });
  return pushCorvialeStripPanels(offset, lot, slab, { bottom, storeyCount, accent });
}

function pushCorvialeStairTowers(offset, lot, { front, along, length, top, concrete }) {
  const { stairTowerWidthMeters, stairTowerProjectionMeters, stairTowerDepthMeters, stairTowerRiseMeters, stairTowerEndInsetMeters } = CORVIALE_SLAB;
  const towerTone = [concrete[0] * 0.92, concrete[1] * 0.92, concrete[2] * 0.92];
  for (const end of [-1, 1]) {
    offset = pushLotMass(offset, lot, {
      front: front - stairTowerProjectionMeters,
      depth: stairTowerDepthMeters,
      along: along + end * (length * 0.5 - stairTowerEndInsetMeters),
      length: stairTowerWidthMeters,
      top: top + stairTowerRiseMeters,
      color: towerTone,
      material: MATERIAL.PLASTER,
      variant: PLASTER_PANEL_VARIANT
    });
  }
  return offset;
}

function lotFrontPlane(lot, faceLateral) {
  const lateral = faceLateral - FACADE_INLAY_PROUD_METERS;
  return {
    pointAt: (along, height) => lotPoint(lot, lateral, along, height),
    outward: [-lot.rightX * lot.side, 0, -lot.rightZ * lot.side]
  };
}

function lotSidePlane(lot, faceAlong, end) {
  const along = faceAlong + end * FACADE_INLAY_PROUD_METERS;
  return {
    pointAt: (lateral, height) => lotPoint(lot, lateral, along, height),
    outward: [lot.forwardX * end, 0, lot.forwardZ * end]
  };
}

function pushPlaneOutline(offset, lot, { pointAt, outward }, { outline, color, material, variant = 0.1, occlusion = 0.95 }) {
  const corners = outline.map(([across, height]) => pointAt(across, height));
  const surface = { color, material, variant, occlusion };
  for (let corner = 1; corner < corners.length - 1; corner++) {
    offset = pushFacingTriangle(lot.vertices, offset, corners[0], corners[corner], corners[corner + 1], outward, surface);
  }
  return offset;
}

function rectangleOutline({ center, bottom, width, height }) {
  const halfWidth = width * 0.5;
  return [[center - halfWidth, bottom], [center + halfWidth, bottom], [center + halfWidth, bottom + height], [center - halfWidth, bottom + height]];
}

function archOutline({ center, bottom, width, springHeight }) {
  const halfWidth = width * 0.5;
  const outline = [[center - halfWidth, bottom], [center + halfWidth, bottom]];
  for (let step = 0; step <= ARCH_CURVE_STEPS; step++) {
    const angle = (step / ARCH_CURVE_STEPS) * Math.PI;
    outline.push([center + Math.cos(angle) * halfWidth, bottom + springHeight + Math.sin(angle) * halfWidth]);
  }
  return outline;
}

function pushLotWindowRows(offset, lot, plane, { center, firstSill, storeyCount, storeyHeight, columnCount, bayWidth, windowWidth, windowHeight, color = STONE_TONES.darkGlass }) {
  for (let storey = 0; storey < storeyCount; storey++) {
    for (let column = 0; column < columnCount; column++) {
      offset = pushPlaneOutline(offset, lot, plane, {
        outline: rectangleOutline({ center: center + (column - (columnCount - 1) * 0.5) * bayWidth, bottom: firstSill + storey * storeyHeight, width: windowWidth, height: windowHeight }),
        color,
        material: MATERIAL.METAL
      });
    }
  }
  return offset;
}

function pushLotFrustum(offset, lot, { lower, upper, color, material, variant = 0.1, occlusion = 0.96 }) {
  const ringCorners = ({ lateral, along, height, halfAcross, halfLength }) => [
    lotPoint(lot, lateral - halfAcross, along - halfLength, height),
    lotPoint(lot, lateral + halfAcross, along - halfLength, height),
    lotPoint(lot, lateral + halfAcross, along + halfLength, height),
    lotPoint(lot, lateral - halfAcross, along + halfLength, height)
  ];
  return pushEightCornerSolid(lot.vertices, offset, [...ringCorners(lower), ...ringCorners(upper)], { color, material, variant, occlusion });
}
