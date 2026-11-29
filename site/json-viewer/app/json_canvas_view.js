import{LitElement as U,html as d,css as K,nothing as v}from"lit";import{decodeRawStringContent as W}from"./json_index.js";import{SHAPE_KIND as g}from"./json_shape.js";import{boxSizingStyles as q,jsonTokenStyles as J}from"./shared_styles.js";const C="$",x=16,T=.5,Q=4,tt=1400,_=5,et=60,ot=2,z=1,O=Number.POSITIVE_INFINITY,u=Object.freeze({FLOOR:.02,MAX:2.5,NATURAL:1,STEP_FACTOR:1.25,WHEEL_SENSITIVITY:.002}),L=Object.freeze({READABLE_ZOOM:1,MARGIN_PX:40,ANIMATION_MILLISECONDS:420}),b=Object.freeze({LEVEL_GAP_PX:84,SIBLING_GAP_PX:14,COLUMN_GAP_PX:36,LINK_BEND_FRACTION:.6}),I=Object.freeze({MIN_FACTOR:.08,MAX_FACTOR:12,COARSE_STEPS:16,REFINE_STEPS:8}),N=Object.freeze({PATIENCE:3,HEIGHT_LIMIT_ITERATIONS:24}),S=Object.freeze({READABLE_ZOOM:.55,PADDING_PX:12}),it=new Set(["+","="]),st=new Set(["-","_"]),nt="0",rt=new Set(["Enter"," "]),lt=["shape","viewportSize","foldedCardIds","areValuesShown"],m=new Intl.NumberFormat,at="http://www.w3.org/2000/svg";export class JsonCanvasView extends U{static properties={shape:{attribute:!1},selectedNodeIndex:{type:Number},placeholderText:{type:String},viewportSize:{state:!0},zoomLevel:{state:!0},minZoomLevel:{state:!0},foldedCardIds:{state:!0},shownLevelCount:{state:!0},areValuesShown:{state:!0}};static styles=[q,J,K`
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
  `];#t=null;#d=null;#o=null;#x=null;#e=new Map;#n=1;#a=new Map;#y=1;#u=null;#i=!0;#h={width:0,height:0};#C=1;#l=0;#p=0;#f=null;#r=!1;#L=new ResizeObserver(()=>this.#O());constructor(){super(),this.shape=null,this.selectedNodeIndex=-1,this.placeholderText="",this.viewportSize={width:0,height:0},this.zoomLevel=u.NATURAL,this.minZoomLevel=u.NATURAL,this.foldedCardIds=new Set,this.shownLevelCount=O,this.areValuesShown=!0}firstUpdated(){this.#t=this.renderRoot.querySelector(".viewport"),this.#d=this.renderRoot.querySelector(".stage"),this.#o=this.renderRoot.querySelector(".world"),this.#x=this.renderRoot.querySelector(".links"),this.#t.addEventListener("click",t=>this.#at(t),{capture:!0}),this.#t.addEventListener("wheel",t=>this.#ot(t),{passive:!1}),this.#t.addEventListener("gesturestart",t=>this.#it(t)),this.#t.addEventListener("gesturechange",t=>this.#st(t)),this.#L.observe(this.#t),this.#O()}disconnectedCallback(){super.disconnectedCallback(),this.#L.disconnect(),cancelAnimationFrame(this.#l),clearTimeout(this.#p)}willUpdate(t){t.has("shape")&&(this.#e=this.shape?kt(this.shape):new Map,this.#n=St(this.#e),this.#S(At(this.#e,this.#n)),this.#i=!0)}updated(t){if(t.has("zoomLevel")&&this.#N(),!this.#o||this.#e.size===0||this.viewportSize.width===0||!lt.some(s=>t.has(s))&&!this.#i)return;const i=this.#i;this.#i=!1,this.#J({shouldFit:i})}render(){const t=this.#e.size===0;return d`
      <div class="viewport" tabindex="0"
        aria-label="JSON structure map. Each box is an object or array; lines lead from a key to the box it holds. Click a name to zoom to it, and the fold buttons to hide or show a branch. Drag or scroll to move around. Pinch, Ctrl or Cmd with the scroll wheel, or the plus and minus keys zoom in and out, and 0 shows everything."
        @pointerdown=${this.#rt} @pointermove=${this.#lt}
        @pointerup=${this.#M} @pointercancel=${this.#M} @keydown=${this.#nt}>
        <div class="stage">
          <div class="world">
            <svg class="links" aria-hidden="true"></svg>
            ${t?v:this.#V().map(e=>this.#X(e))}
          </div>
        </div>
      </div>
      ${t&&this.placeholderText?d`<div class="placeholder">${this.placeholderText}</div>`:v}
      ${t?v:this.#P()}
      ${t?v:this.#F()}
    `}focusCanvas(){this.#t?.focus({preventScroll:!0})}zoomIn(){this.#b(this.zoomLevel*u.STEP_FACTOR)}zoomOut(){this.#b(this.zoomLevel/u.STEP_FACTOR)}zoomToFit(){this.#o&&this.#T({zoom:this.minZoomLevel,centerX:(this.viewportSize.width/2-x)/this.minZoomLevel,centerY:(this.viewportSize.height/2-x)/this.minZoomLevel})}#P(){const t=this.shownLevelCount>=this.#n,e=t?"All":`${this.shownLevelCount} of ${this.#n}`;return d`<div class="floating-controls map-controls" role="group" aria-label="What the map shows">
      <span class="control-label">Levels</span>
      <button class="control-button" title="Show one level less" aria-label="Show one level less"
        ?disabled=${this.shownLevelCount<=z} @click=${()=>this.#$(-1)}>−</button>
      <span class="control-button control-value" aria-live="polite">${e}</span>
      <button class="control-button" title="Show one level more" aria-label="Show one level more"
        ?disabled=${t} @click=${()=>this.#$(1)}>+</button>
      <button class="control-button" title="Unfold every branch" ?disabled=${t&&this.foldedCardIds.size===0}
        @click=${()=>this.#A(O)}>Expand all</button>
      <button class="control-button" aria-pressed=${String(this.areValuesShown)}
        title="Show or hide plain values, leaving only the nested structure"
        @click=${this.#B}>Values ${this.areValuesShown?"on":"off"}</button>
    </div>`}#F(){const t=this.zoomLevel<=this.minZoomLevel;return d`<div class="floating-controls zoom-controls" role="group" aria-label="Zoom">
      <button class="control-button" title="Zoom out (−)" aria-label="Zoom out" ?disabled=${t}
        @click=${this.zoomOut}>−</button>
      <button class="control-button control-value" title="Show everything (0)" aria-label="Zoom out to show everything"
        ?disabled=${t} @click=${this.zoomToFit}>${Math.round(this.zoomLevel*100)}%</button>
      <button class="control-button" title="Zoom in (+)" aria-label="Zoom in" ?disabled=${this.zoomLevel>=u.MAX}
        @click=${this.zoomIn}>+</button>
    </div>`}#X(t){const e=t.kind===g.ARRAY,i=t.nodeIndex===this.selectedNodeIndex,s=this.areValuesShown?t.rows:t.rows.filter(l=>l.childCardId),n=t.rows.length-s.length,r=["card",Lt(t.depth),e?"is-array":""].join(" ");return d`
      <section class=${r} data-card-id=${t.id}>
        <span class="far-label">${t.title}</span>
        <header class="card-header ${i?"is-selected":""}" role="button" tabindex="0"
          title=${It(t)}
          @click=${()=>this.#k(t)} @keydown=${l=>this.#j(l,t)}>
          <span class="card-title">${t.title}</span>
          ${t.sizeLabel?d`<span class="size-label ${e?"is-array":""}">${t.sizeLabel}</span>`:v}
        </header>
        ${s.length>0||n>0?d`<div class="rows">
          ${s.map(l=>this.#Z(l,t))}
          ${n>0?d`<div class="row hidden-values-row">+ ${m.format(n)} values</div>`:v}
        </div>`:v}
      </section>
    `}#Z(t,e){if(t.isPlaceholder)return d`<div class="row muted-row">${t.text}</div>`;if(t.childCardId)return this.#D(t,e);const i=t.nodeIndex!==-1&&t.nodeIndex===this.selectedNodeIndex,s=t.typeNames.length>1?d`<span class="type-hint">${t.typeNames.join(" | ")}</span>`:v;return d`<div class="row ${i?"is-selected":""}" title=${t.presenceHint}
      @click=${()=>this.#H(t,e)}>
      ${this.#I(t)}${zt(t.sample)}${s}
    </div>`}#D(t,e){const i=t.nodeIndex!==-1&&t.nodeIndex===this.selectedNodeIndex,s=this.foldedCardIds.has(t.childCardId),n=s?D(this.#e,t.childCardId)+1:0,r=s?`Unfold ${t.key} (${m.format(n)} boxes hidden)`:`Fold ${t.key}`;return d`<div class="row link-row ${i?"is-selected":""}" data-child-id=${t.childCardId}
      title=${t.presenceHint||"Click to go to it"} @click=${()=>this.#Y(t)}>
      ${this.#I(t)}<span class="size-label ${t.isArray?"is-array":""}">${t.summary}</span>
      <button class="fold-toggle ${s?"is-folded":""}" title=${r} aria-label=${r}
        aria-expanded=${String(!s)} @click=${l=>this.#G(l,t.childCardId)}>
        ${s?`+${m.format(n)}`:"\u2212"}</button>
    </div>`}#I(t){return d`<span class="key">${t.key}</span>${t.isOptional?d`<span class="optional-mark" title=${t.presenceHint}>?</span>`:v}<span class="colon">:</span>`}#V(){const t=[],e=i=>{t.push(i);for(const s of Z(i,this.foldedCardIds))e(this.#e.get(s))};return e(this.#e.get(C)),t}#S(t){this.shownLevelCount=Math.min(t,this.#n),this.foldedCardIds=$t(this.#e,this.shownLevelCount)}#A(t){this.#S(t),this.#i=!0}#$(t){const e=Math.min(this.shownLevelCount,this.#n);this.#A(Math.max(z,e+t))}#B(){this.areValuesShown=!this.areValuesShown,this.#i=!0}#G(t,e){t.stopPropagation(),this.#E(e,!this.foldedCardIds.has(e))}#E(t,e){if(this.foldedCardIds.has(t)===e)return;const i=new Set(this.foldedCardIds);if(e)i.add(t);else for(const n of $(this.#e,t))i.delete(n);const s=this.#e.get(t).parentId;this.#u=this.#q(s),this.foldedCardIds=i,e||(this.shownLevelCount=Math.max(this.shownLevelCount,Et(this.#e,t)))}async#Y(t){this.#g(t.nodeIndex),this.#E(t.childCardId,!1),await this.updateComplete,this.#m(this.#e.get(t.childCardId))}#H(t,e){this.#g(t.nodeIndex),this.zoomLevel<L.READABLE_ZOOM&&this.#m(e)}#j(t,e){t.target!==t.currentTarget||!rt.has(t.key)||(t.preventDefault(),this.#k(e))}#k(t){this.#g(t.nodeIndex),this.#m(t)}#m(t){const e=this.#z(t.id),i=this.#a.get(t.id);if(!e||!i)return;const s=Math.min(u.MAX,Math.max(this.zoomLevel,L.READABLE_ZOOM));if(s===this.zoomLevel&&this.#U(e)){this.#_(t.id);return}const n=this.viewportSize.width/s,r=this.viewportSize.height/s,l=L.MARGIN_PX/s;this.#T({zoom:s,centerX:X(i.x,i.width,n,l),centerY:X(i.y,i.height,r,l)}).then(()=>this.#_(t.id))}#U(t){const e=t.getBoundingClientRect(),i=this.#t.getBoundingClientRect();return e.left>=i.left&&e.right<=i.right&&e.top>=i.top&&e.bottom<=i.bottom}#T(t){cancelAnimationFrame(this.#l);const e={zoom:this.zoomLevel,...this.#K()},i=performance.now();return new Promise(s=>{const n=r=>{const l=Math.min(1,(r-i)/L.ANIMATION_MILLISECONDS),a=yt(l);this.#W({zoom:e.zoom*(t.zoom/e.zoom)**a,centerX:e.centerX+(t.centerX-e.centerX)*a,centerY:e.centerY+(t.centerY-e.centerY)*a}),l<1?this.#l=requestAnimationFrame(n):s()};this.#l=requestAnimationFrame(n)})}#c(){cancelAnimationFrame(this.#l)}#K(){const t=this.#s();return{centerX:(this.#t.scrollLeft+this.viewportSize.width/2-t.x)/this.zoomLevel,centerY:(this.#t.scrollTop+this.viewportSize.height/2-t.y)/this.zoomLevel}}#W({zoom:t,centerX:e,centerY:i}){const s=this.#s();this.zoomLevel=t,this.#v(t),this.#t.scrollLeft=e*t+s.x-this.viewportSize.width/2,this.#t.scrollTop=i*t+s.y-this.viewportSize.height/2}#g(t){t!==-1&&this.dispatchEvent(new CustomEvent("node-select",{detail:{nodeIndex:t},bubbles:!0,composed:!0}))}#_(t){for(const i of this.renderRoot.querySelectorAll(".is-flashing"))i.classList.remove("is-flashing");const e=this.#z(t);e&&(e.classList.add("is-flashing"),clearTimeout(this.#p),this.#p=setTimeout(()=>e.classList.remove("is-flashing"),tt))}#z(t){return this.renderRoot.querySelector(`[data-card-id="${CSS.escape(t)}"]`)}#O(){if(!this.#t)return;const{clientWidth:t,clientHeight:e}=this.#t;t===this.viewportSize.width&&e===this.viewportSize.height||(this.zoomLevel<=this.minZoomLevel&&(this.#i=!0),this.viewportSize={width:t,height:e})}#q(t){const e=this.#a.get(t);if(!e||!this.#t)return null;const i=this.#s();return{cardId:t,screenX:e.x*this.zoomLevel+i.x-this.#t.scrollLeft,screenY:e.y*this.zoomLevel+i.y-this.#t.scrollTop}}#J({shouldFit:t}){const e=ht(this.#o),i={cards:this.#e,measured:e,foldedCardIds:this.foldedCardIds};t&&(this.#y=ct(this.#e,e,this.foldedCardIds,this.#R()));const s=dt({...i,aspect:this.#y});for(const[n,r]of s.boxes){const l=e.get(n);xt(l.element,r),wt(l.element,l)}vt(this.#x,s),this.#a=s.boxes,this.#h={width:s.width,height:s.height},this.#o.style.width=`${s.width}px`,this.#o.style.height=`${s.height}px`,this.minZoomLevel=this.#tt(this.#h),(t||this.zoomLevel<this.minZoomLevel)&&(this.zoomLevel=this.minZoomLevel),this.#v(this.zoomLevel),this.#N(),t?this.#et():this.#Q()}#Q(){const t=this.#u;this.#u=null;const e=t&&this.#a.get(t.cardId);if(!e)return;const i=this.#s();this.#t.scrollLeft=e.x*this.zoomLevel+i.x-t.screenX,this.#t.scrollTop=e.y*this.zoomLevel+i.y-t.screenY}#N(){if(!this.#o)return;const t=this.zoomLevel<S.READABLE_ZOOM;this.#o.classList.toggle("is-far",t);const e=S.READABLE_ZOOM/this.zoomLevel;this.#o.style.setProperty("--far-label-scale",String(e))}#R(){return{width:Math.max(1,this.viewportSize.width-x*2),height:Math.max(1,this.viewportSize.height-x*2)}}#tt(t){const e=F(t,this.#R());return Math.min(u.NATURAL,Math.max(u.FLOOR,e))}#v(t){const e=this.#s();this.#o.style.transform=`translate(${e.x}px, ${e.y}px) scale(${t})`,this.#d.style.width=`${this.#h.width*t+e.x*2}px`,this.#d.style.height=`${this.#h.height*t+e.y*2}px`}#s(){return{x:Math.round(this.viewportSize.width*T),y:Math.round(this.viewportSize.height*T)}}#et(){const t=this.#s();this.#t.scrollLeft=t.x-x,this.#t.scrollTop=t.y-x}#ot(t){!t.ctrlKey&&!t.metaKey||(t.preventDefault(),this.#c(),this.#w(this.zoomLevel*Math.exp(-t.deltaY*u.WHEEL_SENSITIVITY),t))}#it(t){t.preventDefault(),this.#c(),this.#C=this.zoomLevel}#st(t){t.preventDefault(),this.#w(this.#C*t.scale,t)}#nt(t){if(t.altKey)return;if(t.key===nt){t.preventDefault(),this.zoomToFit();return}const e=Ct(t.key,this.zoomLevel);e!==null&&(t.preventDefault(),this.#b(e))}#b(t){const e=this.#t.getBoundingClientRect();this.#w(t,{clientX:e.left+e.width/2,clientY:e.top+e.height/2})}#w(t,{clientX:e,clientY:i}){this.#c();const s=Math.min(u.MAX,Math.max(this.minZoomLevel,t));if(s===this.zoomLevel)return;const n=this.#t.getBoundingClientRect(),r=e-n.left,l=i-n.top,a=this.#s(),h=(this.#t.scrollLeft+r-a.x)/this.zoomLevel,p=(this.#t.scrollTop+l-a.y)/this.zoomLevel;this.zoomLevel=s,this.#v(s),this.#t.scrollLeft=h*s+a.x-r,this.#t.scrollTop=p*s+a.y-l}#rt(t){if(t.pointerType!=="mouse"||t.button!==0)return;this.#c(),this.#r=!1;const{scrollLeft:e,scrollTop:i}=this.#t;this.#f={pointerId:t.pointerId,startX:t.clientX,startY:t.clientY,scrollLeft:e,scrollTop:i}}#lt(t){const e=this.#f;if(!e||e.pointerId!==t.pointerId)return;const i=t.clientX-e.startX,s=t.clientY-e.startY;!this.#r&&Math.hypot(i,s)<Q||(this.#r||(this.#r=!0,this.#t.setPointerCapture(t.pointerId),this.#t.classList.add("is-panning")),this.#t.scrollLeft=e.scrollLeft-i,this.#t.scrollTop=e.scrollTop-s)}#M(){this.#f=null,this.#t.classList.remove("is-panning")}#at(t){this.#r&&(this.#r=!1,t.stopPropagation(),t.preventDefault())}}function ht(o){const t=new Map;for(const e of o.querySelectorAll(":scope > .card")){const i=new Map;for(const r of e.querySelectorAll(".link-row"))i.set(r.dataset.childId,r.offsetTop+r.offsetHeight/2);const s=e.querySelector(".card-header"),n=e.querySelector(".card-title");t.set(e.dataset.cardId,{element:e,width:e.offsetWidth,height:e.offsetHeight,headerCenter:s.offsetTop+s.offsetHeight/2,titleWidth:n.offsetWidth+S.PADDING_PX,titleHeight:s.offsetHeight,linkRowCenters:i})}return t}function ct(o,t,e,i){const s=i.width/i.height,n=w=>{const y=s*w,j=A(C,{cards:o,measured:t,foldedCardIds:e,aspect:y});return{aspect:y,scale:F(j,i)}},r=M(I.MIN_FACTOR,I.MAX_FACTOR,I.COARSE_STEPS),l=r.map(n),a=P(l,w=>w.scale),h=r[Math.max(0,a-1)],p=r[Math.min(r.length-1,a+1)],f=M(h,p,I.REFINE_STEPS).map(n),c=[...l,...f];return c[P(c,w=>w.scale)].aspect}function dt({cards:o,measured:t,foldedCardIds:e,aspect:i}){const s=A(C,{cards:o,measured:t,foldedCardIds:e,aspect:i}),n=new Map,r=[],l=(a,h)=>{const p=t.get(a.cardId),f={x:h.x,y:h.y,width:p.width,height:p.height};n.set(a.cardId,f);for(const c of a.children){const w={x:h.x+c.offset.x,y:h.y+c.offset.y};l(c.subtree,w);const y=o.get(c.subtree.cardId).depth;r.push(gt({parent:f,parentSize:p,child:n.get(c.subtree.cardId),childId:c.subtree.cardId,measured:t,depth:y}))}};return l(s,{x:0,y:0}),{boxes:n,links:r,width:s.width,height:s.height}}function A(o,t){const{cards:e,measured:i,foldedCardIds:s,aspect:n}=t,r=i.get(o),l=Z(e.get(o),s).map(f=>A(f,t));if(l.length===0)return{cardId:o,width:r.width,height:r.height,children:[]};const a=ut(l,n),h=r.width+b.LEVEL_GAP_PX,p=l.map(f=>{const c=a.positions.get(f);return{subtree:f,offset:{x:h+c.x,y:c.y}}});return{cardId:o,width:h+a.width,height:Math.max(r.height,a.height),children:p}}function ut(o,t){let e=null,i=0;for(let s=1;s<=o.length;s++){const n=pt(o,s),r=Math.max(n.width,n.height*t);if(!e||r<e.score)e={...n,score:r},i=0;else if(++i>=N.PATIENCE)break;if(n.columnCount<s)break}return e}function pt(o,t){const e=R(o,ft(o,t)),i=new Map;let s=0,n=0;for(const r of e){let l=0,a=0;for(const h of r)i.set(h,{x:s,y:l}),l+=h.height+b.SIBLING_GAP_PX,a=Math.max(a,h.width);n=Math.max(n,l-b.SIBLING_GAP_PX),s+=a+b.COLUMN_GAP_PX}return{positions:i,columnCount:e.length,width:s-b.COLUMN_GAP_PX,height:n}}function ft(o,t){let e=Math.max(...o.map(s=>s.height)),i=mt(o);for(let s=0;s<N.HEIGHT_LIMIT_ITERATIONS&&i-e>1;s++){const n=(e+i)/2;R(o,n).length<=t?i=n:e=n}return i}function R(o,t){const e=[[]];let i=0;for(const s of o){const n=e[e.length-1],r=n.length===0?s.height:i+b.SIBLING_GAP_PX+s.height;if(n.length>0&&r>t){e.push([s]),i=s.height;continue}n.push(s),i=r}return e}function mt(o){return o.reduce((t,e)=>t+e.height,0)+b.SIBLING_GAP_PX*(o.length-1)}function gt({parent:o,parentSize:t,child:e,childId:i,measured:s,depth:n}){const r=o.y+(t.linkRowCenters.get(i)??t.headerCenter);return{depth:n,start:{x:o.x+o.width,y:r},end:{x:e.x,y:e.y+s.get(i).headerCenter}}}function vt(o,t){o.setAttribute("width",String(t.width)),o.setAttribute("height",String(t.height)),o.replaceChildren(...t.links.map(e=>{const i=document.createElementNS(at,"path");return i.setAttribute("d",bt(e)),i.setAttribute("stroke",`var(--depth-${e.depth%_})`),i}))}function bt({start:o,end:t}){const e=b.LEVEL_GAP_PX*b.LINK_BEND_FRACTION;return`M${o.x},${o.y} C${o.x+e},${o.y} ${t.x-e},${t.y} ${t.x},${t.y}`}function wt(o,t){const e=Math.min(t.width/t.titleWidth,t.height/t.titleHeight);o.style.setProperty("--far-label-fit",String(Math.max(1,e)))}function M(o,t,e){const i=t/o;return Array.from({length:e},(s,n)=>o*i**(n/(e-1)))}function P(o,t){return o.reduce((e,i,s)=>t(i)>t(o[e])?s:e,0)}function xt(o,{x:t,y:e}){o.style.left=`${t}px`,o.style.top=`${e}px`}function F(o,t){return Math.min(t.width/o.width,t.height/o.height)}function X(o,t,e,i){return t+i*2<=e?o+t/2:o-i+e/2}function yt(o){return o<.5?2*o*o:1-(-2*o+2)**2/2}function Ct(o,t){return it.has(o)?t*u.STEP_FACTOR:st.has(o)?t/u.STEP_FACTOR:null}function Lt(o){return`depth-${o%_}`}function It(o){return[o.path,o.arrayNote,"Click to zoom to it"].filter(Boolean).join(`
`)}function St(o){let t=0;for(const e of o.values())t=Math.max(t,e.depth);return t+1}function At(o,t){const e=new Array(t).fill(0);for(const n of o.values())e[n.depth]++;let i=ot,s=e.slice(0,i).reduce((n,r)=>n+r,0);for(;i<t&&s+e[i]<=et;)s+=e[i],i++;return i}function $t(o,t){const e=new Set;for(const i of o.values())i.depth>=t&&e.add(i.id);return e}function Z(o,t){return o.childIds.filter(e=>!t.has(e))}function $(o,t){return[t,...o.get(t).childIds.flatMap(e=>$(o,e))]}function Et(o,t){return Math.max(...$(o,t).map(e=>o.get(e).depth+1))}function D(o,t){return o.get(t).childIds.reduce((e,i)=>e+1+D(o,i),0)}function kt(o){const t=new Map;return V(t,{id:C,parentId:null,depth:0,title:"root",path:"$",shape:o}),t}function V(o,{id:t,parentId:e,depth:i,title:s,path:n,shape:r}){const l={id:t,parentId:e,depth:i,title:s,path:n,sizeLabel:B(r),kind:r.kind,nodeIndex:r.nodeIndex,arrayNote:"",rows:[],childIds:[]};o.set(t,l);const a=(h,p,f)=>{const c=`${t}/${JSON.stringify(h)}`;return l.childIds.push(c),V(o,{id:c,parentId:t,depth:i+1,title:h,path:p,shape:f}),c};if(r.kind===g.OBJECT){l.rows=G(r,n,a);return}if(r.kind===g.VALUE){l.rows=[E("value",r,null)];return}l.arrayNote=_t(r),l.rows=Tt(r,n,a)}function B(o){return o.kind===g.ARRAY?`[${m.format(o.longestArrayLength)}]`:o.kind===g.OBJECT?`{${m.format(o.fields.length)}}`:""}function G(o,t,e){const i=o.fields.map(s=>{const n=W(s.key),r={presentCount:s.presentCount,totalCount:o.objectCount,isOptional:s.isOptional},l=`${t}${Ot(n)}`;return s.shape.kind===g.VALUE?E(n,s.shape,r):Y(n,s.shape,r,e(n,l,s.shape))});return o.hiddenFieldCount>0&&i.push(k(`\u2026 ${m.format(o.hiddenFieldCount)} more keys not shown`)),i.length===0&&i.push(k("empty object")),i}function Tt(o,t,e){const{element:i}=o,s=`${t}[0]`;return i?i.kind===g.OBJECT?G(i,s,e):i.kind===g.VALUE?[E("[0]",i,null)]:[Y("[0]",i,null,e("[0]",s,i))]:[k("empty array")]}function _t(o){const t=m.format(o.itemTotal),e=o.itemTotal===1?"item":"items";if(!o.element)return o.arrayCount>1?`Empty in all ${m.format(o.arrayCount)} arrays`:"Empty array";const i=o.element.kind===g.OBJECT?"One item shown, with every key found in":"One sample item from";return o.arrayCount>1?`${i} ${t} ${e} across ${m.format(o.arrayCount)} arrays`:o.itemTotal===1?"Array with 1 item":`${i} all ${t} ${e}`}function E(o,t,e){return{...H(o,t,e),sample:t.sample}}function Y(o,t,e,i){const s=t.kind===g.ARRAY;return{...H(o,t,e),childCardId:i,isArray:s,summary:B(t)}}function H(o,t,e){const i=e?.isOptional??!1,s=i?`Present in ${m.format(e.presentCount)} of ${m.format(e.totalCount)} items`:"";return{key:o,isOptional:i,presenceHint:s,typeNames:t.typeNames,nodeIndex:t.nodeIndex??-1,childCardId:null}}function k(o){return{isPlaceholder:!0,text:o}}function zt(o){if(!o)return d`<span class="value is-null">—</span>`;const t=o.isTruncated?`${o.text}\u2026`:o.text;return d`<span class="value is-${o.typeName}" title=${t}>${t}</span>`}function Ot(o){return/^[A-Za-z_$][\w$]*$/.test(o)?`.${o}`:`[${JSON.stringify(o)}]`}customElements.define("json-canvas-view",JsonCanvasView);
