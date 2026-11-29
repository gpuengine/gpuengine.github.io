import { LitElement, html, css, nothing } from "lit";
import { decodeRawStringContent } from "./json_index.js";
import { SHAPE_KIND } from "./json_shape.js";
import { boxSizingStyles, jsonTokenStyles } from "./shared_styles.js";

const ROOT_CARD_ID = "$";
const CONTENT_INSET_PX = 16;
const PAN_SLACK_FRACTION = 0.5;
const DRAG_THRESHOLD_PX = 4;
const FLASH_MILLISECONDS = 1400;
const DEPTH_COLOR_COUNT = 5;
const INITIAL_VISIBLE_CARD_BUDGET = 60;
const MIN_INITIAL_LEVEL_COUNT = 2;
const MIN_LEVEL_COUNT = 1;
const ALL_LEVELS = Number.POSITIVE_INFINITY;
const ZOOM = Object.freeze({ FLOOR: 0.02, MAX: 2.5, NATURAL: 1, STEP_FACTOR: 1.25, WHEEL_SENSITIVITY: 0.002 });
const FOCUS = Object.freeze({ READABLE_ZOOM: 1, MARGIN_PX: 40, ANIMATION_MILLISECONDS: 420 });
const MAP_SPACING = Object.freeze({ LEVEL_GAP_PX: 84, SIBLING_GAP_PX: 14, COLUMN_GAP_PX: 36, LINK_BEND_FRACTION: 0.6 });
const ASPECT_SEARCH = Object.freeze({ MIN_FACTOR: 0.08, MAX_FACTOR: 12, COARSE_STEPS: 16, REFINE_STEPS: 8 });
const ARRANGEMENT_SEARCH = Object.freeze({ PATIENCE: 3, HEIGHT_LIMIT_ITERATIONS: 24 });
const FAR_LABEL = Object.freeze({ READABLE_ZOOM: 0.55, PADDING_PX: 12 });
const ZOOM_IN_KEYS = new Set(["+", "="]);
const ZOOM_OUT_KEYS = new Set(["-", "_"]);
const ZOOM_FIT_KEY = "0";
const ACTIVATION_KEYS = new Set(["Enter", " "]);
const LAYOUT_AFFECTING_PROPERTIES = ["shape", "viewportSize", "foldedCardIds", "areValuesShown"];
const NUMBER_FORMAT = new Intl.NumberFormat();
const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

export class JsonCanvasView extends LitElement {
  static properties = {
    shape: { attribute: false },
    selectedNodeIndex: { type: Number },
    placeholderText: { type: String },
    viewportSize: { state: true },
    zoomLevel: { state: true },
    minZoomLevel: { state: true },
    foldedCardIds: { state: true },
    shownLevelCount: { state: true },
    areValuesShown: { state: true }
  };

  static styles = [boxSizingStyles, jsonTokenStyles, css`
    :host {
      display: block;
      position: relative;
      min-height: 0;
      font: 13px/1.45 var(--mono);
      --canvas-grid: rgb(255 255 255 / 0.05);
      --control-shadow: 0 4px 14px rgb(0 0 0 / 0.3);
      --card-shadow: 0 2px 8px rgb(0 0 0 / 0.25);
      --depth-0: oklch(0.68 0.12 250);
      --depth-1: oklch(0.68 0.13 160);
      --depth-2: oklch(0.72 0.13 75);
      --depth-3: oklch(0.66 0.14 330);
      --depth-4: oklch(0.68 0.11 205);
    }

    @media (prefers-color-scheme: light) {
      :host {
        --canvas-grid: rgb(0 0 0 / 0.07);
        --control-shadow: 0 3px 10px rgb(67 38 14 / 0.08);
        --card-shadow: 0 1px 4px rgb(67 38 14 / 0.08);
        --depth-0: oklch(0.58 0.13 250);
        --depth-1: oklch(0.58 0.13 160);
        --depth-2: oklch(0.62 0.14 70);
        --depth-3: oklch(0.56 0.15 330);
        --depth-4: oklch(0.58 0.11 205);
      }
    }

    .viewport {
      position: absolute;
      inset: 0;
      overflow: auto;
      overscroll-behavior: contain;
      outline: none;
      cursor: grab;
      background-color: var(--bg);
      background-image: radial-gradient(circle, var(--canvas-grid) 1.2px, transparent 1.3px);
      background-size: 24px 24px;
      background-attachment: local;
    }

    .viewport.is-panning {
      cursor: grabbing;
      user-select: none;
    }

    .viewport:focus-visible {
      box-shadow: inset 0 0 0 2px var(--accent);
    }

    .stage {
      position: relative;
      overflow: hidden;
    }

    .world {
      position: absolute;
      top: 0;
      left: 0;
      transform-origin: 0 0;
    }

    .links {
      position: absolute;
      top: 0;
      left: 0;
      overflow: visible;
      pointer-events: none;
    }

    .links path {
      fill: none;
      stroke-width: 1.6px;
      opacity: 0.8;
    }

    .depth-0 { --rail: var(--depth-0); }
    .depth-1 { --rail: var(--depth-1); }
    .depth-2 { --rail: var(--depth-2); }
    .depth-3 { --rail: var(--depth-3); }
    .depth-4 { --rail: var(--depth-4); }

    .card {
      position: absolute;
      min-width: 9rem;
      max-width: 28rem;
      border: 1px solid color-mix(in srgb, var(--rail) 55%, var(--line));
      border-radius: 8px;
      background: var(--surface-raised);
      box-shadow: var(--card-shadow);
      transition: box-shadow 160ms ease;
    }

    .card.is-array {
      border-style: dashed;
    }

    .card.is-flashing {
      box-shadow: 0 0 0 3px var(--accent), var(--card-shadow);
    }

    .card-header {
      position: relative;
      display: flex;
      align-items: baseline;
      gap: 0.4rem;
      padding: 0.2rem 0.55rem;
      border-radius: 7px 7px 0 0;
      background: color-mix(in srgb, var(--rail) 16%, transparent);
      white-space: nowrap;
      cursor: zoom-in;
      outline: none;
    }

    .card-header:only-child {
      border-radius: 7px;
    }

    .card-header:hover {
      background: color-mix(in srgb, var(--rail) 26%, transparent);
    }

    .card-header:focus-visible {
      box-shadow: inset 0 0 0 2px var(--accent);
    }

    .card-header.is-selected .card-title {
      background: var(--json-selected);
      box-shadow: 0 0 0 2px var(--json-selected);
    }

    .card-title {
      color: var(--rail);
      font-weight: 700;
      border-radius: 3px;
    }

    .far-label {
      position: absolute;
      left: 0;
      top: 0;
      display: none;
      padding: 0 0.35rem;
      border-radius: 4px;
      background: var(--rail);
      color: var(--surface-raised);
      font-weight: 700;
      white-space: nowrap;
      z-index: 1;
      transform: scale(min(var(--far-label-scale, 1), var(--far-label-fit, 1)));
      transform-origin: 0 0;
      pointer-events: none;
    }

    .world.is-far .far-label {
      display: block;
    }

    .size-label {
      color: var(--muted);
    }

    .size-label.is-array {
      color: var(--accent);
    }

    .rows {
      padding: 0.2rem 0;
    }

    .row {
      display: flex;
      align-items: baseline;
      gap: 0.4rem;
      padding: 0 0.55rem;
      overflow: hidden;
      white-space: nowrap;
      cursor: pointer;
    }

    .row:hover {
      background: var(--json-hover);
    }

    .row.is-selected {
      background: var(--json-selected);
    }

    .link-row {
      padding-right: 0.25rem;
    }

    .link-row .key {
      font-weight: 600;
    }

    .fold-toggle {
      flex: none;
      align-self: center;
      min-width: 1.35rem;
      height: 1.15rem;
      margin-left: auto;
      padding: 0 0.3rem;
      border: 1px solid color-mix(in srgb, var(--rail) 60%, var(--line));
      border-radius: 999px;
      background: var(--surface-raised);
      color: var(--text);
      font: 600 10.5px/1 var(--mono);
      cursor: pointer;
    }

    .fold-toggle:hover, .fold-toggle:focus-visible {
      background: color-mix(in srgb, var(--accent) 18%, var(--surface-raised));
      outline: none;
    }

    .fold-toggle.is-folded {
      border-style: solid;
      background: color-mix(in srgb, var(--rail) 22%, var(--surface-raised));
    }

    .key {
      flex: none;
      color: var(--json-key);
    }

    .optional-mark {
      margin-left: -0.35rem;
      color: var(--accent);
      font-weight: 700;
    }

    .colon {
      margin-left: -0.4rem;
      color: var(--json-punctuation);
    }

    .value {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .is-string { color: var(--json-string); }
    .is-number { color: var(--json-number); }
    .is-boolean { color: var(--json-boolean); }
    .is-null { color: var(--json-null); font-style: italic; }

    .type-hint {
      flex: none;
      color: var(--muted);
      font-size: 10.5px;
    }

    .muted-row {
      color: var(--muted);
      font-style: italic;
    }

    .hidden-values-row {
      color: var(--muted);
      font-size: 11px;
      cursor: default;
    }

    .hidden-values-row:hover {
      background: none;
    }

    .floating-controls {
      position: absolute;
      display: flex;
      align-items: center;
      border: 1px solid var(--line);
      border-radius: 8px;
      background: var(--surface-raised);
      box-shadow: var(--control-shadow);
      font: 600 12px/1 system-ui, -apple-system, "Segoe UI", sans-serif;
    }

    .zoom-controls {
      right: 0.75rem;
      bottom: 0.75rem;
    }

    .map-controls {
      right: 0.75rem;
      top: 0.75rem;
    }

    .control-label {
      padding: 0 0.6rem;
      color: var(--muted);
      font-weight: 500;
      white-space: nowrap;
    }

    .control-button {
      min-width: 2rem;
      height: 2rem;
      padding: 0 0.5rem;
      border: none;
      border-left: 1px solid var(--line);
      background: none;
      color: var(--text);
      font: inherit;
      white-space: nowrap;
      cursor: pointer;
    }

    .zoom-controls .control-button:first-child {
      border-left: none;
    }

    .control-button:hover:not(:disabled), .control-button:focus-visible {
      background: color-mix(in srgb, var(--accent) 12%, transparent);
      outline: none;
    }

    .control-button:disabled {
      color: var(--muted);
      cursor: default;
    }

    .control-button[aria-pressed="true"] {
      color: var(--accent);
    }

    .control-value {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 3.6rem;
      font-variant-numeric: tabular-nums;
    }

    .placeholder {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      padding: 2rem;
      text-align: center;
      color: var(--muted);
      font: 0.95rem/1.5 system-ui, -apple-system, "Segoe UI", sans-serif;
      pointer-events: none;
    }
  `];

  #viewport = null;
  #stage = null;
  #world = null;
  #links = null;
  #cards = new Map();
  #deepestLevelCount = 1;
  #cardBoxes = new Map();
  #layoutAspect = 1;
  #anchor = null;
  #isFitPending = true;
  #worldSize = { width: 0, height: 0 };
  #gestureStartZoom = 1;
  #viewAnimationFrame = 0;
  #flashTimer = 0;
  #drag = null;
  #wasDragged = false;
  #resizeObserver = new ResizeObserver(() => this.#measureViewport());

  constructor() {
    super();
    this.shape = null;
    this.selectedNodeIndex = -1;
    this.placeholderText = "";
    this.viewportSize = { width: 0, height: 0 };
    this.zoomLevel = ZOOM.NATURAL;
    this.minZoomLevel = ZOOM.NATURAL;
    this.foldedCardIds = new Set();
    this.shownLevelCount = ALL_LEVELS;
    this.areValuesShown = true;
  }

  firstUpdated() {
    this.#viewport = this.renderRoot.querySelector(".viewport");
    this.#stage = this.renderRoot.querySelector(".stage");
    this.#world = this.renderRoot.querySelector(".world");
    this.#links = this.renderRoot.querySelector(".links");
    this.#viewport.addEventListener("click", (event) => this.#swallowClickAfterDrag(event), { capture: true });
    this.#viewport.addEventListener("wheel", (event) => this.#handleWheel(event), { passive: false });
    this.#viewport.addEventListener("gesturestart", (event) => this.#handleGestureStart(event));
    this.#viewport.addEventListener("gesturechange", (event) => this.#handleGestureChange(event));
    this.#resizeObserver.observe(this.#viewport);
    this.#measureViewport();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.#resizeObserver.disconnect();
    cancelAnimationFrame(this.#viewAnimationFrame);
    clearTimeout(this.#flashTimer);
  }

  willUpdate(changedProperties) {
    if (!changedProperties.has("shape")) return;
    this.#cards = this.shape ? buildCards(this.shape) : new Map();
    this.#deepestLevelCount = describeDeepestLevelCount(this.#cards);
    this.#showLevels(chooseInitialLevelCount(this.#cards, this.#deepestLevelCount));
    this.#isFitPending = true;
  }

  updated(changedProperties) {
    if (changedProperties.has("zoomLevel")) this.#updateFarLabels();
    if (!this.#world || this.#cards.size === 0 || this.viewportSize.width === 0) return;
    const hasLayoutChanged = LAYOUT_AFFECTING_PROPERTIES.some((name) => changedProperties.has(name));
    if (!hasLayoutChanged && !this.#isFitPending) return;
    const shouldFit = this.#isFitPending;
    this.#isFitPending = false;
    this.#relayout({ shouldFit });
  }

  render() {
    const isEmpty = this.#cards.size === 0;
    return html`
      <div class="viewport" tabindex="0"
        aria-label="JSON structure map. Each box is an object or array; lines lead from a key to the box it holds. Click a name to zoom to it, and the fold buttons to hide or show a branch. Drag or scroll to move around. Pinch, Ctrl or Cmd with the scroll wheel, or the plus and minus keys zoom in and out, and 0 shows everything."
        @pointerdown=${this.#handlePointerDown} @pointermove=${this.#handlePointerMove}
        @pointerup=${this.#handlePointerEnd} @pointercancel=${this.#handlePointerEnd} @keydown=${this.#handleZoomKey}>
        <div class="stage">
          <div class="world">
            <svg class="links" aria-hidden="true"></svg>
            ${isEmpty ? nothing : this.#listVisibleCards().map((card) => this.#renderCard(card))}
          </div>
        </div>
      </div>
      ${isEmpty && this.placeholderText ? html`<div class="placeholder">${this.placeholderText}</div>` : nothing}
      ${isEmpty ? nothing : this.#renderMapControls()}
      ${isEmpty ? nothing : this.#renderZoomControls()}
    `;
  }

  focusCanvas() {
    this.#viewport?.focus({ preventScroll: true });
  }

  zoomIn() {
    this.#zoomAroundViewportCenter(this.zoomLevel * ZOOM.STEP_FACTOR);
  }

  zoomOut() {
    this.#zoomAroundViewportCenter(this.zoomLevel / ZOOM.STEP_FACTOR);
  }

  zoomToFit() {
    if (!this.#world) return;
    this.#animateView({
      zoom: this.minZoomLevel,
      centerX: (this.viewportSize.width / 2 - CONTENT_INSET_PX) / this.minZoomLevel,
      centerY: (this.viewportSize.height / 2 - CONTENT_INSET_PX) / this.minZoomLevel
    });
  }

  #renderMapControls() {
    const isShowingAll = this.shownLevelCount >= this.#deepestLevelCount;
    const levelText = isShowingAll ? "All" : `${this.shownLevelCount} of ${this.#deepestLevelCount}`;
    return html`<div class="floating-controls map-controls" role="group" aria-label="What the map shows">
      <span class="control-label">Levels</span>
      <button class="control-button" title="Show one level less" aria-label="Show one level less"
        ?disabled=${this.shownLevelCount <= MIN_LEVEL_COUNT} @click=${() => this.#changeLevels(-1)}>−</button>
      <span class="control-button control-value" aria-live="polite">${levelText}</span>
      <button class="control-button" title="Show one level more" aria-label="Show one level more"
        ?disabled=${isShowingAll} @click=${() => this.#changeLevels(1)}>+</button>
      <button class="control-button" title="Unfold every branch" ?disabled=${isShowingAll && this.foldedCardIds.size === 0}
        @click=${() => this.#applyLevels(ALL_LEVELS)}>Expand all</button>
      <button class="control-button" aria-pressed=${String(this.areValuesShown)}
        title="Show or hide plain values, leaving only the nested structure"
        @click=${this.#toggleValues}>Values ${this.areValuesShown ? "on" : "off"}</button>
    </div>`;
  }

  #renderZoomControls() {
    const isAtFit = this.zoomLevel <= this.minZoomLevel;
    return html`<div class="floating-controls zoom-controls" role="group" aria-label="Zoom">
      <button class="control-button" title="Zoom out (−)" aria-label="Zoom out" ?disabled=${isAtFit}
        @click=${this.zoomOut}>−</button>
      <button class="control-button control-value" title="Show everything (0)" aria-label="Zoom out to show everything"
        ?disabled=${isAtFit} @click=${this.zoomToFit}>${Math.round(this.zoomLevel * 100)}%</button>
      <button class="control-button" title="Zoom in (+)" aria-label="Zoom in" ?disabled=${this.zoomLevel >= ZOOM.MAX}
        @click=${this.zoomIn}>+</button>
    </div>`;
  }

  #renderCard(card) {
    const isArray = card.kind === SHAPE_KIND.ARRAY;
    const isSelected = card.nodeIndex === this.selectedNodeIndex;
    const rows = this.areValuesShown ? card.rows : card.rows.filter((row) => row.childCardId);
    const hiddenValueCount = card.rows.length - rows.length;
    const cardClasses = ["card", describeDepthClass(card.depth), isArray ? "is-array" : ""].join(" ");
    return html`
      <section class=${cardClasses} data-card-id=${card.id}>
        <span class="far-label">${card.title}</span>
        <header class="card-header ${isSelected ? "is-selected" : ""}" role="button" tabindex="0"
          title=${describeCardTooltip(card)}
          @click=${() => this.#focusCard(card)} @keydown=${(event) => this.#handleHeaderKey(event, card)}>
          <span class="card-title">${card.title}</span>
          ${card.sizeLabel ? html`<span class="size-label ${isArray ? "is-array" : ""}">${card.sizeLabel}</span>` : nothing}
        </header>
        ${rows.length > 0 || hiddenValueCount > 0 ? html`<div class="rows">
          ${rows.map((row) => this.#renderRow(row, card))}
          ${hiddenValueCount > 0 ? html`<div class="row hidden-values-row">+ ${NUMBER_FORMAT.format(hiddenValueCount)} values</div>` : nothing}
        </div>` : nothing}
      </section>
    `;
  }

  #renderRow(row, card) {
    if (row.isPlaceholder) return html`<div class="row muted-row">${row.text}</div>`;
    if (row.childCardId) return this.#renderLinkRow(row, card);
    const isSelected = row.nodeIndex !== -1 && row.nodeIndex === this.selectedNodeIndex;
    const typeHint = row.typeNames.length > 1 ? html`<span class="type-hint">${row.typeNames.join(" | ")}</span>` : nothing;
    return html`<div class="row ${isSelected ? "is-selected" : ""}" title=${row.presenceHint}
      @click=${() => this.#handleRowClick(row, card)}>
      ${this.#renderRowKey(row)}${renderSample(row.sample)}${typeHint}
    </div>`;
  }

  #renderLinkRow(row, card) {
    const isSelected = row.nodeIndex !== -1 && row.nodeIndex === this.selectedNodeIndex;
    const isFolded = this.foldedCardIds.has(row.childCardId);
    const hiddenCount = isFolded ? countDescendantCards(this.#cards, row.childCardId) + 1 : 0;
    const foldTitle = isFolded ? `Unfold ${row.key} (${NUMBER_FORMAT.format(hiddenCount)} boxes hidden)` : `Fold ${row.key}`;
    return html`<div class="row link-row ${isSelected ? "is-selected" : ""}" data-child-id=${row.childCardId}
      title=${row.presenceHint || "Click to go to it"} @click=${() => this.#handleLinkRowClick(row)}>
      ${this.#renderRowKey(row)}<span class="size-label ${row.isArray ? "is-array" : ""}">${row.summary}</span>
      <button class="fold-toggle ${isFolded ? "is-folded" : ""}" title=${foldTitle} aria-label=${foldTitle}
        aria-expanded=${String(!isFolded)} @click=${(event) => this.#handleFoldClick(event, row.childCardId)}>
        ${isFolded ? `+${NUMBER_FORMAT.format(hiddenCount)}` : "−"}</button>
    </div>`;
  }

  #renderRowKey(row) {
    return html`<span class="key">${row.key}</span>${row.isOptional
      ? html`<span class="optional-mark" title=${row.presenceHint}>?</span>` : nothing}<span class="colon">:</span>`;
  }

  #listVisibleCards() {
    const visible = [];
    const visit = (card) => {
      visible.push(card);
      for (const childId of listUnfoldedChildIds(card, this.foldedCardIds)) visit(this.#cards.get(childId));
    };
    visit(this.#cards.get(ROOT_CARD_ID));
    return visible;
  }

  #showLevels(levelCount) {
    this.shownLevelCount = Math.min(levelCount, this.#deepestLevelCount);
    this.foldedCardIds = collectCardsToFold(this.#cards, this.shownLevelCount);
  }

  #applyLevels(levelCount) {
    this.#showLevels(levelCount);
    this.#isFitPending = true;
  }

  #changeLevels(step) {
    const current = Math.min(this.shownLevelCount, this.#deepestLevelCount);
    this.#applyLevels(Math.max(MIN_LEVEL_COUNT, current + step));
  }

  #toggleValues() {
    this.areValuesShown = !this.areValuesShown;
    this.#isFitPending = true;
  }

  #handleFoldClick(event, childCardId) {
    event.stopPropagation();
    this.#setFolded(childCardId, !this.foldedCardIds.has(childCardId));
  }

  #setFolded(cardId, isFolded) {
    if (this.foldedCardIds.has(cardId) === isFolded) return;
    const next = new Set(this.foldedCardIds);
    if (isFolded) next.add(cardId);
    else for (const branchCardId of listBranchCardIds(this.#cards, cardId)) next.delete(branchCardId);
    const parentId = this.#cards.get(cardId).parentId;
    this.#anchor = this.#describeScreenAnchor(parentId);
    this.foldedCardIds = next;
    if (!isFolded) this.shownLevelCount = Math.max(this.shownLevelCount, describeBranchLevelCount(this.#cards, cardId));
  }

  async #handleLinkRowClick(row) {
    this.#selectNode(row.nodeIndex);
    this.#setFolded(row.childCardId, false);
    await this.updateComplete;
    this.#bringCardIntoView(this.#cards.get(row.childCardId));
  }

  #handleRowClick(row, card) {
    this.#selectNode(row.nodeIndex);
    if (this.zoomLevel < FOCUS.READABLE_ZOOM) this.#bringCardIntoView(card);
  }

  #handleHeaderKey(event, card) {
    if (event.target !== event.currentTarget || !ACTIVATION_KEYS.has(event.key)) return;
    event.preventDefault();
    this.#focusCard(card);
  }

  #focusCard(card) {
    this.#selectNode(card.nodeIndex);
    this.#bringCardIntoView(card);
  }

  #bringCardIntoView(card) {
    const element = this.#cardElement(card.id);
    const box = this.#cardBoxes.get(card.id);
    if (!element || !box) return;
    const targetZoom = Math.min(ZOOM.MAX, Math.max(this.zoomLevel, FOCUS.READABLE_ZOOM));
    if (targetZoom === this.zoomLevel && this.#isFullyVisible(element)) {
      this.#flashCard(card.id);
      return;
    }
    const visibleWidth = this.viewportSize.width / targetZoom;
    const visibleHeight = this.viewportSize.height / targetZoom;
    const margin = FOCUS.MARGIN_PX / targetZoom;
    this.#animateView({
      zoom: targetZoom,
      centerX: describeFocusCenter(box.x, box.width, visibleWidth, margin),
      centerY: describeFocusCenter(box.y, box.height, visibleHeight, margin)
    }).then(() => this.#flashCard(card.id));
  }

  #isFullyVisible(element) {
    const elementRect = element.getBoundingClientRect();
    const viewportRect = this.#viewport.getBoundingClientRect();
    return elementRect.left >= viewportRect.left && elementRect.right <= viewportRect.right
      && elementRect.top >= viewportRect.top && elementRect.bottom <= viewportRect.bottom;
  }

  #animateView(target) {
    cancelAnimationFrame(this.#viewAnimationFrame);
    const start = { zoom: this.zoomLevel, ...this.#describeViewCenter() };
    const startTime = performance.now();
    return new Promise((resolve) => {
      const step = (now) => {
        const progress = Math.min(1, (now - startTime) / FOCUS.ANIMATION_MILLISECONDS);
        const eased = easeInOut(progress);
        this.#showView({
          zoom: start.zoom * (target.zoom / start.zoom) ** eased,
          centerX: start.centerX + (target.centerX - start.centerX) * eased,
          centerY: start.centerY + (target.centerY - start.centerY) * eased
        });
        if (progress < 1) this.#viewAnimationFrame = requestAnimationFrame(step);
        else resolve();
      };
      this.#viewAnimationFrame = requestAnimationFrame(step);
    });
  }

  #stopViewAnimation() {
    cancelAnimationFrame(this.#viewAnimationFrame);
  }

  #describeViewCenter() {
    const offset = this.#describeWorldOffset();
    return {
      centerX: (this.#viewport.scrollLeft + this.viewportSize.width / 2 - offset.x) / this.zoomLevel,
      centerY: (this.#viewport.scrollTop + this.viewportSize.height / 2 - offset.y) / this.zoomLevel
    };
  }

  #showView({ zoom, centerX, centerY }) {
    const offset = this.#describeWorldOffset();
    this.zoomLevel = zoom;
    this.#applyZoom(zoom);
    this.#viewport.scrollLeft = centerX * zoom + offset.x - this.viewportSize.width / 2;
    this.#viewport.scrollTop = centerY * zoom + offset.y - this.viewportSize.height / 2;
  }

  #selectNode(nodeIndex) {
    if (nodeIndex === -1) return;
    this.dispatchEvent(new CustomEvent("node-select", { detail: { nodeIndex }, bubbles: true, composed: true }));
  }

  #flashCard(cardId) {
    for (const element of this.renderRoot.querySelectorAll(".is-flashing")) element.classList.remove("is-flashing");
    const element = this.#cardElement(cardId);
    if (!element) return;
    element.classList.add("is-flashing");
    clearTimeout(this.#flashTimer);
    this.#flashTimer = setTimeout(() => element.classList.remove("is-flashing"), FLASH_MILLISECONDS);
  }

  #cardElement(cardId) {
    return this.renderRoot.querySelector(`[data-card-id="${CSS.escape(cardId)}"]`);
  }

  #measureViewport() {
    if (!this.#viewport) return;
    const { clientWidth: width, clientHeight: height } = this.#viewport;
    if (width === this.viewportSize.width && height === this.viewportSize.height) return;
    if (this.zoomLevel <= this.minZoomLevel) this.#isFitPending = true;
    this.viewportSize = { width, height };
  }

  #describeScreenAnchor(cardId) {
    const box = this.#cardBoxes.get(cardId);
    if (!box || !this.#viewport) return null;
    const offset = this.#describeWorldOffset();
    return {
      cardId,
      screenX: box.x * this.zoomLevel + offset.x - this.#viewport.scrollLeft,
      screenY: box.y * this.zoomLevel + offset.y - this.#viewport.scrollTop
    };
  }

  #relayout({ shouldFit }) {
    const measured = measureCards(this.#world);
    const layoutInput = { cards: this.#cards, measured, foldedCardIds: this.foldedCardIds };
    if (shouldFit) this.#layoutAspect = findBestAspect(this.#cards, measured, this.foldedCardIds, this.#describeAvailableArea());
    const map = layoutMap({ ...layoutInput, aspect: this.#layoutAspect });
    for (const [cardId, box] of map.boxes) {
      const size = measured.get(cardId);
      placeElement(size.element, box);
      fitFarLabel(size.element, size);
    }
    drawLinks(this.#links, map);
    this.#cardBoxes = map.boxes;
    this.#worldSize = { width: map.width, height: map.height };
    this.#world.style.width = `${map.width}px`;
    this.#world.style.height = `${map.height}px`;
    this.minZoomLevel = this.#describeFitZoom(this.#worldSize);
    if (shouldFit || this.zoomLevel < this.minZoomLevel) this.zoomLevel = this.minZoomLevel;
    this.#applyZoom(this.zoomLevel);
    this.#updateFarLabels();
    if (shouldFit) this.#scrollToWorldStart();
    else this.#restoreAnchor();
  }

  #restoreAnchor() {
    const anchor = this.#anchor;
    this.#anchor = null;
    const box = anchor && this.#cardBoxes.get(anchor.cardId);
    if (!box) return;
    const offset = this.#describeWorldOffset();
    this.#viewport.scrollLeft = box.x * this.zoomLevel + offset.x - anchor.screenX;
    this.#viewport.scrollTop = box.y * this.zoomLevel + offset.y - anchor.screenY;
  }

  #updateFarLabels() {
    if (!this.#world) return;
    const isFar = this.zoomLevel < FAR_LABEL.READABLE_ZOOM;
    this.#world.classList.toggle("is-far", isFar);
    const scale = FAR_LABEL.READABLE_ZOOM / this.zoomLevel;
    this.#world.style.setProperty("--far-label-scale", String(scale));
  }

  #describeAvailableArea() {
    return {
      width: Math.max(1, this.viewportSize.width - CONTENT_INSET_PX * 2),
      height: Math.max(1, this.viewportSize.height - CONTENT_INSET_PX * 2)
    };
  }

  #describeFitZoom(worldSize) {
    const fitZoom = describeFitScale(worldSize, this.#describeAvailableArea());
    return Math.min(ZOOM.NATURAL, Math.max(ZOOM.FLOOR, fitZoom));
  }

  #applyZoom(zoomLevel) {
    const offset = this.#describeWorldOffset();
    this.#world.style.transform = `translate(${offset.x}px, ${offset.y}px) scale(${zoomLevel})`;
    this.#stage.style.width = `${this.#worldSize.width * zoomLevel + offset.x * 2}px`;
    this.#stage.style.height = `${this.#worldSize.height * zoomLevel + offset.y * 2}px`;
  }

  #describeWorldOffset() {
    return {
      x: Math.round(this.viewportSize.width * PAN_SLACK_FRACTION),
      y: Math.round(this.viewportSize.height * PAN_SLACK_FRACTION)
    };
  }

  #scrollToWorldStart() {
    const offset = this.#describeWorldOffset();
    this.#viewport.scrollLeft = offset.x - CONTENT_INSET_PX;
    this.#viewport.scrollTop = offset.y - CONTENT_INSET_PX;
  }

  #handleWheel(event) {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    this.#stopViewAnimation();
    this.#zoomAround(this.zoomLevel * Math.exp(-event.deltaY * ZOOM.WHEEL_SENSITIVITY), event);
  }

  #handleGestureStart(event) {
    event.preventDefault();
    this.#stopViewAnimation();
    this.#gestureStartZoom = this.zoomLevel;
  }

  #handleGestureChange(event) {
    event.preventDefault();
    this.#zoomAround(this.#gestureStartZoom * event.scale, event);
  }

  #handleZoomKey(event) {
    if (event.altKey) return;
    if (event.key === ZOOM_FIT_KEY) {
      event.preventDefault();
      this.zoomToFit();
      return;
    }
    const requestedZoom = describeZoomForKey(event.key, this.zoomLevel);
    if (requestedZoom === null) return;
    event.preventDefault();
    this.#zoomAroundViewportCenter(requestedZoom);
  }

  #zoomAroundViewportCenter(requestedZoom) {
    const viewportRect = this.#viewport.getBoundingClientRect();
    this.#zoomAround(requestedZoom, {
      clientX: viewportRect.left + viewportRect.width / 2,
      clientY: viewportRect.top + viewportRect.height / 2
    });
  }

  #zoomAround(requestedZoom, { clientX, clientY }) {
    this.#stopViewAnimation();
    const nextZoom = Math.min(ZOOM.MAX, Math.max(this.minZoomLevel, requestedZoom));
    if (nextZoom === this.zoomLevel) return;
    const viewportRect = this.#viewport.getBoundingClientRect();
    const pointerX = clientX - viewportRect.left;
    const pointerY = clientY - viewportRect.top;
    const offset = this.#describeWorldOffset();
    const worldX = (this.#viewport.scrollLeft + pointerX - offset.x) / this.zoomLevel;
    const worldY = (this.#viewport.scrollTop + pointerY - offset.y) / this.zoomLevel;
    this.zoomLevel = nextZoom;
    this.#applyZoom(nextZoom);
    this.#viewport.scrollLeft = worldX * nextZoom + offset.x - pointerX;
    this.#viewport.scrollTop = worldY * nextZoom + offset.y - pointerY;
  }

  #handlePointerDown(event) {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    this.#stopViewAnimation();
    this.#wasDragged = false;
    const { scrollLeft, scrollTop } = this.#viewport;
    this.#drag = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, scrollLeft, scrollTop };
  }

  #handlePointerMove(event) {
    const drag = this.#drag;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const deltaX = event.clientX - drag.startX;
    const deltaY = event.clientY - drag.startY;
    if (!this.#wasDragged && Math.hypot(deltaX, deltaY) < DRAG_THRESHOLD_PX) return;
    if (!this.#wasDragged) {
      this.#wasDragged = true;
      this.#viewport.setPointerCapture(event.pointerId);
      this.#viewport.classList.add("is-panning");
    }
    this.#viewport.scrollLeft = drag.scrollLeft - deltaX;
    this.#viewport.scrollTop = drag.scrollTop - deltaY;
  }

  #handlePointerEnd() {
    this.#drag = null;
    this.#viewport.classList.remove("is-panning");
  }

  #swallowClickAfterDrag(event) {
    if (!this.#wasDragged) return;
    this.#wasDragged = false;
    event.stopPropagation();
    event.preventDefault();
  }
}

function measureCards(world) {
  const measured = new Map();
  for (const element of world.querySelectorAll(":scope > .card")) {
    const linkRowCenters = new Map();
    for (const row of element.querySelectorAll(".link-row")) {
      linkRowCenters.set(row.dataset.childId, row.offsetTop + row.offsetHeight / 2);
    }
    const header = element.querySelector(".card-header");
    const title = element.querySelector(".card-title");
    measured.set(element.dataset.cardId, {
      element,
      width: element.offsetWidth,
      height: element.offsetHeight,
      headerCenter: header.offsetTop + header.offsetHeight / 2,
      titleWidth: title.offsetWidth + FAR_LABEL.PADDING_PX,
      titleHeight: header.offsetHeight,
      linkRowCenters
    });
  }
  return measured;
}

function findBestAspect(cards, measured, foldedCardIds, availableArea) {
  const viewportAspect = availableArea.width / availableArea.height;
  const measureFactor = (factor) => {
    const aspect = viewportAspect * factor;
    const root = layoutSubtree(ROOT_CARD_ID, { cards, measured, foldedCardIds, aspect });
    return { aspect, scale: describeFitScale(root, availableArea) };
  };
  const coarse = sampleGeometrically(ASPECT_SEARCH.MIN_FACTOR, ASPECT_SEARCH.MAX_FACTOR, ASPECT_SEARCH.COARSE_STEPS);
  const coarseResults = coarse.map(measureFactor);
  const bestIndex = indexOfLargest(coarseResults, (result) => result.scale);
  const lowerFactor = coarse[Math.max(0, bestIndex - 1)];
  const upperFactor = coarse[Math.min(coarse.length - 1, bestIndex + 1)];
  const refinedResults = sampleGeometrically(lowerFactor, upperFactor, ASPECT_SEARCH.REFINE_STEPS).map(measureFactor);
  const candidates = [...coarseResults, ...refinedResults];
  return candidates[indexOfLargest(candidates, (result) => result.scale)].aspect;
}

function layoutMap({ cards, measured, foldedCardIds, aspect }) {
  const root = layoutSubtree(ROOT_CARD_ID, { cards, measured, foldedCardIds, aspect });
  const boxes = new Map();
  const links = [];
  const placeSubtree = (subtree, origin) => {
    const size = measured.get(subtree.cardId);
    const box = { x: origin.x, y: origin.y, width: size.width, height: size.height };
    boxes.set(subtree.cardId, box);
    for (const child of subtree.children) {
      const childOrigin = { x: origin.x + child.offset.x, y: origin.y + child.offset.y };
      placeSubtree(child.subtree, childOrigin);
      const depth = cards.get(child.subtree.cardId).depth;
      links.push(describeLink({ parent: box, parentSize: size, child: boxes.get(child.subtree.cardId), childId: child.subtree.cardId, measured, depth }));
    }
  };
  placeSubtree(root, { x: 0, y: 0 });
  return { boxes, links, width: root.width, height: root.height };
}

function layoutSubtree(cardId, context) {
  const { cards, measured, foldedCardIds, aspect } = context;
  const size = measured.get(cardId);
  const childSubtrees = listUnfoldedChildIds(cards.get(cardId), foldedCardIds).map((childId) => layoutSubtree(childId, context));
  if (childSubtrees.length === 0) return { cardId, width: size.width, height: size.height, children: [] };
  const arrangement = chooseArrangement(childSubtrees, aspect);
  const childrenX = size.width + MAP_SPACING.LEVEL_GAP_PX;
  const children = childSubtrees.map((subtree) => {
    const position = arrangement.positions.get(subtree);
    return { subtree, offset: { x: childrenX + position.x, y: position.y } };
  });
  return {
    cardId,
    width: childrenX + arrangement.width,
    height: Math.max(size.height, arrangement.height),
    children
  };
}

function chooseArrangement(items, aspect) {
  let best = null;
  let roundsWithoutImprovement = 0;
  for (let columnCount = 1; columnCount <= items.length; columnCount++) {
    const arrangement = arrangeInColumns(items, columnCount);
    const score = Math.max(arrangement.width, arrangement.height * aspect);
    if (!best || score < best.score) {
      best = { ...arrangement, score };
      roundsWithoutImprovement = 0;
    } else if (++roundsWithoutImprovement >= ARRANGEMENT_SEARCH.PATIENCE) {
      break;
    }
    if (arrangement.columnCount < columnCount) break;
  }
  return best;
}

function arrangeInColumns(items, columnCount) {
  const columns = splitIntoColumns(items, findColumnHeightLimit(items, columnCount));
  const positions = new Map();
  let columnX = 0;
  let height = 0;
  for (const column of columns) {
    let itemY = 0;
    let columnWidth = 0;
    for (const item of column) {
      positions.set(item, { x: columnX, y: itemY });
      itemY += item.height + MAP_SPACING.SIBLING_GAP_PX;
      columnWidth = Math.max(columnWidth, item.width);
    }
    height = Math.max(height, itemY - MAP_SPACING.SIBLING_GAP_PX);
    columnX += columnWidth + MAP_SPACING.COLUMN_GAP_PX;
  }
  return { positions, columnCount: columns.length, width: columnX - MAP_SPACING.COLUMN_GAP_PX, height };
}

function findColumnHeightLimit(items, columnCount) {
  let lowPx = Math.max(...items.map((item) => item.height));
  let highPx = stackedHeight(items);
  for (let iteration = 0; iteration < ARRANGEMENT_SEARCH.HEIGHT_LIMIT_ITERATIONS && highPx - lowPx > 1; iteration++) {
    const middlePx = (lowPx + highPx) / 2;
    if (splitIntoColumns(items, middlePx).length <= columnCount) highPx = middlePx;
    else lowPx = middlePx;
  }
  return highPx;
}

function splitIntoColumns(items, heightLimitPx) {
  const columns = [[]];
  let columnHeight = 0;
  for (const item of items) {
    const column = columns[columns.length - 1];
    const heightWithItem = column.length === 0 ? item.height : columnHeight + MAP_SPACING.SIBLING_GAP_PX + item.height;
    if (column.length > 0 && heightWithItem > heightLimitPx) {
      columns.push([item]);
      columnHeight = item.height;
      continue;
    }
    column.push(item);
    columnHeight = heightWithItem;
  }
  return columns;
}

function stackedHeight(items) {
  return items.reduce((total, item) => total + item.height, 0) + MAP_SPACING.SIBLING_GAP_PX * (items.length - 1);
}

function describeLink({ parent, parentSize, child, childId, measured, depth }) {
  const startY = parent.y + (parentSize.linkRowCenters.get(childId) ?? parentSize.headerCenter);
  return {
    depth,
    start: { x: parent.x + parent.width, y: startY },
    end: { x: child.x, y: child.y + measured.get(childId).headerCenter }
  };
}

function drawLinks(svgElement, map) {
  svgElement.setAttribute("width", String(map.width));
  svgElement.setAttribute("height", String(map.height));
  svgElement.replaceChildren(...map.links.map((link) => {
    const path = document.createElementNS(SVG_NAMESPACE, "path");
    path.setAttribute("d", describeLinkCurve(link));
    path.setAttribute("stroke", `var(--depth-${link.depth % DEPTH_COLOR_COUNT})`);
    return path;
  }));
}

function describeLinkCurve({ start, end }) {
  const bend = MAP_SPACING.LEVEL_GAP_PX * MAP_SPACING.LINK_BEND_FRACTION;
  return `M${start.x},${start.y} C${start.x + bend},${start.y} ${end.x - bend},${end.y} ${end.x},${end.y}`;
}

function fitFarLabel(element, size) {
  const fitScale = Math.min(size.width / size.titleWidth, size.height / size.titleHeight);
  element.style.setProperty("--far-label-fit", String(Math.max(1, fitScale)));
}

function sampleGeometrically(from, to, stepCount) {
  const ratio = to / from;
  return Array.from({ length: stepCount }, (_, step) => from * ratio ** (step / (stepCount - 1)));
}

function indexOfLargest(values, describeValue) {
  return values.reduce((bestIndex, value, index) => (describeValue(value) > describeValue(values[bestIndex]) ? index : bestIndex), 0);
}

function placeElement(element, { x, y }) {
  element.style.left = `${x}px`;
  element.style.top = `${y}px`;
}

function describeFitScale(size, availableArea) {
  return Math.min(availableArea.width / size.width, availableArea.height / size.height);
}

function describeFocusCenter(boxStart, boxLength, visibleLength, margin) {
  if (boxLength + margin * 2 <= visibleLength) return boxStart + boxLength / 2;
  return boxStart - margin + visibleLength / 2;
}

function easeInOut(progress) {
  return progress < 0.5 ? 2 * progress * progress : 1 - (-2 * progress + 2) ** 2 / 2;
}

function describeZoomForKey(key, zoomLevel) {
  if (ZOOM_IN_KEYS.has(key)) return zoomLevel * ZOOM.STEP_FACTOR;
  return ZOOM_OUT_KEYS.has(key) ? zoomLevel / ZOOM.STEP_FACTOR : null;
}

function describeDepthClass(depth) {
  return `depth-${depth % DEPTH_COLOR_COUNT}`;
}

function describeCardTooltip(card) {
  return [card.path, card.arrayNote, "Click to zoom to it"].filter(Boolean).join("\n");
}

function describeDeepestLevelCount(cards) {
  let deepest = 0;
  for (const card of cards.values()) deepest = Math.max(deepest, card.depth);
  return deepest + 1;
}

function chooseInitialLevelCount(cards, deepestLevelCount) {
  const cardsPerLevel = new Array(deepestLevelCount).fill(0);
  for (const card of cards.values()) cardsPerLevel[card.depth]++;
  let levelCount = MIN_INITIAL_LEVEL_COUNT;
  let visibleCount = cardsPerLevel.slice(0, levelCount).reduce((total, count) => total + count, 0);
  while (levelCount < deepestLevelCount && visibleCount + cardsPerLevel[levelCount] <= INITIAL_VISIBLE_CARD_BUDGET) {
    visibleCount += cardsPerLevel[levelCount];
    levelCount++;
  }
  return levelCount;
}

function collectCardsToFold(cards, shownLevelCount) {
  const folded = new Set();
  for (const card of cards.values()) if (card.depth >= shownLevelCount) folded.add(card.id);
  return folded;
}

function listUnfoldedChildIds(card, foldedCardIds) {
  return card.childIds.filter((childId) => !foldedCardIds.has(childId));
}

function listBranchCardIds(cards, cardId) {
  return [cardId, ...cards.get(cardId).childIds.flatMap((childId) => listBranchCardIds(cards, childId))];
}

function describeBranchLevelCount(cards, cardId) {
  return Math.max(...listBranchCardIds(cards, cardId).map((branchCardId) => cards.get(branchCardId).depth + 1));
}

function countDescendantCards(cards, cardId) {
  return cards.get(cardId).childIds.reduce((total, childId) => total + 1 + countDescendantCards(cards, childId), 0);
}

function buildCards(rootShape) {
  const cards = new Map();
  addCard(cards, { id: ROOT_CARD_ID, parentId: null, depth: 0, title: "root", path: "$", shape: rootShape });
  return cards;
}

function addCard(cards, { id, parentId, depth, title, path, shape }) {
  const card = {
    id,
    parentId,
    depth,
    title,
    path,
    sizeLabel: describeSize(shape),
    kind: shape.kind,
    nodeIndex: shape.nodeIndex,
    arrayNote: "",
    rows: [],
    childIds: []
  };
  cards.set(id, card);
  const addChild = (childTitle, childPath, childShape) => {
    const childId = `${id}/${JSON.stringify(childTitle)}`;
    card.childIds.push(childId);
    addCard(cards, { id: childId, parentId: id, depth: depth + 1, title: childTitle, path: childPath, shape: childShape });
    return childId;
  };
  if (shape.kind === SHAPE_KIND.OBJECT) {
    card.rows = describeObjectRows(shape, path, addChild);
    return;
  }
  if (shape.kind === SHAPE_KIND.VALUE) {
    card.rows = [describeValueRow("value", shape, null)];
    return;
  }
  card.arrayNote = describeArrayNote(shape);
  card.rows = describeArrayRows(shape, path, addChild);
}

function describeSize(shape) {
  if (shape.kind === SHAPE_KIND.ARRAY) return `[${NUMBER_FORMAT.format(shape.longestArrayLength)}]`;
  if (shape.kind === SHAPE_KIND.OBJECT) return `{${NUMBER_FORMAT.format(shape.fields.length)}}`;
  return "";
}

function describeObjectRows(shape, path, addChild) {
  const rows = shape.fields.map((field) => {
    const key = decodeRawStringContent(field.key);
    const presence = { presentCount: field.presentCount, totalCount: shape.objectCount, isOptional: field.isOptional };
    const childPath = `${path}${formatPathKey(key)}`;
    if (field.shape.kind === SHAPE_KIND.VALUE) return describeValueRow(key, field.shape, presence);
    return describeLinkRow(key, field.shape, presence, addChild(key, childPath, field.shape));
  });
  if (shape.hiddenFieldCount > 0) rows.push(placeholderRow(`… ${NUMBER_FORMAT.format(shape.hiddenFieldCount)} more keys not shown`));
  if (rows.length === 0) rows.push(placeholderRow("empty object"));
  return rows;
}

function describeArrayRows(shape, path, addChild) {
  const { element } = shape;
  const itemPath = `${path}[0]`;
  if (!element) return [placeholderRow("empty array")];
  if (element.kind === SHAPE_KIND.OBJECT) return describeObjectRows(element, itemPath, addChild);
  if (element.kind === SHAPE_KIND.VALUE) return [describeValueRow("[0]", element, null)];
  return [describeLinkRow("[0]", element, null, addChild("[0]", itemPath, element))];
}

function describeArrayNote(shape) {
  const items = NUMBER_FORMAT.format(shape.itemTotal);
  const itemWord = shape.itemTotal === 1 ? "item" : "items";
  if (!shape.element) return shape.arrayCount > 1 ? `Empty in all ${NUMBER_FORMAT.format(shape.arrayCount)} arrays` : "Empty array";
  const subject = shape.element.kind === SHAPE_KIND.OBJECT ? "One item shown, with every key found in" : "One sample item from";
  if (shape.arrayCount > 1) return `${subject} ${items} ${itemWord} across ${NUMBER_FORMAT.format(shape.arrayCount)} arrays`;
  return shape.itemTotal === 1 ? "Array with 1 item" : `${subject} all ${items} ${itemWord}`;
}

function describeValueRow(key, shape, presence) {
  return { ...describeRowBase(key, shape, presence), sample: shape.sample };
}

function describeLinkRow(key, shape, presence, childCardId) {
  const isArray = shape.kind === SHAPE_KIND.ARRAY;
  return { ...describeRowBase(key, shape, presence), childCardId, isArray, summary: describeSize(shape) };
}

function describeRowBase(key, shape, presence) {
  const isOptional = presence?.isOptional ?? false;
  const presenceHint = isOptional
    ? `Present in ${NUMBER_FORMAT.format(presence.presentCount)} of ${NUMBER_FORMAT.format(presence.totalCount)} items`
    : "";
  return { key, isOptional, presenceHint, typeNames: shape.typeNames, nodeIndex: shape.nodeIndex ?? -1, childCardId: null };
}

function placeholderRow(text) {
  return { isPlaceholder: true, text };
}

function renderSample(sample) {
  if (!sample) return html`<span class="value is-null">—</span>`;
  const text = sample.isTruncated ? `${sample.text}…` : sample.text;
  return html`<span class="value is-${sample.typeName}" title=${text}>${text}</span>`;
}

function formatPathKey(key) {
  return /^[A-Za-z_$][\w$]*$/.test(key) ? `.${key}` : `[${JSON.stringify(key)}]`;
}

customElements.define("json-canvas-view", JsonCanvasView);
