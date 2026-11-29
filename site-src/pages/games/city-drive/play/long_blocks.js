// SPDX-License-Identifier: GPL-2.0-or-later
// Copyright (C) 2026 Abhishek Sengar

const LONG_BLOCK_TONES = Object.freeze({
  shopGlows: [[1.0, 0.86, 0.62], [0.86, 0.94, 1.0], [1.0, 0.78, 0.70], [0.92, 0.96, 0.86]],
  signGlows: [[0.95, 0.30, 0.22], [0.28, 0.80, 0.78], [1.0, 0.72, 0.26], [0.96, 0.94, 0.90]],
  grillePanel: [0.80, 0.79, 0.76],
  rampSteel: [0.24, 0.30, 0.40],
  lampGlow: [1.0, 0.92, 0.76]
});

const RIBBON_MEGASLAB = Object.freeze({
  frontLateralMeters: 11.4,
  depthMeters: 13.0,
  pilotisHeightMeters: 4.0,
  pilotisRecessMeters: 2.4,
  pierSpacingMeters: 6.4,
  pierWidthMeters: 0.9,
  storeyHeightMeters: 3.0,
  lowestStoreyCount: 9,
  storeyCountRange: 4,
  blueStoreyCount: 3,
  ledgeHeightMeters: 0.45,
  ledgeProjectionMeters: 0.6,
  ribbonSillMeters: 0.8,
  ribbonHeightMeters: 1.5,
  panelPitchMeters: 2.8,
  whitePanelMeters: 1.4,
  accentBlockMeters: 0.3,
  whitePanelChance: 0.55,
  accentBlockChance: 0.65,
  grilleBox: Object.freeze({ width: 7.0, storeys: 2, projection: 2.6, firstStorey: 4, endInset: 9.0 }),
  ramp: Object.freeze({ landingCount: 8, landingLength: 3.6, deckWidth: 1.6, deckThickness: 0.22, standoff: 2.6, lowestHeight: 0.5, rise: 3.0, rodHalfThickness: 0.035 })
});

const SHOPPING_GALLERIA = Object.freeze({
  frontLateralMeters: 11.0,
  depthMeters: 18.0,
  shopFloorHeightMeters: 5.5,
  shopRecessMeters: 1.6,
  bayWidthMeters: 6.2,
  shopWindowHeightMeters: 3.0,
  shopWindowSillMeters: 0.4,
  canopyHeightMeters: 4.3,
  canopyThicknessMeters: 0.55,
  canopyProjectionMeters: 3.2,
  signHeightMeters: 0.6,
  signLengthMeters: 3.0,
  fasciaTopMeters: 15.0,
  ribbonBottomMeters: 11.0,
  ribbonHeightMeters: 1.4,
  ribSpacingMeters: 7.0,
  ribWidthMeters: 0.8,
  ribProjectionMeters: 0.5,
  atriumWidthMeters: 10.0,
  atriumProjectionMeters: 1.6,
  atriumHeightMeters: 13.0,
  nameSignHeightMeters: 1.4,
  parapetHeightMeters: 1.1,
  rampDrumRadiusMeters: 6.0,
  rampDrumSides: 12,
  rampDrumBandCount: 3,
  rampLevelMeters: 3.4,
  roofLampCount: 4,
  roofLampHeightMeters: 4.5
});

const LOUVRED_OFFICE = Object.freeze({
  frontLateralMeters: 11.2,
  depthMeters: 15.0,
  lobbyHeightMeters: 5.0,
  lobbyRecessMeters: 2.6,
  pilotiSpacingMeters: 8.0,
  pilotiWidthMeters: 1.2,
  storeyHeightMeters: 3.6,
  lowestStoreyCount: 6,
  storeyCountRange: 3,
  louvreProjectionMeters: 1.4,
  louvreThicknessMeters: 0.35,
  finSpacingMeters: 4.0,
  finWidthMeters: 0.35,
  stairDrumRadiusMeters: 3.2,
  stairDrumRiseMeters: 6.0,
  plantRoomHeightMeters: 3.2,
  plantRoomLengthShare: 0.55,
  liftTowerRiseMeters: 7.0,
  liftTowerSizeMeters: 3.4
});

function pushRibbonMegaslab(offset, lot, place) {
  const slab = describeRibbonMegaslab(lot, place);
  const { front, along, length, top, concrete } = slab;
  const { depthMeters, pilotisHeightMeters, pilotisRecessMeters } = RIBBON_MEGASLAB;
  const concreteSurface = { color: concrete, material: MATERIAL.PLASTER, variant: PLASTER_PANEL_VARIANT };
  offset = pushLotMass(offset, lot, { front: front + pilotisRecessMeters, depth: depthMeters - pilotisRecessMeters, along, length: length - 0.6, top: pilotisHeightMeters, color: STONE_TONES.darkGlass, material: MATERIAL.METAL, variant: 0.3 });
  offset = pushCrossWallPiers(offset, lot, { front, depth: depthMeters, along, length, bottom: 0, height: pilotisHeightMeters, spacing: RIBBON_MEGASLAB.pierSpacingMeters, width: RIBBON_MEGASLAB.pierWidthMeters, concrete });
  offset = pushLotMass(offset, lot, { front, depth: depthMeters, along, length, bottom: pilotisHeightMeters, top, ...concreteSurface });
  offset = pushRibbonMegaslabStoreys(offset, lot, slab);
  offset = pushRibbonGrilleBox(offset, lot, slab);
  offset = pushSuspendedRamp(offset, lot, slab);
  const roofCenter = lotPoint(lot, front + depthMeters * 0.5, along, top);
  return pushFlatConcreteRoof(lot.vertices, offset, { x: roofCenter[0], y: roofCenter[1], z: roofCenter[2], halfAcross: depthMeters * 0.5, halfAlong: length * 0.5, yaw: lot.yaw, color: concrete });
}

function describeRibbonMegaslab(lot, place) {
  const storeyCount = RIBBON_MEGASLAB.lowestStoreyCount + Math.floor(lot.primarySeed * RIBBON_MEGASLAB.storeyCountRange);
  return {
    front: lotFrontLateral(lot, RIBBON_MEGASLAB.frontLateralMeters),
    along: place.along,
    length: place.length - 0.6,
    storeyCount,
    top: RIBBON_MEGASLAB.pilotisHeightMeters + storeyCount * RIBBON_MEGASLAB.storeyHeightMeters,
    concrete: pickFromList(MEGASTRUCTURE_TONES.weatheredConcrete, lot.secondarySeed)
  };
}

function pushCrossWallPiers(offset, lot, { front, depth, along, length, bottom, height, spacing, width, concrete }) {
  const pierCount = Math.floor((length - width) / spacing) + 1;
  const pierSpan = (pierCount - 1) * spacing;
  for (let pier = 0; pier < pierCount; pier++) {
    offset = pushLotBox(offset, lot, { lateral: front + depth * 0.5, along: along - pierSpan * 0.5 + pier * spacing, bottom, height, across: depth, length: width, color: concrete, material: MATERIAL.PLASTER, variant: PLASTER_PANEL_VARIANT, occlusion: 0.97 });
  }
  return offset;
}

function pushRibbonMegaslabStoreys(offset, lot, { front, along, length, storeyCount, concrete }) {
  const { pilotisHeightMeters, storeyHeightMeters, ledgeHeightMeters, ledgeProjectionMeters, ribbonSillMeters, ribbonHeightMeters, blueStoreyCount } = RIBBON_MEGASLAB;
  const ledgeTone = [concrete[0] * 1.05, concrete[1] * 1.05, concrete[2] * 1.04];
  const ribbonPlane = lotFrontPlane(lot, front);
  const rng = makeRng(lot.segIndex * 409 + (lot.side + 1) * 23);
  for (let storey = 0; storey < storeyCount; storey++) {
    const storeyBottom = pilotisHeightMeters + storey * storeyHeightMeters;
    offset = pushLotBox(offset, lot, { lateral: front - ledgeProjectionMeters * 0.5 + 0.05, along, bottom: storeyBottom, height: ledgeHeightMeters, across: ledgeProjectionMeters + 0.1, length: length + 0.2, color: ledgeTone, material: MATERIAL.PLASTER, variant: PLASTER_PANEL_VARIANT, occlusion: 1.0 });
    offset = pushPlaneOutline(offset, lot, ribbonPlane, { outline: rectangleOutline({ center: along, bottom: storeyBottom + ribbonSillMeters, width: length - 1.2, height: ribbonHeightMeters }), color: STONE_TONES.darkGlass, material: MATERIAL.METAL });
    const accent = storey < blueStoreyCount ? MEGASTRUCTURE_TONES.ribbonBlue : MEGASTRUCTURE_TONES.signalRed;
    offset = pushRibbonPanels(offset, lot, { front, along, length, bottom: storeyBottom + ribbonSillMeters + 0.15, height: ribbonHeightMeters - 0.3, accent, rng });
  }
  return offset;
}

function pushRibbonPanels(offset, lot, { front, along, length, bottom, height, accent, rng }) {
  const { panelPitchMeters, whitePanelMeters, accentBlockMeters, whitePanelChance, accentBlockChance } = RIBBON_MEGASLAB;
  const panelPlane = lotFrontPlane(lot, front - 0.02);
  const usableLength = length - 2.0;
  const panelCount = Math.floor(usableLength / panelPitchMeters);
  for (let panel = 0; panel < panelCount; panel++) {
    const panelStart = along - usableLength * 0.5 + panel * panelPitchMeters;
    if (rng() < whitePanelChance) {
      offset = pushPlaneOutline(offset, lot, panelPlane, { outline: rectangleOutline({ center: panelStart + whitePanelMeters * 0.5 + 0.2, bottom, width: whitePanelMeters, height }), color: MEGASTRUCTURE_TONES.panelWhite, material: MATERIAL.PLASTER });
    }
    if (rng() < accentBlockChance) {
      offset = pushPlaneOutline(offset, lot, panelPlane, { outline: rectangleOutline({ center: panelStart + panelPitchMeters - 0.3, bottom, width: accentBlockMeters, height }), color: accent, material: MATERIAL.PLASTER });
    }
  }
  return offset;
}

function pushRibbonGrilleBox(offset, lot, { front, along, length, concrete }) {
  const grille = RIBBON_MEGASLAB.grilleBox;
  const storeyHeight = RIBBON_MEGASLAB.storeyHeightMeters;
  const boxAlong = along - length * 0.5 + grille.endInset + grille.width * 0.5;
  const bottom = RIBBON_MEGASLAB.pilotisHeightMeters + grille.firstStorey * storeyHeight;
  const height = grille.storeys * storeyHeight;
  const boxFront = front - grille.projection;
  offset = pushLotMass(offset, lot, { front: boxFront, depth: grille.projection + 1.0, along: boxAlong, length: grille.width, bottom, top: bottom + height, color: concrete, material: MATERIAL.PLASTER, variant: PLASTER_PANEL_VARIANT });
  offset = pushPlaneOutline(offset, lot, lotFrontPlane(lot, boxFront), { outline: rectangleOutline({ center: boxAlong - 0.6, bottom: bottom + 0.6, width: grille.width - 2.6, height: height - 1.2 }), color: LONG_BLOCK_TONES.grillePanel, material: MATERIAL.PLASTER });
  const slotPlane = lotFrontPlane(lot, boxFront - 0.02);
  for (let slot = 1; slot <= 4; slot++) {
    offset = pushPlaneOutline(offset, lot, slotPlane, { outline: rectangleOutline({ center: boxAlong - 0.6, bottom: bottom + 0.6 + slot * (height - 1.2) / 5, width: grille.width - 3.2, height: 0.08 }), color: MEGASTRUCTURE_TONES.loggiaShadow, material: MATERIAL.STONE });
  }
  return offset;
}

function pushSuspendedRamp(offset, lot, { front, along, length }) {
  const ramp = RIBBON_MEGASLAB.ramp;
  const deckLateral = front - ramp.standoff;
  const firstLandingAlong = along + length * 0.5 - ramp.landingCount * ramp.landingLength - 2.0;
  const hangerTop = RIBBON_MEGASLAB.pilotisHeightMeters + RIBBON_MEGASLAB.storeyHeightMeters;
  for (let landing = 0; landing < ramp.landingCount; landing++) {
    const landingAlong = firstLandingAlong + (landing + 0.5) * ramp.landingLength;
    const deckHeight = ramp.lowestHeight + (landing / (ramp.landingCount - 1)) * ramp.rise;
    offset = pushLotBox(offset, lot, { lateral: deckLateral, along: landingAlong, bottom: deckHeight, height: ramp.deckThickness, across: ramp.deckWidth, length: ramp.landingLength - 0.05, color: MEGASTRUCTURE_TONES.panelWhite, material: MATERIAL.PLASTER, variant: 0.1, occlusion: 0.97 });
    offset = pushLotFrustum(offset, lot, {
      lower: { lateral: deckLateral - ramp.deckWidth * 0.5 + 0.1, along: landingAlong, height: deckHeight + ramp.deckThickness, halfAcross: ramp.rodHalfThickness, halfLength: ramp.rodHalfThickness },
      upper: { lateral: front - RIBBON_MEGASLAB.ledgeProjectionMeters + 0.05, along: landingAlong + ramp.landingLength * 0.3, height: hangerTop, halfAcross: ramp.rodHalfThickness, halfLength: ramp.rodHalfThickness },
      color: LONG_BLOCK_TONES.rampSteel,
      material: MATERIAL.METAL
    });
  }
  return offset;
}

function pushShoppingGalleria(offset, lot, place) {
  const mall = describeShoppingGalleria(lot, place);
  offset = pushGalleriaShopFloor(offset, lot, mall);
  offset = pushGalleriaFascia(offset, lot, mall);
  offset = pushGalleriaAtrium(offset, lot, mall);
  return pushGalleriaRoofDeck(offset, lot, mall);
}

function describeShoppingGalleria(lot, place) {
  return {
    front: lotFrontLateral(lot, SHOPPING_GALLERIA.frontLateralMeters),
    along: place.along,
    length: place.length - 0.6,
    concrete: pickFromList(BRUTALIST_CONCRETE_TONES, lot.secondarySeed),
    rng: makeRng(lot.segIndex * 523 + (lot.side + 1) * 11)
  };
}

function pushGalleriaShopFloor(offset, lot, { front, along, length, concrete, rng }) {
  const { depthMeters, shopFloorHeightMeters, shopRecessMeters, bayWidthMeters, shopWindowHeightMeters, shopWindowSillMeters, canopyHeightMeters, canopyThicknessMeters, canopyProjectionMeters, signHeightMeters, signLengthMeters } = SHOPPING_GALLERIA;
  const shopFront = front + shopRecessMeters;
  offset = pushLotMass(offset, lot, { front: shopFront, depth: depthMeters - shopRecessMeters, along, length: length - 0.4, top: shopFloorHeightMeters, color: STONE_TONES.darkGlass, material: MATERIAL.METAL, variant: 0.3 });
  const bayCount = Math.floor(length / bayWidthMeters);
  const shopPlane = lotFrontPlane(lot, shopFront);
  for (let bay = 0; bay < bayCount; bay++) {
    const bayCenter = along + (bay - (bayCount - 1) * 0.5) * bayWidthMeters;
    offset = pushPlaneOutline(offset, lot, shopPlane, { outline: rectangleOutline({ center: bayCenter, bottom: shopWindowSillMeters, width: bayWidthMeters - 1.4, height: shopWindowHeightMeters }), color: pickFromList(LONG_BLOCK_TONES.shopGlows, rng()), material: MATERIAL.GLOW });
    offset = pushLotBox(offset, lot, { lateral: front - canopyProjectionMeters + 0.2, along: bayCenter, bottom: canopyHeightMeters + canopyThicknessMeters, height: signHeightMeters, across: 0.15, length: signLengthMeters, color: pickFromList(LONG_BLOCK_TONES.signGlows, rng()), material: MATERIAL.GLOW, occlusion: 1.0 });
    offset = pushLotBox(offset, lot, { lateral: front + shopRecessMeters * 0.5, along: bayCenter + bayWidthMeters * 0.5, bottom: 0, height: shopFloorHeightMeters, across: shopRecessMeters + 0.2, length: 0.6, color: concrete, material: MATERIAL.PLASTER, variant: PLASTER_PANEL_VARIANT });
  }
  return pushLotBox(offset, lot, { lateral: front - canopyProjectionMeters * 0.5 + 0.5, along, bottom: canopyHeightMeters, height: canopyThicknessMeters, across: canopyProjectionMeters + 1.0, length: length + 0.6, color: concrete, material: MATERIAL.PLASTER, variant: PLASTER_PANEL_VARIANT, occlusion: 1.0 });
}

function pushGalleriaFascia(offset, lot, { front, along, length, concrete }) {
  const { depthMeters, shopFloorHeightMeters, fasciaTopMeters, ribbonBottomMeters, ribbonHeightMeters, ribSpacingMeters, ribWidthMeters, ribProjectionMeters } = SHOPPING_GALLERIA;
  offset = pushLotMass(offset, lot, { front, depth: depthMeters, along, length, bottom: shopFloorHeightMeters, top: fasciaTopMeters, color: concrete, material: MATERIAL.PLASTER, variant: PLASTER_PANEL_VARIANT });
  offset = pushPlaneOutline(offset, lot, lotFrontPlane(lot, front), { outline: rectangleOutline({ center: along, bottom: ribbonBottomMeters, width: length - 3.0, height: ribbonHeightMeters }), color: STONE_TONES.darkGlass, material: MATERIAL.METAL });
  const ribCount = Math.floor(length / ribSpacingMeters);
  for (let rib = 0; rib <= ribCount; rib++) {
    offset = pushLotBox(offset, lot, { lateral: front - ribProjectionMeters * 0.5 + 0.05, along: along + (rib - ribCount * 0.5) * ribSpacingMeters, bottom: shopFloorHeightMeters + 0.6, height: fasciaTopMeters - shopFloorHeightMeters - 0.6, across: ribProjectionMeters + 0.1, length: ribWidthMeters, color: concrete, material: MATERIAL.PLASTER, variant: PLASTER_PANEL_VARIANT, occlusion: 0.98 });
  }
  return offset;
}

function pushGalleriaAtrium(offset, lot, { front, along, rng }) {
  const { atriumWidthMeters, atriumProjectionMeters, atriumHeightMeters, nameSignHeightMeters } = SHOPPING_GALLERIA;
  const atriumFront = front - atriumProjectionMeters;
  offset = pushLotMass(offset, lot, { front: atriumFront, depth: atriumProjectionMeters + 1.0, along, length: atriumWidthMeters, top: atriumHeightMeters, color: STONE_TONES.darkGlass, material: MATERIAL.METAL, variant: 0.3 });
  offset = pushPlaneOutline(offset, lot, lotFrontPlane(lot, atriumFront), { outline: rectangleOutline({ center: along, bottom: 0, width: atriumWidthMeters * 0.45, height: 3.2 }), color: LONG_BLOCK_TONES.shopGlows[0], material: MATERIAL.GLOW });
  return pushLotBox(offset, lot, { lateral: atriumFront + 0.3, along, bottom: atriumHeightMeters, height: nameSignHeightMeters, across: 0.4, length: atriumWidthMeters - 1.0, color: pickFromList(LONG_BLOCK_TONES.signGlows, rng()), material: MATERIAL.GLOW, occlusion: 1.0 });
}

function pushGalleriaRoofDeck(offset, lot, { front, along, length, concrete }) {
  const { depthMeters, fasciaTopMeters, parapetHeightMeters, rampDrumRadiusMeters, rampDrumSides, rampDrumBandCount, rampLevelMeters, roofLampCount, roofLampHeightMeters } = SHOPPING_GALLERIA;
  offset = pushLotBox(offset, lot, { lateral: front + 0.3, along, bottom: fasciaTopMeters, height: parapetHeightMeters, across: 0.6, length, color: concrete, material: MATERIAL.PLASTER, variant: PLASTER_PANEL_VARIANT, occlusion: 1.0 });
  const drumCenter = lotPoint(lot, front + depthMeters * 0.5, along - length * 0.5 + rampDrumRadiusMeters + 1.0, 0);
  const drumTop = fasciaTopMeters + parapetHeightMeters;
  offset = pushOctagonalPrism(lot.vertices, offset, { x: drumCenter[0], y: drumCenter[1], z: drumCenter[2], bottom: fasciaTopMeters - 1.0, top: drumTop, radius: rampDrumRadiusMeters, sideCount: rampDrumSides, color: concrete, material: MATERIAL.PLASTER, variant: PLASTER_PANEL_VARIANT });
  for (let band = 0; band < rampDrumBandCount; band++) {
    const bandBottom = SHOPPING_GALLERIA.shopFloorHeightMeters + 0.8 + band * rampLevelMeters;
    offset = pushOctagonalPrism(lot.vertices, offset, { x: drumCenter[0], y: drumCenter[1], z: drumCenter[2], bottom: bandBottom, top: bandBottom + 1.0, radius: rampDrumRadiusMeters + 0.06, sideCount: rampDrumSides, color: MEGASTRUCTURE_TONES.loggiaShadow, material: MATERIAL.STONE });
  }
  for (let lamp = 0; lamp < roofLampCount; lamp++) {
    const lampAlong = along + ((lamp + 1) / (roofLampCount + 1) - 0.5) * length;
    offset = pushLotBox(offset, lot, { lateral: front + depthMeters * 0.5, along: lampAlong, bottom: fasciaTopMeters, height: roofLampHeightMeters, across: 0.18, length: 0.18, color: STONE_TONES.ironBlack, material: MATERIAL.METAL });
    offset = pushLotBox(offset, lot, { lateral: front + depthMeters * 0.5, along: lampAlong, bottom: fasciaTopMeters + roofLampHeightMeters, height: 0.25, across: 0.9, length: 0.5, color: LONG_BLOCK_TONES.lampGlow, material: MATERIAL.GLOW, occlusion: 1.0 });
  }
  return offset;
}

function pushLouvredOfficeBlock(offset, lot, place) {
  const office = describeLouvredOffice(lot, place);
  offset = pushLouvredOfficeLobby(offset, lot, office);
  offset = pushLouvredOfficeBody(offset, lot, office);
  offset = pushLouvredOfficeLouvres(offset, lot, office);
  return pushLouvredOfficeRoof(offset, lot, office);
}

function describeLouvredOffice(lot, place) {
  const storeyCount = LOUVRED_OFFICE.lowestStoreyCount + Math.floor(lot.primarySeed * LOUVRED_OFFICE.storeyCountRange);
  return {
    front: lotFrontLateral(lot, LOUVRED_OFFICE.frontLateralMeters),
    along: place.along,
    length: place.length - 0.6,
    storeyCount,
    top: LOUVRED_OFFICE.lobbyHeightMeters + storeyCount * LOUVRED_OFFICE.storeyHeightMeters,
    concrete: pickFromList(BRUTALIST_CONCRETE_TONES, lot.secondarySeed)
  };
}

function pushLouvredOfficeLobby(offset, lot, { front, along, length, concrete }) {
  const { depthMeters, lobbyHeightMeters, lobbyRecessMeters, pilotiSpacingMeters, pilotiWidthMeters } = LOUVRED_OFFICE;
  offset = pushLotMass(offset, lot, { front: front + lobbyRecessMeters, depth: depthMeters - lobbyRecessMeters, along, length: length - 2.0, top: lobbyHeightMeters, color: STONE_TONES.darkGlass, material: MATERIAL.METAL, variant: 0.3 });
  offset = pushPlaneOutline(offset, lot, lotFrontPlane(lot, front + lobbyRecessMeters), { outline: rectangleOutline({ center: along, bottom: 0.3, width: length - 8.0, height: 3.4 }), color: ITALIAN_TONES.lobbyGlow, material: MATERIAL.GLOW });
  const pilotiCount = Math.floor(length / pilotiSpacingMeters) + 1;
  const pilotiSpan = (pilotiCount - 1) * pilotiSpacingMeters;
  for (let piloti = 0; piloti < pilotiCount; piloti++) {
    offset = pushLotBox(offset, lot, { lateral: front + pilotiWidthMeters * 0.5, along: along - pilotiSpan * 0.5 + piloti * pilotiSpacingMeters, bottom: 0, height: lobbyHeightMeters, across: pilotiWidthMeters, length: pilotiWidthMeters, color: concrete, material: MATERIAL.PLASTER, variant: PLASTER_PANEL_VARIANT });
  }
  return offset;
}

function pushLouvredOfficeBody(offset, lot, { front, along, length, storeyCount, top, concrete }) {
  const { depthMeters, lobbyHeightMeters, storeyHeightMeters } = LOUVRED_OFFICE;
  offset = pushLotMass(offset, lot, { front, depth: depthMeters, along, length, bottom: lobbyHeightMeters, top, color: concrete, material: MATERIAL.PLASTER, variant: PLASTER_PANEL_VARIANT });
  return pushLotWindowRows(offset, lot, lotFrontPlane(lot, front), {
    center: along,
    firstSill: lobbyHeightMeters + 0.9,
    storeyCount,
    storeyHeight: storeyHeightMeters,
    columnCount: 1,
    bayWidth: 0,
    windowWidth: length - 1.0,
    windowHeight: storeyHeightMeters - 1.3
  });
}

function pushLouvredOfficeLouvres(offset, lot, { front, along, length, storeyCount, top, concrete }) {
  const { lobbyHeightMeters, storeyHeightMeters, louvreProjectionMeters, louvreThicknessMeters, finSpacingMeters, finWidthMeters } = LOUVRED_OFFICE;
  const louvreTone = [concrete[0] * 1.06, concrete[1] * 1.06, concrete[2] * 1.05];
  const louvreLateral = front - louvreProjectionMeters * 0.5 + 0.05;
  for (let storey = 0; storey <= storeyCount; storey++) {
    offset = pushLotBox(offset, lot, { lateral: louvreLateral, along, bottom: lobbyHeightMeters + storey * storeyHeightMeters - louvreThicknessMeters * 0.5, height: louvreThicknessMeters, across: louvreProjectionMeters + 0.1, length, color: louvreTone, material: MATERIAL.PLASTER, variant: PLASTER_PANEL_VARIANT, occlusion: 1.0 });
  }
  const finCount = Math.floor(length / finSpacingMeters);
  for (let fin = 0; fin <= finCount; fin++) {
    offset = pushLotBox(offset, lot, { lateral: louvreLateral, along: along + (fin - finCount * 0.5) * finSpacingMeters, bottom: lobbyHeightMeters, height: top - lobbyHeightMeters, across: louvreProjectionMeters + 0.1, length: finWidthMeters, color: concrete, material: MATERIAL.PLASTER, variant: PLASTER_PANEL_VARIANT, occlusion: 0.97 });
  }
  return offset;
}

function pushLouvredOfficeRoof(offset, lot, { front, along, length, top, concrete }) {
  const { depthMeters, stairDrumRadiusMeters, stairDrumRiseMeters, plantRoomHeightMeters, plantRoomLengthShare, liftTowerRiseMeters, liftTowerSizeMeters } = LOUVRED_OFFICE;
  const roofCenter = lotPoint(lot, front + depthMeters * 0.5, along, top);
  offset = pushFlatConcreteRoof(lot.vertices, offset, { x: roofCenter[0], y: roofCenter[1], z: roofCenter[2], halfAcross: depthMeters * 0.5, halfAlong: length * 0.5, yaw: lot.yaw, color: concrete });
  offset = pushLotMass(offset, lot, { front: front + depthMeters * 0.35, depth: depthMeters * 0.5, along, length: length * plantRoomLengthShare, bottom: top, top: top + plantRoomHeightMeters, color: [concrete[0] * 0.9, concrete[1] * 0.9, concrete[2] * 0.9], material: MATERIAL.PLASTER, variant: PLASTER_PANEL_VARIANT });
  for (const end of [-1, 1]) {
    offset = pushLotMass(offset, lot, { front: front + depthMeters * 0.5, depth: liftTowerSizeMeters, along: along + end * length * 0.32, length: liftTowerSizeMeters, bottom: top, top: top + liftTowerRiseMeters, color: concrete, material: MATERIAL.PLASTER, variant: PLASTER_PANEL_VARIANT });
  }
  const drumCenter = lotPoint(lot, front + depthMeters - stairDrumRadiusMeters * 0.4, along + length * 0.5, 0);
  return pushOctagonalPrism(lot.vertices, offset, { x: drumCenter[0], y: drumCenter[1], z: drumCenter[2], bottom: -FOUNDATION_DEPTH, top: top + stairDrumRiseMeters, radius: stairDrumRadiusMeters, sideCount: 12, color: concrete, material: MATERIAL.PLASTER, variant: PLASTER_PANEL_VARIANT });
}
