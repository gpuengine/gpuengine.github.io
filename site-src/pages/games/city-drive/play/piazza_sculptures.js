// SPDX-License-Identifier: GPL-2.0-or-later
// Copyright (C) 2026 Abhishek Sengar

const PIAZZA_SCULPTURE_SEGMENTS_IN_BLOCK = Object.freeze([6, 15]);
const PIAZZA_SCULPTURE_CURB_OFFSET_METERS = 2.7;
const SPHERE_FACET_SLICES = 10;
const SPHERE_FACET_STACKS = 6;

const SCULPTURE_TONES = Object.freeze({
  bronze: [0.40, 0.29, 0.18],
  patina: [0.30, 0.44, 0.38],
  gilded: [0.95, 0.74, 0.36],
  marble: [0.90, 0.89, 0.86],
  travertine: [0.80, 0.76, 0.68],
  plinth: [0.62, 0.60, 0.56],
  concrete: [0.58, 0.57, 0.54],
  rosso: [0.62, 0.14, 0.12]
});

const OBELISK = Object.freeze({ lowerStepWidthMeters: 2.0, lowerStepHeightMeters: 0.4, upperStepWidthMeters: 1.5, upperStepHeightMeters: 0.6, shaftHeightMeters: 6.5, shaftBaseHalfMeters: 0.42, shaftTopHalfMeters: 0.26, pyramidionHeightMeters: 0.7 });
const ROBED_FIGURE = Object.freeze({ plinthWidthMeters: 1.0, plinthHeightMeters: 1.6, robeHeightMeters: 1.35, robeBaseHalf: [0.36, 0.3], robeWaistHalf: [0.22, 0.19], chestHeightMeters: 0.45, shoulderHalf: [0.17, 0.3], headRadiusMeters: 0.17, armHalfMeters: 0.065, armReachMeters: [0.28, 0.15], armRiseMeters: 0.6 });
const HORSE_AND_RIDER = Object.freeze({ plinthSize: [1.2, 1.3, 2.6], bodySize: [0.7, 0.8, 1.9], legHeightMeters: 1.1, legSizeMeters: 0.18, legInset: [0.22, 0.7], neckRiseMeters: 0.75, neckReachMeters: 0.45, headSize: [0.28, 0.3, 0.55], riderTorsoHeightMeters: 0.8, riderArmSpanMeters: 1.4, riderHeadRadiusMeters: 0.16, riderLegLengthMeters: 0.6 });
const MONOLITH_ARCH = Object.freeze({ baseSize: [1.6, 0.3, 3.8], pierSize: [0.8, 4.2, 0.8], pierAlongMeters: 1.2, lintelSize: [1.0, 0.9, 3.6], lintelShiftMeters: 0.3, cubeSizeMeters: 0.8 });

const PIAZZA_SCULPTURES = Object.freeze([
  pushTravertineObelisk,
  pushRobedMarbleFigure,
  pushBronzeHorseAndRider,
  pushConcreteMonolithArch
]);

function pushPiazzaSculpture(offset, lot) {
  if (!PIAZZA_SCULPTURE_SEGMENTS_IN_BLOCK.includes(lot.inBlockIdx)) return offset;
  const blockNumber = Math.floor(lot.segIndex / MANHATTAN_BLOCK_PERIOD);
  if (isNearOverBridge(blockNumber, lot.inBlockIdx)) return offset;
  const architecture = frontageDistrictForBlock(blockNumber, lot.district);
  if (seededRandom(lot.segIndex * 4.13 + lot.side * 9.7) >= (architecture.sculptureChance || 0)) return offset;
  const pushSculpture = pickFromList(PIAZZA_SCULPTURES, seededRandom(lot.segIndex * 6.71 + lot.side * 3.3));
  return pushSculpture(offset, lot, { lateral: lot.roadHalfWidth + PIAZZA_SCULPTURE_CURB_OFFSET_METERS, along: SEG_LENGTH * 0.5, height: LOT_GROUND });
}

function pushTravertineObelisk(offset, lot, base) {
  const obelisk = OBELISK;
  offset = pushSculpturePlinth(offset, lot, base, { width: obelisk.lowerStepWidthMeters, length: obelisk.lowerStepWidthMeters, height: obelisk.lowerStepHeightMeters, color: SCULPTURE_TONES.plinth });
  const upperBase = { ...base, height: base.height + obelisk.lowerStepHeightMeters };
  offset = pushSculpturePlinth(offset, lot, upperBase, { width: obelisk.upperStepWidthMeters, length: obelisk.upperStepWidthMeters, height: obelisk.upperStepHeightMeters, color: SCULPTURE_TONES.travertine });
  const shaftBottom = upperBase.height + obelisk.upperStepHeightMeters;
  const shaftTop = shaftBottom + obelisk.shaftHeightMeters;
  offset = pushLotFrustum(offset, lot, {
    lower: { lateral: base.lateral, along: base.along, height: shaftBottom, halfAcross: obelisk.shaftBaseHalfMeters, halfLength: obelisk.shaftBaseHalfMeters },
    upper: { lateral: base.lateral, along: base.along, height: shaftTop, halfAcross: obelisk.shaftTopHalfMeters, halfLength: obelisk.shaftTopHalfMeters },
    color: SCULPTURE_TONES.travertine,
    material: MATERIAL.ASHLAR,
    variant: 0.55
  });
  return pushLotFrustum(offset, lot, {
    lower: { lateral: base.lateral, along: base.along, height: shaftTop, halfAcross: obelisk.shaftTopHalfMeters, halfLength: obelisk.shaftTopHalfMeters },
    upper: { lateral: base.lateral, along: base.along, height: shaftTop + obelisk.pyramidionHeightMeters, halfAcross: 0.02, halfLength: 0.02 },
    color: SCULPTURE_TONES.gilded,
    material: MATERIAL.METAL
  });
}

function pushRobedMarbleFigure(offset, lot, { lateral, along, height, scale = 1 }) {
  const figure = ROBED_FIGURE;
  const marble = { color: SCULPTURE_TONES.marble, material: MATERIAL.MARBLE };
  offset = pushSculpturePlinth(offset, lot, { lateral, along, height }, { width: figure.plinthWidthMeters * scale, length: figure.plinthWidthMeters * scale, height: figure.plinthHeightMeters * scale, color: SCULPTURE_TONES.travertine });
  const robeBottom = height + figure.plinthHeightMeters * scale;
  const waist = robeBottom + figure.robeHeightMeters * scale;
  const shoulders = waist + figure.chestHeightMeters * scale;
  const ring = (ringHeight, [halfAcross, halfLength]) => ({ lateral, along, height: ringHeight, halfAcross: halfAcross * scale, halfLength: halfLength * scale });
  offset = pushLotFrustum(offset, lot, { lower: ring(robeBottom, figure.robeBaseHalf), upper: ring(waist, figure.robeWaistHalf), ...marble });
  offset = pushLotFrustum(offset, lot, { lower: ring(waist, figure.robeWaistHalf), upper: ring(shoulders, figure.shoulderHalf), ...marble });
  const headRadius = figure.headRadiusMeters * scale;
  offset = pushFacetedSphere(lot.vertices, offset, { center: lotPoint(lot, lateral, along, shoulders + headRadius * 1.1), radius: headRadius, ...marble });
  const [armAlong, armReach] = figure.armReachMeters;
  const armHalf = figure.armHalfMeters * scale;
  return pushLotFrustum(offset, lot, {
    lower: { lateral, along: along + armAlong * scale, height: shoulders - armHalf * 2, halfAcross: armHalf, halfLength: armHalf },
    upper: { lateral: lateral - armReach * scale, along: along + (armAlong + armReach) * scale, height: shoulders + figure.armRiseMeters * scale, halfAcross: armHalf, halfLength: armHalf },
    ...marble
  });
}

function pushBronzeHorseAndRider(offset, lot, base) {
  const statue = HORSE_AND_RIDER;
  const [plinthAcross, plinthHeight, plinthLength] = statue.plinthSize;
  offset = pushSculpturePlinth(offset, lot, base, { width: plinthAcross, length: plinthLength, height: plinthHeight, color: SCULPTURE_TONES.travertine });
  const metal = { color: lot.primarySeed > 0.5 ? SCULPTURE_TONES.bronze : SCULPTURE_TONES.patina, material: MATERIAL.METAL };
  const hoofHeight = base.height + plinthHeight;
  offset = pushHorseLegs(offset, lot, base, hoofHeight, metal);
  const [bodyAcross, bodyHeight, bodyLength] = statue.bodySize;
  const bodyBottom = hoofHeight + statue.legHeightMeters;
  const bodyTop = bodyBottom + bodyHeight;
  offset = pushLotBox(offset, lot, { lateral: base.lateral, along: base.along, bottom: bodyBottom, height: bodyHeight, across: bodyAcross, length: bodyLength, ...metal });
  offset = pushHorseNeckAndHead(offset, lot, base, bodyTop, metal);
  return pushMariniRider(offset, lot, base, bodyTop, metal);
}

function pushHorseLegs(offset, lot, base, hoofHeight, metal) {
  const statue = HORSE_AND_RIDER;
  const [acrossInset, alongInset] = statue.legInset;
  for (const acrossSign of [-1, 1]) {
    for (const alongSign of [-1, 1]) {
      offset = pushLotBox(offset, lot, { lateral: base.lateral + acrossSign * acrossInset, along: base.along + alongSign * alongInset, bottom: hoofHeight, height: statue.legHeightMeters + 0.1, across: statue.legSizeMeters, length: statue.legSizeMeters, ...metal });
    }
  }
  return offset;
}

function pushHorseNeckAndHead(offset, lot, base, bodyTop, metal) {
  const statue = HORSE_AND_RIDER;
  const neckAlong = base.along + statue.bodySize[2] * 0.5 - 0.2;
  const headAlong = neckAlong + statue.neckReachMeters;
  const headBottom = bodyTop + statue.neckRiseMeters - statue.headSize[1] * 0.5;
  offset = pushLotFrustum(offset, lot, {
    lower: { lateral: base.lateral, along: neckAlong, height: bodyTop - 0.3, halfAcross: 0.2, halfLength: 0.24 },
    upper: { lateral: base.lateral, along: headAlong, height: bodyTop + statue.neckRiseMeters, halfAcross: 0.15, halfLength: 0.16 },
    ...metal
  });
  const [headAcross, headHeight, headLength] = statue.headSize;
  return pushLotBox(offset, lot, { lateral: base.lateral, along: headAlong + headLength * 0.3, bottom: headBottom, height: headHeight, across: headAcross, length: headLength, ...metal });
}

function pushMariniRider(offset, lot, base, bodyTop, metal) {
  const statue = HORSE_AND_RIDER;
  const seatAlong = base.along - 0.15;
  const shoulders = bodyTop + statue.riderTorsoHeightMeters;
  offset = pushLotFrustum(offset, lot, {
    lower: { lateral: base.lateral, along: seatAlong, height: bodyTop - 0.05, halfAcross: 0.2, halfLength: 0.16 },
    upper: { lateral: base.lateral, along: seatAlong - 0.12, height: shoulders, halfAcross: 0.17, halfLength: 0.13 },
    ...metal
  });
  offset = pushLotBox(offset, lot, { lateral: base.lateral, along: seatAlong - 0.1, bottom: shoulders - 0.2, height: 0.12, across: statue.riderArmSpanMeters, length: 0.12, ...metal });
  offset = pushFacetedSphere(lot.vertices, offset, { center: lotPoint(lot, base.lateral, seatAlong - 0.14, shoulders + statue.riderHeadRadiusMeters * 1.1), radius: statue.riderHeadRadiusMeters, ...metal });
  for (const acrossSign of [-1, 1]) {
    offset = pushLotBox(offset, lot, { lateral: base.lateral + acrossSign * (statue.bodySize[0] * 0.5 + 0.06), along: seatAlong + 0.1, bottom: bodyTop - statue.riderLegLengthMeters, height: statue.riderLegLengthMeters, across: 0.12, length: 0.16, ...metal });
  }
  return offset;
}

function pushConcreteMonolithArch(offset, lot, base) {
  const arch = MONOLITH_ARCH;
  const concrete = { color: SCULPTURE_TONES.concrete, material: MATERIAL.PLASTER, variant: PLASTER_PANEL_VARIANT };
  const [baseAcross, baseHeight, baseLength] = arch.baseSize;
  offset = pushSculpturePlinth(offset, lot, base, { width: baseAcross, length: baseLength, height: baseHeight, color: SCULPTURE_TONES.plinth });
  const pierBottom = base.height + baseHeight;
  const [pierAcross, pierHeight, pierLength] = arch.pierSize;
  for (const alongSign of [-1, 1]) {
    offset = pushLotBox(offset, lot, { lateral: base.lateral, along: base.along + alongSign * arch.pierAlongMeters, bottom: pierBottom, height: pierHeight, across: pierAcross, length: pierLength, ...concrete });
  }
  const [lintelAcross, lintelHeight, lintelLength] = arch.lintelSize;
  const lintelTop = pierBottom + pierHeight + lintelHeight;
  offset = pushLotBox(offset, lot, { lateral: base.lateral + arch.lintelShiftMeters, along: base.along, bottom: pierBottom + pierHeight, height: lintelHeight, across: lintelAcross, length: lintelLength, ...concrete });
  const cubeCenter = lotPoint(lot, base.lateral, base.along - lintelLength * 0.25, lintelTop + arch.cubeSizeMeters * 0.5);
  const cubeSize = arch.cubeSizeMeters;
  return pushBox(lot.vertices, offset, { center: cubeCenter, size: [cubeSize, cubeSize, cubeSize], yaw: lot.yaw + Math.PI * 0.25, color: SCULPTURE_TONES.rosso, material: MATERIAL.PLASTER, occlusion: 1.0, variant: 0.1 });
}

function pushSculpturePlinth(offset, lot, { lateral, along, height }, { width, length, height: plinthHeight, color }) {
  const buriedDepth = 0.3;
  return pushLotBox(offset, lot, { lateral, along, bottom: height - buriedDepth, height: plinthHeight + buriedDepth, across: width, length, color, material: MATERIAL.STONE, variant: 0.1, occlusion: 0.94 });
}

function pushFacetedSphere(vertices, offset, { center, radius, color, material, variant = 0.1 }) {
  const [centerX, centerY, centerZ] = center;
  const spherePoint = (stack, slice) => {
    const latitude = -Math.PI * 0.5 + (stack / SPHERE_FACET_STACKS) * Math.PI;
    const longitude = (slice / SPHERE_FACET_SLICES) * Math.PI * 2;
    const ringRadius = Math.cos(latitude) * radius;
    return [centerX + Math.cos(longitude) * ringRadius, centerY + Math.sin(latitude) * radius, centerZ + Math.sin(longitude) * ringRadius];
  };
  const faces = [];
  for (let stack = 0; stack < SPHERE_FACET_STACKS; stack++) {
    for (let slice = 0; slice < SPHERE_FACET_SLICES; slice++) {
      const lowerStart = spherePoint(stack, slice);
      const lowerEnd = spherePoint(stack, slice + 1);
      const upperEnd = spherePoint(stack + 1, slice + 1);
      const upperStart = spherePoint(stack + 1, slice);
      if (stack === 0) faces.push([lowerStart, upperEnd, upperStart]);
      else if (stack === SPHERE_FACET_STACKS - 1) faces.push([lowerStart, lowerEnd, upperEnd]);
      else faces.push([lowerStart, lowerEnd, upperEnd, upperStart]);
    }
  }
  return pushConvexFaces(vertices, offset, faces, center, { color, material, variant, occlusion: 0.97 });
}
