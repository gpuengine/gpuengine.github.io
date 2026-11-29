// SPDX-License-Identifier: GPL-2.0-or-later
// Copyright (C) 2026 Abhishek Sengar

const SURFACE_TEXTURE_SIZE = 1024;
const SURFACE_TEXTURE_FORMAT = "rgba8unorm";
const SURFACE_DETAIL_LAYER = Object.freeze({ asphalt: 0, paving: 1, ground: 2, bark: 3, moss: 4 });
const PAVING_TILE_METERS = 7.2727;
const MOSS_TILE_METERS = 0.6;
const SURFACE_DETAIL_LAYER_COUNT = Object.keys(SURFACE_DETAIL_LAYER).length;
const SURFACE_GENERATION_UNIFORM_BYTES = 16;
const FULLSCREEN_TRIANGLE_VERTEX_COUNT = 3;
const TRANSPARENT_BLACK = Object.freeze({ r: 0, g: 0, b: 0, a: 0 });

const SURFACE_FULLSCREEN_WGSL = `
@vertex
fn vs_fullscreen(@builtin(vertex_index) vertexIndex : u32) -> @builtin(position) vec4<f32> {
  var corners = array<vec2<f32>, 3>(vec2<f32>(-1.0, -1.0), vec2<f32>(3.0, -1.0), vec2<f32>(-1.0, 3.0));
  return vec4<f32>(corners[vertexIndex], 0.0, 1.0);
}

struct SurfaceTexels {
  @location(0) albedoHeight : vec4<f32>,
  @location(1) relief : vec4<f32>,
};
`;

const SURFACE_GENERATION_WGSL = SURFACE_FULLSCREEN_WGSL + `
@group(0) @binding(0) var<uniform> generation : vec4<f32>;

const LAYER_ASPHALT : i32 = ${SURFACE_DETAIL_LAYER.asphalt};
const LAYER_PAVING : i32 = ${SURFACE_DETAIL_LAYER.paving};
const LAYER_GROUND : i32 = ${SURFACE_DETAIL_LAYER.ground};
const LAYER_MOSS : i32 = ${SURFACE_DETAIL_LAYER.moss};

const MOSS_TILE_METERS = ${MOSS_TILE_METERS};
const MOSS_CUSHIONS_PER_METER = 26.0;
const MOSS_ROSETTES_PER_METER = 240.0;
const MOSS_FIBERS_PER_METER = 900.0;
const MOSS_DRYNESS_PER_METER = 4.0;
const MOSS_LEAFLETS_PER_ROSETTE = 5.0;
const MOSS_CUSHION_WARP = 1.1;
const TEXELS_PER_SPRIG_MINIMUM = 2.2;
const BARK_PLATE_PERIOD = vec2<i32>(8, 12);
const BARK_CRACK_PERIOD = vec2<i32>(20, 28);
const BARK_PLATE_STRETCH = vec2<f32>(1.0, 0.4);
const BARK_PLATE_ROW_REACH = 3;
const BARK_WARP_REACH = vec2<f32>(0.06, 0.09);

struct SurfaceSample {
  albedo : vec3<f32>,
  height : f32,
  gloss : f32,
  crevice : f32,
};

struct MossSample {
  albedo : vec3<f32>,
  height : f32,
};

struct NearestFeature {
  offset : vec2<f32>,
  distance : f32,
  edgeDistance : f32,
  cellId : f32,
};

struct BarkPlate {
  edgeDistance : f32,
  centerDistance : f32,
  plateId : f32,
};

struct CellSample {
  nearest : f32,
  secondNearest : f32,
  cellId : f32,
};

fn hashCell(cell : vec2<i32>, seed : u32) -> f32 {
  var h = (u32(cell.x) * 1597334677u) ^ (u32(cell.y) * 3812015801u) ^ (seed * 2654435761u);
  h = (h ^ (h >> 16u)) * 2246822519u;
  h = (h ^ (h >> 13u)) * 3266489917u;
  h = h ^ (h >> 16u);
  return f32(h) / 4294967295.0;
}

fn wrapCell(cell : vec2<i32>, period : vec2<i32>) -> vec2<i32> {
  return ((cell % period) + period) % period;
}

fn tiledNoise(uv : vec2<f32>, period : vec2<i32>, seed : u32) -> f32 {
  let scaled = uv * vec2<f32>(period);
  let base = vec2<i32>(floor(scaled));
  let f = fract(scaled);
  let w = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  let a = hashCell(wrapCell(base, period), seed);
  let b = hashCell(wrapCell(base + vec2<i32>(1, 0), period), seed);
  let c = hashCell(wrapCell(base + vec2<i32>(0, 1), period), seed);
  let d = hashCell(wrapCell(base + vec2<i32>(1, 1), period), seed);
  return mix(mix(a, b, w.x), mix(c, d, w.x), w.y);
}

fn tiledFbm(uv : vec2<f32>, period : vec2<i32>, octaves : i32, seed : u32) -> f32 {
  var total = 0.0;
  var weight = 0.0;
  var amplitude = 0.5;
  var octavePeriod = period;
  for (var octave = 0; octave < octaves; octave++) {
    total += amplitude * tiledNoise(uv, octavePeriod, seed + u32(octave) * 101u);
    weight += amplitude;
    amplitude *= 0.5;
    octavePeriod *= 2;
  }
  return total / weight;
}

fn tiledCells(uv : vec2<f32>, period : vec2<i32>, seed : u32) -> CellSample {
  let scaled = uv * vec2<f32>(period);
  let base = vec2<i32>(floor(scaled));
  var result = CellSample(8.0, 8.0, 0.0);
  for (var offsetY = -1; offsetY <= 1; offsetY++) {
    for (var offsetX = -1; offsetX <= 1; offsetX++) {
      let neighbor = base + vec2<i32>(offsetX, offsetY);
      let wrapped = wrapCell(neighbor, period);
      let jitter = vec2<f32>(hashCell(wrapped, seed), hashCell(wrapped, seed + 7u));
      let featureDistance = length(vec2<f32>(neighbor) + 0.1 + jitter * 0.8 - scaled);
      if (featureDistance < result.nearest) {
        result.secondNearest = result.nearest;
        result.nearest = featureDistance;
        result.cellId = hashCell(wrapped, seed + 13u);
      } else if (featureDistance < result.secondNearest) {
        result.secondNearest = featureDistance;
      }
    }
  }
  return result;
}

fn tiledNearestFeature(uv : vec2<f32>, period : vec2<i32>, seed : u32) -> NearestFeature {
  let scaled = uv * vec2<f32>(period);
  let base = vec2<i32>(floor(scaled));
  var nearest = NearestFeature(vec2<f32>(8.0), 8.0, 8.0, 0.0);
  var secondDistance = 8.0;
  for (var offsetY = -1; offsetY <= 1; offsetY++) {
    for (var offsetX = -1; offsetX <= 1; offsetX++) {
      let neighbor = base + vec2<i32>(offsetX, offsetY);
      let wrapped = wrapCell(neighbor, period);
      let jitter = vec2<f32>(hashCell(wrapped, seed), hashCell(wrapped, seed + 7u));
      let toFragment = scaled - (vec2<f32>(neighbor) + 0.1 + jitter * 0.8);
      let featureDistance = length(toFragment);
      if (featureDistance < nearest.distance) {
        secondDistance = nearest.distance;
        nearest = NearestFeature(toFragment, featureDistance, 0.0, hashCell(wrapped, seed + 13u));
      } else if (featureDistance < secondDistance) {
        secondDistance = featureDistance;
      }
    }
  }
  nearest.edgeDistance = secondDistance - nearest.distance;
  return nearest;
}

fn thinLine(field : f32, halfWidth : f32) -> f32 {
  return 1.0 - smoothstep(0.0, halfWidth, abs(field - 0.5));
}

fn cellsPerTile(featuresPerMeter : f32, tileMeters : f32) -> vec2<i32> {
  let finestAllowed = generation.y / TEXELS_PER_SPRIG_MINIMUM;
  return vec2<i32>(i32(max(1.0, round(min(featuresPerMeter * tileMeters, finestAllowed)))));
}

fn mossDetail(uv : vec2<f32>, tileMeters : f32, seed : u32) -> MossSample {
  let cushionPeriod = cellsPerTile(MOSS_CUSHIONS_PER_METER, tileMeters);
  let warpReach = MOSS_CUSHION_WARP / f32(cushionPeriod.x);
  let cushionWarp = vec2<f32>(tiledFbm(uv, cushionPeriod, 3, seed + 41u), tiledFbm(uv, cushionPeriod, 3, seed + 43u)) - 0.5;
  let cushion = tiledNearestFeature(uv + cushionWarp * warpReach, cushionPeriod, seed);
  let rosette = tiledNearestFeature(uv, cellsPerTile(MOSS_ROSETTES_PER_METER, tileMeters), seed + 7u);
  let fibers = tiledNoise(uv, cellsPerTile(MOSS_FIBERS_PER_METER, tileMeters), seed + 11u);
  let dryness = smoothstep(0.58, 0.82, tiledFbm(uv, cellsPerTile(MOSS_DRYNESS_PER_METER, tileMeters), 4, seed + 17u));

  let cushionDome = smoothstep(0.95, 0.1, cushion.distance);
  let cushionGap = 0.35 + 0.65 * smoothstep(0.0, 0.14, cushion.edgeDistance);
  let leafletAngle = atan2(rosette.offset.y, rosette.offset.x) + rosette.cellId * 6.2831853;
  let leafletReach = 0.40 + 0.16 * cos(leafletAngle * MOSS_LEAFLETS_PER_ROSETTE);
  let leaflet = smoothstep(leafletReach + 0.14, leafletReach, rosette.distance);
  let leafletTip = leaflet * smoothstep(0.05, 0.3, rosette.distance);
  let rosetteHeart = smoothstep(0.12, 0.0, rosette.distance);

  let crevice = vec3<f32>(0.06, 0.11, 0.04);
  let cushionTone = mix(vec3<f32>(0.14, 0.27, 0.07), vec3<f32>(0.25, 0.39, 0.10), cushion.cellId);
  let leafletGreen = mix(cushionTone, cushionTone * vec3<f32>(1.25, 1.2, 1.1), rosette.cellId);
  let sunlitTip = mix(vec3<f32>(0.46, 0.55, 0.18), vec3<f32>(0.56, 0.60, 0.22), fibers);
  let driedStrands = vec3<f32>(0.40, 0.35, 0.18) * (0.8 + fibers * 0.4);

  let canopy = leaflet * cushionGap * (0.55 + cushionDome * 0.45);
  var albedo = mix(crevice, leafletGreen * (0.75 + fibers * 0.3), canopy);
  albedo = mix(albedo, sunlitTip, leafletTip * cushionDome * 0.6);
  albedo = mix(albedo, leafletGreen * 0.6, rosetteHeart * 0.5);
  albedo = mix(albedo, driedStrands, dryness * canopy * 0.6);

  let height = cushionDome * cushionGap * 0.55 + leaflet * 0.3 + fibers * 0.08 + leafletTip * 0.07;
  return MossSample(albedo, saturate(height));
}

fn mossSurface(uv : vec2<f32>) -> SurfaceSample {
  let moss = mossDetail(uv, MOSS_TILE_METERS, 601u);
  return SurfaceSample(moss.albedo, moss.height, 0.05, 1.0 - moss.height);
}

fn asphaltSurface(uv : vec2<f32>) -> SurfaceSample {
  let coarseStones = tiledCells(uv, vec2<i32>(110), 11u);
  let fineStones = tiledCells(uv, vec2<i32>(260), 23u);
  let binderGrain = tiledFbm(uv, vec2<i32>(64), 4, 31u);
  let oxidation = tiledFbm(uv, vec2<i32>(4), 4, 41u);
  let tarBleed = tiledFbm(uv, vec2<i32>(12), 3, 53u);

  let coarseRadius = 0.30 + coarseStones.cellId * 0.16;
  let coarseStoneMask = smoothstep(coarseRadius, coarseRadius - 0.12, coarseStones.nearest) * step(0.35, coarseStones.cellId);
  let fineStoneMask = smoothstep(0.38, 0.22, fineStones.nearest) * step(0.45, fineStones.cellId);
  let exposedStone = max(coarseStoneMask, fineStoneMask * 0.8) * (0.55 + tarBleed * 0.6);

  let stoneHue = mix(vec3<f32>(1.0, 0.97, 0.93), vec3<f32>(0.93, 0.96, 1.0), fract(coarseStones.cellId * 7.3));
  let stoneColor = stoneHue * (0.27 + fract(coarseStones.cellId * 3.1 + fineStones.cellId) * 0.14);
  let binderColor = vec3<f32>(0.18 + binderGrain * 0.06 + oxidation * 0.05);
  let albedo = mix(binderColor, stoneColor, saturate(exposedStone));

  let crackField = max(thinLine(tiledFbm(uv, vec2<i32>(5), 5, 67u), 0.010), thinLine(tiledFbm(uv, vec2<i32>(9), 5, 71u), 0.007) * 0.7);
  let surfaceHeight = binderGrain * 0.25 + coarseStoneMask * 0.55 + fineStoneMask * 0.30;
  return SurfaceSample(albedo, surfaceHeight, mix(0.40, 0.14, saturate(exposedStone)), crackField);
}

fn pavingSurface(uv : vec2<f32>) -> SurfaceSample {
  let cementCloud = tiledFbm(uv, vec2<i32>(24), 5, 113u);
  let dampBlotches = smoothstep(0.38, 0.70, tiledFbm(uv, vec2<i32>(10), 4, 131u));
  let tintDrift = tiledFbm(uv, vec2<i32>(6), 3, 137u) - 0.5;
  let aggregate = tiledCells(uv, vec2<i32>(420), 127u);
  let speckle = smoothstep(0.30, 0.15, aggregate.nearest) * (aggregate.cellId - 0.5);
  let roughGrain = tiledFbm(uv, vec2<i32>(240), 3, 157u);
  let pitCells = tiledCells(uv, vec2<i32>(180), 163u);
  let pits = smoothstep(0.22, 0.08, pitCells.nearest) * step(0.9, pitCells.cellId);

  let tint = vec3<f32>(1.0 + tintDrift * 0.06, 1.0, 1.0 - tintDrift * 0.08);
  var albedo = vec3<f32>(0.52) * tint * (0.86 + cementCloud * 0.16 + roughGrain * 0.08) * (1.0 - dampBlotches * 0.09);
  albedo += vec3<f32>(speckle * 0.16);
  albedo *= 1.0 - pits * 0.16;

  let surfaceHeight = 0.55 + cementCloud * 0.12 + roughGrain * 0.12 + speckle * 0.06 - pits * 0.2;
  return SurfaceSample(albedo, saturate(surfaceHeight), 0.08 + cementCloud * 0.06, pits * 0.3);
}

fn groundSurface(uv : vec2<f32>) -> SurfaceSample {
  let soil = tiledFbm(uv, vec2<i32>(48), 5, 211u);
  let pebbles = tiledCells(uv, vec2<i32>(140), 223u);
  let pebbleMask = smoothstep(0.30, 0.18, pebbles.nearest) * step(0.55, pebbles.cellId);
  let grit = tiledNoise(uv, vec2<i32>(512), 229u);
  let clumps = smoothstep(0.55, 0.72, tiledFbm(uv, vec2<i32>(24), 4, 239u));
  let soilColor = vec3<f32>(0.46, 0.42, 0.36) * (0.80 + soil * 0.35 + (grit - 0.5) * 0.12);
  let pebbleColor = vec3<f32>(0.58, 0.56, 0.53) * (0.85 + pebbles.cellId * 0.3);
  var albedo = mix(soilColor, pebbleColor, pebbleMask);
  albedo = mix(albedo, albedo * vec3<f32>(0.82, 0.95, 0.78), clumps * 0.6);
  let surfaceHeight = soil * 0.45 + pebbleMask * 0.35 + clumps * 0.15 + grit * 0.05;
  return SurfaceSample(albedo, surfaceHeight, 0.08 + pebbleMask * 0.12, (1.0 - soil) * 0.3);
}

fn barkPlateAt(uv : vec2<f32>, period : vec2<i32>, seed : u32) -> BarkPlate {
  let scaled = uv * vec2<f32>(period);
  let base = vec2<i32>(floor(scaled));
  var nearest = 1e4;
  var secondNearest = 1e4;
  var plateId = 0.0;
  for (var offsetY = -BARK_PLATE_ROW_REACH; offsetY <= BARK_PLATE_ROW_REACH; offsetY++) {
    for (var offsetX = -1; offsetX <= 1; offsetX++) {
      let neighbor = base + vec2<i32>(offsetX, offsetY);
      let wrapped = wrapCell(neighbor, period);
      let jitter = vec2<f32>(hashCell(wrapped, seed), hashCell(wrapped, seed + 7u));
      let featureDistance = length((vec2<f32>(neighbor) + 0.1 + jitter * 0.8 - scaled) * BARK_PLATE_STRETCH);
      if (featureDistance < nearest) {
        secondNearest = nearest;
        nearest = featureDistance;
        plateId = hashCell(wrapped, seed + 13u);
      } else if (featureDistance < secondNearest) {
        secondNearest = featureDistance;
      }
    }
  }
  return BarkPlate(secondNearest - nearest, nearest, plateId);
}

fn barkSurface(uv : vec2<f32>) -> SurfaceSample {
  let warp = vec2<f32>(tiledFbm(uv, vec2<i32>(3, 2), 4, 301u), tiledFbm(uv, vec2<i32>(3, 2), 4, 303u)) - 0.5;
  let fineWarp = vec2<f32>(tiledFbm(uv, vec2<i32>(12, 8), 3, 305u), tiledFbm(uv, vec2<i32>(12, 8), 3, 306u)) - 0.5;
  let warpedUv = uv + warp * BARK_WARP_REACH * 2.0 + fineWarp * BARK_WARP_REACH * 0.35;

  let plate = barkPlateAt(warpedUv, BARK_PLATE_PERIOD, 307u);
  let fissureWidth = 0.05 + tiledFbm(uv, vec2<i32>(6, 4), 3, 309u) * 0.12;
  let plateTop = smoothstep(fissureWidth * 0.25, fissureWidth * 1.8, plate.edgeDistance);
  let plateDome = smoothstep(0.0, 0.45, plate.edgeDistance);

  let crackPlate = barkPlateAt(warpedUv + fineWarp * 0.02, BARK_CRACK_PERIOD, 313u);
  let crack = smoothstep(0.035, 0.0, crackPlate.edgeDistance) * step(0.35, crackPlate.plateId) * plateTop;

  let grain = tiledFbm(warpedUv, vec2<i32>(40, 24), 4, 311u);
  let fibers = tiledFbm(warpedUv, vec2<i32>(64, 10), 3, 317u);
  let flakeShape = smoothstep(0.45, 0.62, tiledFbm(warpedUv, vec2<i32>(16, 16), 4, 319u));
  let flake = flakeShape * step(0.72, plate.plateId) * plateTop;
  let lichenBlotch = smoothstep(0.62, 0.72, tiledFbm(uv, vec2<i32>(5, 8), 5, 331u));
  let lichenCrust = tiledNoise(uv, vec2<i32>(256), 337u);
  let lichen = lichenBlotch * plateTop * (0.6 + lichenCrust * 0.4);

  let plateTone = mix(vec3<f32>(1.04, 1.0, 0.95), vec3<f32>(0.96, 0.98, 1.02), fract(plate.plateId * 5.3));
  let plateColor = vec3<f32>(0.44, 0.41, 0.37) * plateTone * (0.74 + plate.plateId * 0.3 + grain * 0.22 + fibers * 0.1);
  let fissureColor = vec3<f32>(0.10, 0.085, 0.07) * (0.8 + grain * 0.4);
  let freshInnerBark = vec3<f32>(0.56, 0.43, 0.31) * (0.85 + grain * 0.3);
  let lichenColor = vec3<f32>(0.58, 0.62, 0.50) * (0.85 + lichenCrust * 0.3);

  var albedo = mix(fissureColor, plateColor, plateTop);
  albedo = mix(albedo, freshInnerBark, flake * 0.75);
  albedo *= 1.0 - crack * 0.55;
  albedo = mix(albedo, lichenColor, lichen * 0.55);

  let surfaceHeight = plateTop * 0.55 + plateDome * 0.18 + grain * 0.12 + fibers * 0.05 - crack * 0.14 - flake * 0.06 + lichen * 0.04;
  let crevice = saturate(1.0 - plateTop + crack * 0.5);
  return SurfaceSample(albedo, saturate(surfaceHeight), 0.05 + lichen * 0.03, crevice);
}

fn surfaceForLayer(layer : i32, uv : vec2<f32>) -> SurfaceSample {
  if (layer == LAYER_ASPHALT) {
    return asphaltSurface(uv);
  }
  if (layer == LAYER_PAVING) {
    return pavingSurface(uv);
  }
  if (layer == LAYER_GROUND) {
    return groundSurface(uv);
  }
  if (layer == LAYER_MOSS) {
    return mossSurface(uv);
  }
  return barkSurface(uv);
}

fn reliefStrengthForLayer(layer : i32) -> f32 {
  if (layer == LAYER_ASPHALT) {
    return 2.0;
  }
  if (layer == LAYER_PAVING) {
    return 2.0;
  }
  if (layer == LAYER_GROUND) {
    return 3.0;
  }
  if (layer == LAYER_MOSS) {
    return 6.0;
  }
  return 5.0;
}

@fragment
fn fs_generate(@builtin(position) position : vec4<f32>) -> SurfaceTexels {
  let layer = i32(generation.x);
  let texelSize = 1.0 / generation.y;
  let uv = position.xy * texelSize;
  let surface = surfaceForLayer(layer, uv);
  let heightAlongU = surfaceForLayer(layer, uv + vec2<f32>(texelSize, 0.0)).height;
  let heightAlongV = surfaceForLayer(layer, uv + vec2<f32>(0.0, texelSize)).height;
  let strength = reliefStrengthForLayer(layer);
  let normal = normalize(vec3<f32>((surface.height - heightAlongU) * strength, (surface.height - heightAlongV) * strength, 1.0));
  var texels : SurfaceTexels;
  texels.albedoHeight = vec4<f32>(clamp(surface.albedo, vec3<f32>(0.0), vec3<f32>(1.0)), surface.height);
  texels.relief = vec4<f32>(normal.xy * 0.5 + 0.5, saturate(surface.gloss), saturate(surface.crevice));
  return texels;
}
`;

const SURFACE_DOWNSAMPLE_WGSL = SURFACE_FULLSCREEN_WGSL + `
@group(0) @binding(0) var sourceAlbedo : texture_2d<f32>;
@group(0) @binding(1) var sourceRelief : texture_2d<f32>;

fn averageFootprint(source : texture_2d<f32>, topLeft : vec2<i32>) -> vec4<f32> {
  return (textureLoad(source, topLeft, 0) +
          textureLoad(source, topLeft + vec2<i32>(1, 0), 0) +
          textureLoad(source, topLeft + vec2<i32>(0, 1), 0) +
          textureLoad(source, topLeft + vec2<i32>(1, 1), 0)) * 0.25;
}

@fragment
fn fs_downsample(@builtin(position) position : vec4<f32>) -> SurfaceTexels {
  let topLeft = vec2<i32>(position.xy) * 2;
  var texels : SurfaceTexels;
  texels.albedoHeight = averageFootprint(sourceAlbedo, topLeft);
  texels.relief = averageFootprint(sourceRelief, topLeft);
  return texels;
}
`;

function createSurfaceDetailTextures(device) {
  const mipLevelCount = Math.log2(SURFACE_TEXTURE_SIZE) + 1;
  const textures = {
    albedo: createSurfaceTextureArray(device, mipLevelCount),
    relief: createSurfaceTextureArray(device, mipLevelCount)
  };
  const encoder = device.createCommandEncoder();
  renderSurfaceBaseLevels(device, encoder, textures);
  renderSurfaceMipLevels(device, encoder, textures, mipLevelCount);
  device.queue.submit([encoder.finish()]);
  return {
    albedoView: textures.albedo.createView({ dimension: "2d-array" }),
    reliefView: textures.relief.createView({ dimension: "2d-array" })
  };
}

function createSurfaceTextureArray(device, mipLevelCount) {
  return device.createTexture({
    size: [SURFACE_TEXTURE_SIZE, SURFACE_TEXTURE_SIZE, SURFACE_DETAIL_LAYER_COUNT],
    mipLevelCount,
    format: SURFACE_TEXTURE_FORMAT,
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.RENDER_ATTACHMENT
  });
}

function renderSurfaceBaseLevels(device, encoder, textures) {
  const pipeline = createSurfacePipeline(device, SURFACE_GENERATION_WGSL, "fs_generate");
  for (let layer = 0; layer < SURFACE_DETAIL_LAYER_COUNT; layer++) {
    const parameters = device.createBuffer({ size: SURFACE_GENERATION_UNIFORM_BYTES, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    device.queue.writeBuffer(parameters, 0, new Float32Array([layer, SURFACE_TEXTURE_SIZE, 0, 0]));
    const bindGroup = device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [{ binding: 0, resource: { buffer: parameters } }]
    });
    drawFullscreenPass(encoder, pipeline, bindGroup, surfaceLevelTargets(textures, 0, layer));
  }
}

function renderSurfaceMipLevels(device, encoder, textures, mipLevelCount) {
  const pipeline = createSurfacePipeline(device, SURFACE_DOWNSAMPLE_WGSL, "fs_downsample");
  for (let layer = 0; layer < SURFACE_DETAIL_LAYER_COUNT; layer++) {
    for (let mipLevel = 1; mipLevel < mipLevelCount; mipLevel++) {
      const bindGroup = device.createBindGroup({
        layout: pipeline.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: surfaceLevelView(textures.albedo, mipLevel - 1, layer) },
          { binding: 1, resource: surfaceLevelView(textures.relief, mipLevel - 1, layer) }
        ]
      });
      drawFullscreenPass(encoder, pipeline, bindGroup, surfaceLevelTargets(textures, mipLevel, layer));
    }
  }
}

function createSurfacePipeline(device, code, fragmentEntryPoint) {
  const module = device.createShaderModule({ code });
  return device.createRenderPipeline({
    layout: "auto",
    vertex: { module, entryPoint: "vs_fullscreen" },
    fragment: {
      module,
      entryPoint: fragmentEntryPoint,
      targets: [{ format: SURFACE_TEXTURE_FORMAT }, { format: SURFACE_TEXTURE_FORMAT }]
    },
    primitive: { topology: "triangle-list" }
  });
}

function surfaceLevelTargets(textures, mipLevel, layer) {
  return [surfaceLevelView(textures.albedo, mipLevel, layer), surfaceLevelView(textures.relief, mipLevel, layer)];
}

function surfaceLevelView(texture, mipLevel, layer) {
  return texture.createView({ dimension: "2d", baseMipLevel: mipLevel, mipLevelCount: 1, baseArrayLayer: layer, arrayLayerCount: 1 });
}

function drawFullscreenPass(encoder, pipeline, bindGroup, targetViews) {
  const pass = encoder.beginRenderPass({
    colorAttachments: targetViews.map(view => ({ view, clearValue: TRANSPARENT_BLACK, loadOp: "clear", storeOp: "store" }))
  });
  pass.setPipeline(pipeline);
  pass.setBindGroup(0, bindGroup);
  pass.draw(FULLSCREEN_TRIANGLE_VERTEX_COUNT, 1, 0, 0);
  pass.end();
}
