// SPDX-License-Identifier: GPL-2.0-or-later
// Copyright (C) 2026 Abhishek Sengar

const JUNCTION_PAD_SURFACE_DROP_METERS = 0.015;
const JUNCTION_PAD_OVERLAP_METERS = 0.4;
const JUNCTION_CORNER_FILLET_RADIUS_METERS = 6.5;
const JUNCTION_CORNER_FILLET_STEPS = 6;
const JUNCTION_PARALLEL_CURB_SINE = 0.04;
const JUNCTION_DEAD_END_SECTOR_RADIANS = Math.PI * 1.75;
const JUNCTION_STRAIGHT_CORNER_RADIANS = Math.PI - 0.01;
const JUNCTION_DUPLICATE_POINT_METERS = 0.02;
const JUNCTION_CURB_FACE_DEPTH_METERS = 0.55;
const JUNCTION_CORNER_CURB_HEIGHT_METERS = 0.18;
const JUNCTION_CURB_ROADWARD_NUDGE_METERS = 0.004;
const JUNCTION_CURB_CAP_RAISE_METERS = 0.003;
const JUNCTION_WIDE_SECTOR_RADIANS = Math.PI * 1.05;
const JUNCTION_POCKET_PARK_BENCH_SLOT = 2;
const JUNCTION_STOP_LINE_NEAR_METERS = 3.4;
const JUNCTION_STOP_LINE_FAR_METERS = 3.8;
const POCKET_PARK_CORNER_SHARE = 0.22;
const JUNCTION_LOT_CANDIDATES_NARROW = [[0.5, 21], [0.5, 37], [0.5, 53], [0.3, 30], [0.7, 30]];
const JUNCTION_LOT_CANDIDATES_WIDE = [[0.25, 23], [0.5, 23], [0.75, 23], [0.38, 40], [0.62, 40], [0.5, 56]];

function buildJunctionGeometry(junction, slotBuffer) {
  junction.obstacles = [];
  junction.cornerLandTriangles = [];
  return withCoplanarBoxSeparation(() => collectObstacles(junction.obstacles, () => pushJunction(junction, slotBuffer), junction.y));
}

function pushJunction(junction, slotBuffer) {
  let offset = 0;
  const plaza = {
    junction,
    rng: makeRng(roadGraph.seedBase + junction.id * 977),
    roadColor: liveWeatherColor(LIVE_WEATHER_COLOR.road),
    sidewalkColor: liveWeatherColor(LIVE_WEATHER_COLOR.shoulder),
    padRadius: junction.radius,
    pointAtHeading: (heading, dist, h) => [junction.x - Math.sin(heading) * dist, junction.y + h, junction.z - Math.cos(heading) * dist]
  };

  const arms = junction.arms.filter(a => a.edge);
  offset = pushJunctionPad(slotBuffer, offset, plaza);

  const armCount = arms.length;
  for (const arm of arms) offset = pushJunctionArmApproach(slotBuffer, offset, arm);

  const maxLotsPerCorner = armCount >= 4 ? 3 : 4;
  const cornerCount = armCount === 1 ? 1 : armCount;
  const corners = Array.from({ length: cornerCount }, (_, cornerIndex) => describeJunctionCorner(plaza, arms, cornerIndex));
  for (const corner of corners) offset = pushCornerGround(slotBuffer, offset, plaza, corner);
  for (const corner of corners) offset = pushCornerLots(slotBuffer, offset, plaza, corner, maxLotsPerCorner);

  return offset / FLOATS_PER_VERT;
}

function pushJunctionPad(vertices, offset, { junction, roadColor }) {
  const surfaceHeight = junction.y - JUNCTION_PAD_SURFACE_DROP_METERS;
  const center = [junction.x, surfaceHeight, junction.z];
  const outline = junctionRoadOutline(junction);
  for (let index = 0; index < outline.length; index++) {
    const [fromX, fromZ] = outline[index];
    const [toX, toZ] = outline[(index + 1) % outline.length];
    offset = pushGroundTriangle(vertices, offset, center, [fromX, surfaceHeight, fromZ], [toX, surfaceHeight, toZ], roadColor, MATERIAL.PAVING, 0.35, 1.0);
  }
  return offset;
}

function pushJunctionArmApproach(vertices, offset, arm) {
  const node = armEndNode(arm, 0);
  const outwardSign = armOutwardSign(arm);
  const halfWidth = node.info.roadHalfWidth;
  const forwardX = node.forwardX * outwardSign, forwardZ = node.forwardZ * outwardSign;
  const rightX = node.rightX * outwardSign, rightZ = node.rightZ * outwardSign;
  const pointOnArm = (along, lateral, h) => [node.x + forwardX * along + rightX * lateral, node.y + h, node.z + forwardZ * along + rightZ * lateral];

  offset = withRoadMarkingGeometry(() => {
    for (const stripeLateral of zebraStripeLaterals(halfWidth)) {
      const stripeLeft = stripeLateral - ZEBRA_STRIPE_HALF_WIDTH_METERS;
      const stripeRight = stripeLateral + ZEBRA_STRIPE_HALF_WIDTH_METERS;
      offset = pushGroundQuad(vertices, offset, pointOnArm(0.4, stripeLeft, ZEBRA_STRIPE_HEIGHT_METERS), pointOnArm(3.0, stripeLeft, ZEBRA_STRIPE_HEIGHT_METERS), pointOnArm(3.0, stripeRight, ZEBRA_STRIPE_HEIGHT_METERS), pointOnArm(0.4, stripeRight, ZEBRA_STRIPE_HEIGHT_METERS), ZEBRA_STRIPE_COLOR, MATERIAL.PAVING, 0.2, 1.05);
    }
    const stopLineOuter = -(halfWidth - 0.4);
    return pushGroundQuad(vertices, offset, pointOnArm(JUNCTION_STOP_LINE_NEAR_METERS, stopLineOuter, ZEBRA_STRIPE_HEIGHT_METERS), pointOnArm(JUNCTION_STOP_LINE_FAR_METERS, stopLineOuter, ZEBRA_STRIPE_HEIGHT_METERS), pointOnArm(JUNCTION_STOP_LINE_FAR_METERS, -0.2, ZEBRA_STRIPE_HEIGHT_METERS), pointOnArm(JUNCTION_STOP_LINE_NEAR_METERS, -0.2, ZEBRA_STRIPE_HEIGHT_METERS), ZEBRA_STRIPE_COLOR, MATERIAL.PAVING, 0.2, 1.1);
  });
  return offset;
}

function describeJunctionCorner({ junction }, arms, cornerIndex) {
  const { firstArm, nextArm, sectorAngle } = describeCornerArms(arms, cornerIndex);
  return {
    firstArm,
    nextArm,
    sectorAngle,
    isWideSector: sectorAngle > JUNCTION_WIDE_SECTOR_RADIANS,
    firstArmClearSegments: armCornerClearSegments(firstArm, -1),
    nextArmClearSegments: armCornerClearSegments(nextArm, 1),
    bisectorHeading: firstArm.heading + sectorAngle * 0.5,
    isPocketPark: (junction.parkCorner + cornerIndex * 0.37) % 1 < POCKET_PARK_CORNER_SHARE
  };
}

function pushCornerGround(vertices, offset, plaza, corner) {
  const { padRadius, pointAtHeading, sidewalkColor } = plaza;
  const { firstArmClearSegments, nextArmClearSegments, bisectorHeading, isPocketPark } = corner;
  const { boundary, curbLine, firstBandCorner, nextBandCorner } = traceCornerBoundary(plaza, corner);

  const isGreenCorner = isPocketPark || [corner.firstArm, corner.nextArm].some(arm => armEndNode(arm, 0).info.district.groundCover === GROUND_COVER.lawn);
  const cornerSurface = isGreenCorner
    ? { color: LAWN_GREEN, material: MATERIAL.TERRAIN, variant: LAWN_TERRAIN_VARIANT }
    : { color: sidewalkColor, material: MATERIAL.PAVING, variant: PAVING_PATTERN_VARIANT.slab };
  const fanCenter = pointAtHeading(bisectorHeading, padRadius + Math.min(26, (Math.min(firstArmClearSegments, nextArmClearSegments) * SEG_LENGTH) * 0.6 + 6), JUNCTION_CORNER_CURB_HEIGHT_METERS);
  for (let step = 0; step < boundary.length; step++) {
    const nextBoundaryPoint = boundary[(step + 1) % boundary.length];
    offset = pushGroundTriangle(vertices, offset, fanCenter, boundary[step], nextBoundaryPoint, cornerSurface.color, cornerSurface.material, cornerSurface.variant, 0.96);
    plaza.junction.cornerLandTriangles.push([fanCenter, boundary[step], nextBoundaryPoint].map(point => [point[0], point[2]]));
  }
  offset = pushCurbFace(vertices, offset, curbLine, fanCenter);
  offset = pushJunctionCurbCap(vertices, offset, curbLine, fanCenter);
  const skirtDepth = 2.78;
  const skirtOutward = subtractPoints(averagePoints([firstBandCorner, nextBandCorner]), fanCenter);
  return pushFacingQuad(
    vertices, offset,
    firstBandCorner, nextBandCorner, [nextBandCorner[0], nextBandCorner[1] - skirtDepth, nextBandCorner[2]], [firstBandCorner[0], firstBandCorner[1] - skirtDepth, firstBandCorner[2]],
    [skirtOutward[0], 0, skirtOutward[2]],
    { color: [0.40, 0.40, 0.41], material: MATERIAL.STONE, variant: 0.1, occlusion: 0.8 }
  );
}

function pushCurbFace(vertices, offset, curbTopPoints, landCenter) {
  for (let step = 0; step < curbTopPoints.length - 1; step++) {
    const curbFrom = curbTopPoints[step], curbTo = curbTopPoints[step + 1];
    const inland = inlandCurbDirection(curbFrom, curbTo, landCenter);
    const roadward = (point, drop) => [
      point[0] - inland[0] * JUNCTION_CURB_ROADWARD_NUDGE_METERS,
      point[1] - drop,
      point[2] - inland[1] * JUNCTION_CURB_ROADWARD_NUDGE_METERS
    ];
    offset = pushFacingQuad(
      vertices, offset,
      roadward(curbFrom, 0), roadward(curbTo, 0), roadward(curbTo, JUNCTION_CURB_FACE_DEPTH_METERS), roadward(curbFrom, JUNCTION_CURB_FACE_DEPTH_METERS),
      [-inland[0], 0, -inland[1]],
      { color: CORNER_CURB_CONCRETE, material: MATERIAL.PLASTER, variant: 0.1, occlusion: 0.9 }
    );
  }
  return offset;
}

function pushJunctionCurbCap(vertices, offset, curbTopPoints, landCenter) {
  const capLift = CURB_CAP_LIFT_METERS + JUNCTION_CURB_CAP_RAISE_METERS;
  for (let step = 0; step < curbTopPoints.length - 1; step++) {
    const curbFrom = curbTopPoints[step], curbTo = curbTopPoints[step + 1];
    const inland = inlandCurbDirection(curbFrom, curbTo, landCenter);
    const shiftInland = (point, distance) => [point[0] + inland[0] * distance, point[1] + capLift, point[2] + inland[1] * distance];
    offset = pushGroundQuad(
      vertices, offset,
      shiftInland(curbFrom, -JUNCTION_CURB_ROADWARD_NUDGE_METERS), shiftInland(curbTo, -JUNCTION_CURB_ROADWARD_NUDGE_METERS),
      shiftInland(curbTo, CURB_CAP_WIDTH), shiftInland(curbFrom, CURB_CAP_WIDTH),
      CORNER_CURB_CONCRETE, MATERIAL.PLASTER, 0.1, 1.0
    );
  }
  return offset;
}

function inlandCurbDirection(curbFrom, curbTo, landCenter) {
  const directionX = curbTo[0] - curbFrom[0], directionZ = curbTo[2] - curbFrom[2];
  const length = Math.hypot(directionX, directionZ) || 1;
  const normalX = -directionZ / length, normalZ = directionX / length;
  const towardLand = (landCenter[0] - curbFrom[0]) * normalX + (landCenter[2] - curbFrom[2]) * normalZ;
  return towardLand < 0 ? [-normalX, -normalZ] : [normalX, normalZ];
}

function traceCornerBoundary({ junction, padRadius, pointAtHeading }, corner) {
  const plazaHeight = junction.y;
  const { firstArm, nextArm, sectorAngle, firstArmClearSegments, nextArmClearSegments } = corner;
  const firstArmSign = armOutwardSign(firstArm);
  const nextArmSign = armOutwardSign(nextArm);
  const curbHeight = JUNCTION_CORNER_CURB_HEIGHT_METERS;
  const boundary = [];
  const firstArmCurb = [];
  const nextArmCurb = [];

  for (let step = 0; step <= firstArmClearSegments; step++) {
    const node = armEndNode(firstArm, step);
    const halfWidth = node.info.roadHalfWidth;
    const curbPoint = [node.x - node.rightX * firstArmSign * halfWidth, node.y + curbHeight, node.z - node.rightZ * firstArmSign * halfWidth];
    boundary.push(curbPoint);
    firstArmCurb.push(curbPoint);
  }
  const firstOuterNode = armEndNode(firstArm, firstArmClearSegments);
  const firstBandReach = firstOuterNode.info.roadHalfWidth + ROADSIDE_BAND_REACH_METERS;
  const firstBandCorner = [firstOuterNode.x - firstOuterNode.rightX * firstArmSign * firstBandReach, firstOuterNode.y + curbHeight, firstOuterNode.z - firstOuterNode.rightZ * firstArmSign * firstBandReach];
  boundary.push(firstBandCorner);

  const nextOuterNode = armEndNode(nextArm, nextArmClearSegments);
  const nextBandReach = nextOuterNode.info.roadHalfWidth + ROADSIDE_BAND_REACH_METERS;
  if (corner.isWideSector) {
    const midHeading = firstArm.heading + sectorAngle * 0.5;
    boundary.push(pointAtHeading(midHeading, padRadius + Math.max(firstArmClearSegments, nextArmClearSegments) * SEG_LENGTH + 30, curbHeight));
  }
  const nextBandCorner = [nextOuterNode.x + nextOuterNode.rightX * nextArmSign * nextBandReach, nextOuterNode.y + curbHeight, nextOuterNode.z + nextOuterNode.rightZ * nextArmSign * nextBandReach];
  boundary.push(nextBandCorner);

  for (let step = nextArmClearSegments; step >= 0; step--) {
    const node = armEndNode(nextArm, step);
    const halfWidth = node.info.roadHalfWidth;
    const curbPoint = [node.x + node.rightX * nextArmSign * halfWidth, node.y + curbHeight, node.z + node.rightZ * nextArmSign * halfWidth];
    boundary.push(curbPoint);
    nextArmCurb.push(curbPoint);
  }

  const curbHeight3d = (point) => [point[0], plazaHeight + curbHeight, point[1]];
  const innerCurbPoints = junctionCornerCurbPath(corner).slice(1, -1).reverse().map(curbHeight3d);
  for (const curbPoint of innerCurbPoints) boundary.push(curbPoint);
  const curbLine = [...nextArmCurb, ...innerCurbPoints, ...firstArmCurb];
  return { boundary, curbLine, firstBandCorner, nextBandCorner };
}

function pushCornerLots(vertices, offset, plaza, corner, maxLotsPerCorner) {
  const { junction, rng, padRadius, pointAtHeading } = plaza;
  const { firstArm, nextArm, sectorAngle, firstArmClearSegments, nextArmClearSegments, bisectorHeading } = corner;
  const placed = [];
  const candidates = sectorAngle < 1.9 ? JUNCTION_LOT_CANDIDATES_NARROW : JUNCTION_LOT_CANDIDATES_WIDE;
  for (const [sectorFraction, distanceFromPad] of candidates) {
    if (placed.length >= maxLotsPerCorner) break;
    const size = 11 + rng() * 4;
    const heading = firstArm.heading + sectorAngle * sectorFraction;
    const candidate = pointAtHeading(heading, padRadius + distanceFromPad, 0);
    const firstArmClearance = distanceToArmCenterline(firstArm, candidate[0], candidate[2], firstArmClearSegments + 6);
    const nextArmClearance = distanceToArmCenterline(nextArm, candidate[0], candidate[2], nextArmClearSegments + 6);
    const requiredClearance = JUNCTION_ARM_CLEARANCE_METERS + size * 0.72 + 1.5;
    if (firstArmClearance < requiredClearance || nextArmClearance < requiredClearance) continue;
    if (isLotOnAnotherRoad(candidate, size, junction)) continue;
    const alongFirstArm = (candidate[0] - junction.x) * -Math.sin(firstArm.heading) + (candidate[2] - junction.z) * -Math.cos(firstArm.heading);
    const alongNextArm = (candidate[0] - junction.x) * -Math.sin(nextArm.heading) + (candidate[2] - junction.z) * -Math.cos(nextArm.heading);
    if (alongFirstArm > padRadius + firstArmClearSegments * SEG_LENGTH - size * 0.5 || alongNextArm > padRadius + nextArmClearSegments * SEG_LENGTH - size * 0.5) continue;
    if (placed.some(placedPoint => Math.hypot(placedPoint[0] - candidate[0], placedPoint[1] - candidate[2]) < size + 3)) continue;
    placed.push([candidate[0], candidate[2]]);
    if (!corner.isPocketPark) {
      offset = pushCornerBuilding(vertices, offset, candidate[0], candidate[1] + 0.18, candidate[2], bisectorHeading, size, rng);
      continue;
    }
    if (placed.length !== JUNCTION_POCKET_PARK_BENCH_SLOT) {
      plantPocketParkTree(candidate, rng);
      continue;
    }
    offset = pushPocketParkBench(vertices, offset, candidate, bisectorHeading);
  }
  return offset;
}

function isLotOnAnotherRoad(candidate, size, junction) {
  const lotHalfDiagonal = size * Math.SQRT1_2;
  const excluded = { edges: junction.arms.map(arm => arm.edge).filter(Boolean), junctions: [junction] };
  return isAreaOnOtherRoad(candidate[0], candidate[2], lotHalfDiagonal, excluded);
}

function plantPocketParkTree(spot, rng) {
  const heightSeed = rng();
  const pickSeed = rng();
  const choice = chooseTreeFromSpecies(PARK_TREE_SPECIES, { pickSeed, heightSeed });
  plantStreetTree({ x: spot[0], y: spot[1] + 0.18, z: spot[2], ...choice, maxCrownRadiusMeters: 6.5, seed: pickSeed });
}

function pushPocketParkBench(vertices, offset, spot, bisectorHeading) {
  return pushMarbleBench(vertices, offset, { base: [spot[0], spot[1] + JUNCTION_CORNER_CURB_HEIGHT_METERS, spot[2]], yaw: bisectorHeading + Math.PI * 0.5 });
}

function distanceToArmCenterline(arm, x, z, lastStep) {
  let closestDistance = Infinity;
  for (let step = 0; step <= lastStep; step += 2) {
    const node = armEndNode(arm, step);
    closestDistance = Math.min(closestDistance, Math.hypot(node.x - x, node.z - z));
  }
  return closestDistance;
}

function describeCornerArms(arms, cornerIndex) {
  const armCount = arms.length;
  const firstArm = arms[cornerIndex];
  const nextArm = arms[(cornerIndex + 1) % armCount];
  const sectorAngle = armCount === 1 ? Math.PI * 2 : (normalizeAngle(nextArm.angle - firstArm.angle) || Math.PI * 2);
  return { firstArm, nextArm, sectorAngle };
}

function junctionRoadOutline(junction) {
  const arms = junction.arms.filter(arm => arm.edge);
  if (arms.length === 0) return [];
  const cornerCount = arms.length;
  const outline = [];
  for (let cornerIndex = 0; cornerIndex < cornerCount; cornerIndex++) {
    const corner = describeCornerArms(arms, cornerIndex);
    const firstMouth = armMouthCurb(corner.firstArm, -1);
    const nextMouth = armMouthCurb(corner.nextArm, 1);
    outline.push(stepAlong(firstMouth.point, firstMouth.inward, -JUNCTION_PAD_OVERLAP_METERS));
    outline.push(...junctionCornerCurbPath(corner));
    outline.push(stepAlong(nextMouth.point, nextMouth.inward, -JUNCTION_PAD_OVERLAP_METERS));
  }
  return outline;
}

function isInsideJunctionRoadway(junction, x, z) {
  const outline = junctionRoadOutline(junction);
  let isInside = false;
  for (let index = 0, previous = outline.length - 1; index < outline.length; previous = index++) {
    const [fromX, fromZ] = outline[previous];
    const [toX, toZ] = outline[index];
    const crossesRow = (fromZ > z) !== (toZ > z);
    if (crossesRow && x < fromX + ((z - fromZ) / (toZ - fromZ)) * (toX - fromX)) isInside = !isInside;
  }
  return isInside;
}

function junctionCornerCurbPath({ firstArm, nextArm, sectorAngle }) {
  const firstMouth = armMouthCurb(firstArm, -1);
  const nextMouth = armMouthCurb(nextArm, 1);
  const sharpCorners = cornerSharpPoints(firstMouth, nextMouth, sectorAngle);
  return filletPolyline([firstMouth.point, ...sharpCorners, nextMouth.point]);
}

function armMouthCurb(arm, side) {
  const node = armEndNode(arm, 0);
  const outwardSign = armOutwardSign(arm);
  const lateral = side * outwardSign * node.info.roadHalfWidth;
  return {
    point: [node.x + node.rightX * lateral, node.z + node.rightZ * lateral],
    inward: [-node.forwardX * outwardSign, -node.forwardZ * outwardSign],
    distanceToCenter: armJunctionDistance(arm, node),
    halfWidth: node.info.roadHalfWidth
  };
}

function armJunctionDistance(arm, node) {
  const junction = arm.end === "a" ? arm.edge.ja : arm.edge.jb;
  return Math.hypot(node.x - junction.x, node.z - junction.z);
}

function cornerSharpPoints(firstMouth, nextMouth, sectorAngle) {
  if (sectorAngle >= JUNCTION_DEAD_END_SECTOR_RADIANS) {
    const capReach = (mouth) => mouth.distanceToCenter + mouth.halfWidth;
    return [stepAlong(firstMouth.point, firstMouth.inward, capReach(firstMouth)), stepAlong(nextMouth.point, nextMouth.inward, capReach(nextMouth))];
  }
  const [firstX, firstZ] = firstMouth.point;
  const [nextX, nextZ] = nextMouth.point;
  const [firstDirectionX, firstDirectionZ] = firstMouth.inward;
  const [nextDirectionX, nextDirectionZ] = nextMouth.inward;
  const directionCross = firstDirectionX * nextDirectionZ - firstDirectionZ * nextDirectionX;
  if (Math.abs(directionCross) < JUNCTION_PARALLEL_CURB_SINE) return [];
  const gapX = nextX - firstX, gapZ = nextZ - firstZ;
  const alongFirst = (gapX * nextDirectionZ - gapZ * nextDirectionX) / directionCross;
  const alongNext = (gapX * firstDirectionZ - gapZ * firstDirectionX) / directionCross;
  if (alongFirst <= 0 || alongNext <= 0) return [];
  return [stepAlong(firstMouth.point, firstMouth.inward, alongFirst)];
}

function filletPolyline(points) {
  const rounded = [points[0]];
  for (let index = 1; index < points.length - 1; index++) {
    const isPreviousEndpoint = index - 1 === 0;
    const isNextEndpoint = index + 1 === points.length - 1;
    rounded.push(...filletCorner(points[index - 1], points[index], points[index + 1], {
      previousShare: isPreviousEndpoint ? 1 : 0.5,
      nextShare: isNextEndpoint ? 1 : 0.5
    }));
  }
  rounded.push(points[points.length - 1]);
  return rounded.filter((point, index) => index === 0 || Math.hypot(point[0] - rounded[index - 1][0], point[1] - rounded[index - 1][1]) > JUNCTION_DUPLICATE_POINT_METERS);
}

function filletCorner(previous, corner, next, { previousShare, nextShare }) {
  const toPreviousLength = Math.hypot(previous[0] - corner[0], previous[1] - corner[1]);
  const toNextLength = Math.hypot(next[0] - corner[0], next[1] - corner[1]);
  if (toPreviousLength < JUNCTION_DUPLICATE_POINT_METERS || toNextLength < JUNCTION_DUPLICATE_POINT_METERS) return [corner];
  const toPrevious = [(previous[0] - corner[0]) / toPreviousLength, (previous[1] - corner[1]) / toPreviousLength];
  const toNext = [(next[0] - corner[0]) / toNextLength, (next[1] - corner[1]) / toNextLength];
  const openingAngle = Math.acos(clamp(toPrevious[0] * toNext[0] + toPrevious[1] * toNext[1], -1, 1));
  if (openingAngle >= JUNCTION_STRAIGHT_CORNER_RADIANS) return [corner];
  const halfOpeningTangent = Math.tan(openingAngle * 0.5);
  const tangentDistance = Math.min(
    JUNCTION_CORNER_FILLET_RADIUS_METERS / halfOpeningTangent,
    toPreviousLength * previousShare,
    toNextLength * nextShare
  );
  const filletRadius = tangentDistance * halfOpeningTangent;
  const bisectorLength = Math.hypot(toPrevious[0] + toNext[0], toPrevious[1] + toNext[1]) || 1;
  const bisector = [(toPrevious[0] + toNext[0]) / bisectorLength, (toPrevious[1] + toNext[1]) / bisectorLength];
  const center = stepAlong(corner, bisector, filletRadius / Math.sin(openingAngle * 0.5));
  const startPoint = stepAlong(corner, toPrevious, tangentDistance);
  const endPoint = stepAlong(corner, toNext, tangentDistance);
  const startAngle = Math.atan2(startPoint[1] - center[1], startPoint[0] - center[0]);
  const sweep = normalizeSignedAngle(Math.atan2(endPoint[1] - center[1], endPoint[0] - center[0]) - startAngle);
  const arc = [];
  for (let step = 0; step <= JUNCTION_CORNER_FILLET_STEPS; step++) {
    const angle = startAngle + sweep * (step / JUNCTION_CORNER_FILLET_STEPS);
    arc.push([center[0] + Math.cos(angle) * filletRadius, center[1] + Math.sin(angle) * filletRadius]);
  }
  return arc;
}

function normalizeSignedAngle(angle) {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

function stepAlong(point, direction, distance) {
  return [point[0] + direction[0] * distance, point[1] + direction[1] * distance];
}
