import { NODE_TYPE, isContainerType, nodePathSegments, readRawKey, decodeRawStringContent } from "./json_index.js";

const NO_NODE = -1;
const MIN_ITEMS_FOR_DETECTION = 2;
const MAX_ITEMS_CHECKED_FOR_DETECTION = 5000;
const MAX_IDENTITY_VALUE_CHARACTERS = 64;
const PREVIEW_FIELD_COUNT = 2;
const LABEL_VALUE_CHARACTERS = 40;
const ANY_ARRAY_POSITION = "*";
const IDENTITY_VALUE_TYPES = new Set([NODE_TYPE.STRING, NODE_TYPE.NUMBER]);

export const LABEL_SOURCE = Object.freeze({ CHOSEN: "chosen", DETECTED: "detected", PREVIEW: "preview" });
export const LABEL_ACTION = Object.freeze({ LABEL: "label", UNLABEL: "unlabel" });

export function createItemLabelState() {
  return { chosenKeysByArrayPattern: new Map(), detectedKeysByArray: new Map(), documentVersion: NO_NODE };
}

export function describeItemLabel(document, state, itemNodeIndex) {
  const { nodes } = document;
  const arrayNodeIndex = nodes.parents[itemNodeIndex];
  if (nodes.types[itemNodeIndex] !== NODE_TYPE.OBJECT || !isArrayNode(nodes, arrayNodeIndex)) return null;
  const labelKey = resolveLabelKey(document, state, arrayNodeIndex);
  const keyedField = labelKey.rawKey === null ? NO_NODE : findPrimitiveChildByRawKey(document, itemNodeIndex, labelKey.rawKey);
  if (keyedField !== NO_NODE) return { source: labelKey.source, fields: [describeLabelField(document, keyedField)] };
  const previewFields = listPrimitiveChildren(document, itemNodeIndex, PREVIEW_FIELD_COUNT);
  if (previewFields.length === 0) return null;
  return { source: LABEL_SOURCE.PREVIEW, fields: previewFields.map((fieldNode) => describeLabelField(document, fieldNode)) };
}

export function describeLabelAction(document, state, nodeIndex) {
  const arrayNodeIndex = findLabellableArray(document, nodeIndex);
  if (arrayNodeIndex === NO_NODE) return null;
  const labelKey = resolveLabelKey(document, state, arrayNodeIndex);
  return labelKey.rawKey === readRawKey(document, nodeIndex) ? LABEL_ACTION.UNLABEL : LABEL_ACTION.LABEL;
}

export function chooseLabelKey(document, state, nodeIndex, action) {
  const arrayNodeIndex = findLabellableArray(document, nodeIndex);
  if (arrayNodeIndex === NO_NODE) throw new Error("Only a key inside an array item can label the items");
  const chosenRawKey = action === LABEL_ACTION.LABEL ? readRawKey(document, nodeIndex) : null;
  state.chosenKeysByArrayPattern.set(describeArrayPattern(document, arrayNodeIndex), chosenRawKey);
}

export function describeItemTrail(document, state, nodeIndex) {
  const { nodes } = document;
  const trail = [];
  for (let current = nodeIndex; nodes.parents[current] !== NO_NODE; current = nodes.parents[current]) {
    const arrayNodeIndex = nodes.parents[current];
    if (!isArrayNode(nodes, arrayNodeIndex)) continue;
    trail.push({
      nodeIndex: current,
      positionText: `${describeArrayName(document, arrayNodeIndex)}[${nodes.positionsInParent[current]}]`,
      label: describeItemLabel(document, state, current)
    });
  }
  return trail.reverse();
}

function resolveLabelKey(document, state, arrayNodeIndex) {
  forgetDetectionsOfOlderDocuments(document, state);
  const arrayPattern = describeArrayPattern(document, arrayNodeIndex);
  if (state.chosenKeysByArrayPattern.has(arrayPattern)) {
    return { rawKey: state.chosenKeysByArrayPattern.get(arrayPattern), source: LABEL_SOURCE.CHOSEN };
  }
  if (!state.detectedKeysByArray.has(arrayNodeIndex)) {
    state.detectedKeysByArray.set(arrayNodeIndex, detectIdentityKey(document, arrayNodeIndex));
  }
  return { rawKey: state.detectedKeysByArray.get(arrayNodeIndex), source: LABEL_SOURCE.DETECTED };
}

function forgetDetectionsOfOlderDocuments(document, state) {
  if (state.documentVersion === document.version) return;
  state.documentVersion = document.version;
  state.detectedKeysByArray.clear();
}

function detectIdentityKey(document, arrayNodeIndex) {
  const { nodes } = document;
  if (nodes.childCounts[arrayNodeIndex] < MIN_ITEMS_FOR_DETECTION) return null;
  let seenValuesByCandidateKey = null;
  let checkedItemCount = 0;
  const arrayEnd = nodes.subtreeEnds[arrayNodeIndex];
  for (let item = arrayNodeIndex + 1; item < arrayEnd && checkedItemCount < MAX_ITEMS_CHECKED_FOR_DETECTION; item = nodes.subtreeEnds[item]) {
    if (nodes.types[item] !== NODE_TYPE.OBJECT) return null;
    const identityValues = readIdentityValues(document, item);
    seenValuesByCandidateKey ??= new Map([...identityValues.keys()].map((rawKey) => [rawKey, new Set()]));
    for (const [rawKey, seenValues] of seenValuesByCandidateKey) {
      const value = identityValues.get(rawKey);
      if (value === undefined || seenValues.has(value)) seenValuesByCandidateKey.delete(rawKey);
      else seenValues.add(value);
    }
    if (seenValuesByCandidateKey.size === 0) return null;
    checkedItemCount++;
  }
  if (seenValuesByCandidateKey?.size !== 1) return null;
  return seenValuesByCandidateKey.keys().next().value;
}

function readIdentityValues(document, objectNodeIndex) {
  const { nodes, text } = document;
  const valuesByRawKey = new Map();
  forEachChild(nodes, objectNodeIndex, (child) => {
    if (!IDENTITY_VALUE_TYPES.has(nodes.types[child])) return;
    if (nodes.valueEnds[child] - nodes.valueStarts[child] > MAX_IDENTITY_VALUE_CHARACTERS) return;
    valuesByRawKey.set(readRawKey(document, child), text.slice(nodes.valueStarts[child], nodes.valueEnds[child]));
  });
  return valuesByRawKey;
}

function findLabellableArray(document, nodeIndex) {
  const { nodes } = document;
  const itemNodeIndex = nodes.parents[nodeIndex];
  if (itemNodeIndex === NO_NODE || isContainerType(nodes.types[nodeIndex])) return NO_NODE;
  if (nodes.types[itemNodeIndex] !== NODE_TYPE.OBJECT) return NO_NODE;
  const arrayNodeIndex = nodes.parents[itemNodeIndex];
  return isArrayNode(nodes, arrayNodeIndex) ? arrayNodeIndex : NO_NODE;
}

function findPrimitiveChildByRawKey(document, objectNodeIndex, rawKey) {
  const { nodes } = document;
  const objectEnd = nodes.subtreeEnds[objectNodeIndex];
  for (let child = objectNodeIndex + 1; child < objectEnd; child = nodes.subtreeEnds[child]) {
    if (readRawKey(document, child) === rawKey) return isContainerType(nodes.types[child]) ? NO_NODE : child;
  }
  return NO_NODE;
}

function listPrimitiveChildren(document, objectNodeIndex, maxCount) {
  const { nodes } = document;
  const found = [];
  const objectEnd = nodes.subtreeEnds[objectNodeIndex];
  for (let child = objectNodeIndex + 1; child < objectEnd && found.length < maxCount; child = nodes.subtreeEnds[child]) {
    if (!isContainerType(nodes.types[child])) found.push(child);
  }
  return found;
}

function describeLabelField(document, fieldNodeIndex) {
  const { nodes, text } = document;
  const valueStart = nodes.valueStarts[fieldNodeIndex];
  const valueLength = nodes.valueEnds[fieldNodeIndex] - valueStart;
  return {
    keyText: decodeRawStringContent(readRawKey(document, fieldNodeIndex)),
    valueText: text.slice(valueStart, valueStart + Math.min(valueLength, LABEL_VALUE_CHARACTERS)),
    isValueTruncated: valueLength > LABEL_VALUE_CHARACTERS,
    type: nodes.types[fieldNodeIndex]
  };
}

function describeArrayPattern(document, arrayNodeIndex) {
  const { nodes } = document;
  const segments = nodePathSegments(document, arrayNodeIndex);
  let ancestor = nodes.parents[arrayNodeIndex];
  for (let segmentIndex = segments.length - 1; segmentIndex >= 0; segmentIndex--, ancestor = nodes.parents[ancestor]) {
    if (isArrayNode(nodes, ancestor)) segments[segmentIndex] = ANY_ARRAY_POSITION;
  }
  return JSON.stringify(segments);
}

function describeArrayName(document, arrayNodeIndex) {
  const rawKey = readRawKey(document, arrayNodeIndex);
  return rawKey === null ? "" : decodeRawStringContent(rawKey);
}

function forEachChild(nodes, parentNodeIndex, visit) {
  const parentEnd = nodes.subtreeEnds[parentNodeIndex];
  for (let child = parentNodeIndex + 1; child < parentEnd; child = nodes.subtreeEnds[child]) visit(child);
}

function isArrayNode(nodes, nodeIndex) {
  return nodeIndex !== NO_NODE && nodes.types[nodeIndex] === NODE_TYPE.ARRAY;
}
