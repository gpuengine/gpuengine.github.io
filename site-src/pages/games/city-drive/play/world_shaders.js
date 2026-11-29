// SPDX-License-Identifier: GPL-2.0-or-later
// Copyright (C) 2026 Abhishek Sengar

function wgslFloat(value) {
  return Number.isInteger(value) ? `${value}.0` : String(value);
}

const BAYER_DITHER_WGSL = `
fn bayerDither4x4(fragCoord : vec2<f32>) -> f32 {
  let x = i32(fragCoord.x) & 3;
  let y = i32(fragCoord.y) & 3;
  let idx = y * 4 + x;
  var m = array<f32, 16>(
 0.0,  8.0,  2.0, 10.0,
12.0,  4.0, 14.0,  6.0,
 3.0, 11.0,  1.0,  9.0,
15.0,  7.0, 13.0,  5.0
  );
  return (m[idx] / 16.0) - 0.5;
}
`;

function buildWorldShaderCode() {
  return `
struct GlobalUniforms {
  cameraRelativeViewProj : mat4x4<f32>,
  camPosAndTime : vec4<f32>,
  camForwardAndAspect : vec4<f32>,
  camRightAndFov : vec4<f32>,
  camUp : vec4<f32>,
  sunDirAndIntensity : vec4<f32>,
  skyTopColor : vec4<f32>,
  skyHorizonColor : vec4<f32>,
  sunColorAndNight : vec4<f32>,
  carPosAndHeading : vec4<f32>,
  carFwdAndSpeed : vec4<f32>,
  skyMidColor : vec4<f32>,
  shadowRelativeLightViewProj : mat4x4<f32>,
  shadowParams : vec4<f32>,
  weatherRoadColor : vec4<f32>,
  weatherShoulderColor : vec4<f32>,
  weatherStripeColor : vec4<f32>,
  weatherWaterColor : vec4<f32>,
  qualityParams : vec4<f32>,
  shadowOrigin : vec4<f32>,
};

@group(0) @binding(0) var<uniform> u : GlobalUniforms;

fn cameraClipPosition(world : vec3<f32>) -> vec4<f32> {
  return u.cameraRelativeViewProj * vec4<f32>(world - u.camPosAndTime.xyz, 1.0);
}

fn sunShadowClipPosition(world : vec3<f32>) -> vec4<f32> {
  return u.shadowRelativeLightViewProj * vec4<f32>(world - u.shadowOrigin.xyz, 1.0);
}
@group(0) @binding(6) var sunShadowMap : texture_depth_2d;
@group(0) @binding(7) var sunShadowSampler : sampler_comparison;
@group(0) @binding(3) var surfaceAlbedoTex : texture_2d_array<f32>;
@group(0) @binding(4) var surfaceReliefTex : texture_2d_array<f32>;
@group(0) @binding(5) var surfaceSampler : sampler;

const DETAIL_MATERIAL_OFFSET = ${wgslFloat(DETAIL_MATERIAL_OFFSET)};
const NO_STREET_FRAME_MARKER = ${wgslFloat(NO_STREET_FRAME_MARKER)};
const ROAD_MARKING_MATERIAL_OFFSET = ${wgslFloat(ROAD_MARKING_MATERIAL_OFFSET)};
const ROAD_MARKING_FADE_START_METERS = ${wgslFloat(ROAD_MARKING_FADE_START_METERS)};
const ROAD_MARKING_FADE_END_METERS = ${wgslFloat(ROAD_MARKING_FADE_END_METERS)};
const LIVE_WEATHER_ROAD : i32 = ${LIVE_WEATHER_COLOR.road};
const LIVE_WEATHER_SHOULDER : i32 = ${LIVE_WEATHER_COLOR.shoulder};
const LIVE_WEATHER_STRIPE : i32 = ${LIVE_WEATHER_COLOR.stripe};
const FULL_COVERAGE_MASK = 0xFFFFFFFFu;
const GLOW_DAY_STRENGTH = 1.2;
const GLOW_NIGHT_STRENGTH = 2.6;
const SHADOW_DEPTH_BIAS = 0.0006;
const SHADOW_EDGE_FADE_UV = 0.06;
const SHADOW_DARKEST_VISIBILITY = 0.0;
const CULLED_CLIP_POSITION = vec4<f32>(0.0, 0.0, 2.0, 1.0);
const PATTERN_FADE_START = 0.22;
const PATTERN_FADE_END = 0.65;
const WEATHER_PATCH_LARGE_PER_METER = 0.16;
const WEATHER_PATCH_MEDIUM_PER_METER = 0.9;
const WEATHER_PATCH_SMALL_PER_METER = 3.0;
const WEATHER_PATCH_WARP_PER_METER = 0.21;
const WEATHER_PATCH_WARP_METERS = 2.6;
const WEATHER_PATCH_TINT_PER_METER = 0.37;
const WEATHER_PATCH_WARM_SHIFT = 0.03;
const WEATHER_PATCH_COOL_SHIFT = 0.035;
const WEATHER_PATCH_DARK_SIDE_SHARE = 0.4;
const RAIN_STAIN_ACROSS_PER_METER = 1.3;
const RAIN_STAIN_DOWN_PER_METER = 0.07;
const RAIN_STAIN_DARKENING = 0.05;
const WALL_PATCH_CONTRAST = 0.24;
const ASHLAR_PATCH_CONTRAST = 0.18;
const PLASTER_PATCH_CONTRAST = 0.15;
const MARBLE_PATCH_CONTRAST = 0.08;
const PAVEMENT_PATCH_CONTRAST = 0.22;
const ASPHALT_PATCH_CONTRAST = 0.2;
const ASPHALT_TYRE_TRACK_DARKENING = 0.3;
const TYRE_TRACK_HALF_SPACING_METERS = 0.8;
const TYRE_TRACK_HALF_WIDTH_METERS = 0.4;
const TYRE_TRACK_STREAKS_PER_METER = vec2<f32>(0.06, 5.0);
const TYRE_TRACK_FADES_PER_METER = 0.035;
const TYRE_TRACK_STREAK_METERS = 0.2;
const STREET_LANE_OFFSET_METERS = ${wgslFloat(LANE_OFFSET)};
const BOULEVARD_LANE_OFFSET_METERS = ${wgslFloat(BOULEVARD_LANE_OFFSET)};
const BOULEVARD_HALF_WIDTH_THRESHOLD_METERS = ${wgslFloat(BOULEVARD_HALF_WIDTH_THRESHOLD)};
const MOTTLE_LARGE_PER_METER = 0.07;
const MOTTLE_MEDIUM_PER_METER = 0.38;
const MOTTLE_WARP_PER_METER = 0.12;
const MOTTLE_WARP_METERS = 4.5;
const MOTTLE_LARGE_SHARE = 0.65;
const MOTTLE_MEDIUM_SHARE = 0.35;
const ASPHALT_FLAT_GLOSS = 0.77;
const PAVEMENT_FLAT_GLOSS = 0.6;
const GROUND_PATCH_CONTRAST = 0.3;
const GRASS_PATCH_CONTRAST = 0.2;
const GRASS_DRY_PATCHES_PER_METER = 0.22;
const GRASS_DRY_ONSET = 0.44;
const GRASS_DRY_FULL = 0.68;
const FLAT_DETAIL_GRAIN = 0.5;
const GRASS_STRAW_TINT = vec3<f32>(1.45, 1.02, 0.5);
const GRASS_STRAW_SHARE = 0.6;
const GRASS_SUNLIT_TINT = vec3<f32>(1.14, 1.08, 0.78);
const GRASS_DEEP_TINT = vec3<f32>(0.86, 0.96, 0.92);
const ROCK_SOIL_DETAIL_SHARE = 0.5;
const FLAT_LAWN_MIN_NORMAL_Y = 0.9;
const FULL_LAWN_MIN_NORMAL_Y = 0.97;
const DRY_FIELD_SOIL_SHARE = 0.06;
const WALL_RELIEF_STRENGTH = 0.1;
const PLAYER_CAR_BODY_HALF_SIZE = vec2<f32>(1.02, 2.3);
const PLAYER_CAR_CABIN_HALF_SIZE = vec2<f32>(0.72, 1.2);
const PLAYER_CAR_CABIN_CENTER_ALONG_METERS = -0.42;
const PLAYER_CAR_FOOTPRINT_CORNER_METERS = 0.45;
const PLAYER_CAR_LOW_BODY_HEIGHT_METERS = 0.3;
const PLAYER_CAR_HIGH_BODY_HEIGHT_METERS = 0.75;
const PLAYER_CAR_CABIN_HEIGHT_METERS = 1.15;
const PLAYER_CAR_SHADOW_PENUMBRA_METERS = vec2<f32>(-0.15, 0.4);
const PLAYER_CAR_CONTACT_REACH_METERS = 0.55;
const PLAYER_CAR_CONTACT_DARKEST = 0.35;
const PLAYER_CAR_CONTACT_SUN_DARKEST = 0.42;
const PLAYER_CAR_CONTACT_SUN_REACH_METERS = vec2<f32>(-0.2, 0.65);
const PLAYER_CAR_SHADE_RADIUS_METERS = 14.0;
const PLAYER_CAR_SHADE_LOWEST_METERS = -1.0;
const PLAYER_CAR_SHADE_HIGHEST_METERS = 0.5;
const PLAYER_CAR_SHADE_MIN_NORMAL_Y = 0.3;
const PLAYER_CAR_MATERIAL_FLOOR = 10.5;
const SHADOW_MAX_REACH_PER_HEIGHT = 6.0;
const SHADOW_MIN_SUN_ELEVATION = 0.05;
const DRY_GRASS_VARIANT_FLOOR = ${wgslFloat(DRY_GRASS_VARIANT_FLOOR)};
const ROCK_TERRAIN_VARIANT_FLOOR = ${wgslFloat(ROCK_TERRAIN_VARIANT_FLOOR)};
const FLAGSTONE_METERS = 1.1;
const FLAGSTONE_JITTER = 0.85;
const FLAGSTONE_WARP_PER_METER = 1.1;
const FLAGSTONE_WARP_CELLS = 0.42;
const FLAGSTONE_JOINT_HALF_WIDTH_CELLS = 0.018;
const FLAGSTONE_OUTLINE_WIDTH_CELLS = 0.008;
const FLAGSTONE_OUTLINE_COLOR = vec3<f32>(0.62, 0.62, 0.59);
const FLAGSTONE_JOINT_COVERAGE = 0.05;
const FLAGSTONE_COLOR = vec3<f32>(0.76, 0.76, 0.72);
const FLAGSTONE_WARM_TINT = vec3<f32>(1.06, 1.0, 0.89);
const FLAGSTONE_COOL_TINT = vec3<f32>(0.96, 0.99, 1.02);
const FLAGSTONE_TONE_SPREAD = 0.16;
const FLAGSTONE_JOINT_COLOR = vec3<f32>(0.66, 0.66, 0.63);
const PLANK_GAP_COVERAGE = 0.08;
const AMBIENT_SKY_DESATURATION = 0.5;
const GROUND_BOUNCE_STRENGTH = 0.1;
const AMBIENT_HORIZON_STRENGTH = 0.7;
const AMBIENT_ZENITH_STRENGTH = 1.0;
const AMBIENT_ZENITH_TOP_SHARE = 0.35;
const STREET_CANYON_BOUNCE_STRENGTH = 0.2;
const NIGHT_AMBIENT_TINT = vec3<f32>(0.016, 0.02, 0.038);
const HEADLIGHT_COLOR = vec3<f32>(0.92, 0.96, 1.0);
const HEADLIGHT_FORWARD_FROM_CAR_METERS = 2.1;
const HEADLIGHT_HEIGHT_METERS = 0.65;
const HEADLIGHT_BEAM_DIP = 0.07;
const HEADLIGHT_INNER_CONE_COSINE = 0.975;
const HEADLIGHT_OUTER_CONE_COSINE = 0.8;
const HEADLIGHT_FALLOFF_METERS = 26.0;
const HEADLIGHT_RANGE_METERS = 80.0;
const HEADLIGHT_STRENGTH = 3.6;
const HEADLIGHT_CUTOFF_SLOPE = 0.015;
const HEADLIGHT_CUTOFF_SOFTNESS = 0.035;
const HEADLIGHT_ABOVE_CUTOFF_SPILL = 0.1;
const HEADLIGHT_GRAZING_FLOOR_COSINE = -0.05;
const HEADLIGHT_GRAZING_FULL_COSINE = 0.3;
const SURFACE_LAYER_ASPHALT : i32 = ${SURFACE_DETAIL_LAYER.asphalt};
const SURFACE_LAYER_PAVING : i32 = ${SURFACE_DETAIL_LAYER.paving};
const SURFACE_LAYER_GROUND : i32 = ${SURFACE_DETAIL_LAYER.ground};
const SURFACE_LAYER_BARK : i32 = ${SURFACE_DETAIL_LAYER.bark};
const SURFACE_LAYER_MOSS : i32 = ${SURFACE_DETAIL_LAYER.moss};
const ASPHALT_TILE_METERS = 4.0;
const PAVING_TILE_METERS = ${wgslFloat(PAVING_TILE_METERS)};
const MOSS_TILE_METERS = ${wgslFloat(MOSS_TILE_METERS)};
const GROUND_TILE_METERS = 6.0;
const ASPHALT_RELIEF_STRENGTH = 0.55;
const PAVING_RELIEF_STRENGTH = 0.85;
const PAVED_VARIANT_FLOOR = ${PAVED_VARIANT_FLOOR};
const PAVING_PATTERN_SLAB_VARIANT = ${PAVING_PATTERN_VARIANT.slab};
const PAVEMENT_GRIME_PER_METER = 0.045;
const PAVEMENT_DRY_SPEC_POWER = 10.0;
const PAVEMENT_DRY_SPEC_STRENGTH = 0.035;
const PAVEMENT_GRIME_DARKENING = 0.05;
const LAMP_POOL_PATCHES_PER_METER = 0.11;
const LAMP_POOL_LIT_PATCH_FLOOR = 0.62;
const LAMP_POOL_LIT_PATCH_FULL = 0.8;
const LAMP_POOL_PATCH_PEAK = 0.85;
const LAMP_POOL_FALLOFF_EXPONENT = 2.5;
const LAMP_POOL_GAIN = 1.15;
const LAMP_POOL_MAX_LIGHT = 1.3;
const LAMP_HEIGHT_FALLOFF_PER_METER = 0.12;
const LAMP_REACH_HEIGHT_METERS = 14.0;
const PAVEMENT_LAMP_SHARE = 0.85;
const PAVEMENT_LAMP_COLOR = vec3<f32>(1.0, 0.94, 0.86);
const WARM_LAMP_COLOR = vec3<f32>(1.0, 0.80, 0.46);
const STREET_LAMP_SALT : u32 = ${streetLampSalt()}u;
const STREET_LAMP_WORKING_THRESHOLD : u32 = ${streetLampWorkingThreshold()}u;
const WINDOW_LIT_SEED_FLOOR = 0.42;
const WINDOW_NIGHT_GLOW = 0.5;
const WINDOW_BUILDING_SPAN_METERS = 12.6;
const DARK_BUILDING_SHARE = 0.35;

const STREET_FRAME_FLAG_STRIDE = ${wgslFloat(STREET_FRAME_FLAG_STRIDE)};
const STREET_FLAG_LEFT_SIDEWALK_LAMPS : u32 = ${STREET_FRAME_FLAG.leftSidewalkLamps}u;
const STREET_FLAG_RIGHT_SIDEWALK_LAMPS : u32 = ${STREET_FRAME_FLAG.rightSidewalkLamps}u;
const STREET_SEGMENT_METERS = ${wgslFloat(SEG_LENGTH)};
const STREET_BLOCK_SEGMENTS = ${wgslFloat(MANHATTAN_BLOCK_PERIOD)};
const FIRST_LAMP_SEGMENT_IN_BLOCK = ${wgslFloat(INTERSECTION_LAST_SEGMENT_INDEX + 1)};
const SIDEWALK_LAMP_SLOT_PERIOD = ${wgslFloat(SIDEWALK_LAMP_SLOT_PERIOD)};
const SIDEWALK_LAMP_SLOT_PHASE = ${wgslFloat(SIDEWALK_LAMP_SLOT_PHASE)};
const SIDEWALK_LAMP_HEAD_FROM_CURB_METERS = ${wgslFloat(ROAD_SHOULDER_WIDTH_METERS)};
const SIDEWALK_LAMP_HEAD_HEIGHT_METERS = ${wgslFloat(STREET_LIGHT_POOL_HEIGHT_METERS - SIDEWALK_HEIGHT_METERS)};

const KERB_WIDTH_METERS = ${wgslFloat(CURB_CAP_WIDTH)};
const KERB_EDGE_ROUND_METERS = 0.05;
const KERB_EDGE_ROUND_TILT = 1.4;
const SIDEWALK_WIDTH_METERS = ${wgslFloat(ROAD_SHOULDER_WIDTH_METERS)};
const KERB_GRANITE_COLOR = vec3<f32>(0.60, 0.59, 0.56);
const STONE_PAVED_TOP_MIN_NORMAL_Y = 0.7;
const FLAT_FACE_MIN_NORMAL_Y = 0.95;
const MIN_STREET_PLANE_JACOBIAN = 1e-14;
const STREET_PARALLEL_FACE_MIN_ALIGNMENT = 0.8;
const MOSS_RELIEF_STRENGTH = 0.9;
const MOSS_ALBEDO_GAIN = 1.05;
const MOSS_PATCHES_PER_METER = 0.55;
const KERB_GRIME_DARKENING = 0.14;
const GROUND_RELIEF_STRENGTH = 0.7;
const BARK_RELIEF_STRENGTH = 0.9;
const SMEARED_SURFACE_GRADIENT_SCALE = 8.0;

${BAYER_DITHER_WGSL}
fn sunShadowVisibility(worldPos : vec3<f32>, normal : vec3<f32>) -> f32 {
  if (u.shadowParams.y < 0.5) {
    return 1.0;
  }
  let lightClip = sunShadowClipPosition(worldPos + normal * u.shadowParams.z);
  let shadowUV = vec2<f32>(lightClip.x * 0.5 + 0.5, 0.5 - lightClip.y * 0.5);
  let receiverDepth = lightClip.z - SHADOW_DEPTH_BIAS;
  let texel = u.shadowParams.x;
  var litSamples = 0.0;
  for (var tapY = 0; tapY < 2; tapY++) {
    for (var tapX = 0; tapX < 2; tapX++) {
      let tapOffset = (vec2<f32>(f32(tapX), f32(tapY)) * 2.0 - 1.0) * texel;
      litSamples += textureSampleCompareLevel(sunShadowMap, sunShadowSampler, shadowUV + tapOffset, receiverDepth);
    }
  }
  let distanceToEdge = min(min(shadowUV.x, 1.0 - shadowUV.x), min(shadowUV.y, 1.0 - shadowUV.y));
  let insideMap = smoothstep(0.0, SHADOW_EDGE_FADE_UV, distanceToEdge) * step(receiverDepth, 1.0);
  let visibility = mix(SHADOW_DARKEST_VISIBILITY, 1.0, litSamples / 4.0);
  return mix(1.0, visibility, insideMap * u.shadowParams.w);
}

fn patternVisibility(pixelFootprintMeters : f32, featureMeters : f32) -> f32 {
  return 1.0 - smoothstep(PATTERN_FADE_START, PATTERN_FADE_END, pixelFootprintMeters / featureMeters);
}

fn detailFadeAt(worldPos : vec3<f32>) -> f32 {
  let distanceMeters = length(worldPos - u.camPosAndTime.xyz);
  return 1.0 - smoothstep(u.qualityParams.x, u.qualityParams.y, distanceMeters);
}

fn roadMarkingFadeAt(worldPos : vec3<f32>) -> f32 {
  let distanceMeters = length(worldPos - u.camPosAndTime.xyz);
  return 1.0 - smoothstep(ROAD_MARKING_FADE_START_METERS, ROAD_MARKING_FADE_END_METERS, distanceMeters);
}

fn resolveLiveWeatherColor(color : vec3<f32>) -> vec3<f32> {
  if (color.r >= 0.0) {
    return color;
  }
  let slot = i32(round(-color.r));
  var weatherColor = u.weatherWaterColor.rgb;
  if (slot == LIVE_WEATHER_ROAD) {
    weatherColor = u.weatherRoadColor.rgb;
  } else if (slot == LIVE_WEATHER_SHOULDER) {
    weatherColor = u.weatherShoulderColor.rgb;
  } else if (slot == LIVE_WEATHER_STRIPE) {
    weatherColor = u.weatherStripeColor.rgb;
  }
  return weatherColor * color.g;
}

fn coverageSampleMask(coverage : f32, pixel : vec2<f32>) -> u32 {
  if (coverage >= 0.999) {
    return FULL_COVERAGE_MASK;
  }
  let sampleCount = u32(u.qualityParams.z);
  let allSamples = (1u << sampleCount) - 1u;
  let pixelNoise = hash21(floor(pixel));
  let coveredSamples = min(u32(floor(coverage * f32(sampleCount) + pixelNoise)), sampleCount);
  let coveredBits = (1u << coveredSamples) - 1u;
  let rotation = u32(fract(pixelNoise * 7.31) * f32(sampleCount)) % sampleCount;
  return ((coveredBits << rotation) | (coveredBits >> (sampleCount - rotation))) & allSamples;
}

fn hash21(p : vec2<f32>) -> f32 {
  var p3 = fract(vec3<f32>(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

fn valueNoise(p : vec2<f32>) -> f32 {
  let i = floor(p);
  let f = fract(p);
  let u2 = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  let a = hash21(i);
  let b = hash21(i + vec2<f32>(1.0, 0.0));
  let c = hash21(i + vec2<f32>(0.0, 1.0));
  let d = hash21(i + vec2<f32>(1.0, 1.0));
  return mix(mix(a, b, u2.x), mix(c, d, u2.x), u2.y);
}

fn fbm(p_in : vec2<f32>) -> f32 {
  var p = p_in;
  var v = 0.0;
  var amp = 0.5;
  let rot = mat2x2<f32>(0.8, 0.6, -0.6, 0.8);
  for (var i = 0; i < 5; i++) {
v += amp * valueNoise(p);
p = rot * p * 2.02 + vec2<f32>(17.3, 9.2);
amp *= 0.5;
  }
  return v;
}

const SMEAR_ANGULAR_SPEED_RADIANS_PER_SECOND = 2.0;
const SMEAR_THRESHOLD_DITHER_SPREAD = 0.5;
const SMEAR_EXEMPT_RADIUS_AROUND_CAR_METERS = 3.5;
const FBM_FIRST_OCTAVE_WEIGHT = 0.5;
const FBM_FINER_OCTAVES_MEAN = 0.234375;
const NOISE_MEAN = 0.5;
const FBM_MEAN = 0.484375;

var<private> motionSmearedSurface : bool = false;

fn isSmearedByCarMotion(worldPos : vec3<f32>, fragCoord : vec2<f32>) -> bool {
  let carSpeed = abs(u.carFwdAndSpeed.w);
  if (carSpeed < 1.0) {
    return false;
  }
  if (distance(worldPos.xz, u.carPosAndHeading.xz) < SMEAR_EXEMPT_RADIUS_AROUND_CAR_METERS) {
    return false;
  }
  let toSurface = worldPos - u.camPosAndTime.xyz;
  let distanceToSurface = max(length(toSurface), 0.001);
  let travelAlignment = dot(toSurface / distanceToSurface, normalize(u.carFwdAndSpeed.xyz));
  let sidewaysFraction = sqrt(max(1.0 - travelAlignment * travelAlignment, 0.0));
  let angularSpeed = carSpeed * sidewaysFraction / distanceToSurface;
  let ditheredThreshold = SMEAR_ANGULAR_SPEED_RADIANS_PER_SECOND * (1.0 + bayerDither4x4(fragCoord) * SMEAR_THRESHOLD_DITHER_SPREAD);
  return angularSpeed > ditheredThreshold;
}

fn surfaceGrain(p : vec2<f32>) -> f32 {
  if (motionSmearedSurface) {
    return NOISE_MEAN;
  }
  return valueNoise(p);
}

fn surfacePattern(p : vec2<f32>) -> f32 {
  if (motionSmearedSurface) {
    return valueNoise(p) * FBM_FIRST_OCTAVE_WEIGHT + FBM_FINER_OCTAVES_MEAN;
  }
  return fbm(p);
}

fn streetLampPoolStrength(groundPosition : vec2<f32>) -> f32 {
  let patchNoise = valueNoise(groundPosition * LAMP_POOL_PATCHES_PER_METER + vec2<f32>(53.1, 17.9));
  return smoothstep(LAMP_POOL_LIT_PATCH_FLOOR, LAMP_POOL_LIT_PATCH_FULL, patchNoise) * LAMP_POOL_PATCH_PEAK;
}

fn isStreetLampWorking(segmentIndex : f32, side : f32) -> bool {
  let sideCode = select(2u, 1u, side < 0.0);
  var hash = (bitcast<u32>(i32(round(segmentIndex))) * 0x9E3779B1u) ^ (sideCode * 0x85EBCA77u) ^ STREET_LAMP_SALT;
  hash = (hash ^ (hash >> 15u)) * 0x2C1B3C6Du;
  hash = hash ^ (hash >> 12u);
  return (hash >> 8u) < STREET_LAMP_WORKING_THRESHOLD;
}

fn headlightActivity(nightFactor : f32, weatherWetness : f32) -> f32 {
  return saturate(nightFactor * 1.2 + weatherWetness * 0.4 - 0.2);
}

struct PavementPattern {
  layer : i32,
  tileMeters : f32,
  reliefStrength : f32,
};

fn pavementPatternForVariant(variant : f32) -> PavementPattern {
  if (variant < PAVED_VARIANT_FLOOR) {
    return PavementPattern(SURFACE_LAYER_ASPHALT, ASPHALT_TILE_METERS, ASPHALT_RELIEF_STRENGTH);
  }
  return PavementPattern(SURFACE_LAYER_PAVING, PAVING_TILE_METERS, PAVING_RELIEF_STRENGTH);
}

struct PlayerCarShade {
  sun : f32,
  ambient : f32,
};

fn roundedFootprintDistance(localMeters : vec2<f32>, halfSize : vec2<f32>, cornerMeters : f32) -> f32 {
  let corner = abs(localMeters) - halfSize + cornerMeters;
  return length(max(corner, vec2<f32>(0.0))) + min(max(corner.x, corner.y), 0.0) - cornerMeters;
}

fn toPlayerCarFrame(offsetMeters : vec2<f32>) -> vec2<f32> {
  let forward = u.carFwdAndSpeed.xz / max(length(u.carFwdAndSpeed.xz), 1e-4);
  return vec2<f32>(dot(offsetMeters, vec2<f32>(forward.y, -forward.x)), dot(offsetMeters, forward));
}

fn playerCarOccluderDistance(offsetMeters : vec2<f32>, shiftPerMeterUp : vec2<f32>, heightAboveRoad : f32) -> f32 {
  let lowBody = toPlayerCarFrame(offsetMeters + shiftPerMeterUp * (PLAYER_CAR_LOW_BODY_HEIGHT_METERS - heightAboveRoad));
  let highBody = toPlayerCarFrame(offsetMeters + shiftPerMeterUp * (PLAYER_CAR_HIGH_BODY_HEIGHT_METERS - heightAboveRoad));
  let cabin = toPlayerCarFrame(offsetMeters + shiftPerMeterUp * (PLAYER_CAR_CABIN_HEIGHT_METERS - heightAboveRoad)) - vec2<f32>(0.0, PLAYER_CAR_CABIN_CENTER_ALONG_METERS);
  let bodyDistance = min(
    roundedFootprintDistance(lowBody, PLAYER_CAR_BODY_HALF_SIZE, PLAYER_CAR_FOOTPRINT_CORNER_METERS),
    roundedFootprintDistance(highBody, PLAYER_CAR_BODY_HALF_SIZE, PLAYER_CAR_FOOTPRINT_CORNER_METERS)
  );
  return min(bodyDistance, roundedFootprintDistance(cabin, PLAYER_CAR_CABIN_HALF_SIZE, PLAYER_CAR_FOOTPRINT_CORNER_METERS));
}

fn playerCarSunShadow(offsetMeters : vec2<f32>, heightAboveRoad : f32) -> f32 {
  let towardSun = normalize(u.sunDirAndIntensity.xyz);
  if (u.shadowParams.y < 0.5 || towardSun.y < SHADOW_MIN_SUN_ELEVATION) {
    return 1.0;
  }
  var shiftPerMeterUp = towardSun.xz / towardSun.y;
  let shiftLength = length(shiftPerMeterUp);
  if (shiftLength > SHADOW_MAX_REACH_PER_HEIGHT) {
    shiftPerMeterUp *= SHADOW_MAX_REACH_PER_HEIGHT / shiftLength;
  }
  let occluderDistance = playerCarOccluderDistance(offsetMeters, shiftPerMeterUp, heightAboveRoad);
  let shadow = smoothstep(PLAYER_CAR_SHADOW_PENUMBRA_METERS.y, PLAYER_CAR_SHADOW_PENUMBRA_METERS.x, occluderDistance);
  return 1.0 - shadow * u.shadowParams.w;
}

fn playerCarShadeAt(worldPos : vec3<f32>, normal : vec3<f32>, matType : f32) -> PlayerCarShade {
  let unshaded = PlayerCarShade(1.0, 1.0);
  let heightAboveRoad = worldPos.y - u.carPosAndHeading.y;
  let offsetMeters = worldPos.xz - u.carPosAndHeading.xz;
  let isCarBody = matType > PLAYER_CAR_MATERIAL_FLOOR;
  let isOutsideReach = dot(offsetMeters, offsetMeters) > PLAYER_CAR_SHADE_RADIUS_METERS * PLAYER_CAR_SHADE_RADIUS_METERS;
  let isOffGround = normal.y < PLAYER_CAR_SHADE_MIN_NORMAL_Y || heightAboveRoad < PLAYER_CAR_SHADE_LOWEST_METERS || heightAboveRoad > PLAYER_CAR_SHADE_HIGHEST_METERS;
  if (isCarBody || isOutsideReach || isOffGround) {
    return unshaded;
  }
  let footprintDistance = roundedFootprintDistance(toPlayerCarFrame(offsetMeters), PLAYER_CAR_BODY_HALF_SIZE, PLAYER_CAR_FOOTPRINT_CORNER_METERS);
  let contact = smoothstep(PLAYER_CAR_CONTACT_REACH_METERS, -PLAYER_CAR_CONTACT_REACH_METERS, footprintDistance);
  let ambientShade = 1.0 - contact * (1.0 - PLAYER_CAR_CONTACT_DARKEST);
  let tightContact = smoothstep(PLAYER_CAR_CONTACT_SUN_REACH_METERS.y, PLAYER_CAR_CONTACT_SUN_REACH_METERS.x, footprintDistance);
  let contactSunShade = 1.0 - tightContact * (1.0 - PLAYER_CAR_CONTACT_SUN_DARKEST);
  return PlayerCarShade(playerCarSunShadow(offsetMeters, heightAboveRoad) * contactSunShade, ambientShade);
}

struct WeatheringInput {
  coordinates : vec2<f32>,
  pixelFootprintMeters : f32,
  contrast : f32,
};

fn weatheredPatchTone(input : WeatheringInput) -> vec3<f32> {
  let warpSample = input.coordinates * WEATHER_PATCH_WARP_PER_METER;
  let warp = vec2<f32>(valueNoise(warpSample + vec2<f32>(3.7, 1.9)), valueNoise(warpSample + vec2<f32>(8.3, 5.1))) - 0.5;
  let warped = input.coordinates + warp * WEATHER_PATCH_WARP_METERS;
  let largePatches = smoothstep(0.2, 0.8, surfacePattern(warped * WEATHER_PATCH_LARGE_PER_METER));
  let mediumPatches = smoothstep(0.2, 0.8, surfacePattern(warped * WEATHER_PATCH_MEDIUM_PER_METER + vec2<f32>(19.1, 7.3)));
  let mediumVisibility = patternVisibility(input.pixelFootprintMeters, 1.0 / WEATHER_PATCH_MEDIUM_PER_METER);
  let smallVisibility = patternVisibility(input.pixelFootprintMeters, 1.0 / WEATHER_PATCH_SMALL_PER_METER);
  let smallPatches = mix(NOISE_MEAN, surfaceGrain(warped * WEATHER_PATCH_SMALL_PER_METER + vec2<f32>(5.3, 23.9)), smallVisibility);
  let blotches = largePatches * 0.5 + mix(0.5, mediumPatches, mediumVisibility) * 0.38 + smallPatches * 0.12;
  let warmth = valueNoise(warped * WEATHER_PATCH_TINT_PER_METER + vec2<f32>(41.0, 13.0)) - 0.5;
  let tint = vec3<f32>(1.0 + warmth * WEATHER_PATCH_WARM_SHIFT, 1.0, 1.0 - warmth * WEATHER_PATCH_COOL_SHIFT);
  let deviation = blotches - 0.5;
  let leanTowardLight = select(deviation * WEATHER_PATCH_DARK_SIDE_SHARE, deviation, deviation > 0.0);
  return tint * (1.0 + leanTowardLight * input.contrast);
}

fn meanderingCoordinates(coordinates : vec2<f32>) -> vec2<f32> {
  let warpSample = coordinates * MOTTLE_WARP_PER_METER;
  let warp = vec2<f32>(valueNoise(warpSample + vec2<f32>(3.7, 1.9)), valueNoise(warpSample + vec2<f32>(8.3, 5.1))) - NOISE_MEAN;
  return coordinates + warp * MOTTLE_WARP_METERS;
}

fn mottledTone(input : WeatheringInput) -> f32 {
  let meandering = meanderingCoordinates(input.coordinates);
  let large = surfacePattern(meandering * MOTTLE_LARGE_PER_METER);
  let mediumVisibility = patternVisibility(input.pixelFootprintMeters, 1.0 / MOTTLE_MEDIUM_PER_METER);
  let medium = mix(FBM_MEAN, surfacePattern(meandering * MOTTLE_MEDIUM_PER_METER + vec2<f32>(19.1, 7.3)), mediumVisibility);
  let deviation = (large - FBM_MEAN) * MOTTLE_LARGE_SHARE + (medium - FBM_MEAN) * MOTTLE_MEDIUM_SHARE;
  return 1.0 + deviation * 2.0 * input.contrast;
}

fn grassPatchColor(baseColor : vec3<f32>, coordinates : vec2<f32>, pixelFootprintMeters : f32) -> vec3<f32> {
  let tone = mottledTone(WeatheringInput(coordinates, pixelFootprintMeters, GRASS_PATCH_CONTRAST));
  let lightness = tone - 1.0;
  let shadeTint = mix(vec3<f32>(1.0), select(GRASS_DEEP_TINT, GRASS_SUNLIT_TINT, lightness > 0.0), min(abs(lightness) / GRASS_PATCH_CONTRAST, 1.0));
  let healthy = baseColor * tone * shadeTint;
  let dryField = surfacePattern(meanderingCoordinates(coordinates + vec2<f32>(41.3, 17.6)) * GRASS_DRY_PATCHES_PER_METER);
  let dryness = smoothstep(GRASS_DRY_ONSET, GRASS_DRY_FULL, dryField);
  return mix(healthy, healthy * GRASS_STRAW_TINT, dryness * GRASS_STRAW_SHARE);
}

fn tyreTrackWear(frame : StreetFrame, pixelFootprintMeters : f32) -> f32 {
  if (!frame.hasFrame) {
    return 0.0;
  }
  let isBoulevard = frame.curbLateralMeters > BOULEVARD_HALF_WIDTH_THRESHOLD_METERS;
  let laneCenterMeters = select(STREET_LANE_OFFSET_METERS, BOULEVARD_LANE_OFFSET_METERS, isBoulevard);
  let fromLaneCenterMeters = abs(abs(frame.lateralMeters) - laneCenterMeters);
  let fromWheelPathMeters = abs(fromLaneCenterMeters - TYRE_TRACK_HALF_SPACING_METERS);
  let band = 1.0 - smoothstep(TYRE_TRACK_HALF_WIDTH_METERS * 0.25, TYRE_TRACK_HALF_WIDTH_METERS, fromWheelPathMeters);
  let streakSample = vec2<f32>(frame.alongMeters, frame.lateralMeters) * TYRE_TRACK_STREAKS_PER_METER;
  let streaks = mix(NOISE_MEAN, surfaceGrain(streakSample), patternVisibility(pixelFootprintMeters, TYRE_TRACK_STREAK_METERS));
  let intermittence = valueNoise(vec2<f32>(frame.alongMeters * TYRE_TRACK_FADES_PER_METER, frame.lateralMeters * 0.1) + vec2<f32>(61.2, 3.4));
  return band * (0.5 + streaks) * (0.4 + intermittence * 0.6);
}

fn rainStainShade(faceCoordinates : vec2<f32>) -> f32 {
  let stainSample = vec2<f32>(faceCoordinates.x * RAIN_STAIN_ACROSS_PER_METER, faceCoordinates.y * RAIN_STAIN_DOWN_PER_METER);
  let stain = smoothstep(0.55, 0.85, surfaceGrain(stainSample + vec2<f32>(61.7, 2.9)));
  return 1.0 - stain * RAIN_STAIN_DARKENING;
}

fn weatheredWallColor(baseColor : vec3<f32>, faceCoordinates : vec2<f32>, pixelFootprintMeters : f32, contrast : f32) -> vec3<f32> {
  let patches = weatheredPatchTone(WeatheringInput(faceCoordinates, pixelFootprintMeters, contrast));
  return baseColor * patches * rainStainShade(faceCoordinates);
}

fn weatheredWallNormal(normal : vec3<f32>, faceCoordinates : vec2<f32>, pixelFootprintMeters : f32) -> vec3<f32> {
  let undulation = mix(NOISE_MEAN, surfaceGrain(faceCoordinates * WEATHER_PATCH_SMALL_PER_METER * 1.7), patternVisibility(pixelFootprintMeters, 0.25));
  let bump = (undulation - NOISE_MEAN) * WALL_RELIEF_STRENGTH;
  return normalize(normal + vec3<f32>(bump, bump * 0.5, -bump));
}

fn pavementGrime(groundPosition : vec2<f32>) -> vec3<f32> {
  let grime = smoothstep(0.38, 0.78, surfacePattern(groundPosition * PAVEMENT_GRIME_PER_METER + vec2<f32>(71.3, 4.7)));
  return mix(vec3<f32>(1.0), vec3<f32>(0.94, 0.92, 0.88) * (1.0 - PAVEMENT_GRIME_DARKENING), grime);
}


struct StreetFrame {
  hasFrame : bool,
  alongMeters : f32,
  lateralMeters : f32,
  curbLateralMeters : f32,
  acrossFromCurbMeters : f32,
  flags : u32,
};

fn decodeStreetFrame(raw : vec3<f32>) -> StreetFrame {
  if (raw.z < 0.0) {
    return StreetFrame(false, raw.x, raw.y, 0.0, raw.y, 0u);
  }
  let flagCode = floor(raw.z / STREET_FRAME_FLAG_STRIDE);
  let curbLateral = raw.z - flagCode * STREET_FRAME_FLAG_STRIDE;
  return StreetFrame(true, raw.x, raw.y, curbLateral, abs(raw.y) - curbLateral, u32(flagCode));
}

fn hasStreetFlag(frame : StreetFrame, flag : u32) -> bool {
  return (frame.flags & flag) != 0u;
}

fn positiveModulo(value : f32, period : f32) -> f32 {
  return value - floor(value / period) * period;
}

fn lampGroundIrradiance(planarDistanceSquared : f32, headHeightMeters : f32) -> f32 {
  let heightSquared = headHeightMeters * headHeightMeters;
  return pow(heightSquared / (heightSquared + planarDistanceSquared), LAMP_POOL_FALLOFF_EXPONENT);
}

fn hasSidewalkLampAt(segmentIndex : f32) -> bool {
  let segmentInBlock = positiveModulo(segmentIndex, STREET_BLOCK_SEGMENTS);
  return segmentInBlock > FIRST_LAMP_SEGMENT_IN_BLOCK - 0.5;
}

fn ambientLight(normal : vec3<f32>) -> vec3<f32> {
  let skyFacing = normal.y * 0.5 + 0.5;
  let zenith = mix(u.skyMidColor.rgb, u.skyTopColor.rgb, AMBIENT_ZENITH_TOP_SHARE);
  let sky = mix(u.skyHorizonColor.rgb * AMBIENT_HORIZON_STRENGTH, zenith * AMBIENT_ZENITH_STRENGTH, skyFacing);
  let neutralSky = mix(sky, vec3<f32>(dot(sky, vec3<f32>(0.299, 0.587, 0.114))), AMBIENT_SKY_DESATURATION);
  let sunlight = u.sunColorAndNight.rgb * u.sunDirAndIntensity.w;
  let groundBounce = sunlight * GROUND_BOUNCE_STRENGTH * (1.0 - skyFacing);
  let canyonBounce = sunlight * STREET_CANYON_BOUNCE_STRENGTH * (1.0 - u.sunColorAndNight.w);
  return neutralSky + groundBounce + canyonBounce + NIGHT_AMBIENT_TINT * u.sunColorAndNight.w;
}

fn playerHeadlightLight(worldPos : vec3<f32>, normal : vec3<f32>) -> f32 {
  let forward = normalize(vec3<f32>(u.carFwdAndSpeed.x, 0.0, u.carFwdAndSpeed.z));
  let lampOrigin = u.carPosAndHeading.xyz + forward * HEADLIGHT_FORWARD_FROM_CAR_METERS + vec3<f32>(0.0, HEADLIGHT_HEIGHT_METERS, 0.0);
  let toSurface = worldPos - lampOrigin;
  let distanceMeters = max(length(toSurface), 0.001);
  let direction = toSurface / distanceMeters;
  let beamAxis = normalize(forward - vec3<f32>(0.0, HEADLIGHT_BEAM_DIP, 0.0));
  let cone = smoothstep(HEADLIGHT_OUTER_CONE_COSINE, HEADLIGHT_INNER_CONE_COSINE, dot(direction, beamAxis));
  let facing = smoothstep(HEADLIGHT_GRAZING_FLOOR_COSINE, HEADLIGHT_GRAZING_FULL_COSINE, dot(normal, -direction));
  let falloff = 1.0 / (1.0 + (distanceMeters * distanceMeters) / (HEADLIGHT_FALLOFF_METERS * HEADLIGHT_FALLOFF_METERS));
  let rangeFade = smoothstep(HEADLIGHT_RANGE_METERS, HEADLIGHT_RANGE_METERS * 0.6, distanceMeters);
  let belowCutoff = smoothstep(HEADLIGHT_CUTOFF_SOFTNESS, -HEADLIGHT_CUTOFF_SOFTNESS, direction.y - HEADLIGHT_CUTOFF_SLOPE);
  let cutoff = mix(HEADLIGHT_ABOVE_CUTOFF_SPILL, 1.0, belowCutoff);
  return cone * facing * falloff * rangeFade * cutoff * HEADLIGHT_STRENGTH;
}

fn isOnBuiltUpSide(frame : StreetFrame) -> bool {
  let sideFlag = select(STREET_FLAG_RIGHT_SIDEWALK_LAMPS, STREET_FLAG_LEFT_SIDEWALK_LAMPS, frame.lateralMeters < 0.0);
  return hasStreetFlag(frame, sideFlag);
}

fn sidewalkLampIrradiance(frame : StreetFrame) -> f32 {
  let segmentPosition = frame.alongMeters / STREET_SEGMENT_METERS;
  let nearestSlot = round((segmentPosition - SIDEWALK_LAMP_SLOT_PHASE) / SIDEWALK_LAMP_SLOT_PERIOD) * SIDEWALK_LAMP_SLOT_PERIOD + SIDEWALK_LAMP_SLOT_PHASE;
  let headLateral = frame.curbLateralMeters + SIDEWALK_LAMP_HEAD_FROM_CURB_METERS;
  var irradiance = 0.0;
  for (var slotStep = -1; slotStep <= 1; slotStep++) {
    let slot = nearestSlot + f32(slotStep) * SIDEWALK_LAMP_SLOT_PERIOD;
    if (!hasSidewalkLampAt(slot)) {
      continue;
    }
    let alongGap = frame.alongMeters - slot * STREET_SEGMENT_METERS;
    if (hasStreetFlag(frame, STREET_FLAG_LEFT_SIDEWALK_LAMPS) && isStreetLampWorking(slot, -1.0)) {
      let lateralGap = frame.lateralMeters + headLateral;
      irradiance += lampGroundIrradiance(alongGap * alongGap + lateralGap * lateralGap, SIDEWALK_LAMP_HEAD_HEIGHT_METERS);
    }
    if (hasStreetFlag(frame, STREET_FLAG_RIGHT_SIDEWALK_LAMPS) && isStreetLampWorking(slot, 1.0)) {
      let lateralGap = frame.lateralMeters - headLateral;
      irradiance += lampGroundIrradiance(alongGap * alongGap + lateralGap * lateralGap, SIDEWALK_LAMP_HEAD_HEIGHT_METERS);
    }
  }
  return irradiance;
}

fn buildingHasLightsOn(frame : StreetFrame, horizontalCoordinate : f32) -> bool {
  var buildingKey = vec2<f32>(floor(horizontalCoordinate / WINDOW_BUILDING_SPAN_METERS), 0.0);
  if (frame.hasFrame) {
    buildingKey = vec2<f32>(floor(frame.alongMeters / WINDOW_BUILDING_SPAN_METERS), sign(frame.lateralMeters));
  }
  return hash21(buildingKey + vec2<f32>(17.3, 41.9)) > DARK_BUILDING_SHARE;
}

fn streetLampLight(frame : StreetFrame, groundPosition : vec2<f32>) -> f32 {
  if (!frame.hasFrame) {
    return streetLampPoolStrength(groundPosition);
  }
  let pool = sidewalkLampIrradiance(frame);
  return min(pool * LAMP_POOL_GAIN, LAMP_POOL_MAX_LIGHT);
}

struct StreetPlane {
  coordinates : vec2<f32>,
  coordinatesDx : vec2<f32>,
  coordinatesDy : vec2<f32>,
  alongAxis : vec3<f32>,
  acrossAxis : vec3<f32>,
};

fn streetPlaneAt(frame : StreetFrame, worldDx : vec3<f32>, worldDy : vec3<f32>, planeDx : vec2<f32>, planeDy : vec2<f32>) -> StreetPlane {
  let jacobian = planeDx.x * planeDy.y - planeDy.x * planeDx.y;
  var alongAxis = vec3<f32>(1.0, 0.0, 0.0);
  var acrossAxis = vec3<f32>(0.0, 0.0, 1.0);
  if (abs(jacobian) > MIN_STREET_PLANE_JACOBIAN) {
    alongAxis = normalize((worldDx * planeDy.y - worldDy * planeDx.y) / jacobian);
    acrossAxis = normalize((worldDy * planeDx.x - worldDx * planeDy.x) / jacobian);
  }
  return StreetPlane(vec2<f32>(frame.alongMeters, frame.acrossFromCurbMeters), planeDx, planeDy, alongAxis, acrossAxis);
}

struct PavementZone {
  layer : i32,
  localMeters : vec2<f32>,
  tileMeters : f32,
  reliefStrength : f32,
  stoneColor : vec3<f32>,
};

fn kerbZone(along : f32, across : f32) -> PavementZone {
  return PavementZone(SURFACE_LAYER_PAVING, vec2<f32>(along, across), PAVING_TILE_METERS, PAVING_RELIEF_STRENGTH, KERB_GRANITE_COLOR);
}

fn fieldZone(localMeters : vec2<f32>, field : PavementPattern, fieldColor : vec3<f32>) -> PavementZone {
  return PavementZone(field.layer, localMeters, field.tileMeters, field.reliefStrength, fieldColor);
}

fn pavementZoneAt(plane : StreetPlane, field : PavementPattern, fieldColor : vec3<f32>) -> PavementZone {
  let across = plane.coordinates.y;
  if (across >= 0.0 && across < KERB_WIDTH_METERS) {
    return kerbZone(plane.coordinates.x, across);
  }
  return fieldZone(plane.coordinates, field, fieldColor);
}

fn projectPavementZone(zone : PavementZone, plane : StreetPlane) -> SurfaceProjection {
  let inverseTile = 1.0 / zone.tileMeters;
  return SurfaceProjection(zone.localMeters * inverseTile, plane.coordinatesDx * inverseTile, plane.coordinatesDy * inverseTile, plane.alongAxis, plane.acrossAxis);
}

struct FlagstoneCell {
  borderDistance : f32,
  stoneId : f32,
};

fn flagstoneJitter(cell : vec2<f32>) -> vec2<f32> {
  return vec2<f32>(hash21(cell), hash21(cell + vec2<f32>(37.1, 91.7))) * FLAGSTONE_JITTER;
}

fn nearestFlagstone(cellCoordinates : vec2<f32>) -> FlagstoneCell {
  let cell = floor(cellCoordinates);
  let local = cellCoordinates - cell;
  var nearestOffset = vec2<f32>(0.0);
  var nearestToCenter = vec2<f32>(8.0);
  var nearestDistanceSquared = 64.0;
  for (var offsetY = -1; offsetY <= 1; offsetY++) {
    for (var offsetX = -1; offsetX <= 1; offsetX++) {
      let offset = vec2<f32>(f32(offsetX), f32(offsetY));
      let toCenter = offset + flagstoneJitter(cell + offset) - local;
      let distanceSquared = dot(toCenter, toCenter);
      if (distanceSquared < nearestDistanceSquared) {
        nearestDistanceSquared = distanceSquared;
        nearestToCenter = toCenter;
        nearestOffset = offset;
      }
    }
  }
  var borderDistance = 8.0;
  for (var offsetY = -2; offsetY <= 2; offsetY++) {
    for (var offsetX = -2; offsetX <= 2; offsetX++) {
      let offset = nearestOffset + vec2<f32>(f32(offsetX), f32(offsetY));
      let toCenter = offset + flagstoneJitter(cell + offset) - local;
      let between = toCenter - nearestToCenter;
      if (dot(between, between) > 1e-5) {
        borderDistance = min(borderDistance, dot(0.5 * (nearestToCenter + toCenter), normalize(between)));
      }
    }
  }
  return FlagstoneCell(borderDistance, hash21(cell + nearestOffset + vec2<f32>(5.3, 17.9)));
}

fn flagstoneColor(groundMeters : vec2<f32>, pixelFootprintMeters : f32) -> vec3<f32> {
  let averageColor = mix(FLAGSTONE_COLOR, FLAGSTONE_JOINT_COLOR, FLAGSTONE_JOINT_COVERAGE);
  let visibility = patternVisibility(pixelFootprintMeters, FLAGSTONE_METERS);
  if (visibility <= 0.0) {
    return averageColor;
  }
  let warpSample = groundMeters * FLAGSTONE_WARP_PER_METER;
  let warp = vec2<f32>(valueNoise(warpSample + vec2<f32>(13.1, 7.7)), valueNoise(warpSample + vec2<f32>(2.9, 41.3))) - NOISE_MEAN;
  let stone = nearestFlagstone(groundMeters / FLAGSTONE_METERS + warp * FLAGSTONE_WARP_CELLS);
  let pixelCells = pixelFootprintMeters / FLAGSTONE_METERS;
  let joint = 1.0 - smoothstep(FLAGSTONE_JOINT_HALF_WIDTH_CELLS - pixelCells, FLAGSTONE_JOINT_HALF_WIDTH_CELLS + pixelCells, stone.borderDistance);
  let outlineDistance = abs(stone.borderDistance - FLAGSTONE_JOINT_HALF_WIDTH_CELLS);
  let outline = 1.0 - smoothstep(FLAGSTONE_OUTLINE_WIDTH_CELLS - pixelCells, FLAGSTONE_OUTLINE_WIDTH_CELLS + pixelCells, outlineDistance);
  let tint = mix(FLAGSTONE_COOL_TINT, FLAGSTONE_WARM_TINT, fract(stone.stoneId * 7.31));
  let stoneColor = FLAGSTONE_COLOR * tint * (1.0 + (stone.stoneId - NOISE_MEAN) * FLAGSTONE_TONE_SPREAD * 2.0);
  let jointedColor = mix(mix(stoneColor, FLAGSTONE_JOINT_COLOR, joint), FLAGSTONE_OUTLINE_COLOR, outline);
  return mix(averageColor, jointedColor, visibility);
}

struct MossedSurface {
  color : vec3<f32>,
  normal : vec3<f32>,
  amount : f32,
};

fn growMoss(color : vec3<f32>, normal : vec3<f32>, coverage : f32, mossProjection : SurfaceProjection) -> MossedSurface {
  if (coverage < 0.01) {
    return MossedSurface(color, normal, 0.0);
  }
  let moss = sampleSurfaceDetail(SURFACE_LAYER_MOSS, mossProjection);
  let amount = smoothstep(0.32, 0.68, coverage + (moss.height - 0.5) * 0.7) * smoothstep(0.0, 0.15, coverage);
  let mossNormal = perturbSurfaceNormal(normal, mossProjection, moss, MOSS_RELIEF_STRENGTH);
  return MossedSurface(mix(color, moss.albedo * MOSS_ALBEDO_GAIN, amount), normalize(mix(normal, mossNormal, amount)), amount);
}

struct PavementInput {
  worldPos : vec3<f32>,
  normal : vec3<f32>,
  fieldColor : vec3<f32>,
  variant : f32,
  frame : StreetFrame,
  worldDx : vec3<f32>,
  worldDy : vec3<f32>,
  planeDx : vec2<f32>,
  planeDy : vec2<f32>,
  wetness : f32,
};

struct PavementShading {
  color : vec3<f32>,
  normal : vec3<f32>,
  specPower : f32,
  specStrength : f32,
};

fn shadePavement(input : PavementInput) -> PavementShading {
  let field = pavementPatternForVariant(input.variant);
  var zone = fieldZone(input.worldPos.xz, field, input.fieldColor);
  var projection = projectOntoSurface(input.worldPos, input.worldDx, input.worldDy, input.normal, field.tileMeters);
  var macroCoordinates = input.worldPos.xz;
  let isStreetGround = input.frame.hasFrame && input.normal.y > STONE_PAVED_TOP_MIN_NORMAL_Y;
  var surfaceNormal = input.normal;
  if (isStreetGround) {
    let plane = streetPlaneAt(input.frame, input.worldDx, input.worldDy, input.planeDx, input.planeDy);
    zone = pavementZoneAt(plane, field, input.fieldColor);
    projection = projectPavementZone(zone, plane);
    macroCoordinates = plane.coordinates;
    let across = plane.coordinates.y;
    let edgeRounding = smoothstep(KERB_EDGE_ROUND_METERS, 0.0, across) * step(0.0, across);
    surfaceNormal = normalize(input.normal - plane.acrossAxis * edgeRounding * KERB_EDGE_ROUND_TILT);
  }

  let pixelFootprint = max(length(input.worldDx), length(input.worldDy));
  let patches = mottledTone(WeatheringInput(macroCoordinates, pixelFootprint, PAVEMENT_PATCH_CONTRAST));
  let isKerb = isStreetGround && input.frame.acrossFromCurbMeters >= 0.0 && input.frame.acrossFromCurbMeters < KERB_WIDTH_METERS;
  let isLevelGround = input.normal.y > STONE_PAVED_TOP_MIN_NORMAL_Y;
  var color = zone.stoneColor * patches;
  if (!isKerb && isLevelGround) {
    color = flagstoneColor(input.worldPos.xz, pixelFootprint) * patches;
  }
  color *= pavementGrime(macroCoordinates);
  var mossCoverage = 0.0;
  if (isStreetGround) {
    let across = input.frame.acrossFromCurbMeters;
    let kerbGrime = smoothstep(1.1, KERB_WIDTH_METERS, across) * step(0.0, across) * step(across, SIDEWALK_WIDTH_METERS);
    color *= 1.0 - kerbGrime * KERB_GRIME_DARKENING;
  }
  if (isStreetGround && isOnBuiltUpSide(input.frame)) {
    let across = input.frame.acrossFromCurbMeters;
    let mossPatches = smoothstep(0.42, 0.72, surfacePattern(macroCoordinates * MOSS_PATCHES_PER_METER + vec2<f32>(9.1, 2.3)));
    let buildingFoot = smoothstep(SIDEWALK_WIDTH_METERS - 0.6, SIDEWALK_WIDTH_METERS - 0.05, across) * smoothstep(SIDEWALK_WIDTH_METERS + 1.2, SIDEWALK_WIDTH_METERS + 0.4, across);
    mossCoverage = buildingFoot * 0.85 * mossPatches * (0.75 + input.wetness * 0.35);
  }

  let mossProjection = scaleProjection(projection, zone.tileMeters / MOSS_TILE_METERS);
  let mossed = growMoss(color, surfaceNormal, mossCoverage, mossProjection);
  color = mossed.color;
  color = mix(color, color * 0.72, input.wetness * 0.6);
  let specPower = mix(PAVEMENT_DRY_SPEC_POWER, 72.0, input.wetness);
  let specStrength = mix(PAVEMENT_DRY_SPEC_STRENGTH, 0.55, input.wetness) * PAVEMENT_FLAT_GLOSS * (1.0 - mossed.amount * 0.7);
  return PavementShading(color, mossed.normal, specPower, specStrength);
}

struct MasonryInput {
  worldPos : vec3<f32>,
  normal : vec3<f32>,
  frame : StreetFrame,
  worldDx : vec3<f32>,
  worldDy : vec3<f32>,
  alongDx : f32,
  alongDy : f32,
};

fn masonryCoordinates(input : MasonryInput) -> vec2<f32> {
  if (abs(input.normal.y) > FLAT_FACE_MIN_NORMAL_Y) {
    return select(input.worldPos.xz, vec2<f32>(input.frame.alongMeters, input.frame.lateralMeters), input.frame.hasFrame);
  }
  let axes = faceAxes(input.normal);
  let faceCoordinates = vec2<f32>(dot(input.worldPos, axes.across), dot(input.worldPos, axes.up));
  if (!input.frame.hasFrame) {
    return faceCoordinates;
  }
  let faceDx = vec2<f32>(dot(input.worldDx, axes.across), dot(input.worldDx, axes.up));
  let faceDy = vec2<f32>(dot(input.worldDy, axes.across), dot(input.worldDy, axes.up));
  let jacobian = faceDx.x * faceDy.y - faceDy.x * faceDx.y;
  if (abs(jacobian) < MIN_STREET_PLANE_JACOBIAN) {
    return faceCoordinates;
  }
  let alongPerFaceMeter = (input.alongDx * faceDy.y - input.alongDy * faceDx.y) / jacobian;
  if (abs(alongPerFaceMeter) < STREET_PARALLEL_FACE_MIN_ALIGNMENT) {
    return faceCoordinates;
  }
  return vec2<f32>(input.frame.alongMeters * sign(alongPerFaceMeter), faceCoordinates.y);
}

struct SurfaceProjection {
  uv : vec2<f32>,
  uvDx : vec2<f32>,
  uvDy : vec2<f32>,
  tangent : vec3<f32>,
  bitangent : vec3<f32>,
};

struct SurfaceDetail {
  albedo : vec3<f32>,
  albedoRatio : vec3<f32>,
  height : f32,
  normalOffset : vec2<f32>,
  gloss : f32,
  crevice : f32,
};

struct FaceAxes {
  across : vec3<f32>,
  up : vec3<f32>,
};

fn faceAxes(normal : vec3<f32>) -> FaceAxes {
  let across = normalize(cross(vec3<f32>(0.0, 1.0, 0.0), normal));
  return FaceAxes(across, cross(normal, across));
}

fn projectOntoSurface(worldPos : vec3<f32>, worldDx : vec3<f32>, worldDy : vec3<f32>, normal : vec3<f32>, tileMeters : f32) -> SurfaceProjection {
  var projection : SurfaceProjection;
  if (abs(normal.y) > 0.5) {
    projection = SurfaceProjection(worldPos.xz, worldDx.xz, worldDy.xz, vec3<f32>(1.0, 0.0, 0.0), vec3<f32>(0.0, 0.0, 1.0));
  } else {
    let axes = faceAxes(normal);
    let faceDx = vec2<f32>(dot(worldDx, axes.across), dot(worldDx, axes.up));
    let faceDy = vec2<f32>(dot(worldDy, axes.across), dot(worldDy, axes.up));
    projection = SurfaceProjection(vec2<f32>(dot(worldPos, axes.across), dot(worldPos, axes.up)), faceDx, faceDy, axes.across, axes.up);
  }
  return scaleProjection(projection, 1.0 / tileMeters);
}

fn scaleProjection(projection : SurfaceProjection, scale : f32) -> SurfaceProjection {
  return SurfaceProjection(projection.uv * scale, projection.uvDx * scale, projection.uvDy * scale, projection.tangent, projection.bitangent);
}

fn sampleSurfaceDetail(layer : i32, projection : SurfaceProjection) -> SurfaceDetail {
  let gradientScale = select(1.0, SMEARED_SURFACE_GRADIENT_SCALE, motionSmearedSurface);
  let uvDx = projection.uvDx * gradientScale;
  let uvDy = projection.uvDy * gradientScale;
  let albedoHeight = textureSampleGrad(surfaceAlbedoTex, surfaceSampler, projection.uv, layer, uvDx, uvDy);
  let relief = textureSampleGrad(surfaceReliefTex, surfaceSampler, projection.uv, layer, uvDx, uvDy);
  let coarsestMip = i32(textureNumLevels(surfaceAlbedoTex)) - 1;
  let meanAlbedo = textureLoad(surfaceAlbedoTex, vec2<i32>(0, 0), layer, coarsestMip).rgb;
  return SurfaceDetail(
    albedoHeight.rgb,
    albedoHeight.rgb / max(meanAlbedo, vec3<f32>(0.01)),
    albedoHeight.a,
    relief.rg * 2.0 - 1.0,
    relief.b,
    relief.a
  );
}

fn perturbSurfaceNormal(normal : vec3<f32>, projection : SurfaceProjection, detail : SurfaceDetail, strength : f32) -> vec3<f32> {
  let offset = projection.tangent * detail.normalOffset.x + projection.bitangent * detail.normalOffset.y;
  return normalize(normal + offset * strength);
}

fn distantShoreColor(background : vec3<f32>, elevation : f32) -> vec3<f32> {
  let nightFactor = u.sunColorAndNight.w;
  let landColor = mix(vec3<f32>(0.22, 0.24, 0.27), vec3<f32>(0.025, 0.03, 0.045), nightFactor);
  let depthBelowHorizon = saturate(-elevation / 0.06);
  let haze = mix(0.62, 0.30, depthBelowHorizon);
  return mix(landColor, background, clamp(haze, 0.0, 0.92));
}

fn compositeDistantShore(background : vec3<f32>, elevation : f32, pixelAngle : f32) -> vec3<f32> {
  let belowHorizon = smoothstep(pixelAngle, -pixelAngle, elevation);
  return mix(background, distantShoreColor(background, elevation), belowHorizon);
}

struct SkyOut {
  @builtin(position) pos : vec4<f32>,
  @location(0) ndc : vec2<f32>,
};

@vertex
fn vs_sky(@builtin(vertex_index) vid : u32) -> SkyOut {
  var positions = array<vec2<f32>, 3>(
vec2<f32>(-1.0, -1.0),
vec2<f32>( 3.0, -1.0),
vec2<f32>(-1.0,  3.0)
  );
  var out : SkyOut;
  let p = positions[vid];
  out.pos = vec4<f32>(p, 1.0, 1.0);
  out.ndc = p;
  return out;
}

@fragment
fn fs_sky(in : SkyOut) -> @location(0) vec4<f32> {
  let aspect = u.camForwardAndAspect.w;
  let tanHalfFov = u.camRightAndFov.w;
  let rayDir = normalize(
u.camForwardAndAspect.xyz +
in.ndc.x * aspect * tanHalfFov * u.camRightAndFov.xyz +
in.ndc.y * tanHalfFov * u.camUp.xyz
  );

  let azimuth = atan2(rayDir.x, -rayDir.z);
  let pixelAngle = max(fwidth(rayDir.y), 0.00005);
  let nightFactor = u.sunColorAndNight.w;

  let rawElev = saturate(rayDir.y);
  let facetAz = floor(azimuth * 18.0) / 18.0;
  let facetEl = floor(rawElev * 14.0) / 14.0;
  let facetChecker = hash21(vec2<f32>(facetAz * 10.0, facetEl * 10.0)) - 0.5;
  let skyT = saturate(pow(rawElev, 0.62) + facetChecker * 0.022 * (1.0 - nightFactor * 0.6));

  let midCrown = u.skyMidColor.rgb;
  var skyCol = mix(u.skyHorizonColor.rgb, midCrown, smoothstep(0.0, 0.36, skyT));
  skyCol = mix(skyCol, u.skyTopColor.rgb, smoothstep(0.32, 0.92, skyT));

  let cityGlowBand = exp(-max(rayDir.y, 0.0) * 22.0) * nightFactor;
  skyCol += vec3<f32>(0.28, 0.15, 0.07) * cityGlowBand * 0.42;

  var finalSky = skyCol;
  let horizonGlow = exp(-abs(rayDir.y + 0.012) * 22.0);
  finalSky = mix(finalSky, u.skyHorizonColor.rgb, horizonGlow * (0.35 - nightFactor * 0.20));
  finalSky = compositeDistantShore(finalSky, rayDir.y, pixelAngle);

  return vec4<f32>(max(finalSky, vec3<f32>(0.0)), 1.0);
}

struct MeshIn {
  @location(0) pos : vec3<f32>,
  @location(1) normal : vec3<f32>,
  @location(2) color : vec3<f32>,
  @location(3) mat : vec3<f32>,
  @location(4) streetFrame : vec3<f32>,
};

struct MeshOut {
  @builtin(position) @invariant clipPos : vec4<f32>,
  @location(0) worldPos : vec3<f32>,
  @location(1) normal : vec3<f32>,
  @location(2) color : vec3<f32>,
  @location(3) mat : vec3<f32>,
  @location(4) streetFrame : vec3<f32>,
  @location(5) detailCoverage : f32,
};

fn isDetailMaterial(material : f32) -> bool {
  return material > DETAIL_MATERIAL_OFFSET - 0.5;
}

fn isRoadMarkingMaterial(material : f32) -> bool {
  return material > ROAD_MARKING_MATERIAL_OFFSET - 0.5 && !isDetailMaterial(material);
}

fn isDistanceFadingMaterial(material : f32) -> bool {
  return material > ROAD_MARKING_MATERIAL_OFFSET - 0.5;
}

@vertex
fn vs_mesh(in : MeshIn) -> MeshOut {
  var out : MeshOut;
  let isDetail = isDetailMaterial(in.mat.x);
  let isRoadMarking = isRoadMarkingMaterial(in.mat.x);
  out.detailCoverage = select(select(1.0, roadMarkingFadeAt(in.pos), isRoadMarking), detailFadeAt(in.pos), isDetail);
  out.clipPos = select(cameraClipPosition(in.pos), CULLED_CLIP_POSITION, out.detailCoverage <= 0.0);
  out.worldPos = in.pos;
  out.normal = in.normal;
  out.color = resolveLiveWeatherColor(in.color);
  let fadingOffset = select(select(0.0, ROAD_MARKING_MATERIAL_OFFSET, isRoadMarking), DETAIL_MATERIAL_OFFSET, isDetail);
  out.mat = vec3<f32>(in.mat.x - fadingOffset, in.mat.y, in.mat.z);
  out.streetFrame = in.streetFrame;
  return out;
}

@vertex
fn vs_mesh_shadow(in : MeshIn) -> @builtin(position) vec4<f32> {
  return select(sunShadowClipPosition(in.pos), CULLED_CLIP_POSITION, isDistanceFadingMaterial(in.mat.x));
}

struct DepthOnlyOut {
  @builtin(position) @invariant clipPos : vec4<f32>,
};

@vertex
fn vs_mesh_depth(in : MeshIn) -> DepthOnlyOut {
  var out : DepthOnlyOut;
  out.clipPos = select(cameraClipPosition(in.pos), CULLED_CLIP_POSITION, isDistanceFadingMaterial(in.mat.x));
  return out;
}

struct MovingInstanceIn {
  @location(5) modelRowX : vec4<f32>,
  @location(6) modelRowY : vec4<f32>,
  @location(7) modelRowZ : vec4<f32>,
  @location(8) tintAndMaterial : vec4<f32>,
  @location(9) surfaceAdjust : vec4<f32>,
};

fn movingInstanceWorldPosition(local : vec3<f32>, instance : MovingInstanceIn) -> vec3<f32> {
  let point = vec4<f32>(local, 1.0);
  return vec3<f32>(dot(instance.modelRowX, point), dot(instance.modelRowY, point), dot(instance.modelRowZ, point));
}

fn movingInstanceDirection(direction : vec3<f32>, instance : MovingInstanceIn) -> vec3<f32> {
  return normalize(vec3<f32>(dot(instance.modelRowX.xyz, direction), dot(instance.modelRowY.xyz, direction), dot(instance.modelRowZ.xyz, direction)));
}

@vertex
fn vs_moving_mesh(in : MeshIn, instance : MovingInstanceIn) -> MeshOut {
  var out : MeshOut;
  let world = movingInstanceWorldPosition(in.pos, instance);
  out.clipPos = cameraClipPosition(world);
  out.worldPos = world;
  out.normal = movingInstanceDirection(in.normal, instance);
  out.color = in.color * instance.tintAndMaterial.rgb;
  out.mat = vec3<f32>(in.mat.x + instance.tintAndMaterial.w, in.mat.y + instance.surfaceAdjust.x, in.mat.z * instance.surfaceAdjust.y);
  out.streetFrame = vec3<f32>(world.x, world.z, NO_STREET_FRAME_MARKER);
  out.detailCoverage = 1.0;
  return out;
}

@vertex
fn vs_moving_mesh_depth(in : MeshIn, instance : MovingInstanceIn) -> DepthOnlyOut {
  var out : DepthOnlyOut;
  out.clipPos = cameraClipPosition(movingInstanceWorldPosition(in.pos, instance));
  return out;
}

struct MeshFragmentOut {
  @location(0) color : vec4<f32>,
  @builtin(sample_mask) coverageMask : u32,
};

fn meshFragment(color : vec3<f32>, coverage : f32, pixel : vec2<f32>) -> MeshFragmentOut {
  return MeshFragmentOut(vec4<f32>(color, 1.0), coverageSampleMask(coverage, pixel));
}

fn carReflectionEnvironment(R : vec3<f32>) -> vec3<f32> {
  let horizon = u.skyHorizonColor.rgb;
  let zenith = u.skyTopColor.rgb;
  let sky = mix(horizon, zenith, sqrt(saturate(R.y)));
  let azimuth = atan2(R.x, R.z);
  let towerColumn = floor(azimuth * 7.0);
  let towerTop = 0.06 + 0.30 * hash21(vec2<f32>(towerColumn, 3.7));
  let towerMask = step(0.0, R.y) * smoothstep(towerTop, towerTop - 0.01, R.y);
  let windowGlow = step(0.62, hash21(vec2<f32>(floor(azimuth * 60.0), floor(R.y * 40.0)))) * u.sunColorAndNight.w;
  let towerColor = horizon * 0.32 + vec3<f32>(0.025, 0.025, 0.03) + vec3<f32>(1.0, 0.78, 0.45) * windowGlow * 0.35;
  let skyWithTowers = mix(sky, towerColor, towerMask * 0.8);
  let street = mix(horizon * 0.28, vec3<f32>(0.03, 0.03, 0.035), saturate(-R.y * 4.0));
  return select(skyWithTowers, street, R.y < 0.0);
}

fn shadeCarSurface(worldPos : vec3<f32>, rawNormal : vec3<f32>, baseColor : vec3<f32>, matType : f32, ao : f32, sunVisibility : f32) -> vec3<f32> {
  let V = normalize(u.camPosAndTime.xyz - worldPos);
  var N = normalize(rawNormal);
  N = select(N, -N, dot(N, V) < 0.0);
  let sunDir = normalize(u.sunDirAndIntensity.xyz);
  let sunStrength = u.sunDirAndIntensity.w * sunVisibility;
  let sunColor = u.sunColorAndNight.rgb;
  let R = reflect(-V, N);
  let facing = saturate(dot(N, V));
  let env = carReflectionEnvironment(R);
  let ambient = ambientLight(N) * clamp(ao, 0.4, 1.2);
  let diffuse = sunColor * max(dot(N, sunDir), 0.0) * sunStrength * 0.9;
  let sunAlign = max(dot(R, sunDir), 0.0);
  let wetness = saturate(u.skyTopColor.w);

  if (matType < 11.5) {
    let fresnel = 0.04 + 0.96 * pow(1.0 - facing, 5.0);
    let flakeNoise = valueNoise(worldPos.xz * 160.0 + vec2<f32>(worldPos.y * 110.0, worldPos.y * 70.0));
    let flake = step(0.95, flakeNoise) * pow(sunAlign, 40.0) * 0.35;
    let clearcoatShine = mix(0.55, 0.9, wetness);
    var color = baseColor * (ambient + diffuse);
    color = mix(color, env, fresnel * clearcoatShine) + env * baseColor * 0.18;
    color += sunColor * (pow(sunAlign, 900.0) * 7.0 + pow(sunAlign, 90.0) * 0.45 + flake) * sunStrength;
    return color;
  }
  if (matType < 12.5) {
    let fresnel = 0.12 + 0.88 * pow(1.0 - facing, 3.0);
    var color = baseColor * ambient * 0.5;
    color = mix(color, env * 0.95, fresnel);
    color += sunColor * (pow(sunAlign, 1200.0) * 9.0 + pow(sunAlign, 140.0) * 0.5) * sunStrength;
    return color;
  }
  let chromeFresnel = 0.55 + 0.45 * pow(1.0 - facing, 2.0);
  var color = env * (baseColor * 0.8 + vec3<f32>(0.2)) * chromeFresnel + baseColor * ambient * 0.25;
  color += sunColor * (pow(sunAlign, 500.0) * 6.0 + pow(sunAlign, 40.0) * 0.3) * sunStrength;
  return color;
}

@fragment
fn fs_mesh(in : MeshOut) -> MeshFragmentOut {
  let surfaceWorldDx = dpdx(in.worldPos);
  let surfaceWorldDy = dpdy(in.worldPos);
  let pixelFootprintMeters = max(length(surfaceWorldDx), length(surfaceWorldDy));
  let streetFrame = decodeStreetFrame(in.streetFrame);
  let streetPlaneDx = dpdx(vec2<f32>(streetFrame.alongMeters, streetFrame.acrossFromCurbMeters));
  let streetPlaneDy = dpdy(vec2<f32>(streetFrame.alongMeters, streetFrame.acrossFromCurbMeters));
  let L = normalize(u.sunDirAndIntensity.xyz);
  let V = normalize(u.camPosAndTime.xyz - in.worldPos);
  let H = normalize(L + V);
  let geometricNormal = normalize(in.normal);
  var N = faceForward(geometricNormal, -V, geometricNormal);

  let matType = in.mat.x;
  let matSub = in.mat.y;
  let ao = clamp(in.mat.z, 0.25, 1.85);
  let coverage = in.detailCoverage;

  if (matType > 2.5 && matType < 3.5) {
let glowNightness = saturate(max(u.sunColorAndNight.w, saturate(u.skyTopColor.w) * 0.6));
let glow = in.color * mix(GLOW_DAY_STRENGTH, GLOW_NIGHT_STRENGTH, glowNightness);
return meshFragment(glow, coverage, in.clipPos.xy);
  }

  var windowEmission = vec3<f32>(0.0);
  let playerCarShade = playerCarShadeAt(in.worldPos, N, matType);
  let sunVisibility = sunShadowVisibility(in.worldPos, N) * playerCarShade.sun;

  if (matType > 3.5 && matType < 4.5) {
let t = u.camPosAndTime.w;
let flowSpeed = matSub;
let wetness = saturate(u.skyTopColor.w);
let wuv1 = in.worldPos.xz * 0.28 + vec2<f32>(0.0, t * (0.48 + flowSpeed * 0.85));
let wuv2 = in.worldPos.xz * 0.74 - vec2<f32>(t * 0.24, t * (0.36 + flowSpeed * 0.65));

let n1 = valueNoise(wuv1 * 2.5) * 2.0 - 1.0;
let n2 = valueNoise(wuv2 * 4.2) * 2.0 - 1.0;
let wave1 = sin(wuv1.x * 3.1 + wuv1.y * 2.6 + t * 2.4 + n1 * 1.6);
let wave2 = cos(wuv1.x * 5.8 - wuv1.y * 4.7 - t * 3.1 + n2 * 1.4);
let microRipple = sin(wuv2.x * 11.0 + wuv2.y * 9.5 + t * 4.2) * 0.5;

let splashCoord = in.worldPos.xz * 1.35 + vec2<f32>(sin(t * 2.2 + in.worldPos.z * 0.15) * 0.8, t * 3.4);
let splashNoise = fbm(splashCoord);
let splashBurst = smoothstep(0.58, 0.82, splashNoise + (wave1 * wave2) * 0.28);
let bankSplash = smoothstep(0.68, 0.40, ao - splashNoise * 0.16) * (0.65 + 0.35 * sin(in.worldPos.z * 2.4 + t * 5.2));
let rainRipples = wetness * smoothstep(0.72, 0.92, sin(length(fract(in.worldPos.xz * 1.8) - 0.5) * 28.0 - t * 14.0));

let waterN = normalize(vec3<f32>((wave1 + n1 * 0.6) * 0.13, 1.0, (wave2 + n2 * 0.6 + microRipple * 0.3) * 0.13));
let waterH = normalize(L + V);
let fresnel = pow(1.0 - max(dot(waterN, V), 0.0), 3.2);

let depthTint = mix(in.color * vec3<f32>(0.78, 1.10, 1.08), in.color * vec3<f32>(0.42, 0.65, 0.84), saturate((ao - 0.5) * 2.0));
let skyRefl = mix(u.skyHorizonColor.rgb, u.skyTopColor.rgb, saturate(waterN.y * 0.5 + 0.35));

var waterCol = mix(depthTint, skyRefl * 1.08, clamp(0.28 + fresnel * 0.64, 0.0, 0.92));
let totalSplashFoam = saturate(bankSplash * 0.65 + splashBurst * 0.85 + rainRipples * 0.45);
waterCol = mix(waterCol, vec3<f32>(0.94, 0.98, 1.0), totalSplashFoam * 0.78);

let sunSpec = pow(max(dot(waterN, waterH), 0.0), 110.0) * 2.4 * u.sunDirAndIntensity.w * sunVisibility;
let sunGlitter = pow(max(dot(waterN, waterH), 0.0), 20.0) * 0.34 * u.sunDirAndIntensity.w * sunVisibility;
waterCol += u.sunColorAndNight.rgb * (sunSpec + sunGlitter);

return meshFragment(max(waterCol, vec3<f32>(0.0)), coverage, in.clipPos.xy);
  }

  motionSmearedSurface = matType < 10.5 && isSmearedByCarMotion(in.worldPos, in.clipPos.xy);
  var surfaceCol = in.color;
  var specPower = 16.0;
  var specStrength = 0.06;
  let weatherWetness = saturate(u.skyTopColor.w);

  if (matType < 0.5) {
let worldUV = in.worldPos.xz * 0.11;
let patchMacro = surfacePattern(worldUV * 0.65);
let patchMed = surfacePattern(worldUV * 2.4 + vec2<f32>(in.worldPos.y * 0.18, -in.worldPos.y * 0.14));
let groundProjection = projectOntoSurface(in.worldPos, surfaceWorldDx, surfaceWorldDy, N, GROUND_TILE_METERS);
let groundDetail = sampleSurfaceDetail(SURFACE_LAYER_GROUND, groundProjection);
let isRockProp = step(ROCK_TERRAIN_VARIANT_FLOOR, matSub);
let isGrass = isRockProp < 0.5;
let fineGrain = select(groundDetail.height, FLAT_DETAIL_GRAIN, isGrass);
let microGrain = select(saturate(dot(groundDetail.albedoRatio, vec3<f32>(1.0 / 3.0)) * 0.5), FLAT_DETAIL_GRAIN, isGrass);

let graniteCol = vec3<f32>(0.48, 0.49, 0.51) * (0.82 + fineGrain * 0.28 + patchMed * 0.12);
let warmSoilCol = vec3<f32>(0.40, 0.32, 0.24) * (0.82 + fineGrain * 0.26 + microGrain * 0.12);
let lushGreenA = vec3<f32>(0.18, 0.44, 0.23);
let lushGreenB = vec3<f32>(0.28, 0.52, 0.26);
let greeneryCol = mix(lushGreenA, lushGreenB, patchMed) * (0.85 + microGrain * 0.30);

let slopeFlatness = saturate(N.y);
let isDryGrass = matSub > DRY_GRASS_VARIANT_FLOOR && isRockProp < 0.5;

if (isRockProp > 0.5) {
  let soilCrevice = smoothstep(0.35, 0.65, 1.0 - fineGrain);
  surfaceCol = mix(graniteCol, warmSoilCol, soilCrevice * 0.38);
} else if (isDryGrass) {
  let strawTone = mix(in.color * vec3<f32>(0.84, 0.82, 0.78), in.color * vec3<f32>(1.12, 1.08, 0.96), patchMed);
  surfaceCol = strawTone * (0.9 + microGrain * 0.16);
  surfaceCol = mix(surfaceCol, warmSoilCol, smoothstep(0.66, 0.9, 1.0 - patchMacro) * DRY_FIELD_SOIL_SHARE);
} else {
  let patchyGreen = smoothstep(0.30, 0.66, patchMacro * 0.65 + patchMed * 0.35 + (slopeFlatness - 0.65) * 0.9);
  let greenMask = max(patchyGreen, smoothstep(FLAT_LAWN_MIN_NORMAL_Y, FULL_LAWN_MIN_NORMAL_Y, slopeFlatness));
  let stoneMask = smoothstep(0.45, 0.80, (1.0 - slopeFlatness) * 1.35 + (1.0 - patchMacro) * 0.35);
  let lawn = mix(in.color, greeneryCol, 0.68);
  let earthAndGreen = mix(warmSoilCol, lawn, greenMask);
  surfaceCol = mix(earthAndGreen, graniteCol, stoneMask * 0.82);
}

let groundCoordinates = in.worldPos.xz + vec2<f32>(in.worldPos.y, -in.worldPos.y);
if (isGrass) {
  surfaceCol = grassPatchColor(surfaceCol, groundCoordinates, pixelFootprintMeters);
} else {
  surfaceCol *= mix(vec3<f32>(1.0), groundDetail.albedoRatio, ROCK_SOIL_DETAIL_SHARE);
  surfaceCol *= weatheredPatchTone(WeatheringInput(groundCoordinates, pixelFootprintMeters, GROUND_PATCH_CONTRAST));
  N = perturbSurfaceNormal(N, groundProjection, groundDetail, GROUND_RELIEF_STRENGTH);
}
specStrength = 0.05 + weatherWetness * 0.18;
if (isRockProp > 0.5) {
  let mossColonies = surfacePattern(in.worldPos.xz * 0.8 + vec2<f32>(in.worldPos.y * 0.9, -in.worldPos.y * 0.6));
  let upwardBias = saturate(N.y) * 0.3;
  let rockMossCoverage = smoothstep(0.38, 0.72, mossColonies * 0.8 + upwardBias + weatherWetness * 0.1);
  let mossProjection = projectOntoSurface(in.worldPos, surfaceWorldDx, surfaceWorldDy, N, MOSS_TILE_METERS);
  let mossedRock = growMoss(surfaceCol, N, rockMossCoverage, mossProjection);
  surfaceCol = mossedRock.color;
  N = mossedRock.normal;
}
  }
  else if (matType < 1.5) {
let isPavedWalkway = matSub > PAVED_VARIANT_FLOOR;
if (isPavedWalkway) {
  let paved = shadePavement(PavementInput(in.worldPos, N, in.color, matSub, streetFrame, surfaceWorldDx, surfaceWorldDy, streetPlaneDx, streetPlaneDy, weatherWetness));
  surfaceCol = paved.color;
  N = paved.normal;
  specPower = paved.specPower;
  specStrength = paved.specStrength;
} else {
  let mottle = mottledTone(WeatheringInput(in.worldPos.xz, pixelFootprintMeters, ASPHALT_PATCH_CONTRAST));
  let tyreWear = 1.0 - tyreTrackWear(streetFrame, pixelFootprintMeters) * ASPHALT_TYRE_TRACK_DARKENING;
  surfaceCol = in.color * mottle * tyreWear;
  var puddleMask = 0.0;
  if (weatherWetness > 0.01) {
    puddleMask = weatherWetness * smoothstep(0.42, 0.68, surfacePattern(in.worldPos.xz * 0.35));
  }
  let skyMirror = mix(u.skyHorizonColor.rgb, u.skyTopColor.rgb, 0.4);
  surfaceCol = mix(surfaceCol, surfaceCol * 0.65 + skyMirror * 0.22, puddleMask);
  specPower = mix(24.0, 96.0, weatherWetness);
  specStrength = mix(0.18, 0.85, weatherWetness) * ASPHALT_FLAT_GLOSS;
}
  }
  else if (matType < 2.5) {
specPower = 52.0;
specStrength = 0.56;
  }
  else if (matType > 4.5 && matType < 5.5 && N.y > STONE_PAVED_TOP_MIN_NORMAL_Y) {
let pavedStone = shadePavement(PavementInput(in.worldPos, N, in.color, PAVING_PATTERN_SLAB_VARIANT, streetFrame, surfaceWorldDx, surfaceWorldDy, streetPlaneDx, streetPlaneDy, weatherWetness));
surfaceCol = pavedStone.color;
N = pavedStone.normal;
specPower = pavedStone.specPower;
specStrength = pavedStone.specStrength;
  }
  else if (matType > 4.5 && matType < 5.5) {
let masonry = masonryCoordinates(MasonryInput(in.worldPos, N, streetFrame, surfaceWorldDx, surfaceWorldDy, streetPlaneDx.x, streetPlaneDy.x));
let horizCoord = masonry.x;
let vertCoord = masonry.y;
var wallCol = weatheredWallColor(in.color, masonry, pixelFootprintMeters, WALL_PATCH_CONTRAST);

if (matSub > 0.35 && abs(N.y) < 0.25 && vertCoord - u.carPosAndHeading.y > 4.2) {
  let bayX = fract(horizCoord / 3.4);
  let bayY = fract((vertCoord - 1.2) / 3.8);
  let inBay = step(0.32, bayX) * step(bayX, 0.68) * step(0.28, bayY) * step(bayY, 0.74);
  if (inBay > 0.5) {
    let mullion = step(0.48, bayX) * step(bayX, 0.52) + step(0.50, bayY) * step(bayY, 0.54);
    let winSeed = hash21(vec2<f32>(floor(horizCoord / 3.4), floor((vertCoord - 1.2) / 3.8)));
    let occupiedShare = select(0.0, 1.0, buildingHasLightsOn(streetFrame, horizCoord));
    let nightLit = step(WINDOW_LIT_SEED_FLOOR, winSeed) * occupiedShare * u.sunColorAndNight.w;
    let warmRoomCol = mix(vec3<f32>(1.0, 0.82, 0.48), vec3<f32>(0.98, 0.90, 0.72), fract(winSeed * 13.7));
    let glassShade = mix(vec3<f32>(0.14, 0.17, 0.21), u.skyHorizonColor.rgb * 0.38, 0.35);
    let frameCol = wallCol * 0.55;
    let glassShare = 1.0 - saturate(mullion);
    wallCol = mix(frameCol, glassShade, glassShare);
    windowEmission = warmRoomCol * nightLit * glassShare * WINDOW_NIGHT_GLOW;
    specPower = 64.0;
    specStrength = 0.38;
  } else {
    specPower = 18.0;
    specStrength = 0.08;
  }
} else {
  specPower = 18.0;
  specStrength = 0.08;
}

N = weatheredWallNormal(N, masonry, pixelFootprintMeters);
surfaceCol = wallCol;
  }
  else if (matType > 5.5 && matType < 6.5) {
if (matSub < 0.3) {
  let barkGrain = surfaceGrain(vec2<f32>(in.worldPos.x * 8.0 + in.worldPos.z * 8.0, in.worldPos.y * 2.2));
  surfaceCol = in.color * (0.80 + barkGrain * 0.38);
  specStrength = 0.03;
} else {
  let leafUV = in.worldPos.xz * 2.8 + vec2<f32>(in.worldPos.y * 2.4, -in.worldPos.y * 1.9);
  let leafCluster = surfaceGrain(leafUV * 0.8);
  let microLeaf = surfaceGrain(leafUV * 4.5);
  let warmSunLeaf = vec3<f32>(0.12, 0.18, 0.04) * smoothstep(0.45, 0.85, leafCluster) * max(dot(N, L), 0.0);
  surfaceCol = in.color * (0.78 + leafCluster * 0.34 + (microLeaf - 0.5) * 0.16) + warmSunLeaf;
  let leafBump = (microLeaf - 0.5) * 0.26;
  N = normalize(N + vec3<f32>(leafBump, abs(leafBump) * 0.4, -leafBump));
  specPower = 12.0;
  specStrength = 0.07;
}
  }
  else if (matType > 6.5 && matType < 7.5) {
let ashlarCoordinates = select(masonryCoordinates(MasonryInput(in.worldPos, N, streetFrame, surfaceWorldDx, surfaceWorldDy, streetPlaneDx.x, streetPlaneDy.x)), vec2<f32>(streetFrame.alongMeters, streetFrame.acrossFromCurbMeters), streetFrame.hasFrame && N.y > FLAT_FACE_MIN_NORMAL_Y);
surfaceCol = weatheredWallColor(in.color, ashlarCoordinates, pixelFootprintMeters, ASHLAR_PATCH_CONTRAST);
N = weatheredWallNormal(N, ashlarCoordinates, pixelFootprintMeters);
specPower = 48.0;
specStrength = 0.14 + weatherWetness * 0.2;
  }
  else if (matType > 7.5 && matType < 8.5) {
let plankCoordinates = masonryCoordinates(MasonryInput(in.worldPos, N, streetFrame, surfaceWorldDx, surfaceWorldDy, streetPlaneDx.x, streetPlaneDy.x));
let along = plankCoordinates.x;
let across = plankCoordinates.y;
let plankW = 0.19;
let plankL = 1.85;
let pr = floor(across / plankW);
let shiftedA = along + hash21(vec2<f32>(pr, 3.1)) * plankL;
let pc = floor(shiftedA / plankL);
let pu = fract(across / plankW);
let pv = fract(shiftedA / plankL);
let plankDetail = patternVisibility(pixelFootprintMeters, plankW);
let ph = mix(0.5, hash21(vec2<f32>(pr, pc)), plankDetail);
let grain = mix(0.5, surfaceGrain(vec2<f32>(shiftedA * 6.0, across * 48.0 + ph * 10.0)), patternVisibility(pixelFootprintMeters, plankW * 0.25));
let gap = mix(PLANK_GAP_COVERAGE, max(smoothstep(0.05, 0.0, min(pu, 1.0 - pu)), smoothstep(0.012, 0.0, min(pv, 1.0 - pv))), plankDetail);
surfaceCol = in.color * (0.78 + ph * 0.30 + (grain - 0.5) * 0.22);
surfaceCol = mix(surfaceCol, surfaceCol * 0.35, gap * 0.9);
specPower = 42.0;
specStrength = 0.22;
  }
  else if (matType > 8.5 && matType < 9.5) {
let plasterCoordinates = masonryCoordinates(MasonryInput(in.worldPos, N, streetFrame, surfaceWorldDx, surfaceWorldDy, streetPlaneDx.x, streetPlaneDy.x));
surfaceCol = weatheredWallColor(in.color, plasterCoordinates, pixelFootprintMeters, PLASTER_PATCH_CONTRAST);
specPower = 10.0;
specStrength = 0.04;
  }
  else if (matType > 9.5 && matType < 10.5) {
let marbleCoord = masonryCoordinates(MasonryInput(in.worldPos, N, streetFrame, surfaceWorldDx, surfaceWorldDy, streetPlaneDx.x, streetPlaneDy.x));
let polishedCloud = weatheredPatchTone(WeatheringInput(marbleCoord * 1.8, pixelFootprintMeters, MARBLE_PATCH_CONTRAST));
surfaceCol = in.color * polishedCloud * rainStainShade(marbleCoord);
specPower = 72.0;
specStrength = 0.22 + weatherWetness * 0.25;
  }

  let ndotl = max(dot(N, L), 0.0);
  let nightFactor = u.sunColorAndNight.w;
  let ambient = ambientLight(N) * ao * playerCarShade.ambient;
  let direct = u.sunColorAndNight.rgb * ndotl * u.sunDirAndIntensity.w * 0.92 * sunVisibility;
  let isGroundSurface = matType < 1.5;
  var spec = 0.0;
  if (!isGroundSurface) {
    spec = pow(max(dot(N, H), 0.0), specPower) * specStrength * u.sunDirAndIntensity.w * sunVisibility;
  }

  var litColor = surfaceCol * (ambient + direct) + u.sunColorAndNight.rgb * spec;
  if (matType > 10.5) {
    litColor = shadeCarSurface(in.worldPos, in.normal, in.color, matType, ao, sunVisibility);
  }

  let streetLampActive = saturate(nightFactor * 1.15 + weatherWetness * 0.35);
  if (streetLampActive > 0.05) {
let heightAboveStreet = max(in.worldPos.y - u.carPosAndHeading.y, 0.0);
let lampPool = streetLampLight(streetFrame, in.worldPos.xz) * streetLampActive;
if (matType < 1.5) {
  litColor += surfaceCol * PAVEMENT_LAMP_COLOR * lampPool * PAVEMENT_LAMP_SHARE;
}
else if (heightAboveStreet < LAMP_REACH_HEIGHT_METERS) {
  let isPavedStoneTop = matType > 4.5 && matType < 5.5 && in.normal.y > STONE_PAVED_TOP_MIN_NORMAL_Y;
  let lampColor = select(WARM_LAMP_COLOR, PAVEMENT_LAMP_COLOR, isPavedStoneTop);
  litColor += surfaceCol * lampColor * lampPool * exp(-heightAboveStreet * LAMP_HEIGHT_FALLOFF_PER_METER);
}
  }

  let headlightActive = headlightActivity(nightFactor, weatherWetness);
  if (headlightActive > 0.01 && matType < 10.5) {
    litColor += surfaceCol * HEADLIGHT_COLOR * playerHeadlightLight(in.worldPos, N) * headlightActive;
  }

  litColor += windowEmission;
  return meshFragment(max(litColor, vec3<f32>(0.0)), coverage, in.clipPos.xy);
}
`;
}
