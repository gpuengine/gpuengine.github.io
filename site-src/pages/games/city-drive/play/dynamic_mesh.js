// SPDX-License-Identifier: GPL-2.0-or-later
// Copyright (C) 2026 Abhishek Sengar

const LAKE_DEPTH_BELOW_TERRAIN_METERS = 2.6;

const LAKE_GRID_OFFSETS = Object.freeze([-900, -400, -180, -80, -30, 0, 30, 80, 180, 400, 900]);

const LAKE_GRID_SNAP_METERS = 30;

const LAKE_FALLBACK_COLOR = [0.12, 0.40, 0.58];
const LAKE_FLOW_SPEED = 0.25;
const LAKE_DEPTH_SHADE = 0.96;

const TRAFFIC_BODY_LIFT_METERS = 0.40;
const TRAFFIC_SHADOW_COLOR = [0.03, 0.04, 0.06];
const TRAFFIC_GLASS_COLOR = [0.06, 0.09, 0.12];
const TRAFFIC_TIRE_COLOR = [0.10, 0.11, 0.13];
const TRAFFIC_HEADLIGHT_COLOR = [1.0, 0.96, 0.80];
const TRAFFIC_TAILLIGHT_COLOR = [1.0, 0.14, 0.18];
const TRAFFIC_SHADOW_HEIGHT_METERS = -0.36;
const TRAFFIC_SHADOW_SPREAD = Object.freeze({ across: 1.08, along: 1.04 });
const BLOB_SHADOW_VARIANT = 1.0;

const PEDESTRIAN_SHADOW_COLOR = [0.03, 0.04, 0.06];
const PEDESTRIAN_SKIN_COLOR = [0.92, 0.76, 0.64];
const PEDESTRIAN_SWING_RADIANS = 0.45;
const PEDESTRIAN_SHADOW_SIZE_METERS = 0.7;
const PEDESTRIAN_SHADOW_HEIGHT_METERS = 0.03;

const MOVING_PART = Object.freeze({ box: 0, groundQuad: 1, playerBody: 2, playerCabin: 3, playerTailLights: 4, playerWheelLeft: 5, playerWheelRight: 6 });
const BOXES_PER_TRAFFIC_VEHICLE = 11;
const BOXES_PER_PEDESTRIAN = 6;
const PLAYER_CAR_CALIPER_COUNT = 4;
const PLAYER_WHEELS_PER_SIDE = 2;
const MOVING_PART_SCRATCH_VERTS = VERTS_PER_SEGMENT;
const UNIT_SCALE = Object.freeze([1, 1, 1]);
const WHITE_TINT = Object.freeze([1, 1, 1]);
const UNIT_GROUND_QUAD_CORNERS = Object.freeze([[-0.5, 0, -0.5], [0.5, 0, -0.5], [0.5, 0, 0.5], [-0.5, 0, 0.5]]);

const lakeSurfaceVertices = new Float32Array(DYNAMIC_MESH_MAX_VERTS * FLOATS_PER_VERT);
const lakeSurfaceIndices = new Uint16Array(evenIndexCount(DYNAMIC_MESH_MAX_VERTS));
const movingObjects = { batch: null };

function uploadDynamicDriveMesh(car, renderer, biome) {
  const batch = movingInstanceBatchFor(renderer);
  batch.counts.fill(0);
  addPlayerCarInstances(batch, car, state.cameraMode);
  if (state.trafficEnabled) {
    for (const vehicle of state.traffic) {
      if (vehicle.mode !== "hidden") addTrafficVehicleInstances(batch, vehicle);
    }
    for (const pedestrian of state.pedestrians) {
      if (!pedestrian.hidden) addPedestrianInstances(batch, pedestrian);
    }
  }
  addParticleInstances(batch, particles);
  renderer.uploadMovingInstances(batch);
  return uploadLakeSurface(car, renderer, biome.waterColor || LAKE_FALLBACK_COLOR);
}

function uploadLakeSurface(car, renderer, waterColor) {
  const soupVertexCount = pushLakeSurface(lakeSurfaceVertices, 0, car, waterColor);
  const { vertexCount, indexCount } = weldTriangleSoup(lakeSurfaceVertices, soupVertexCount, lakeSurfaceIndices, DYNAMIC_MESH_MAX_VERTS);
  return renderer.uploadDynamicMesh({ vertexData: lakeSurfaceVertices, vertexCount, indexData: lakeSurfaceIndices, indexCount });
}

function movingInstanceBatchFor(renderer) {
  if (movingObjects.batch) return movingObjects.batch;
  const capacities = movingPartCapacities();
  renderer.setMovingPartLibrary({ ...buildMovingPartLibrary(), instanceCapacity: capacities.reduce((sum, capacity) => sum + capacity, 0) });
  movingObjects.batch = createMovingInstanceBatch(capacities);
  return movingObjects.batch;
}

function movingPartCapacities() {
  const capacities = new Array(Object.keys(MOVING_PART).length).fill(1);
  capacities[MOVING_PART.box] = TRAFFIC_VEHICLE_COUNT * BOXES_PER_TRAFFIC_VEHICLE + PEDESTRIAN_COUNT * BOXES_PER_PEDESTRIAN + PARTICLE_POOL_SIZE + PLAYER_CAR_CALIPER_COUNT;
  capacities[MOVING_PART.groundQuad] = TRAFFIC_VEHICLE_COUNT + PEDESTRIAN_COUNT;
  capacities[MOVING_PART.playerWheelLeft] = PLAYER_WHEELS_PER_SIDE;
  capacities[MOVING_PART.playerWheelRight] = PLAYER_WHEELS_PER_SIDE;
  return capacities;
}

function movingPartBuilders() {
  const builders = [];
  builders[MOVING_PART.box] = vertices => pushBox(vertices, 0, { center: [0, 0, 0], size: UNIT_SCALE, color: WHITE_TINT, material: 0, occlusion: 1, variant: 0 });
  builders[MOVING_PART.groundQuad] = vertices => pushGroundQuad(vertices, 0, ...UNIT_GROUND_QUAD_CORNERS, WHITE_TINT, 0, 0, 1);
  builders[MOVING_PART.playerBody] = buildPlayerCarBodyMesh;
  builders[MOVING_PART.playerCabin] = buildPlayerCarCabinMesh;
  builders[MOVING_PART.playerTailLights] = buildPlayerCarTailLightMesh;
  builders[MOVING_PART.playerWheelLeft] = vertices => buildPlayerWheelMesh(vertices, -1);
  builders[MOVING_PART.playerWheelRight] = vertices => buildPlayerWheelMesh(vertices, 1);
  return builders;
}

function buildMovingPartLibrary() {
  const scratchVertices = new Float32Array(MOVING_PART_SCRATCH_VERTS * FLOATS_PER_VERT);
  const scratchIndices = new Uint16Array(MOVING_PART_SCRATCH_VERTS);
  const vertexChunks = [];
  const indexChunks = [];
  const parts = [];
  let baseVertex = 0;
  let firstIndex = 0;
  for (const build of movingPartBuilders()) {
    const { vertexCount, indexCount } = weldTriangleSoup(scratchVertices, build(scratchVertices) / FLOATS_PER_VERT, scratchIndices);
    vertexChunks.push(scratchVertices.slice(0, vertexCount * FLOATS_PER_VERT));
    indexChunks.push(scratchIndices.slice(0, indexCount));
    parts.push({ baseVertex, firstIndex, indexCount });
    baseVertex += vertexCount;
    firstIndex += indexCount;
  }
  const vertexData = new Float32Array(baseVertex * FLOATS_PER_VERT);
  const indexData = new Uint16Array(evenIndexCount(firstIndex));
  vertexChunks.reduce((cursor, chunk) => (vertexData.set(chunk, cursor), cursor + chunk.length), 0);
  indexChunks.reduce((cursor, chunk) => (indexData.set(chunk, cursor), cursor + chunk.length), 0);
  return { vertexData, indexData, parts };
}

function createMovingInstanceBatch(capacities) {
  const regionStarts = new Uint32Array(capacities.length);
  let instanceTotal = 0;
  capacities.forEach((capacity, part) => {
    regionStarts[part] = instanceTotal;
    instanceTotal += capacity;
  });
  return { data: new Float32Array(instanceTotal * MOVING_INSTANCE_FLOATS), regionStarts, capacities, counts: new Uint32Array(capacities.length) };
}

function addMovingInstance(batch, part, { center, yaw = 0, pitch = 0, roll = 0, scale = UNIT_SCALE, tint = WHITE_TINT, material = 0, variant = 0, occlusion = 1 }) {
  if (batch.counts[part] >= batch.capacities[part]) return;
  const firstFloat = (batch.regionStarts[part] + batch.counts[part]++) * MOVING_INSTANCE_FLOATS;
  const [axisX, axisY, axisZ] = rotationBasis(yaw, pitch, roll);
  const data = batch.data;
  for (let row = 0; row < 3; row++) {
    const rowStart = firstFloat + row * 4;
    data[rowStart] = axisX[row] * scale[0];
    data[rowStart + 1] = axisY[row] * scale[1];
    data[rowStart + 2] = axisZ[row] * scale[2];
    data[rowStart + 3] = center[row];
  }
  data.set(tint, firstFloat + 12);
  data[firstFloat + 15] = material;
  data[firstFloat + 16] = variant;
  data[firstFloat + 17] = occlusion;
  data[firstFloat + 18] = 0;
  data[firstFloat + 19] = 0;
}

function addBoxInstance(batch, { center, size, yaw = 0, pitch = 0, roll = 0, color, material = MATERIAL.TERRAIN, occlusion = 1.0, variant = 0.4 }) {
  addMovingInstance(batch, MOVING_PART.box, { center, yaw, pitch, roll, scale: size, tint: color, material, variant, occlusion });
}

function pushLakeSurface(vertices, vertCount, car, waterColor) {
  let offset = vertCount * FLOATS_PER_VERT;
  const originX = Math.round(car.x / LAKE_GRID_SNAP_METERS) * LAKE_GRID_SNAP_METERS;
  const originZ = Math.round(car.z / LAKE_GRID_SNAP_METERS) * LAKE_GRID_SNAP_METERS;
  const gridOffsets = LAKE_GRID_OFFSETS;
  const cellSizeAround = (index) => Math.max(
    index > 0 ? gridOffsets[index] - gridOffsets[index - 1] : 0,
    index < gridOffsets.length - 1 ? gridOffsets[index + 1] - gridOffsets[index] : 0
  );
  const gridPoint = (column, row) => {
    const x = originX + gridOffsets[column];
    const z = originZ + gridOffsets[row];
    return [x, lakeSurfaceHeightAt(x, z, Math.max(cellSizeAround(column), cellSizeAround(row))), z];
  };
  for (let row = 0; row < gridOffsets.length - 1; row++) {
    for (let column = 0; column < gridOffsets.length - 1; column++) {
      offset = pushGroundQuad(vertices, offset, gridPoint(column, row), gridPoint(column + 1, row), gridPoint(column + 1, row + 1), gridPoint(column, row + 1), waterColor, MATERIAL.WATER, LAKE_FLOW_SPEED, LAKE_DEPTH_SHADE);
    }
  }
  return offset / FLOATS_PER_VERT;
}

function lakeSurfaceHeightAt(x, z, cellSizeMeters) {
  const sagAllowance = TERRAIN_MAX_CURVATURE * cellSizeMeters * cellSizeMeters / 8;
  return terrainHeightAt(x, z) - LAKE_DEPTH_BELOW_TERRAIN_METERS - sagAllowance;
}

function addTrafficVehicleInstances(batch, vehicle) {
  const pose = trafficVehiclePose(vehicle);
  addTrafficVehicleShadow(batch, vehicle, pose);
  if (vehicle.type === "truck") addTruckBody(batch, vehicle, pose);
  else addCarBody(batch, vehicle, pose);
  addTrafficVehicleLights(batch, vehicle, pose);
  addTrafficVehicleWheels(batch, vehicle, pose);
}

function trafficVehiclePose(vehicle) {
  return {
    centerX: vehicle.x,
    centerY: vehicle.y + TRAFFIC_BODY_LIFT_METERS,
    centerZ: vehicle.z,
    yaw: vehicle.heading,
    pitch: vehicle.pitch,
    roll: vehicle.roll
  };
}

function toTrafficVehicleWorld(pose, localX, localY, localZ) {
  return transformPoint(localX, localY, localZ, pose.centerX, pose.centerY, pose.centerZ, pose.yaw, pose.pitch, pose.roll);
}

function addTrafficVehicleBox(batch, pose, { center, size, color, material, occlusion }) {
  addBoxInstance(batch, { center, size, yaw: pose.yaw, pitch: pose.pitch, roll: pose.roll, color, material, occlusion });
}

function addTrafficVehicleShadow(batch, vehicle, pose) {
  addMovingInstance(batch, MOVING_PART.groundQuad, {
    center: toTrafficVehicleWorld(pose, 0, TRAFFIC_SHADOW_HEIGHT_METERS, 0),
    yaw: pose.yaw,
    pitch: pose.pitch,
    roll: pose.roll,
    scale: [vehicle.width * TRAFFIC_SHADOW_SPREAD.across, 1, vehicle.length * TRAFFIC_SHADOW_SPREAD.along],
    tint: TRAFFIC_SHADOW_COLOR,
    material: MATERIAL.TERRAIN,
    variant: BLOB_SHADOW_VARIANT,
    occlusion: 0.25
  });
}

function addTruckBody(batch, vehicle, pose) {
  const bodyWidth = vehicle.width;
  const bodyLength = vehicle.length;
  const bodyHeight = vehicle.height;
  addTrafficVehicleBox(batch, pose, {
    center: toTrafficVehicleWorld(pose, 0, 0.35, -bodyLength * 0.32),
    size: [bodyWidth * 0.95, bodyHeight * 0.72, bodyLength * 0.32],
    color: vehicle.color,
    material: MATERIAL.CAR_PAINT,
    occlusion: 0.95
  });
  addTrafficVehicleBox(batch, pose, {
    center: toTrafficVehicleWorld(pose, 0, 0.56, -bodyLength * 0.38),
    size: [bodyWidth * 0.86, bodyHeight * 0.32, bodyLength * 0.22],
    color: TRAFFIC_GLASS_COLOR,
    material: MATERIAL.CAR_GLASS,
    occlusion: 1.0
  });
  addTrafficVehicleBox(batch, pose, {
    center: toTrafficVehicleWorld(pose, 0, 0.62, bodyLength * 0.14),
    size: [bodyWidth, bodyHeight, bodyLength * 0.68],
    color: vehicle.secondaryColor,
    material: MATERIAL.METAL,
    occlusion: 0.98
  });
}

function addCarBody(batch, vehicle, pose) {
  const bodyWidth = vehicle.width;
  const bodyLength = vehicle.length;
  const bodyHeight = vehicle.height;
  const isSuv = vehicle.type === "suv";
  const cabinLength = isSuv ? bodyLength * 0.66 : bodyLength * 0.52;
  const cabinOffsetZ = isSuv ? bodyLength * 0.06 : bodyLength * 0.04;
  addTrafficVehicleBox(batch, pose, {
    center: [pose.centerX, pose.centerY + 0.12, pose.centerZ],
    size: [bodyWidth, bodyHeight * 0.48, bodyLength],
    color: vehicle.color,
    material: MATERIAL.CAR_PAINT,
    occlusion: 0.98
  });
  addTrafficVehicleBox(batch, pose, {
    center: toTrafficVehicleWorld(pose, 0, bodyHeight * 0.52, cabinOffsetZ),
    size: [bodyWidth * 0.84, bodyHeight * 0.44, cabinLength],
    color: TRAFFIC_GLASS_COLOR,
    material: MATERIAL.CAR_GLASS,
    occlusion: 0.95
  });
  addTrafficVehicleBox(batch, pose, {
    center: toTrafficVehicleWorld(pose, 0, bodyHeight * 0.75, cabinOffsetZ),
    size: [bodyWidth * 0.78, 0.10, cabinLength * 0.88],
    color: vehicle.color,
    material: MATERIAL.CAR_PAINT,
    occlusion: 1.05
  });
}

function addTrafficVehicleLights(batch, vehicle, pose) {
  const lateral = vehicle.width * 0.34;
  const halfLength = vehicle.length * 0.50;
  addTrafficLightPair(batch, pose, {
    lateral, height: 0.12, along: -halfLength - 0.03, size: [0.34, 0.15, 0.08], color: TRAFFIC_HEADLIGHT_COLOR
  });
  addTrafficLightPair(batch, pose, {
    lateral, height: 0.15, along: halfLength + 0.03, size: [0.38, 0.16, 0.08], color: TRAFFIC_TAILLIGHT_COLOR
  });
}

function addTrafficLightPair(batch, pose, { lateral, height, along, size, color }) {
  for (const localX of [-lateral, lateral]) {
    addTrafficVehicleBox(batch, pose, {
      center: toTrafficVehicleWorld(pose, localX, height, along),
      size,
      color,
      material: MATERIAL.GLOW,
      occlusion: 1.0
    });
  }
}

function addTrafficVehicleWheels(batch, vehicle, pose) {
  const wheelX = vehicle.width * 0.48;
  const wheelZ = vehicle.length * 0.32;
  const wheelY = -0.12;
  const wheelPositions = [[-wheelX, wheelY, -wheelZ], [wheelX, wheelY, -wheelZ], [-wheelX, wheelY, wheelZ], [wheelX, wheelY, wheelZ]];
  for (const [localX, localY, localZ] of wheelPositions) {
    addBoxInstance(batch, {
      center: toTrafficVehicleWorld(pose, localX, localY, localZ),
      size: [0.28, 0.56, 0.56],
      yaw: pose.yaw,
      pitch: pose.pitch + vehicle.wheelSpin,
      roll: pose.roll,
      color: TRAFFIC_TIRE_COLOR,
      material: MATERIAL.PAVING,
      occlusion: 0.75
    });
  }
}

function addPedestrianInstances(batch, pedestrian) {
  const pose = {
    baseX: pedestrian.x,
    baseY: pedestrian.y,
    baseZ: pedestrian.z,
    yaw: pedestrian.heading,
    swing: Math.sin(pedestrian.walkPhase) * PEDESTRIAN_SWING_RADIANS
  };
  addPedestrianShadow(batch, pose);
  addPedestrianLegs(batch, pose, pedestrian.pantsColor);
  addPedestrianTorso(batch, pose, pedestrian.shirtColor);
  addPedestrianArms(batch, pose, pedestrian.shirtColor);
  addPedestrianHead(batch, pose);
}

function toPedestrianWorld(pose, localX, localY, localZ) {
  return transformPoint(localX, localY, localZ, pose.baseX, pose.baseY, pose.baseZ, pose.yaw, 0, 0);
}

function addPedestrianBox(batch, pose, { center, size, pitch, color, occlusion }) {
  addBoxInstance(batch, { center, size, yaw: pose.yaw, pitch, color, material: MATERIAL.TERRAIN, occlusion });
}

function addPedestrianShadow(batch, pose) {
  addMovingInstance(batch, MOVING_PART.groundQuad, {
    center: toPedestrianWorld(pose, 0, PEDESTRIAN_SHADOW_HEIGHT_METERS, 0),
    yaw: pose.yaw,
    scale: [PEDESTRIAN_SHADOW_SIZE_METERS, 1, PEDESTRIAN_SHADOW_SIZE_METERS],
    tint: PEDESTRIAN_SHADOW_COLOR,
    material: MATERIAL.TERRAIN,
    variant: BLOB_SHADOW_VARIANT,
    occlusion: 0.3
  });
}

function addPedestrianLegs(batch, pose, pantsColor) {
  const swing = pose.swing;
  addPedestrianBox(batch, pose, {
    center: toPedestrianWorld(pose, -0.14, 0.42, swing * 0.18),
    size: [0.18, 0.78, 0.20],
    pitch: swing,
    color: pantsColor,
    occlusion: 0.9
  });
  addPedestrianBox(batch, pose, {
    center: toPedestrianWorld(pose, 0.14, 0.42, -swing * 0.18),
    size: [0.18, 0.78, 0.20],
    pitch: -swing,
    color: pantsColor,
    occlusion: 0.9
  });
}

function addPedestrianTorso(batch, pose, shirtColor) {
  addPedestrianBox(batch, pose, {
    center: toPedestrianWorld(pose, 0, 1.08, 0),
    size: [0.48, 0.66, 0.28],
    color: shirtColor,
    occlusion: 0.95
  });
}

function addPedestrianArms(batch, pose, shirtColor) {
  const swing = pose.swing;
  addPedestrianBox(batch, pose, {
    center: toPedestrianWorld(pose, -0.32, 1.05, -swing * 0.14),
    size: [0.15, 0.56, 0.16],
    pitch: -swing * 0.8,
    color: shirtColor,
    occlusion: 0.9
  });
  addPedestrianBox(batch, pose, {
    center: toPedestrianWorld(pose, 0.32, 1.05, swing * 0.14),
    size: [0.15, 0.56, 0.16],
    pitch: swing * 0.8,
    color: shirtColor,
    occlusion: 0.9
  });
}

function addPedestrianHead(batch, pose) {
  addPedestrianBox(batch, pose, {
    center: toPedestrianWorld(pose, 0, 1.58, 0),
    size: [0.30, 0.32, 0.30],
    color: PEDESTRIAN_SKIN_COLOR,
    occlusion: 1.0
  });
}

function addParticleInstances(batch, particleList) {
  for (const particle of particleList) {
    if (!particle.active) continue;
    const particleSize = particle.size * (1.0 - particle.age / particle.maxAge * 0.5);
    addBoxInstance(batch, {
      center: [particle.x, particle.y, particle.z],
      size: [particleSize, particleSize, particleSize],
      yaw: particle.rot,
      pitch: particle.rot * 0.7,
      color: particle.color,
      material: MATERIAL.TERRAIN,
      occlusion: 0.95
    });
  }
}
