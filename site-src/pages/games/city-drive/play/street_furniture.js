// SPDX-License-Identifier: GPL-2.0-or-later
// Copyright (C) 2026 Abhishek Sengar

const SIDEWALK_LAMP_SLOT_PERIOD = 3;
const SIDEWALK_LAMP_SLOT_PHASE = 1;
const STREET_LIGHT_POOL_HEIGHT_METERS = 4.6;
const STREET_LAMP_WORKING_SHARE = 0.6;
const STREET_LAMP_HASH_FRACTION_STEPS = 16777216;
const STREET_LAMP_SALT_MULTIPLIER = 7919;
const DARK_LAMP_GLASS_COLOR = Object.freeze([0.09, 0.10, 0.11]);

const WALL_LANTERN = Object.freeze({
  heightMeters: 4.6,
  bracketReachMeters: 0.7,
  bracketThicknessMeters: 0.08,
  facadeEdgeInsetMeters: 0.9,
  lampSize: [0.3, 0.44, 0.3],
  capSize: [0.4, 0.07, 0.4],
  ironColor: [0.14, 0.15, 0.16],
  glowColor: [1.0, 0.94, 0.84]
});

const CURB_LIGHT = Object.freeze({
  lengthMeters: 0.9,
  heightMeters: 0.05,
  depthMeters: 0.05,
  centerHeightMeters: 0.1,
  roadwardOfCurbMeters: 0.015,
  glowColor: [0.96, 0.97, 1.0]
});

const MARBLE_BENCH = Object.freeze({ lengthMeters: 2.1, seatDepthMeters: 0.56, seatThicknessMeters: 0.12, seatHeightMeters: 0.46, legInsetMeters: 0.32, legThicknessMeters: 0.18 });
const MARBLE_BENCH_TONES = Object.freeze({ seat: [0.91, 0.90, 0.87], leg: [0.60, 0.59, 0.56] });

function pushSidewalkFurniture(offset, lot) {
  if (!isSidewalkLampSlot(lot.inBlockIdx)) return offset;
  return pushCurbLight(offset, lot);
}

function isStreetLampWorking(segmentIndex, side) {
  return (streetLampHash(segmentIndex, side) >>> 8) < streetLampWorkingThreshold();
}

function streetLampWorkingThreshold() {
  return Math.floor(STREET_LAMP_WORKING_SHARE * STREET_LAMP_HASH_FRACTION_STEPS);
}

function streetLampSalt() {
  return Math.floor(WORLD_SEED * STREET_LAMP_SALT_MULTIPLIER) >>> 0;
}

function streetLampHash(segmentIndex, side) {
  const sideCode = side < 0 ? 1 : 2;
  let hash = (Math.imul(segmentIndex | 0, 0x9E3779B1) ^ Math.imul(sideCode, 0x85EBCA77) ^ streetLampSalt()) >>> 0;
  hash = Math.imul(hash ^ (hash >>> 15), 0x2C1B3C6D) >>> 0;
  return (hash ^ (hash >>> 12)) >>> 0;
}

function lampGlassFinish(isWorking, litColor) {
  if (isWorking) return { color: litColor, material: MATERIAL.GLOW };
  return { color: DARK_LAMP_GLASS_COLOR, material: MATERIAL.METAL };
}

function pushFacadeLanterns(vertices, offset, segment) {
  const { startInfo } = segment;
  if (startInfo.isIntersection || !isSidewalkLampSlot(startInfo.inBlockIdx)) return offset;
  for (const side of [-1, 1]) {
    const host = describeHostBuilding(segment, side, nearestLotCenter(startInfo.inBlockIdx));
    if (!host) continue;
    const reach = host.halfLength - WALL_LANTERN.facadeEdgeInsetMeters;
    const along = clamp(0, host.centerAlong - reach, host.centerAlong + reach);
    const isWorking = isStreetLampWorking(segment.startNode.index, side);
    offset = pushWallLantern(vertices, offset, segment, { side, along, facadeLateral: host.front, isWorking });
  }
  return offset;
}

function pushWallLantern(vertices, offset, segment, { side, along, facadeLateral, isWorking }) {
  const lantern = WALL_LANTERN;
  const fraction = along / SEG_LENGTH;
  const yaw = segment.startNode.heading;
  const lampLateral = facadeLateral - lantern.bracketReachMeters;
  const pointAt = (lateral, height) => segment.pointAlong(fraction, side * lateral, height);
  offset = pushBox(vertices, offset, {
    center: pointAt(facadeLateral - lantern.bracketReachMeters * 0.5, lantern.heightMeters + lantern.lampSize[1] * 0.5),
    size: [lantern.bracketReachMeters, lantern.bracketThicknessMeters, lantern.bracketThicknessMeters],
    yaw, color: lantern.ironColor, material: MATERIAL.METAL, occlusion: 0.95
  });
  offset = pushBox(vertices, offset, {
    center: pointAt(lampLateral, lantern.heightMeters + lantern.lampSize[1] + lantern.capSize[1] * 0.5),
    size: lantern.capSize,
    yaw, color: lantern.ironColor, material: MATERIAL.METAL, occlusion: 0.95
  });
  return pushBox(vertices, offset, {
    center: pointAt(lampLateral, lantern.heightMeters + lantern.lampSize[1] * 0.5),
    size: lantern.lampSize,
    yaw, ...lampGlassFinish(isWorking, lantern.glowColor), occlusion: 1.0
  });
}

function pushCurbLight(offset, lot) {
  const { vertices, x, y, z, yaw, side, roadHalfWidth, rightX, rightZ, segIndex } = lot;
  const lateral = side * (roadHalfWidth - CURB_LIGHT.roadwardOfCurbMeters);
  return pushBox(vertices, offset, {
    center: [x + rightX * lateral, y + CURB_LIGHT.centerHeightMeters, z + rightZ * lateral],
    size: [CURB_LIGHT.depthMeters, CURB_LIGHT.heightMeters, CURB_LIGHT.lengthMeters],
    yaw, ...lampGlassFinish(isStreetLampWorking(segIndex, side), CURB_LIGHT.glowColor), occlusion: 1.0
  });
}

function pushMarbleBench(vertices, offset, { base, yaw }) {
  const bench = MARBLE_BENCH;
  const [x, y, z] = base;
  const seatCenterY = y + bench.seatHeightMeters - bench.seatThicknessMeters * 0.5;
  const legHeight = bench.seatHeightMeters - bench.seatThicknessMeters;
  for (const end of [-1, 1]) {
    const legAlong = end * (bench.lengthMeters * 0.5 - bench.legInsetMeters);
    const legCenter = transformPoint(0, legHeight * 0.5, legAlong, x, y, z, yaw, 0, 0);
    offset = pushBox(vertices, offset, { center: legCenter, size: [bench.seatDepthMeters - 0.08, legHeight, bench.legThicknessMeters], yaw, color: MARBLE_BENCH_TONES.leg, material: MATERIAL.STONE, occlusion: 0.9, variant: 0.1 });
  }
  registerObstacle("barrier", x, z, bench.seatDepthMeters + 0.2, bench.lengthMeters + 0.2, yaw);
  return pushBox(vertices, offset, { center: [x, seatCenterY, z], size: [bench.seatDepthMeters, bench.seatThicknessMeters, bench.lengthMeters], yaw, color: MARBLE_BENCH_TONES.seat, material: MATERIAL.MARBLE, occlusion: 1.0, variant: 0.1 });
}

function isSidewalkLampSlot(inBlockIdx) {
  return inBlockIdx % SIDEWALK_LAMP_SLOT_PERIOD === SIDEWALK_LAMP_SLOT_PHASE;
}
