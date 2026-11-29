import { NODE_TYPE, readRawKey, readRawValue } from "./json_index.js";

const NO_SHAPE = -1;
const NO_NODE = -1;
const MAX_FIELDS_PER_SHAPE = 400;
const MAX_SHAPE_DEPTH = 80;
const SAMPLE_CHARACTERS = 120;

export const SHAPE_KIND = Object.freeze({ OBJECT: "object", ARRAY: "array", VALUE: "value" });

const TYPE_NAMES = {
  [NODE_TYPE.NULL]: "null",
  [NODE_TYPE.BOOLEAN]: "boolean",
  [NODE_TYPE.NUMBER]: "number",
  [NODE_TYPE.STRING]: "string",
  [NODE_TYPE.ARRAY]: "array",
  [NODE_TYPE.OBJECT]: "object"
};

export function buildDocumentShape(document) {
  const shapes = collectShapes(document);
  return describeShape(document, shapes, 0);
}

function collectShapes(document) {
  const { nodes } = document;
  const shapes = [createShape()];
  const shapeOfNode = new Int32Array(nodes.count);
  for (let nodeIndex = 0; nodeIndex < nodes.count; nodeIndex++) {
    const shapeIndex = nodeIndex === 0 ? 0 : findChildShape(document, shapes, shapeOfNode, nodeIndex);
    shapeOfNode[nodeIndex] = shapeIndex;
    if (shapeIndex !== NO_SHAPE) recordNode(document, shapes[shapeIndex], nodeIndex);
  }
  return shapes;
}

function findChildShape(document, shapes, shapeOfNode, nodeIndex) {
  const { nodes } = document;
  const parentIndex = nodes.parents[nodeIndex];
  const parentShapeIndex = shapeOfNode[parentIndex];
  if (parentShapeIndex === NO_SHAPE || nodes.depths[nodeIndex] > MAX_SHAPE_DEPTH) return NO_SHAPE;
  const parentShape = shapes[parentShapeIndex];
  if (nodes.types[parentIndex] === NODE_TYPE.ARRAY) {
    if (parentShape.elementShape === NO_SHAPE) parentShape.elementShape = addShape(shapes);
    return parentShape.elementShape;
  }
  const key = readRawKey(document, nodeIndex);
  const existing = parentShape.fieldShapes.get(key);
  if (existing !== undefined) return existing;
  if (parentShape.fieldShapes.size >= MAX_FIELDS_PER_SHAPE) {
    parentShape.overflowKeys.add(key);
    return NO_SHAPE;
  }
  const created = addShape(shapes);
  parentShape.fieldShapes.set(key, created);
  return created;
}

function createShape() {
  return {
    occurrences: 0,
    typeMask: 0,
    objectCount: 0,
    arrayCount: 0,
    itemTotal: 0,
    longestArrayLength: 0,
    containerNode: NO_NODE,
    sampleNode: NO_NODE,
    fieldShapes: new Map(),
    overflowKeys: new Set(),
    elementShape: NO_SHAPE
  };
}

function addShape(shapes) {
  shapes.push(createShape());
  return shapes.length - 1;
}

function recordNode(document, shape, nodeIndex) {
  const { nodes } = document;
  const type = nodes.types[nodeIndex];
  shape.occurrences++;
  shape.typeMask |= 1 << type;
  if (type === NODE_TYPE.OBJECT) {
    shape.objectCount++;
    if (shape.containerNode === NO_NODE) shape.containerNode = nodeIndex;
    return;
  }
  if (type === NODE_TYPE.ARRAY) {
    const length = nodes.childCounts[nodeIndex];
    shape.arrayCount++;
    shape.itemTotal += length;
    if (shape.containerNode === NO_NODE || length > shape.longestArrayLength) shape.containerNode = nodeIndex;
    shape.longestArrayLength = Math.max(shape.longestArrayLength, length);
    return;
  }
  const hasOnlyNullSample = shape.sampleNode !== NO_NODE && nodes.types[shape.sampleNode] === NODE_TYPE.NULL;
  if (shape.sampleNode === NO_NODE || (hasOnlyNullSample && type !== NODE_TYPE.NULL)) shape.sampleNode = nodeIndex;
}

function describeShape(document, shapes, shapeIndex) {
  const shape = shapes[shapeIndex];
  const description = {
    kind: chooseKind(shape),
    typeNames: listTypeNames(shape.typeMask),
    occurrences: shape.occurrences,
    nodeIndex: shape.containerNode !== NO_NODE ? shape.containerNode : shape.sampleNode
  };
  if (description.kind === SHAPE_KIND.VALUE) return { ...description, sample: describeSample(document, shape.sampleNode) };
  if (description.kind === SHAPE_KIND.ARRAY) return { ...description, ...describeArray(document, shapes, shape) };
  return { ...description, ...describeObject(document, shapes, shape) };
}

function chooseKind(shape) {
  if (shape.objectCount > 0) return SHAPE_KIND.OBJECT;
  if (shape.arrayCount > 0) return SHAPE_KIND.ARRAY;
  return SHAPE_KIND.VALUE;
}

function describeObject(document, shapes, shape) {
  const fields = [];
  for (const [rawKey, fieldShapeIndex] of shape.fieldShapes) {
    const fieldShape = shapes[fieldShapeIndex];
    fields.push({
      key: rawKey,
      presentCount: fieldShape.occurrences,
      isOptional: fieldShape.occurrences < shape.objectCount,
      shape: describeShape(document, shapes, fieldShapeIndex)
    });
  }
  return { objectCount: shape.objectCount, fields, hiddenFieldCount: shape.overflowKeys.size };
}

function describeArray(document, shapes, shape) {
  const element = shape.elementShape === NO_SHAPE ? null : describeShape(document, shapes, shape.elementShape);
  return {
    arrayCount: shape.arrayCount,
    itemTotal: shape.itemTotal,
    longestArrayLength: shape.longestArrayLength,
    element
  };
}

function describeSample(document, nodeIndex) {
  if (nodeIndex === NO_NODE) return null;
  const rawValue = readRawValue(document, nodeIndex);
  const isTruncated = rawValue.length > SAMPLE_CHARACTERS;
  return {
    text: isTruncated ? rawValue.slice(0, SAMPLE_CHARACTERS) : rawValue,
    isTruncated,
    typeName: TYPE_NAMES[document.nodes.types[nodeIndex]]
  };
}

function listTypeNames(typeMask) {
  return Object.entries(TYPE_NAMES)
    .filter(([type]) => (typeMask & (1 << Number(type))) !== 0)
    .map(([, name]) => name);
}
