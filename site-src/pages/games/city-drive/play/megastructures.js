// SPDX-License-Identifier: GPL-2.0-or-later
// Copyright (C) 2026 Abhishek Sengar

const PORTHOLE_SIDE_COUNT = 10;

const MEGASTRUCTURE_TONES = Object.freeze({
  weatheredConcrete: [[0.66, 0.64, 0.60], [0.60, 0.59, 0.56], [0.70, 0.67, 0.62]],
  loggiaShadow: [0.20, 0.19, 0.18],
  signalRed: [0.72, 0.16, 0.13],
  panelWhite: [0.88, 0.88, 0.85],
  ribbonBlue: [0.20, 0.32, 0.56],
  monolithGranite: [[0.64, 0.58, 0.56], [0.60, 0.56, 0.55], [0.68, 0.63, 0.59]],
  ventGrille: [0.30, 0.31, 0.32]
});

const MEGASTRUCTURE_GATE = Object.freeze({
  frontLateralMeters: 11.2,
  depthMeters: 14.0,
  storeyHeightMeters: 3.0,
  lowestStoreyCount: 14,
  storeyCountRange: 6,
  gateWidthShare: 0.42,
  gateHeightMeters: 15.0,
  portholeRowHeightMeters: 2.4,
  portholeRadiusMeters: 0.85,
  portholeCount: 6,
  balconyProjectionMeters: 1.2,
  balconyParapetMeters: 1.0,
  bayCount: 4,
  pierWidthMeters: 1.5,
  pierProjectionMeters: 1.8,
  towerRiseMeters: 3.6,
  towerLanternMeters: 2.6,
  podMeters: Object.freeze({ width: 7.0, height: 7.5, projection: 3.6, embed: 1.0, bottomBelowGate: 4.0, supportWidth: 2.2 }),
  podWindowColumns: 3,
  podWindowRows: 2,
  podWindowMeters: 0.9,
  podFrameMeters: 0.18
});

const CANTILEVER_STACK = Object.freeze({
  frontLateralMeters: 11.0,
  plotDepthMeters: 14.0,
  plotHalfLengthMeters: 7.0,
  maxBeamReachMeters: 7.8,
  groundStoreyMeters: 2.8,
  baseRecessMeters: 2.4,
  beamHeightMeters: 2.4,
  beamWidthMeters: 3.4,
  lowestLayerCount: 4,
  layerCountRange: 2,
  beamsPerLayer: 3,
  slotHeightMeters: 0.5,
  slotSillMeters: 0.7,
  pilotiMeters: 0.7
});

const LONG_LINES_MONOLITH = Object.freeze({
  frontLateralMeters: 12.0,
  depthMeters: 22.0,
  lengthShare: 0.88,
  lowestHeightMeters: 125.0,
  heightRangeMeters: 55.0,
  shaftSizeMeters: 4.6,
  shaftProjectionMeters: 1.0,
  shaftHeightOffsets: Object.freeze([9.0, -21.0, 15.0, -6.0]),
  grooveCount: 5,
  grooveWidthMeters: 0.55,
  grooveBottomMeters: 7.0,
  grooveTopGapMeters: 16.0,
  ventWidthMeters: 2.6,
  ventHeightMeters: 8.5,
  ventTopGapMeters: 4.0,
  ventSurroundMeters: 0.6,
  ventSurroundProjectionMeters: 0.7,
  frontVentCount: 4,
  sideVentCount: 3,
  entranceWidthMeters: 6.0,
  entranceHeightMeters: 6.5
});

function pushMegastructureGate(offset, lot, place) {
  const slab = describeMegastructureGate(lot, place);
  offset = pushMegastructureMass(offset, lot, slab);
  offset = pushMegastructurePortholes(offset, lot, slab);
  offset = pushMegastructureBalconies(offset, lot, slab);
  offset = pushMegastructurePiers(offset, lot, slab);
  offset = pushMegastructurePod(offset, lot, slab);
  const roofCenter = lotPoint(lot, slab.front + MEGASTRUCTURE_GATE.depthMeters * 0.5, slab.along, slab.top);
  return pushFlatConcreteRoof(lot.vertices, offset, { x: roofCenter[0], y: roofCenter[1], z: roofCenter[2], halfAcross: MEGASTRUCTURE_GATE.depthMeters * 0.5, halfAlong: slab.length * 0.5, yaw: lot.yaw, color: slab.concrete });
}

function describeMegastructureGate(lot, place) {
  const { storeyHeightMeters, lowestStoreyCount, storeyCountRange, gateHeightMeters, portholeRowHeightMeters, gateWidthShare } = MEGASTRUCTURE_GATE;
  const length = place.length - 0.6;
  const balconyBottom = gateHeightMeters + portholeRowHeightMeters;
  const storeyCount = lowestStoreyCount + Math.floor(lot.primarySeed * storeyCountRange);
  return {
    front: lotFrontLateral(lot, MEGASTRUCTURE_GATE.frontLateralMeters),
    along: place.along,
    length,
    gateWidth: length * gateWidthShare,
    balconyBottom,
    storeyCount,
    top: balconyBottom + storeyCount * storeyHeightMeters,
    concrete: pickFromList(MEGASTRUCTURE_TONES.weatheredConcrete, lot.secondarySeed)
  };
}

function pushMegastructureMass(offset, lot, { front, along, length, gateWidth, top, concrete }) {
  const { depthMeters, gateHeightMeters } = MEGASTRUCTURE_GATE;
  const concreteSurface = { color: concrete, material: MATERIAL.PLASTER, variant: PLASTER_PANEL_VARIANT };
  const legLength = (length - gateWidth) * 0.5;
  for (const end of [-1, 1]) {
    offset = pushLotMass(offset, lot, { front, depth: depthMeters, along: along + end * (gateWidth + legLength) * 0.5, length: legLength, top: gateHeightMeters, ...concreteSurface });
  }
  return pushLotMass(offset, lot, { front, depth: depthMeters, along, length, bottom: gateHeightMeters, top, ...concreteSurface });
}

function pushMegastructurePortholes(offset, lot, { front, along, gateWidth }) {
  const { gateHeightMeters, portholeRowHeightMeters, portholeRadiusMeters, portholeCount } = MEGASTRUCTURE_GATE;
  const plane = lotFrontPlane(lot, front);
  const spacing = gateWidth / portholeCount;
  const centerHeight = gateHeightMeters + portholeRowHeightMeters * 0.5;
  for (let porthole = 0; porthole < portholeCount; porthole++) {
    offset = pushPlaneOutline(offset, lot, plane, {
      outline: circleOutline({ center: along + (porthole - (portholeCount - 1) * 0.5) * spacing, height: centerHeight, radius: portholeRadiusMeters }),
      color: STONE_TONES.darkGlass,
      material: MATERIAL.METAL
    });
  }
  return offset;
}

function pushMegastructureBalconies(offset, lot, { front, along, length, balconyBottom, storeyCount, concrete }) {
  const { storeyHeightMeters, balconyProjectionMeters, balconyParapetMeters, bayCount } = MEGASTRUCTURE_GATE;
  const parapetTone = [concrete[0] * 1.04, concrete[1] * 1.04, concrete[2] * 1.04];
  const bayWidth = length / bayCount;
  offset = pushLotWindowRows(offset, lot, lotFrontPlane(lot, front), {
    center: along,
    firstSill: balconyBottom + balconyParapetMeters,
    storeyCount,
    storeyHeight: storeyHeightMeters,
    columnCount: bayCount,
    bayWidth,
    windowWidth: bayWidth - MEGASTRUCTURE_GATE.pierWidthMeters,
    windowHeight: storeyHeightMeters - balconyParapetMeters - 0.35,
    color: MEGASTRUCTURE_TONES.loggiaShadow
  });
  for (let storey = 0; storey < storeyCount; storey++) {
    offset = pushLotBox(offset, lot, {
      lateral: front - balconyProjectionMeters * 0.5 + 0.05,
      along,
      bottom: balconyBottom + storey * storeyHeightMeters,
      height: balconyParapetMeters,
      across: balconyProjectionMeters + 0.1,
      length,
      color: parapetTone,
      material: MATERIAL.PLASTER,
      variant: PLASTER_PANEL_VARIANT,
      occlusion: 0.98
    });
  }
  return offset;
}

function pushMegastructurePiers(offset, lot, { front, along, length, gateWidth, top, concrete }) {
  const { bayCount, pierWidthMeters, pierProjectionMeters, gateHeightMeters, towerRiseMeters, towerLanternMeters } = MEGASTRUCTURE_GATE;
  const bayWidth = length / bayCount;
  for (let pier = 0; pier <= bayCount; pier++) {
    const pierAlong = along - length * 0.5 + pier * bayWidth + (pier === 0 ? pierWidthMeters * 0.5 : 0) - (pier === bayCount ? pierWidthMeters * 0.5 : 0);
    const isInsideGate = Math.abs(pierAlong - along) < gateWidth * 0.5;
    const isStairTower = pier > 0 && pier < bayCount;
    const pierTop = isStairTower ? top + towerRiseMeters : top + 0.6;
    const pierBottom = isInsideGate ? gateHeightMeters : 0;
    offset = pushLotBox(offset, lot, { lateral: front - pierProjectionMeters * 0.5 + 0.6, along: pierAlong, bottom: pierBottom, height: pierTop - pierBottom, across: pierProjectionMeters + 1.2, length: pierWidthMeters, color: concrete, material: MATERIAL.PLASTER, variant: PLASTER_PANEL_VARIANT, occlusion: 0.97 });
    if (!isStairTower) continue;
    offset = pushLotBox(offset, lot, { lateral: front - pierProjectionMeters * 0.5 + 0.6, along: pierAlong, bottom: pierTop, height: towerLanternMeters, across: pierProjectionMeters + 0.8, length: pierWidthMeters + 0.6, color: STONE_TONES.darkGlass, material: MATERIAL.METAL, variant: 0.3 });
  }
  return offset;
}

function pushMegastructurePod(offset, lot, { front, along, length, concrete }) {
  const pod = MEGASTRUCTURE_GATE.podMeters;
  const podAlong = along - length * 0.5 + pod.width * 0.5 + MEGASTRUCTURE_GATE.pierWidthMeters;
  const podFront = front - pod.projection;
  const podBottom = MEGASTRUCTURE_GATE.gateHeightMeters - pod.bottomBelowGate;
  const podTone = [concrete[0] * 1.05, concrete[1] * 1.05, concrete[2] * 1.03];
  offset = pushLotMass(offset, lot, { front: podFront, depth: pod.projection + pod.embed, along: podAlong, length: pod.width, bottom: podBottom, top: podBottom + pod.height, color: podTone, material: MATERIAL.PLASTER, variant: PLASTER_PANEL_VARIANT });
  offset = pushLotBox(offset, lot, { lateral: podFront + pod.supportWidth * 0.5 + 0.4, along: podAlong + pod.width * 0.25, bottom: 0, height: podBottom, across: pod.supportWidth, length: pod.supportWidth, color: concrete, material: MATERIAL.PLASTER, variant: PLASTER_PANEL_VARIANT });
  return pushRedFramedWindows(offset, lot, { faceLateral: podFront, center: podAlong, bottom: podBottom + 1.6, width: pod.width - 1.6, height: pod.height - 3.0 });
}

function pushRedFramedWindows(offset, lot, { faceLateral, center, bottom, width, height }) {
  const { podWindowColumns, podWindowRows, podWindowMeters, podFrameMeters } = MEGASTRUCTURE_GATE;
  const framePlane = lotFrontPlane(lot, faceLateral);
  const glassPlane = lotFrontPlane(lot, faceLateral - 0.02);
  const columnSpacing = width / podWindowColumns;
  const rowSpacing = height / podWindowRows;
  for (let row = 0; row < podWindowRows; row++) {
    for (let column = 0; column < podWindowColumns; column++) {
      const windowCenter = center + (column - (podWindowColumns - 1) * 0.5) * columnSpacing;
      const windowBottom = bottom + row * rowSpacing;
      offset = pushPlaneOutline(offset, lot, framePlane, { outline: rectangleOutline({ center: windowCenter, bottom: windowBottom - podFrameMeters, width: podWindowMeters + podFrameMeters * 2, height: podWindowMeters + podFrameMeters * 2 }), color: MEGASTRUCTURE_TONES.signalRed, material: MATERIAL.PLASTER });
      offset = pushPlaneOutline(offset, lot, glassPlane, { outline: rectangleOutline({ center: windowCenter, bottom: windowBottom, width: podWindowMeters, height: podWindowMeters }), color: STONE_TONES.darkGlass, material: MATERIAL.METAL });
    }
  }
  return offset;
}

function pushCantileverStack(offset, lot, place) {
  const stack = describeCantileverStack(lot, place);
  offset = pushCantileverBase(offset, lot, stack);
  const rng = makeRng(lot.segIndex * 613 + (lot.side + 1) * 17);
  for (let layer = 0; layer < stack.layerCount; layer++) {
    const layerBottom = CANTILEVER_STACK.groundStoreyMeters + layer * CANTILEVER_STACK.beamHeightMeters;
    const runsAlongStreet = layer % 2 === 0;
    for (let beam = 0; beam < CANTILEVER_STACK.beamsPerLayer; beam++) {
      const isTopLayerGap = layer === stack.layerCount - 1 && beam === 0;
      if (isTopLayerGap) continue;
      offset = pushCantileverBeam(offset, lot, stack, { layerBottom, runsAlongStreet, slot: beam, rng });
    }
  }
  return offset;
}

function describeCantileverStack(lot, place) {
  return {
    front: lotFrontLateral(lot, CANTILEVER_STACK.frontLateralMeters),
    along: place.along,
    layerCount: CANTILEVER_STACK.lowestLayerCount + Math.floor(lot.primarySeed * CANTILEVER_STACK.layerCountRange),
    concrete: pickFromList(BRUTALIST_CONCRETE_TONES, lot.secondarySeed)
  };
}

function pushCantileverBase(offset, lot, { front, along, concrete }) {
  const { plotDepthMeters, plotHalfLengthMeters, groundStoreyMeters, baseRecessMeters, pilotiMeters } = CANTILEVER_STACK;
  offset = pushLotMass(offset, lot, { front: front + baseRecessMeters, depth: plotDepthMeters - baseRecessMeters * 2, along, length: plotHalfLengthMeters * 2 - baseRecessMeters * 2, top: groundStoreyMeters, color: STONE_TONES.darkGlass, material: MATERIAL.METAL, variant: 0.3 });
  for (const acrossShare of [0.25, 0.75]) {
    for (const alongSign of [-1, 1]) {
      offset = pushLotBox(offset, lot, { lateral: front + plotDepthMeters * acrossShare, along: along + alongSign * plotHalfLengthMeters * 0.45, bottom: 0, height: groundStoreyMeters, across: pilotiMeters, length: pilotiMeters, color: concrete, material: MATERIAL.PLASTER, variant: PLASTER_PANEL_VARIANT });
    }
  }
  return offset;
}

function pushCantileverBeam(offset, lot, { front, along, concrete }, { layerBottom, runsAlongStreet, slot, rng }) {
  const { plotDepthMeters, plotHalfLengthMeters, beamHeightMeters, beamWidthMeters, beamsPerLayer } = CANTILEVER_STACK;
  const slotShare = (slot + 0.5) / beamsPerLayer;
  const beamLength = (runsAlongStreet ? plotHalfLengthMeters * 2 : plotDepthMeters) * (0.62 + rng() * 0.38);
  const slideLimit = Math.max(0, CANTILEVER_STACK.maxBeamReachMeters - beamLength * 0.5);
  const slide = clamp((rng() - 0.5) * 3.0, -slideLimit, slideLimit);
  const tone = rng() > 0.5 ? concrete : [concrete[0] * 0.92, concrete[1] * 0.92, concrete[2] * 0.9];
  const beam = runsAlongStreet
    ? { lateral: front + plotDepthMeters * slotShare - 0.4, along: along + slide, across: beamWidthMeters, length: beamLength }
    : { lateral: front + plotDepthMeters * 0.5 + slide * 0.5, along: along - plotHalfLengthMeters + plotHalfLengthMeters * 2 * slotShare, across: beamLength, length: beamWidthMeters };
  offset = pushLotBox(offset, lot, { ...beam, bottom: layerBottom, height: beamHeightMeters - 0.05, color: tone, material: MATERIAL.PLASTER, variant: PLASTER_PANEL_VARIANT, occlusion: 0.96 });
  return pushPlaneOutline(offset, lot, lotFrontPlane(lot, beam.lateral - beam.across * 0.5), {
    outline: rectangleOutline({ center: beam.along, bottom: layerBottom + CANTILEVER_STACK.slotSillMeters, width: beam.length - 1.2, height: CANTILEVER_STACK.slotHeightMeters }),
    color: MEGASTRUCTURE_TONES.loggiaShadow,
    material: MATERIAL.STONE
  });
}

function pushLongLinesMonolith(offset, lot, place) {
  const monolith = describeLongLinesMonolith(lot, place);
  const granite = { color: monolith.granite, material: MATERIAL.ASHLAR, variant: 0.55 };
  offset = pushLotMass(offset, lot, { front: monolith.front, depth: LONG_LINES_MONOLITH.depthMeters, along: monolith.along, length: monolith.length, top: monolith.height, ...granite });
  offset = pushMonolithCornerShafts(offset, lot, monolith, granite);
  offset = pushMonolithGrooves(offset, lot, monolith);
  offset = pushMonolithVents(offset, lot, monolith);
  return pushMonolithEntrance(offset, lot, monolith);
}

function describeLongLinesMonolith(lot, place) {
  return {
    front: lotFrontLateral(lot, LONG_LINES_MONOLITH.frontLateralMeters),
    along: place.along,
    length: place.length * LONG_LINES_MONOLITH.lengthShare,
    height: LONG_LINES_MONOLITH.lowestHeightMeters + lot.primarySeed * LONG_LINES_MONOLITH.heightRangeMeters,
    granite: pickFromList(MEGASTRUCTURE_TONES.monolithGranite, lot.secondarySeed)
  };
}

function pushMonolithCornerShafts(offset, lot, { front, along, length, height }, granite) {
  const { depthMeters, shaftSizeMeters, shaftProjectionMeters, shaftHeightOffsets } = LONG_LINES_MONOLITH;
  const corners = [[0, -1], [0, 1], [1, -1], [1, 1]];
  for (const [cornerIndex, [depthShare, alongSign]] of corners.entries()) {
    const shaftTop = height + shaftHeightOffsets[cornerIndex];
    const shaftFront = front - shaftProjectionMeters + depthShare * (depthMeters - shaftSizeMeters + shaftProjectionMeters * 2);
    const shaftAlong = along + alongSign * (length * 0.5 - shaftSizeMeters * 0.5 + shaftProjectionMeters);
    offset = pushLotMass(offset, lot, { front: shaftFront, depth: shaftSizeMeters, along: shaftAlong, length: shaftSizeMeters, top: shaftTop, ...granite });
    const roofCenter = lotPoint(lot, shaftFront + shaftSizeMeters * 0.5, shaftAlong, shaftTop);
    offset = pushBox(lot.vertices, offset, { center: [roofCenter[0], roofCenter[1] + 0.3, roofCenter[2]], size: [shaftSizeMeters * 0.6, 0.6, shaftSizeMeters * 0.6], yaw: lot.yaw, color: granite.color, material: MATERIAL.STONE, occlusion: 1.0, variant: 0.1 });
  }
  return offset;
}

function pushMonolithGrooves(offset, lot, { front, along, length, height, granite }) {
  const { grooveCount, grooveWidthMeters, grooveBottomMeters, grooveTopGapMeters, shaftSizeMeters } = LONG_LINES_MONOLITH;
  const grooveTone = [granite[0] * 0.72, granite[1] * 0.7, granite[2] * 0.7];
  const spanWithoutShafts = length - shaftSizeMeters * 2;
  const spacing = spanWithoutShafts / (grooveCount + 1);
  for (let groove = 1; groove <= grooveCount; groove++) {
    offset = pushPlaneOutline(offset, lot, lotFrontPlane(lot, front), {
      outline: rectangleOutline({ center: along - spanWithoutShafts * 0.5 + groove * spacing, bottom: grooveBottomMeters, width: grooveWidthMeters, height: height - grooveTopGapMeters - grooveBottomMeters }),
      color: grooveTone,
      material: MATERIAL.STONE
    });
  }
  return offset;
}

function pushMonolithVents(offset, lot, { front, along, length, height, granite }) {
  const { depthMeters, frontVentCount, sideVentCount, ventWidthMeters, ventHeightMeters, ventTopGapMeters, ventSurroundMeters, ventSurroundProjectionMeters, shaftSizeMeters } = LONG_LINES_MONOLITH;
  const ventBottom = height - ventTopGapMeters - ventHeightMeters;
  const frontSpan = length - shaftSizeMeters * 2 - ventWidthMeters * 2;
  for (let vent = 0; vent < frontVentCount; vent++) {
    const ventAlong = along + (vent / (frontVentCount - 1) - 0.5) * frontSpan;
    offset = pushLotBox(offset, lot, { lateral: front - ventSurroundProjectionMeters * 0.5 + 0.05, along: ventAlong, bottom: ventBottom - ventSurroundMeters, height: ventHeightMeters + ventSurroundMeters * 2, across: ventSurroundProjectionMeters + 0.1, length: ventWidthMeters + ventSurroundMeters * 2, color: granite, material: MATERIAL.STONE, variant: 0.1, occlusion: 1.0 });
    offset = pushVentOpening(offset, lot, lotFrontPlane(lot, front - ventSurroundProjectionMeters), { center: ventAlong, bottom: ventBottom });
  }
  const sideSpan = depthMeters - shaftSizeMeters * 2 - ventWidthMeters;
  for (const end of [-1, 1]) {
    const faceAlong = along + end * length * 0.5;
    for (let vent = 0; vent < sideVentCount; vent++) {
      const ventLateral = front + depthMeters * 0.5 + (vent / (sideVentCount - 1) - 0.5) * sideSpan;
      offset = pushLotBox(offset, lot, { lateral: ventLateral, along: faceAlong + end * (ventSurroundProjectionMeters * 0.5 - 0.05), bottom: ventBottom - ventSurroundMeters, height: ventHeightMeters + ventSurroundMeters * 2, across: ventWidthMeters + ventSurroundMeters * 2, length: ventSurroundProjectionMeters + 0.1, color: granite, material: MATERIAL.STONE, variant: 0.1, occlusion: 1.0 });
      offset = pushVentOpening(offset, lot, lotSidePlane(lot, faceAlong + end * ventSurroundProjectionMeters, end), { center: ventLateral, bottom: ventBottom });
    }
  }
  return offset;
}

function pushVentOpening(offset, lot, plane, { center, bottom }) {
  const { ventWidthMeters, ventHeightMeters } = LONG_LINES_MONOLITH;
  offset = pushPlaneOutline(offset, lot, plane, { outline: rectangleOutline({ center, bottom, width: ventWidthMeters, height: ventHeightMeters }), color: STONE_TONES.darkGlass, material: MATERIAL.METAL });
  const grillePlane = { pointAt: plane.pointAt, outward: plane.outward };
  return pushPlaneOutline(offset, lot, offsetPlane(grillePlane, 0.02), { outline: rectangleOutline({ center, bottom: bottom + ventHeightMeters * 0.48, width: ventWidthMeters, height: 0.18 }), color: MEGASTRUCTURE_TONES.ventGrille, material: MATERIAL.METAL });
}

function pushMonolithEntrance(offset, lot, { front, along }) {
  const { entranceWidthMeters, entranceHeightMeters } = LONG_LINES_MONOLITH;
  offset = pushPlaneOutline(offset, lot, lotFrontPlane(lot, front), { outline: rectangleOutline({ center: along, bottom: 0, width: entranceWidthMeters, height: entranceHeightMeters }), color: STONE_TONES.darkGlass, material: MATERIAL.METAL });
  return pushPlaneOutline(offset, lot, lotFrontPlane(lot, front - 0.02), { outline: rectangleOutline({ center: along, bottom: 0, width: entranceWidthMeters * 0.4, height: 2.8 }), color: ITALIAN_TONES.lobbyGlow, material: MATERIAL.GLOW });
}

function pushCorvialeStripPanels(offset, lot, { front, along, length }, { bottom, storeyCount, accent }) {
  const { storeyHeightMeters, ribbonHeightMeters, ribbonSillMeters, ribbonEndInsetMeters } = CORVIALE_SLAB;
  const panelPlane = lotFrontPlane(lot, front - 0.02);
  const usableLength = length - ribbonEndInsetMeters * 2;
  const panelPitch = 1.7;
  const panelCount = Math.floor(usableLength / panelPitch);
  const rng = makeRng(lot.segIndex * 389 + (lot.side + 1) * 7 + bottom * 13);
  for (let storey = 0; storey < storeyCount; storey++) {
    const panelBottom = bottom + storey * storeyHeightMeters + ribbonSillMeters + 0.12;
    const panelHeight = ribbonHeightMeters - 0.24;
    for (let panel = 0; panel < panelCount; panel++) {
      const panelStart = along - usableLength * 0.5 + panel * panelPitch;
      const roll = rng();
      if (roll < 0.55) offset = pushPlaneOutline(offset, lot, panelPlane, { outline: rectangleOutline({ center: panelStart + 0.75, bottom: panelBottom, width: 1.05, height: panelHeight }), color: MEGASTRUCTURE_TONES.panelWhite, material: MATERIAL.PLASTER });
      if (roll > 0.35) offset = pushPlaneOutline(offset, lot, panelPlane, { outline: rectangleOutline({ center: panelStart + 1.5, bottom: panelBottom, width: 0.22, height: panelHeight }), color: accent, material: MATERIAL.PLASTER });
    }
  }
  return offset;
}

function offsetPlane({ pointAt, outward }, towardViewerMeters) {
  return {
    pointAt: (across, height) => {
      const point = pointAt(across, height);
      return [point[0] + outward[0] * towardViewerMeters, point[1], point[2] + outward[2] * towardViewerMeters];
    },
    outward
  };
}

function circleOutline({ center, height, radius }) {
  const outline = [];
  for (let side = 0; side < PORTHOLE_SIDE_COUNT; side++) {
    const angle = (side / PORTHOLE_SIDE_COUNT) * Math.PI * 2;
    outline.push([center + Math.cos(angle) * radius, height + Math.sin(angle) * radius]);
  }
  return outline;
}
