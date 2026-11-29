// SPDX-License-Identifier: GPL-2.0-or-later
// Copyright (C) 2026 Abhishek Sengar

const UNIFORM_BUFFER_BYTES = 416;
const DEPTH_FORMAT = "depth24plus";
const SCENE_CLEAR_COLOR = { r: 0.05, g: 0.08, b: 0.15, a: 1.0 };
const SKY_TRIANGLE_VERTEX_COUNT = 3;
const MIN_GPU_BUFFER_BYTES = 4;
const LEAF_ATLAS_BYTES_PER_PIXEL = 4;
const EMPTY_DYNAMIC_MESH = Object.freeze({ indexCount: 0 });
const TREE_BATCH_REFRESH_FRAMES = 5;
const TREE_BATCH_REFRESH_MOVEMENT_METERS = 3;
const TREE_BATCH_REFRESH_TURN_COSINE = 0.996;
const SLOT_ORDER_REFRESH_MOVEMENT_METERS = 4;
const SLOT_CULL_MARGIN_METERS = 4;
const MESH_VERTEX_ATTRIBUTES = [
  { shaderLocation: 0, offset: 0,  format: "float32x3" },
  { shaderLocation: 1, offset: 12, format: "float32x3" },
  { shaderLocation: 2, offset: 24, format: "float32x3" },
  { shaderLocation: 3, offset: 36, format: "float32x3" },
  { shaderLocation: 4, offset: STREET_FRAME_FLOAT_OFFSET * 4, format: "float32x3" }
];

const MOVING_INSTANCE_FIRST_LOCATION = 5;
const MOVING_INSTANCE_VEC4_COUNT = MOVING_INSTANCE_FLOATS / 4;
const MOVING_INSTANCE_BUFFER_LAYOUT = Object.freeze({
  arrayStride: MOVING_INSTANCE_BYTES,
  stepMode: "instance",
  attributes: Array.from({ length: MOVING_INSTANCE_VEC4_COUNT }, (_, vec4Index) => ({
    shaderLocation: MOVING_INSTANCE_FIRST_LOCATION + vec4Index,
    offset: vec4Index * 16,
    format: "float32x4"
  }))
});

const UNIFORM_VEC4_SLOT = {
  camPosAndTime: 4,
  camForwardAndAspect: 5,
  camRightAndFov: 6,
  camUp: 7,
  sunDirAndIntensity: 8,
  skyTopColor: 9,
  skyHorizonColor: 10,
  sunColorAndNight: 11,
  carPosAndHeading: 12,
  carFwdAndSpeed: 13,
  skyMidColor: 14,
  shadowRelativeLightViewProj: 15,
  shadowParams: 19,
  weatherRoadColor: 20,
  weatherShoulderColor: 21,
  weatherStripeColor: 22,
  weatherWaterColor: 23,
  qualityParams: 24,
  shadowOrigin: 25
};

const RENDER_QUALITY = Object.freeze({
  full: {
    msaaSampleCount: 4,
    usesDepthPrepass: true,
    usesContactShading: true,
    surfaceAnisotropy: 16,
    treeLodDistanceScale: 1,
    shadowMapSize: 2048,
    shadowMaxFramesBetweenRenders: 6,
    shadowRefreshMovementMeters: 1.5,
    treeShadowMaxLod: 1,
    contactShadingDivisor: 2,
    contactShadingSamples: 8,
    bloomMipCount: 6,
    detailFadeStartMeters: 38,
    detailFadeEndMeters: 62
  },
  cool: {
    msaaSampleCount: 1,
    usesDepthPrepass: false,
    usesContactShading: false,
    surfaceAnisotropy: 4,
    treeLodDistanceScale: 0.65,
    shadowMapSize: 512,
    shadowMaxFramesBetweenRenders: 12,
    shadowRefreshMovementMeters: 3,
    treeShadowMaxLod: 0,
    contactShadingDivisor: 4,
    contactShadingSamples: 6,
    bloomMipCount: 3,
    detailFadeStartMeters: 28,
    detailFadeEndMeters: 46
  }
});

const frameProjectionMatrix = new Float32Array(16);
const frameCameraRelativeViewMatrix = new Float32Array(16);
const frameCameraRelativeViewProjectionMatrix = new Float32Array(16);

class HorizonRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.device = null;
    this.context = null;
    this.uniformData = new Float32Array(UNIFORM_BUFFER_BYTES / 4);
    this.slotIndexCounts = new Uint32Array(MAX_SEGMENTS);
    this.slotCenters = new Float32Array(MAX_SEGMENTS * 3);
    this.slotRadii = new Float32Array(MAX_SEGMENTS);
    this.visibleSlotOrder = new Uint16Array(MAX_SEGMENTS);
    this.slotViewDistances = new Float32Array(MAX_SEGMENTS);
    this.slotDrawOrder = new Uint16Array(MAX_SEGMENTS);
    this.compareSlotViewDistance = (slotA, slotB) => this.slotViewDistances[slotA] - this.slotViewDistances[slotB];
    this.treeField = new TreeInstanceField(MAX_SEGMENTS);
    this.treeMeshes = null;
    this.quality = RENDER_QUALITY.full;
    this.shadowNeedsRender = true;
    this.slotOrderCache = { version: -1, cameraPosition: null, order: null };
    this.slotsVersion = 0;
    this.treeBatchCache = { fieldVersion: -1, framesSinceBuild: Infinity, view: null, batches: [] };
    this.treeFieldVersion = 0;
    this.movingParts = null;
    this.movingDraws = [];
  }

  async init({ powerPreference = "high-performance", qualityName = "full", leafAtlasMipChainReady }) {
    this.quality = RENDER_QUALITY[qualityName] || RENDER_QUALITY.full;
    this.device = await this.requestDevice(powerPreference);
    this.configureCanvasContext();
    await this.initWebGPUResources(await leafAtlasMipChainReady);
  }

  setRenderQuality(qualityName) {
    const quality = RENDER_QUALITY[qualityName] || RENDER_QUALITY.full;
    if (quality === this.quality) return;
    const previousQuality = this.quality;
    this.quality = quality;
    if (!this.device) return;
    if (quality.shadowMapSize !== previousQuality.shadowMapSize) this.replaceSunShadowMap();
    if (quality.surfaceAnisotropy !== previousQuality.surfaceAnisotropy) this.replaceSurfaceSampler();
    if (quality.msaaSampleCount !== previousQuality.msaaSampleCount) this.createPipelines();
    this.postChain.setQuality(quality);
    this.treeBatchCache.view = null;
    forceSunShadowRefresh();
  }

  setFrameProjection(frameProjection) {
    this.frameProjection = frameProjection;
  }

  async requestDevice(powerPreference) {
    if (window.isSecureContext === false) {
      throw new Error(`WebGPU needs HTTPS or localhost. This page was loaded from ${location.origin}, which the browser treats as insecure.`);
    }
    if (!navigator.gpu) {
      throw new Error("WebGPU is not supported in this browser.");
    }
    const adapter = await navigator.gpu.requestAdapter({ powerPreference });
    if (!adapter) {
      throw new Error("Unable to acquire WebGPU adapter.");
    }
    const supportsCompactHdr = adapter.features.has(COMPACT_HDR_FEATURE);
    this.hdrFormat = supportsCompactHdr ? COMPACT_HDR_FORMAT : WIDE_HDR_FORMAT;
    return adapter.requestDevice({ requiredFeatures: supportsCompactHdr ? [COMPACT_HDR_FEATURE] : [] });
  }

  configureCanvasContext() {
    this.context = this.canvas.getContext("webgpu");
    this.format = navigator.gpu.getPreferredCanvasFormat();
    this.context.configure({
      device: this.device,
      format: this.format,
      alphaMode: "opaque"
    });
  }

  async initWebGPUResources(leafAtlasMipChain) {
    const shaderModule = this.device.createShaderModule({ code: buildWorldShaderCode() + FOLIAGE_WGSL_CODE });
    this.sunShadowMap = createSunShadowMap(this.device, this.quality.shadowMapSize);
    const bindGroupLayout = this.createUniformBindings(leafAtlasMipChain);
    this.shaderModule = shaderModule;
    this.pipelineLayout = this.device.createPipelineLayout({ bindGroupLayouts: [bindGroupLayout] });
    this.createPipelines();
    this.shadowPipelines = createSunShadowPipelines({ device: this.device, shaderModule, bindGroupLayout: this.shadowBindGroupLayout });
    this.postChain = new PostProcessChain(this.device, { outputFormat: this.format, hdrFormat: this.hdrFormat, quality: this.quality });
    this.createGeometryBuffers();
    this.resizeRenderTargets();
  }

  createUniformBindings(leafAtlasMipChain) {
    const device = this.device;
    this.uniformBuffer = device.createBuffer({
      size: UNIFORM_BUFFER_BYTES,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST
    });

    this.sceneBindGroupLayout = device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: "uniform" } },
        { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: "float" } },
        { binding: 2, visibility: GPUShaderStage.FRAGMENT, sampler: { type: "filtering" } },
        { binding: 3, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: "float", viewDimension: "2d-array" } },
        { binding: 4, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: "float", viewDimension: "2d-array" } },
        { binding: 5, visibility: GPUShaderStage.FRAGMENT, sampler: { type: "filtering" } },
        { binding: 6, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: "depth" } },
        { binding: 7, visibility: GPUShaderStage.FRAGMENT, sampler: { type: "comparison" } }
      ]
    });
    const surfaceTextures = createSurfaceDetailTextures(device);
    this.sceneTextures = {
      leafAtlasView: this.createLeafAtlasTexture(leafAtlasMipChain).createView(),
      leafSampler: device.createSampler({ magFilter: "linear", minFilter: "linear", mipmapFilter: "linear", maxAnisotropy: 4 }),
      surfaceAlbedoView: surfaceTextures.albedoView,
      surfaceReliefView: surfaceTextures.reliefView,
      surfaceSampler: this.createSurfaceSampler()
    };
    this.bindGroup = this.createSceneBindGroup();
    this.createShadowBindings(this.sceneTextures);
    return this.sceneBindGroupLayout;
  }

  createSceneBindGroup() {
    const textures = this.sceneTextures;
    return this.device.createBindGroup({
      layout: this.sceneBindGroupLayout,
      entries: [
        { binding: 0, resource: { buffer: this.uniformBuffer } },
        { binding: 1, resource: textures.leafAtlasView },
        { binding: 2, resource: textures.leafSampler },
        { binding: 3, resource: textures.surfaceAlbedoView },
        { binding: 4, resource: textures.surfaceReliefView },
        { binding: 5, resource: textures.surfaceSampler },
        { binding: 6, resource: this.sunShadowMap.view },
        { binding: 7, resource: this.sunShadowMap.sampler }
      ]
    });
  }

  createSurfaceSampler() {
    return this.device.createSampler({
      addressModeU: "repeat",
      addressModeV: "repeat",
      magFilter: "linear",
      minFilter: "linear",
      mipmapFilter: "linear",
      maxAnisotropy: this.quality.surfaceAnisotropy
    });
  }

  replaceSurfaceSampler() {
    this.sceneTextures.surfaceSampler = this.createSurfaceSampler();
    this.bindGroup = this.createSceneBindGroup();
  }

  replaceSunShadowMap() {
    const previousTexture = this.sunShadowMap.texture;
    this.sunShadowMap = createSunShadowMap(this.device, this.quality.shadowMapSize);
    this.bindGroup = this.createSceneBindGroup();
    previousTexture.destroy();
  }

  createShadowBindings({ leafAtlasView, leafSampler }) {
    const device = this.device;
    this.shadowBindGroupLayout = device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: "uniform" } },
        { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: "float" } },
        { binding: 2, visibility: GPUShaderStage.FRAGMENT, sampler: { type: "filtering" } }
      ]
    });
    this.shadowBindGroup = device.createBindGroup({
      layout: this.shadowBindGroupLayout,
      entries: [
        { binding: 0, resource: { buffer: this.uniformBuffer } },
        { binding: 1, resource: leafAtlasView },
        { binding: 2, resource: leafSampler }
      ]
    });
  }

  createPipelines() {
    const { shaderModule, pipelineLayout } = this;
    const sampleCount = this.quality.msaaSampleCount;
    const pipelineBase = { device: this.device, layout: pipelineLayout, shaderModule, colorFormat: this.hdrFormat, sampleCount };
    const meshVertexBuffers = [{ arrayStride: BYTES_PER_VERT, attributes: MESH_VERTEX_ATTRIBUTES }];
    const treeVertexBuffers = [TREE_VERTEX_BUFFER_LAYOUT, TREE_INSTANCE_BUFFER_LAYOUT];
    const movingVertexBuffers = [meshVertexBuffers[0], MOVING_INSTANCE_BUFFER_LAYOUT];

    this.skyPipeline = createSceneRenderPipeline({
      ...pipelineBase,
      vertexEntryPoint: "vs_sky",
      fragmentEntryPoint: "fs_sky",
      primitive: { topology: "triangle-list" },
      depthWriteEnabled: false,
      depthCompare: "less-equal"
    });

    this.meshPipeline = createSceneRenderPipeline({
      ...pipelineBase,
      vertexEntryPoint: "vs_mesh",
      vertexBuffers: meshVertexBuffers,
      fragmentEntryPoint: "fs_mesh",
      primitive: SOLID_SURFACE_PRIMITIVE,
      depthWriteEnabled: true,
      depthCompare: "less-equal"
    });

    this.movingMeshPipeline = createSceneRenderPipeline({
      ...pipelineBase,
      vertexEntryPoint: "vs_moving_mesh",
      vertexBuffers: movingVertexBuffers,
      fragmentEntryPoint: "fs_mesh",
      primitive: SOLID_SURFACE_PRIMITIVE,
      depthWriteEnabled: true,
      depthCompare: "less-equal"
    });

    this.treePipeline = createSceneRenderPipeline({
      ...pipelineBase,
      vertexEntryPoint: "vs_tree",
      vertexBuffers: treeVertexBuffers,
      fragmentEntryPoint: "fs_tree",
      primitive: DOUBLE_SIDED_PRIMITIVE,
      depthWriteEnabled: true,
      depthCompare: "less-equal"
    });

    const prepassBase = { device: this.device, layout: pipelineLayout, shaderModule, sampleCount };
    this.depthPrepassPipelines = {
      mesh: createDepthPrepassPipeline({ ...prepassBase, vertexEntryPoint: "vs_mesh_depth", vertexBuffers: meshVertexBuffers, primitive: SOLID_SURFACE_PRIMITIVE }),
      movingMesh: createDepthPrepassPipeline({ ...prepassBase, vertexEntryPoint: "vs_moving_mesh_depth", vertexBuffers: movingVertexBuffers, primitive: SOLID_SURFACE_PRIMITIVE }),
      tree: createDepthPrepassPipeline({ ...prepassBase, vertexEntryPoint: "vs_tree", fragmentEntryPoint: "fs_tree_depth", vertexBuffers: treeVertexBuffers, primitive: DOUBLE_SIDED_PRIMITIVE })
    };
  }

  createGeometryBuffers() {
    this.vertexBuffer = this.device.createBuffer({
      size: TOTAL_BUFFER_VERTS * BYTES_PER_VERT,
      usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST
    });

    this.indexBuffer = this.device.createBuffer({
      size: evenIndexCount(TOTAL_BUFFER_INDICES) * BYTES_PER_INDEX,
      usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST
    });

    this.treeInstanceBuffer = this.device.createBuffer({
      size: MAX_TREE_INSTANCES * TREE_INSTANCE_BYTES,
      usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST
    });
  }

  setMovingPartLibrary({ vertexData, indexData, parts, instanceCapacity }) {
    if (!this.device) return;
    this.movingInstanceBuffer = this.device.createBuffer({ size: instanceCapacity * MOVING_INSTANCE_BYTES, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST });
    this.movingPartVertexBuffer = this.device.createBuffer({ size: Math.max(MIN_GPU_BUFFER_BYTES, vertexData.byteLength), usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST });
    this.movingPartIndexBuffer = this.device.createBuffer({ size: Math.max(MIN_GPU_BUFFER_BYTES, indexData.byteLength), usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST });
    this.device.queue.writeBuffer(this.movingPartVertexBuffer, 0, vertexData);
    this.device.queue.writeBuffer(this.movingPartIndexBuffer, 0, indexData);
    this.movingParts = parts;
  }

  uploadMovingInstances(batch) {
    this.movingDraws = [];
    if (!this.device || !this.movingParts) return;
    for (let part = 0; part < batch.counts.length; part++) {
      const instanceCount = batch.counts[part];
      if (instanceCount === 0) continue;
      const firstInstance = batch.regionStarts[part];
      const firstFloat = firstInstance * MOVING_INSTANCE_FLOATS;
      this.device.queue.writeBuffer(this.movingInstanceBuffer, firstInstance * MOVING_INSTANCE_BYTES, batch.data.buffer, batch.data.byteOffset + firstFloat * 4, instanceCount * MOVING_INSTANCE_BYTES);
      this.movingDraws.push({ mesh: this.movingParts[part], firstInstance, instanceCount });
    }
  }

  createLeafAtlasTexture(mipChain) {
    const texture = this.device.createTexture({
      size: [LEAF_ATLAS_SIZE, LEAF_ATLAS_SIZE, 1],
      mipLevelCount: mipChain.length,
      format: "rgba8unorm",
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST
    });
    mipChain.forEach((level, mipLevel) => {
      this.device.queue.writeTexture(
        { texture, mipLevel },
        level.data,
        { bytesPerRow: level.size * LEAF_ATLAS_BYTES_PER_PIXEL, rowsPerImage: level.size },
        { width: level.size, height: level.size, depthOrArrayLayers: 1 }
      );
    });
    return texture;
  }

  resizeRenderTargets() {
    if (!this.postChain) return;
    this.postChain.resize(Math.max(1, this.canvas.width), Math.max(1, this.canvas.height));
  }

  setTreeMeshLibrary(speciesMeshes) {
    const library = packTreeMeshLibrary(speciesMeshes);
    this.treeMeshes = library.placements;
    this.treeVertexBuffer = this.device.createBuffer({ size: Math.max(MIN_GPU_BUFFER_BYTES, library.vertexBytes.byteLength), usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST });
    this.treeIndexBuffer = this.device.createBuffer({ size: Math.max(MIN_GPU_BUFFER_BYTES, library.indices.byteLength), usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST });
    this.device.queue.writeBuffer(this.treeVertexBuffer, 0, library.vertexBytes);
    this.device.queue.writeBuffer(this.treeIndexBuffer, 0, library.indices);
    this.treeField.setSpeciesCount(speciesMeshes.length);
  }

  setSlotTrees(slotIndex, trees) {
    this.treeField.setSlotTrees(slotIndex, trees);
    this.treeFieldVersion++;
  }

  uploadSegmentSlot(slotIndex, { vertexData, vertexCount, indexData, indexCount }) {
    const region = { firstVertex: slotIndex * VERTS_PER_SEGMENT, firstIndex: slotIndex * INDICES_PER_SEGMENT, vertexCapacity: VERTS_PER_SEGMENT, indexCapacity: INDICES_PER_SEGMENT };
    this.slotIndexCounts[slotIndex] = this.uploadIndexedMesh(region, { vertexData, vertexCount, indexData, indexCount });
    this.slotsVersion++;
    if (this.slotIndexCounts[slotIndex] > 0) this.recordSlotCenter(slotIndex, vertexData, Math.min(vertexCount, region.vertexCapacity));
  }

  uploadIndexedMesh({ firstVertex, firstIndex, vertexCapacity, indexCapacity }, { vertexData, vertexCount, indexData, indexCount }) {
    const safeIndexCount = Math.min(Math.max(0, Math.floor(indexCount)), indexCapacity);
    if (!this.device || safeIndexCount === 0) return 0;
    const safeVertexCount = Math.min(vertexCount, vertexCapacity);
    this.device.queue.writeBuffer(this.vertexBuffer, firstVertex * BYTES_PER_VERT, vertexData.buffer, vertexData.byteOffset, safeVertexCount * BYTES_PER_VERT);
    const uploadedIndexCount = Math.min(evenIndexCount(safeIndexCount), indexCapacity);
    this.device.queue.writeBuffer(this.indexBuffer, firstIndex * BYTES_PER_INDEX, indexData.buffer, indexData.byteOffset, uploadedIndexCount * BYTES_PER_INDEX);
    return safeIndexCount;
  }

  recordSlotCenter(slotIndex, floatData, vertexCount) {
    const lowest = [Infinity, Infinity, Infinity];
    const highest = [-Infinity, -Infinity, -Infinity];
    for (let vertex = 0; vertex < vertexCount; vertex++) {
      const firstFloat = vertex * FLOATS_PER_VERT;
      for (let axis = 0; axis < 3; axis++) {
        const coordinate = floatData[firstFloat + axis];
        if (coordinate < lowest[axis]) lowest[axis] = coordinate;
        if (coordinate > highest[axis]) highest[axis] = coordinate;
      }
    }
    for (let axis = 0; axis < 3; axis++) this.slotCenters[slotIndex * 3 + axis] = (lowest[axis] + highest[axis]) * 0.5;
    this.slotRadii[slotIndex] = Math.hypot(highest[0] - lowest[0], highest[1] - lowest[1], highest[2] - lowest[2]) * 0.5;
  }

  clearSegmentSlot(slotIndex) {
    this.slotIndexCounts[slotIndex] = 0;
    this.slotsVersion++;
    this.treeField.clearSlot(slotIndex);
    this.treeFieldVersion++;
  }

  uploadDynamicMesh(mesh) {
    const region = { firstVertex: DYNAMIC_VERT_OFFSET, firstIndex: DYNAMIC_INDEX_OFFSET, vertexCapacity: DYNAMIC_MESH_MAX_VERTS, indexCapacity: DYNAMIC_MESH_MAX_VERTS };
    return { indexCount: this.uploadIndexedMesh(region, mesh) };
  }

  renderFrame({ dynamicMesh = EMPTY_DYNAMIC_MESH }) {
    if (!this.device || !this.frameProjection) return;
    this.device.queue.writeBuffer(this.uniformBuffer, 0, this.uniformData.buffer, 0, UNIFORM_BUFFER_BYTES);
    const view = readTreeCullingView(this.uniformData, this.quality);
    const treeBatches = this.prepareTreeBatches(view);
    const slotOrder = this.sortSlotsNearestFirst();
    const visibleSlotOrder = this.selectSlotsInView(slotOrder, view);
    const encoder = this.device.createCommandEncoder();
    if (this.shadowNeedsRender) this.encodeShadowPass(encoder, { dynamicMesh, slotOrder, treeBatches });
    if (this.quality.usesDepthPrepass) this.encodeDepthPrepass(encoder, { dynamicMesh, slotOrder: visibleSlotOrder, treeBatches });
    const pass = encoder.beginRenderPass({
      colorAttachments: [this.postChain.sceneColorAttachment()],
      depthStencilAttachment: this.postChain.sceneDepthAttachment()
    });
    this.drawMovingObjects(pass, this.movingMeshPipeline, this.bindGroup);
    this.drawWorldMeshes(pass, { dynamicMesh, slotOrder: visibleSlotOrder, pipeline: this.meshPipeline, bindGroup: this.bindGroup });
    this.drawTreeBatches(pass, treeBatches, this.treePipeline, this.bindGroup);
    this.drawSky(pass);
    pass.end();
    this.postChain.writeUniforms(this.frameProjection);
    this.postChain.encode(encoder, this.context.getCurrentTexture().createView());
    this.device.queue.submit([encoder.finish()]);
  }

  encodeShadowPass(encoder, { dynamicMesh, slotOrder, treeBatches }) {
    const pass = encoder.beginRenderPass({
      colorAttachments: [],
      depthStencilAttachment: { view: this.sunShadowMap.view, depthClearValue: 1.0, depthLoadOp: "clear", depthStoreOp: "store" }
    });
    this.drawWorldMeshes(pass, { dynamicMesh, slotOrder, pipeline: this.shadowPipelines.mesh, bindGroup: this.shadowBindGroup });
    const nearbyTreeBatches = treeBatches.filter(batch => batch.lod <= this.quality.treeShadowMaxLod);
    this.drawTreeBatches(pass, nearbyTreeBatches, this.shadowPipelines.tree, this.shadowBindGroup);
    pass.end();
  }

  encodeDepthPrepass(encoder, { dynamicMesh, slotOrder, treeBatches }) {
    const pass = encoder.beginRenderPass({
      colorAttachments: [],
      depthStencilAttachment: this.postChain.depthPrepassAttachment()
    });
    this.drawMovingObjects(pass, this.depthPrepassPipelines.movingMesh, this.bindGroup);
    this.drawWorldMeshes(pass, { dynamicMesh, slotOrder, pipeline: this.depthPrepassPipelines.mesh, bindGroup: this.bindGroup });
    this.drawTreeBatches(pass, treeBatches, this.depthPrepassPipelines.tree, this.bindGroup);
    pass.end();
  }

  drawSky(pass) {
    pass.setPipeline(this.skyPipeline);
    pass.setBindGroup(0, this.bindGroup);
    pass.draw(SKY_TRIANGLE_VERTEX_COUNT, 1, 0, 0);
  }

  drawMovingObjects(pass, pipeline, bindGroup) {
    if (this.movingDraws.length === 0) return;
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, bindGroup);
    pass.setVertexBuffer(0, this.movingPartVertexBuffer);
    pass.setVertexBuffer(1, this.movingInstanceBuffer);
    pass.setIndexBuffer(this.movingPartIndexBuffer, INDEX_FORMAT);
    for (const { mesh, firstInstance, instanceCount } of this.movingDraws) {
      pass.drawIndexed(mesh.indexCount, instanceCount, mesh.firstIndex, mesh.baseVertex, firstInstance);
    }
  }

  drawWorldMeshes(pass, { dynamicMesh, slotOrder, pipeline, bindGroup }) {
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, bindGroup);
    pass.setVertexBuffer(0, this.vertexBuffer);
    pass.setIndexBuffer(this.indexBuffer, INDEX_FORMAT);
    for (const slotIndex of slotOrder) {
      pass.drawIndexed(this.slotIndexCounts[slotIndex], 1, slotIndex * INDICES_PER_SEGMENT, slotIndex * VERTS_PER_SEGMENT, 0);
    }
    if (dynamicMesh.indexCount > 0) pass.drawIndexed(dynamicMesh.indexCount, 1, DYNAMIC_INDEX_OFFSET, DYNAMIC_VERT_OFFSET, 0);
  }

  sortSlotsNearestFirst() {
    const cameraFirstFloat = UNIFORM_VEC4_SLOT.camPosAndTime * 4;
    const camera = [this.uniformData[cameraFirstFloat], this.uniformData[cameraFirstFloat + 1], this.uniformData[cameraFirstFloat + 2]];
    const cache = this.slotOrderCache;
    const cameraMovement = cache.cameraPosition ? Math.hypot(camera[0] - cache.cameraPosition[0], camera[1] - cache.cameraPosition[1], camera[2] - cache.cameraPosition[2]) : Infinity;
    if (cache.version === this.slotsVersion && cameraMovement < SLOT_ORDER_REFRESH_MOVEMENT_METERS) return cache.order;
    let filledSlotCount = 0;
    for (let slotIndex = 0; slotIndex < MAX_SEGMENTS; slotIndex++) {
      if (this.slotIndexCounts[slotIndex] === 0) continue;
      const centerX = this.slotCenters[slotIndex * 3] - camera[0];
      const centerY = this.slotCenters[slotIndex * 3 + 1] - camera[1];
      const centerZ = this.slotCenters[slotIndex * 3 + 2] - camera[2];
      this.slotViewDistances[slotIndex] = centerX * centerX + centerY * centerY + centerZ * centerZ;
      this.slotDrawOrder[filledSlotCount++] = slotIndex;
    }
    cache.order = Uint16Array.from(this.slotDrawOrder.subarray(0, filledSlotCount).sort(this.compareSlotViewDistance));
    cache.version = this.slotsVersion;
    cache.cameraPosition = camera;
    return cache.order;
  }

  selectSlotsInView(slotOrder, view) {
    let visibleCount = 0;
    for (const slotIndex of slotOrder) {
      const firstAxis = slotIndex * 3;
      const center = { x: this.slotCenters[firstAxis], y: this.slotCenters[firstAxis + 1], z: this.slotCenters[firstAxis + 2] };
      if (isSphereInViewCone(view, center, this.slotRadii[slotIndex] + SLOT_CULL_MARGIN_METERS)) this.visibleSlotOrder[visibleCount++] = slotIndex;
    }
    return this.visibleSlotOrder.subarray(0, visibleCount);
  }

  prepareTreeBatches(view) {
    if (!this.treeMeshes) return [];
    const cache = this.treeBatchCache;
    cache.framesSinceBuild++;
    if (!this.isTreeBatchCacheStale(view)) return cache.batches;
    const { batches, instanceCount } = this.treeField.buildBatches(view);
    if (instanceCount > 0) this.device.queue.writeBuffer(this.treeInstanceBuffer, 0, this.treeField.staging.buffer, 0, instanceCount * TREE_INSTANCE_BYTES);
    cache.batches = instanceCount > 0 ? batches : [];
    cache.view = view;
    cache.fieldVersion = this.treeFieldVersion;
    cache.framesSinceBuild = 0;
    return cache.batches;
  }

  isTreeBatchCacheStale(view) {
    const cache = this.treeBatchCache;
    if (!cache.view || cache.fieldVersion !== this.treeFieldVersion) return true;
    if (cache.framesSinceBuild >= TREE_BATCH_REFRESH_FRAMES) return true;
    const movement = Math.hypot(view.x - cache.view.x, view.y - cache.view.y, view.z - cache.view.z);
    const turnCosine = view.forwardX * cache.view.forwardX + view.forwardY * cache.view.forwardY + view.forwardZ * cache.view.forwardZ;
    return movement > TREE_BATCH_REFRESH_MOVEMENT_METERS || turnCosine < TREE_BATCH_REFRESH_TURN_COSINE;
  }

  drawTreeBatches(pass, batches, pipeline, bindGroup) {
    if (batches.length === 0) return;
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, bindGroup);
    pass.setVertexBuffer(0, this.treeVertexBuffer);
    pass.setVertexBuffer(1, this.treeInstanceBuffer);
    pass.setIndexBuffer(this.treeIndexBuffer, "uint16");
    for (const batch of batches) {
      const mesh = this.treeMeshes[batch.speciesIndex][batch.lod];
      pass.drawIndexed(mesh.indexCount, batch.instanceCount, mesh.firstIndex, mesh.baseVertex, batch.firstInstance);
    }
  }
}

function setUniformVec4(uniforms, slot, x, y, z, w) {
  const firstIndex = slot * 4;
  uniforms[firstIndex] = x;
  uniforms[firstIndex + 1] = y;
  uniforms[firstIndex + 2] = z;
  uniforms[firstIndex + 3] = w;
}

function writeFrameUniforms(renderer, { camera, biome, fieldOfView, nearPlane, farPlane }) {
  const aspect = renderer.canvas.width / Math.max(1, renderer.canvas.height);
  mat4Perspective(frameProjectionMatrix, fieldOfView, aspect, nearPlane, farPlane);
  mat4LookAt(
    frameCameraRelativeViewMatrix,
    [0, 0, 0],
    [camera.lookX - camera.x, camera.lookY - camera.y, camera.lookZ - camera.z],
    [0, 1, 0]
  );
  mat4Multiply(frameCameraRelativeViewProjectionMatrix, frameProjectionMatrix, frameCameraRelativeViewMatrix);

  const uniforms = renderer.uniformData;
  uniforms.set(frameCameraRelativeViewProjectionMatrix, 0);

  const basis = computeCameraBasis(camera);
  const slot = UNIFORM_VEC4_SLOT;
  setUniformVec4(uniforms, slot.camPosAndTime, camera.x, camera.y, camera.z, environment.time);
  setUniformVec4(uniforms, slot.camForwardAndAspect, basis.forwardX, basis.forwardY, basis.forwardZ, aspect);
  setUniformVec4(uniforms, slot.camRightAndFov, basis.rightX, basis.rightY, basis.rightZ, Math.tan(fieldOfView * 0.5));
  setUniformVec4(uniforms, slot.camUp, basis.upX, basis.upY, basis.upZ, 0);
  setUniformVec4(uniforms, slot.sunDirAndIntensity, biome.sunDir[0], biome.sunDir[1], biome.sunDir[2], biome.sunIntensity);
  setUniformVec4(uniforms, slot.skyTopColor, biome.skyTop[0], biome.skyTop[1], biome.skyTop[2], biome.weatherWetness || 0.0);
  setUniformVec4(uniforms, slot.skyHorizonColor, biome.skyHorizon[0], biome.skyHorizon[1], biome.skyHorizon[2], 0);
  setUniformVec4(uniforms, slot.sunColorAndNight, biome.sunColor[0], biome.sunColor[1], biome.sunColor[2], biome.nightFactor);
  setUniformVec4(uniforms, slot.skyMidColor, biome.skyMid[0], biome.skyMid[1], biome.skyMid[2], 0.0);
  setUniformVec4(uniforms, slot.weatherRoadColor, biome.roadColor[0], biome.roadColor[1], biome.roadColor[2], 1);
  setUniformVec4(uniforms, slot.weatherShoulderColor, biome.shoulderColor[0], biome.shoulderColor[1], biome.shoulderColor[2], 1);
  setUniformVec4(uniforms, slot.weatherStripeColor, biome.stripeColor[0], biome.stripeColor[1], biome.stripeColor[2], 1);
  setUniformVec4(uniforms, slot.weatherWaterColor, biome.waterColor[0], biome.waterColor[1], biome.waterColor[2], 1);
  setUniformVec4(uniforms, slot.qualityParams, renderer.quality.detailFadeStartMeters, renderer.quality.detailFadeEndMeters, renderer.quality.msaaSampleCount, 0);
  renderer.shadowNeedsRender = updateSunShadow(uniforms, { camera, sunDirection: biome.sunDir, quality: renderer.quality });
  renderer.setFrameProjection({ nearPlane, farPlane, tanHalfFieldOfView: Math.tan(fieldOfView * 0.5), aspect });
}

function createDepthPrepassPipeline({ device, layout, shaderModule, sampleCount, vertexEntryPoint, fragmentEntryPoint, vertexBuffers, primitive }) {
  const descriptor = {
    layout,
    vertex: { module: shaderModule, entryPoint: vertexEntryPoint, buffers: vertexBuffers },
    primitive,
    multisample: { count: sampleCount },
    depthStencil: { format: DEPTH_FORMAT, depthWriteEnabled: true, depthCompare: "less" }
  };
  if (fragmentEntryPoint) descriptor.fragment = { module: shaderModule, entryPoint: fragmentEntryPoint, targets: [] };
  return device.createRenderPipeline(descriptor);
}

function createSceneRenderPipeline({ device, layout, shaderModule, colorFormat, sampleCount, vertexEntryPoint, vertexBuffers, fragmentEntryPoint, primitive, depthWriteEnabled, depthCompare }) {
  const vertex = { module: shaderModule, entryPoint: vertexEntryPoint };
  if (vertexBuffers) vertex.buffers = vertexBuffers;
  return device.createRenderPipeline({
    layout,
    vertex,
    fragment: {
      module: shaderModule,
      entryPoint: fragmentEntryPoint,
      targets: [{ format: colorFormat }]
    },
    primitive,
    multisample: { count: sampleCount },
    depthStencil: {
      format: DEPTH_FORMAT,
      depthWriteEnabled,
      depthCompare
    }
  });
}

function packTreeMeshLibrary(speciesMeshes) {
  const meshes = speciesMeshes.flat();
  const totalVertexBytes = meshes.reduce((sum, mesh) => sum + mesh.vertexData.byteLength, 0);
  const totalIndices = meshes.reduce((sum, mesh) => sum + mesh.indices.length, 0);
  const vertexBytes = new Uint8Array(totalVertexBytes);
  const indices = new Uint16Array(totalIndices + (totalIndices % 2));
  let vertexByteCursor = 0;
  let indexCursor = 0;
  const placements = speciesMeshes.map(lodMeshes => lodMeshes.map(mesh => {
    const placement = { baseVertex: vertexByteCursor / TREE_VERTEX_BYTES, firstIndex: indexCursor, indexCount: mesh.indices.length };
    vertexBytes.set(new Uint8Array(mesh.vertexData), vertexByteCursor);
    indices.set(mesh.indices, indexCursor);
    vertexByteCursor += mesh.vertexData.byteLength;
    indexCursor += mesh.indices.length;
    return placement;
  }));
  return { placements, vertexBytes, indices };
}

function readTreeCullingView(uniforms, quality) {
  const position = UNIFORM_VEC4_SLOT.camPosAndTime * 4;
  const forward = UNIFORM_VEC4_SLOT.camForwardAndAspect * 4;
  const tanHalfFov = uniforms[UNIFORM_VEC4_SLOT.camRightAndFov * 4 + 3];
  const aspect = uniforms[forward + 3];
  const carSpeed = Math.abs(uniforms[UNIFORM_VEC4_SLOT.carFwdAndSpeed * 4 + 3]);
  return {
    x: uniforms[position], y: uniforms[position + 1], z: uniforms[position + 2],
    forwardX: uniforms[forward], forwardY: uniforms[forward + 1], forwardZ: uniforms[forward + 2],
    tanHalfDiagonal: tanHalfFov * Math.hypot(1, aspect),
    carSpeed,
    lodDistanceScale: quality.treeLodDistanceScale
  };
}

function isSphereInViewCone(view, center, radius) {
  const toCenterX = center.x - view.x;
  const toCenterY = center.y - view.y;
  const toCenterZ = center.z - view.z;
  const forwardDistance = toCenterX * view.forwardX + toCenterY * view.forwardY + toCenterZ * view.forwardZ;
  if (forwardDistance < -radius) return false;
  const distanceSquared = toCenterX * toCenterX + toCenterY * toCenterY + toCenterZ * toCenterZ;
  const lateralDistance = Math.sqrt(Math.max(0, distanceSquared - forwardDistance * forwardDistance));
  const radiusAcrossConeEdge = radius * Math.hypot(1, view.tanHalfDiagonal);
  return lateralDistance <= Math.max(forwardDistance, 0) * view.tanHalfDiagonal + radiusAcrossConeEdge;
}

function computeCameraBasis(camera) {
  let forwardX = camera.lookX - camera.x;
  let forwardY = camera.lookY - camera.y;
  let forwardZ = camera.lookZ - camera.z;
  const forwardLength = Math.hypot(forwardX, forwardY, forwardZ) || 1;
  forwardX /= forwardLength; forwardY /= forwardLength; forwardZ /= forwardLength;

  let rightX = -forwardZ, rightY = 0, rightZ = forwardX;
  const rightLength = Math.hypot(rightX, rightY, rightZ) || 1;
  rightX /= rightLength; rightY /= rightLength; rightZ /= rightLength;

  return {
    forwardX, forwardY, forwardZ,
    rightX, rightY, rightZ,
    upX: rightY * forwardZ - rightZ * forwardY,
    upY: rightZ * forwardX - rightX * forwardZ,
    upZ: rightX * forwardY - rightY * forwardX
  };
}
