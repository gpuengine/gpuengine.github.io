// SPDX-License-Identifier: GPL-2.0-or-later
// Copyright (C) 2026 Abhishek Sengar

const TERRAIN_MAX_GRADE = 0.15;

const TERRAIN_SWELL_SHAPES = Object.freeze([
  { relativeAmplitude: 1.0, wavelengthMeters: 440, directionAngle: 0.35 },
  { relativeAmplitude: 0.8, wavelengthMeters: 360, directionAngle: 2.2 },
  { relativeAmplitude: 0.35, wavelengthMeters: 210, directionAngle: 4.4 }
]);

const TERRAIN_SWELLS = buildTerrainSwells();

function buildTerrainSwells() {
  const steepestCombinedGrade = TERRAIN_SWELL_SHAPES.reduce(
    (sum, shape) => sum + shape.relativeAmplitude * (Math.PI * 2 / shape.wavelengthMeters), 0);
  const amplitudeScale = TERRAIN_MAX_GRADE / steepestCombinedGrade;
  return TERRAIN_SWELL_SHAPES.map((shape, index) => ({
    amplitudeMeters: shape.relativeAmplitude * amplitudeScale,
    wavenumber: Math.PI * 2 / shape.wavelengthMeters,
    directionX: Math.cos(shape.directionAngle),
    directionZ: Math.sin(shape.directionAngle),
    phase: seededRandom(17.3 + index * 5.1) * Math.PI * 2
  }));
}

const TERRAIN_MAX_CURVATURE = TERRAIN_SWELLS.reduce((sum, swell) => sum + swell.amplitudeMeters * swell.wavenumber * swell.wavenumber, 0);

function terrainHeightAt(x, z) {
  let height = 0;
  for (const swell of TERRAIN_SWELLS) {
    height += swell.amplitudeMeters * Math.sin((x * swell.directionX + z * swell.directionZ) * swell.wavenumber + swell.phase);
  }
  return height;
}

function drapeVerticesOnTerrain(vertices, vertexCount) {
  for (let vertex = 0; vertex < vertexCount; vertex++) {
    const base = vertex * FLOATS_PER_VERT;
    vertices[base + 1] += terrainHeightAt(vertices[base], vertices[base + 2]);
  }
  for (let triangle = 0; triangle + 2 < vertexCount; triangle += 3) {
    recomputeTriangleNormal(vertices, triangle * FLOATS_PER_VERT);
  }
}

function recomputeTriangleNormal(vertices, base) {
  const secondBase = base + FLOATS_PER_VERT;
  const thirdBase = base + FLOATS_PER_VERT * 2;
  const edgeAX = vertices[secondBase] - vertices[base];
  const edgeAY = vertices[secondBase + 1] - vertices[base + 1];
  const edgeAZ = vertices[secondBase + 2] - vertices[base + 2];
  const edgeBX = vertices[thirdBase] - vertices[base];
  const edgeBY = vertices[thirdBase + 1] - vertices[base + 1];
  const edgeBZ = vertices[thirdBase + 2] - vertices[base + 2];
  let normalX = edgeAY * edgeBZ - edgeAZ * edgeBY;
  let normalY = edgeAZ * edgeBX - edgeAX * edgeBZ;
  let normalZ = edgeAX * edgeBY - edgeAY * edgeBX;
  const normalLength = Math.hypot(normalX, normalY, normalZ);
  if (normalLength < 1e-9) return;
  normalX /= normalLength;
  normalY /= normalLength;
  normalZ /= normalLength;
  for (const vertexBase of [base, secondBase, thirdBase]) {
    vertices[vertexBase + 3] = normalX;
    vertices[vertexBase + 4] = normalY;
    vertices[vertexBase + 5] = normalZ;
  }
}

function terrainRollAcross(x, z, heading, halfSpanMeters) {
  const rightX = Math.cos(heading);
  const rightZ = -Math.sin(heading);
  const rightSide = terrainHeightAt(x + rightX * halfSpanMeters, z + rightZ * halfSpanMeters);
  const leftSide = terrainHeightAt(x - rightX * halfSpanMeters, z - rightZ * halfSpanMeters);
  return Math.atan2(rightSide - leftSide, halfSpanMeters * 2);
}

function terrainPitchAlong(x, z, heading, halfSpanMeters) {
  const forwardX = -Math.sin(heading);
  const forwardZ = -Math.cos(heading);
  const ahead = terrainHeightAt(x + forwardX * halfSpanMeters, z + forwardZ * halfSpanMeters);
  const behind = terrainHeightAt(x - forwardX * halfSpanMeters, z - forwardZ * halfSpanMeters);
  return Math.atan2(ahead - behind, halfSpanMeters * 2);
}

function sideIsParkOf(info, side) {
  return (side < 0 && info.leftIsPark) || (side > 0 && info.rightIsPark);
}

function sideIsFieldOf(info, side) {
  return (side < 0 && info.leftIsField) || (side > 0 && info.rightIsField);
}

function sideIsValleyOf(info, side) {
  return (side < 0 && info.leftIsValley) || (side > 0 && info.rightIsValley);
}

const OUTER_GROUND_BAND = 4;
const FIRST_ROLLING_PARK_BAND = 2;

const VALLEY_FIRST_BANK_SEGMENT = 3;
const VALLEY_BANK_SEGMENTS = 3;
const VALLEY_WATER_LEVELS_METERS = Object.freeze([-0.55, -1.35, -2.35]);
const LOCAL_GROUND_SEARCH_RADIUS_METERS = 130;
const ROAD_SURFACE_HEIGHT_METERS = 0.0;
const SIDEWALK_HEIGHT_METERS = 0.18;
const GROUND_BAND_OFFSETS_METERS = Object.freeze([2.8, 7.2, 15.6, 27.6, 42.6]);

function groundHeightAtLateral(node, lateralOffset, worldX, worldZ) {
  const info = node.info;
  const distanceFromCenter = Math.abs(lateralOffset);
  const side = lateralOffset < 0 ? -1 : 1;
  if (distanceFromCenter <= info.roadHalfWidth) return ROAD_SURFACE_HEIGHT_METERS;
  if (side < 0 ? node.hidesLeftSide : node.hidesRightSide) return hiddenSideGroundHeight(info, distanceFromCenter);
  if (info.isIntersection) return 0.02;
  const bandEdges = GROUND_BAND_OFFSETS_METERS.map(bandOffset => info.roadHalfWidth + bandOffset);
  if (distanceFromCenter <= bandEdges[0]) return SIDEWALK_HEIGHT_METERS;
  if (!sideIsParkOf(info, side) && !sideIsValleyOf(info, side)) return 0.2;
  for (let band = 0; band < bandEdges.length - 1; band++) {
    if (distanceFromCenter <= bandEdges[band + 1]) {
      const fraction = (distanceFromCenter - bandEdges[band]) / (bandEdges[band + 1] - bandEdges[band]);
      return lerp(bandHeightAt(worldX, worldZ, lateralOffset, band, info), bandHeightAt(worldX, worldZ, lateralOffset, band + 1, info), fraction);
    }
  }
  return SIDEWALK_HEIGHT_METERS;
}

function hiddenSideGroundHeight(info, distanceFromCenter) {
  if (!info.isSharpBend || distanceFromCenter <= info.roadHalfWidth + ROAD_SHOULDER_WIDTH_METERS) return SIDEWALK_HEIGHT_METERS;
  return SHARP_BEND_UNDERLAY_HEIGHT;
}

function bandHeightAt(worldX, worldZ, lateralOffset, band, blockInfo) {
  const flatHeight = blockInfo.isIntersection ? 0.01 : SIDEWALK_HEIGHT_METERS;
  if (band === 0) return flatHeight;
  if (sideIsValleyOf(blockInfo, lateralOffset) && !blockInfo.isIntersection) {
    return valleyBandHeight(band, blockInfo);
  }
  const isParkBand = sideIsParkOf(blockInfo, lateralOffset) && band >= FIRST_ROLLING_PARK_BAND && band < OUTER_GROUND_BAND && !blockInfo.isIntersection;
  if (isParkBand) return parkBandHeight(worldX, worldZ, band, blockInfo);
  return flatHeight;
}

function valleyBandHeight(band, blockInfo) {
  if (band < 2 || band >= OUTER_GROUND_BAND) return SIDEWALK_HEIGHT_METERS;
  return lerp(SIDEWALK_HEIGHT_METERS, valleyBasinDepth(blockInfo.waterStyle), valleyEnvelope(blockInfo.inBlockIdx));
}

function valleyEnvelope(indexInBlock) {
  const rise = clamp((indexInBlock - VALLEY_FIRST_BANK_SEGMENT) / VALLEY_BANK_SEGMENTS, 0.0, 1.0);
  const fall = clamp((MANHATTAN_BLOCK_PERIOD - 1 - indexInBlock) / VALLEY_BANK_SEGMENTS, 0.0, 1.0);
  return smoothRamp(rise) * smoothRamp(fall);
}

function smoothRamp(fraction) {
  return fraction * fraction * (3.0 - 2.0 * fraction);
}

function valleyWaterLevel(waterStyle) {
  return VALLEY_WATER_LEVELS_METERS[waterStyle] ?? VALLEY_WATER_LEVELS_METERS[0];
}

function isValleyFullyFlooded(indexInBlock) {
  return valleyEnvelope(indexInBlock) >= 1.0;
}

function surfaceOffsetBetweenNodes(startNode, endNode, lateralOffset, alongFraction, worldX, worldZ) {
  const banded = bandedSurfaceOffset(startNode, endNode, lateralOffset, alongFraction);
  if (banded !== null) return banded;
  return lerp(
    groundHeightAtLateral(startNode, lateralOffset, worldX, worldZ),
    groundHeightAtLateral(endNode, lateralOffset, worldX, worldZ),
    alongFraction
  );
}

function bandedSurfaceOffset(startNode, endNode, lateralOffset, alongFraction) {
  const startInfo = startNode.info;
  const side = lateralOffset < 0 ? -1 : 1;
  if (!startInfo || !endNode.info || startInfo.isIntersection) return null;
  if (side < 0 ? startNode.hidesLeftSide : startNode.hidesRightSide) return null;
  if (!sideIsParkOf(startInfo, side) && !sideIsValleyOf(startInfo, side)) return null;
  const endInfo = endNode.info.isIntersection ? { ...endNode.info, isIntersection: false } : endNode.info;
  const distanceFromCenter = Math.abs(lateralOffset);
  for (let band = 0; band < GROUND_BAND_OFFSETS_METERS.length - 1; band++) {
    const startInner = startInfo.roadHalfWidth + GROUND_BAND_OFFSETS_METERS[band];
    const startOuter = startInfo.roadHalfWidth + GROUND_BAND_OFFSETS_METERS[band + 1];
    const endInner = endInfo.roadHalfWidth + GROUND_BAND_OFFSETS_METERS[band];
    const endOuter = endInfo.roadHalfWidth + GROUND_BAND_OFFSETS_METERS[band + 1];
    const inner = lerp(startInner, endInner, alongFraction);
    const outer = lerp(startOuter, endOuter, alongFraction);
    if (band === 0 && distanceFromCenter < inner) return null;
    if (distanceFromCenter > outer) continue;
    const corners = {
      startInner: bandCornerHeight(startNode, side * startInner, band, startInfo),
      startOuter: bandCornerHeight(startNode, side * startOuter, band + 1, startInfo),
      endInner: bandCornerHeight(endNode, side * endInner, band, endInfo),
      endOuter: bandCornerHeight(endNode, side * endOuter, band + 1, endInfo)
    };
    return interpolateBandTriangles(corners, alongFraction, (distanceFromCenter - inner) / (outer - inner), side);
  }
  return null;
}

function bandCornerHeight(node, lateral, band, info) {
  return bandHeightAt(node.x + node.rightX * lateral, node.z + node.rightZ * lateral, lateral, band, info);
}

function interpolateBandTriangles({ startInner, startOuter, endInner, endOuter }, along, across, side) {
  if (side > 0) {
    if (along >= across) return startInner + along * (endInner - startInner) + across * (endOuter - endInner);
    return startInner + across * (startOuter - startInner) + along * (endOuter - startOuter);
  }
  if (along + across <= 1.0) return startInner + along * (endInner - startInner) + across * (startOuter - startInner);
  return endOuter + (1.0 - along) * (startOuter - endOuter) + (1.0 - across) * (endInner - endOuter);
}

function localGroundHeightAt(x, z) {
  const nearest = nearestEdgePoint(x, z, LOCAL_GROUND_SEARCH_RADIUS_METERS);
  if (!nearest) return SIDEWALK_HEIGHT_METERS;
  const { edge, segmentIndex, edgePosition } = nearest;
  const startNode = edge.nodes[segmentIndex];
  const endNode = edge.nodes[segmentIndex + 1];
  const alongFraction = edgePosition - segmentIndex;
  const centerX = lerp(startNode.x, endNode.x, alongFraction);
  const centerZ = lerp(startNode.z, endNode.z, alongFraction);
  const centerY = lerp(startNode.y, endNode.y, alongFraction);
  const lateral = (x - centerX) * lerp(startNode.rightX, endNode.rightX, alongFraction) + (z - centerZ) * lerp(startNode.rightZ, endNode.rightZ, alongFraction);
  return centerY + surfaceOffsetBetweenNodes(startNode, endNode, lateral, alongFraction, x, z);
}

const farCityReachCache = new WeakMap();

function highestStreamedGroundHeightAt(x, z) {
  let highest = -Infinity;
  for (const item of segmentStreaming.slotItems) {
    if (!item || !item.edge) continue;
    const height = segmentGroundHeightAt(item.edge.nodes[item.segmentIndex], item.edge.nodes[item.segmentIndex + 1], x, z);
    if (height > highest) highest = height;
  }
  return highest;
}

function segmentGroundHeightAt(startNode, endNode, x, z) {
  if (!startNode.info || !endNode.info) return -Infinity;
  const { fraction: alongFraction, lateral } = locateInSegmentFrame(describeSegmentFrameBasis(startNode, endNode), x, z);
  if (!(alongFraction >= 0 && alongFraction <= 1)) return -Infinity;
  const offset = drawnGroundOffset({ startNode, endNode, lateral, alongFraction, x, z });
  if (offset === null) return -Infinity;
  return terrainHeightAt(x, z) + lerp(startNode.y, endNode.y, alongFraction) + offset;
}

function drawnGroundOffset({ startNode, endNode, lateral, alongFraction, x, z }) {
  const distanceFromCenter = Math.abs(lateral);
  const side = lateral < 0 ? -1 : 1;
  const roadHalfWidth = startNode.info.roadHalfWidth;
  if (distanceFromCenter > FAR_REACH) return null;
  const isSideHidden = side < 0 ? startNode.hidesLeftSide : startNode.hidesRightSide;
  if (isSideHidden) return distanceFromCenter >= roadHalfWidth + ROAD_SHOULDER_WIDTH_METERS ? UNDERLAY_HEIGHT : null;
  if (distanceFromCenter <= roadHalfWidth + ROADSIDE_BAND_REACH_METERS) return surfaceOffsetBetweenNodes(startNode, endNode, lateral, alongFraction, x, z);
  return distanceFromCenter <= cachedFarCityReach(startNode, endNode, side) ? FAR_PLAZA_HEIGHT_METERS : UNDERLAY_HEIGHT;
}

function cachedFarCityReach(startNode, endNode, side) {
  const graphVersion = `${roadGraph.edges.size}:${roadGraph.junctions.size}`;
  let cached = farCityReachCache.get(startNode);
  if (!cached || cached.graphVersion !== graphVersion) {
    cached = { graphVersion, reachBySide: new Map() };
    farCityReachCache.set(startNode, cached);
  }
  if (!cached.reachBySide.has(side)) {
    const { pointAlong } = makeSegmentPointFunctions(startNode, endNode);
    cached.reachBySide.set(side, describeFarCityReach(startNode, pointAlong, side));
  }
  return cached.reachBySide.get(side);
}

function valleyBasinDepth(waterStyle) {
  if (waterStyle === 0) return -1.45;
  if (waterStyle === 1) return -2.45;
  return -3.85;
}

function parkBandHeight(worldX, worldZ, band, blockInfo) {
  const parkEnvelope = blockProgressEnvelope(blockInfo.inBlockIdx) * Math.sin((band / OUTER_GROUND_BAND) * Math.PI);
  return SIDEWALK_HEIGHT_METERS + (Math.sin(worldX * 0.045 + worldZ * 0.045) * 0.5 + 0.5) * 1.15 * parkEnvelope;
}

function blockProgressEnvelope(indexInBlock) {
  const blockProgress = clamp((indexInBlock - 2) / (MANHATTAN_BLOCK_PERIOD - 3), 0.0, 1.0);
  return Math.sin(blockProgress * Math.PI);
}
