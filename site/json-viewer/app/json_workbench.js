import{LitElement as w,html as i,css as y,nothing as r}from"lit";import{JsonDocumentClient as x}from"./json_document_client.js";import{boxSizingStyles as S,toolbarStyles as $}from"./shared_styles.js";import"./json_source_pane.js";import"./json_tree_view.js";import"./json_canvas_view.js";import{canvasIcon as I,expandAllIcon as T,collapseAllIcon as C,openFileIcon as N,wrapLinesIcon as A,copyIcon as k,downloadIcon as L,clearIcon as M}from"./toolbar_icons.js";import"./json_search_bar.js";import{createSampleText as D,SAMPLE_KIND as p}from"./sample_documents.js";const E=16e6,R=2e5,P=5e6,m=Object.freeze({SMALL:120,MEDIUM:350,LARGE:800}),c=Object.freeze({DEFAULT:42,MIN:20,MAX:80,KEYBOARD_STEP:4}),b="json-viewer-split-percent",q=1800,F="  ",O="",o=Object.freeze({VALID:"valid",INVALID:"invalid",EMPTY:"empty"}),u=new Intl.NumberFormat;export class JsonWorkbench extends w{static properties={documentState:{state:!0},rowCount:{state:!0},layoutRevision:{state:!0},selectedNode:{state:!0},search:{state:!0},searchAvailability:{state:!0},isSourceDetached:{state:!0},isSourceWrapped:{state:!0},splitPercent:{state:!0},notice:{state:!0},isDraggingFile:{state:!0},isCanvasOpen:{state:!0},documentShape:{state:!0}};static styles=[S,$,y`
    :host {
      display: flex;
      flex-direction: column;
      min-height: 0;
      overflow: hidden;
      background: var(--bg);
      font: 0.9rem/1.4 system-ui, -apple-system, "Segoe UI", sans-serif;
    }

    .panes {
      position: relative;
      flex: 1;
      min-height: 0;
      display: grid;
      grid-template-columns: minmax(0, var(--split-percent)) 6px minmax(0, 1fr);
    }

    .pane {
      container-type: inline-size;
      display: flex;
      flex-direction: column;
      min-width: 0;
      min-height: 0;
      background: var(--surface);
    }

    .pane-header {
      display: flex;
      align-items: center;
      gap: 0.4rem;
      min-height: 2.75rem;
      padding: 0.4rem 0.6rem;
      border-bottom: 1px solid var(--line);
      overflow-x: auto;
      scrollbar-width: none;
    }

    .pane-title {
      margin: 0 0.4rem 0 0.2rem;
      font: 600 0.72rem var(--mono);
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--muted);
    }

    .canvas-dialog {
      width: 100vw;
      max-width: none;
      height: 100dvh;
      max-height: none;
      margin: 0;
      padding: 0;
      border: 0;
      background: var(--bg);
      color: var(--text);
    }

    .canvas-dialog[open] {
      display: flex;
      flex-direction: column;
    }

    .canvas-dialog::backdrop {
      background: rgb(0 0 0 / 0.6);
    }

    .canvas-header {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      flex-wrap: nowrap;
      min-height: 3rem;
      padding: 0.45rem 0.75rem;
      border-bottom: 1px solid var(--line);
      background: var(--surface);
    }

    .canvas-title {
      margin: 0 0.5rem 0 0.2rem;
      font-size: 1rem;
      white-space: nowrap;
    }

    .canvas-file {
      color: var(--muted);
      font: 0.78rem var(--mono);
      white-space: nowrap;
    }

    .canvas-legend {
      flex: 0 1 auto;
      min-width: 0;
      overflow: hidden;
      display: inline-flex;
      align-items: center;
      gap: 0.9rem;
      margin-left: 0.5rem;
      color: var(--muted);
      font-size: 0.78rem;
      white-space: nowrap;
    }

    .legend-array {
      color: var(--accent);
      font: 700 0.85rem var(--mono);
    }

    .legend-optional {
      color: var(--accent);
      font: 700 0.85rem var(--mono);
    }

    .header-spacer {
      flex: 1;
    }

    .canvas-path-bar {
      position: absolute;
      left: 0.75rem;
      bottom: 0.75rem;
      display: flex;
      align-items: center;
      gap: 0.6rem;
      width: fit-content;
      max-width: calc(100% - 10.75rem);
      padding: 0.35rem 0.4rem 0.35rem 0.75rem;
      border: 1px solid var(--line);
      border-radius: 8px;
      background: var(--surface-raised);
      box-shadow: 0 4px 14px rgb(0 0 0 / 0.18);
    }

    .canvas-path {
      min-width: 0;
      color: var(--text);
      font: 0.8rem/1.4 var(--mono);
      overflow-wrap: anywhere;
      user-select: text;
    }

    .canvas-path-bar .tool-button {
      flex: none;
    }

    .canvas-body {
      position: relative;
      flex: 1;
      min-height: 0;
      display: flex;
    }

    .canvas-body json-canvas-view {
      flex: 1;
    }

    .pane-header json-search-bar {
      flex: 1;
      margin-left: 0.2rem;
    }

    .button-group {
      display: inline-flex;
      flex: none;
    }

    .button-group .tool-button:first-child {
      border-radius: 6px 0 0 6px;
    }

    .button-group .tool-button:last-child {
      margin-left: -1px;
      border-radius: 0 6px 6px 0;
    }

    .button-group .tool-button:hover:not(:disabled) {
      position: relative;
    }

    .pane-body {
      position: relative;
      flex: 1;
      min-height: 0;
      display: flex;
      flex-direction: column;
    }

    json-source-pane, json-tree-view {
      flex: 1;
      min-height: 0;
    }

    .splitter {
      cursor: col-resize;
      background: var(--line);
      touch-action: none;
    }

    .splitter:hover, .splitter:focus-visible {
      background: var(--accent);
      outline: none;
    }

    .stale-banner {
      padding: 0.35rem 0.75rem;
      border-bottom: 1px solid var(--line);
      background: rgb(250 204 21 / 0.12);
      color: var(--text);
      font-size: 0.8rem;
    }

    .match-context {
      display: flex;
      align-items: center;
      gap: 0.3rem;
      min-height: 1.9rem;
      padding: 0.2rem 0.6rem;
      border-bottom: 1px solid var(--line);
      background: var(--surface-raised);
      font: 0.78rem var(--mono);
      white-space: nowrap;
      overflow-x: auto;
      scrollbar-width: none;
    }

    .match-context-title {
      flex: none;
      color: var(--muted);
      font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
    }

    .trail-item {
      flex: none;
      display: inline-flex;
      gap: 0.4rem;
      padding: 0.1rem 0.4rem;
      border: 1px solid var(--line);
      border-radius: 4px;
      background: var(--surface);
      color: var(--text);
      font: inherit;
      cursor: pointer;
    }

    .trail-item:hover {
      border-color: var(--accent);
    }

    .trail-label {
      color: var(--accent);
    }

    .trail-label.is-preview {
      color: var(--muted);
    }

    .trail-separator {
      flex: none;
      color: var(--muted);
    }

    .status-bar {
      display: flex;
      align-items: center;
      gap: 1rem;
      min-height: 2rem;
      padding: 0.25rem 0.75rem;
      border-top: 1px solid var(--line);
      color: var(--muted);
      font: 0.75rem var(--mono);
      white-space: nowrap;
      overflow: hidden;
    }

    .status-chip {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
    }

    .status-dot {
      width: 0.5rem;
      height: 0.5rem;
      border-radius: 50%;
      background: var(--muted);
    }

    .status-dot.is-valid { background: var(--success); }
    .status-dot.is-invalid { background: #f87171; }

    .selected-path {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      color: var(--text);
      text-align: right;
    }

    .status-bar .tool-button {
      height: 1.5rem;
      font-size: 0.72rem;
    }

    .notice {
      color: var(--accent);
    }

    .drop-overlay {
      position: absolute;
      inset: 0;
      z-index: 5;
      display: grid;
      place-items: center;
      border: 2px dashed var(--accent);
      background: rgb(17 14 12 / 0.75);
      color: var(--text);
      font-size: 1.1rem;
      pointer-events: none;
    }

    .pane-header .tool-button {
      flex: none;
    }

    @container (max-width: 500px) {
      .pane-title { display: none; }
    }

    @container (max-width: 450px) {
      .is-optional-when-narrow { display: none; }
    }

    .sample-select {
      width: 5.2rem;
      appearance: none;
      text-overflow: ellipsis;
    }

    .file-input {
      display: none;
    }

    @media (max-width: 800px) {
      .panes {
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: minmax(0, 1fr) 1px minmax(0, 1.4fr);
      }

      .splitter {
        pointer-events: none;
      }

      .is-optional {
        display: none;
      }

      .pane-header {
        flex-wrap: wrap;
        overflow-x: visible;
      }

      .pane-header .tree-search {
        flex-basis: 100%;
        margin-left: 0;
      }

      .status-bar {
        gap: 0.5rem;
      }
    }
  `];#e=new x;#t="";#s="data.json";#n=0;#r=0;#l=0;#c=!1;#u=0;#p=e=>this.#Z(e);constructor(){super(),this.documentState={status:o.EMPTY},this.rowCount=0,this.layoutRevision=0,this.selectedNode=null,this.search=v(),this.searchAvailability={isAvailable:!0,reason:""},this.isSourceDetached=!1,this.isSourceWrapped=!0,this.splitPercent=V(),this.notice="",this.isDraggingFile=!1,this.isCanvasOpen=!1,this.documentShape=null,this.rowProvider=(e,t)=>this.#e.request("rows",{startRow:e,rowCount:t}),this.stickyRowProvider=(e,t)=>this.#e.request("stickyRows",{firstVisibleRow:e,maxStickyRows:t}),this.nodeTextProvider=async(e,t)=>(await this.#e.request("nodeText",{nodeIndex:e,part:t})).text,this.editHandler=e=>this.#G(e)}connectedCallback(){super.connectedCallback(),window.addEventListener("keydown",this.#p),this.#e.request("probeSearch").then(e=>{this.searchAvailability=e})}disconnectedCallback(){super.disconnectedCallback(),window.removeEventListener("keydown",this.#p)}render(){const e=this.documentState.status===o.VALID;return i`
      <div class="panes" style="--split-percent: ${this.splitPercent}%"
        @dragover=${this.#V} @dragleave=${this.#U} @drop=${this.#z}>
        <section class="pane" aria-label="JSON input">
          <div class="pane-header">
            <h2 class="pane-title">Input</h2>
            <button class="tool-button tool-button--icon" title="Open file" aria-label="Open file" @click=${this.#j}>${N}</button>
            <button class="tool-button" ?disabled=${!e} @click=${()=>this.#v(F)}>Format</button>
            <button class="tool-button" ?disabled=${!e} @click=${()=>this.#v(O)}>Minify</button>
            <button class="tool-button tool-button--icon" aria-pressed=${String(this.isSourceWrapped)} title="Wrap long lines" aria-label="Wrap long lines"
              @click=${()=>{this.isSourceWrapped=!this.isSourceWrapped}}>${A}</button>
            <span class="button-group is-optional is-optional-when-narrow" role="group" aria-label="Copy or download the input">
              <button class="tool-button tool-button--icon" title="Copy input" aria-label="Copy input"
                ?disabled=${!this.#t} @click=${this.#J}>${k}</button>
              <button class="tool-button tool-button--icon" title="Download as a file" aria-label="Download as a file"
                ?disabled=${!this.#t} @click=${this.#W}>${L}</button>
            </span>
            <select class="tool-button sample-select is-optional" aria-label="Load a sample" title="Load a sample" @change=${this.#F}>
              <option value="" selected disabled hidden>Sample</option>
              <option value=${p.SMALL}>Small: one bookshop</option>
              <option value=${p.LARGE}>Large: 1,000 orders, about 5 MB</option>
            </select>
            <button class="tool-button tool-button--icon" title="Clear the input" aria-label="Clear the input"
              ?disabled=${!this.#t} @click=${()=>this.#i("","data.json")}>${M}</button>
            <input class="file-input" type="file" accept=".json,application/json,text/plain" @change=${this.#_}>
          </div>
          <div class="pane-body">
            <json-source-pane .errorInfo=${this.documentState.status===o.INVALID?this.documentState.error:null}
              .isDetached=${this.isSourceDetached} .isWrapped=${this.isSourceWrapped} .detachedSummary=${`${this.#s} \xB7 ${f(this.#t.length)}`}
              @source-input=${this.#P} @attach-request=${this.#q}></json-source-pane>
          </div>
        </section>
        <div class="splitter" role="separator" aria-orientation="vertical" aria-label="Resize panes" tabindex="0"
          aria-valuemin=${c.MIN} aria-valuemax=${c.MAX} aria-valuenow=${Math.round(this.splitPercent)}
          @pointerdown=${this.#ae} @keydown=${this.#ie}></div>
        <section class="pane" aria-label="JSON tree">
          <div class="pane-header">
            <h2 class="pane-title">Tree</h2>
            <button class="tool-button tool-button--primary" ?disabled=${this.rowCount===0} title="See the whole structure on a full-screen canvas"
              @click=${this.#ee}>${I}Canvas</button>
            <span class="button-group" role="group" aria-label="Fold the tree">
              <button class="tool-button tool-button--icon" ?disabled=${this.rowCount===0} title="Expand all" aria-label="Expand all"
                @click=${()=>this.#g("expandAll")}>${T}</button>
              <button class="tool-button tool-button--icon" ?disabled=${this.rowCount===0} title="Collapse all" aria-label="Collapse all"
                @click=${()=>this.#g("collapseAll")}>${C}</button>
            </span>
            <json-search-bar class="tree-search" .resultLabel=${this.#R()} .hasResults=${this.search.nodeIndices.length>0}
              .isDisabled=${!this.searchAvailability.isAvailable} .disabledReason=${this.searchAvailability.reason||""}
              @search-change=${this.#H} @search-step=${this.#Q}></json-search-bar>
          </div>
          <div class="pane-body">
            ${this.documentState.status===o.INVALID&&this.documentState.hasPreviousDocument?i`<div class="stale-banner">The input has an error. Showing the last valid JSON.</div>`:r}
            ${this.#L()}
            ${this.#k()}
          </div>
        </section>
        ${this.isDraggingFile?i`<div class="drop-overlay">Drop a JSON file to open it</div>`:r}
      </div>
      ${this.#M()}
      ${this.#A()}
    `}#A(){return i`<dialog class="canvas-dialog" aria-label="JSON structure canvas" @close=${this.#se}>
      ${this.isCanvasOpen?i`
        <header class="canvas-header">
          <h2 class="canvas-title">Structure</h2>
          <span class="canvas-file">${this.#s}</span>
          <button class="tool-button" ?disabled=${!this.documentShape} title="Zoom out to show the whole structure (0)"
            @click=${()=>this.#N().zoomToFit()}>Show all</button>
          <span class="canvas-legend is-optional">
            <span>Lines lead from a key to the box it holds</span>
            <span><span class="legend-array">− +</span> fold or unfold a branch</span>
            <span><span class="legend-array">[ ]</span> array, shown as one merged item</span>
            <span><span class="legend-optional">?</span> key missing in some items</span>
          </span>
          <span class="header-spacer"></span>
          ${this.notice?i`<span class="notice">${this.notice}</span>`:r}
          <button class="tool-button" title="Close (Esc)" @click=${this.#te}>Close</button>
        </header>
        <div class="canvas-body">
          <json-canvas-view .shape=${this.documentShape?.root??null}
            .selectedNodeIndex=${this.selectedNode?this.selectedNode.nodeIndex:-1}
            .placeholderText=${this.documentShape?"":"Reading the structure\u2026"} @node-select=${this.#w}></json-canvas-view>
          ${this.selectedNode?i`<div class="canvas-path-bar">
            <span class="canvas-path">${this.selectedNode.path}</span>
            <button class="tool-button" @click=${this.#x}>Copy path</button>
          </div>`:r}
        </div>`:r}
    </dialog>`}#k(){const e=this.documentState.status===o.VALID;return i`<json-tree-view .rowCount=${this.rowCount} .layoutRevision=${this.layoutRevision}
              .selectedNodeIndex=${this.selectedNode?this.selectedNode.nodeIndex:-1}
              .highlightQuery=${this.search.query} .isHighlightCaseSensitive=${this.search.isCaseSensitive}
              .isEditable=${e} .placeholderText=${this.#E()}
              .rowProvider=${this.rowProvider} .stickyRowProvider=${this.stickyRowProvider} .nodeTextProvider=${this.nodeTextProvider} .editHandler=${this.editHandler}
              @node-toggle=${this.#B} @node-select=${this.#w}
              @node-copy=${this.#X} @item-label-change=${this.#Y}></json-tree-view>`}#L(){const{activeMatch:e,matchTrail:t}=this.search;return e<0||t.length===0?r:i`<nav class="match-context" aria-label="Array items that hold this match">
      <span class="match-context-title">Match ${u.format(e+1)} is in</span>
      ${t.map((s,l)=>i`${l>0?i`<span class="trail-separator">›</span>`:r}<button
        class="trail-item" title="Go to this item" @click=${()=>this.#y(s.nodeIndex)}><span class="trail-position">${s.positionText}</span>${s.label?i`<span class="trail-label is-${s.label.source}">${j(s.label)}</span>`:r}</button>`)}
    </nav>`}#M(){const{status:e}=this.documentState;return i`<footer class="status-bar" aria-live="polite">
      <span class="status-chip"><span class="status-dot is-${e}"></span>${this.#D()}</span>
      ${this.search.milliseconds!==null?i`<span class="is-optional">WebGPU search ${this.search.milliseconds.toFixed(1)} ms</span>`:r}
      ${this.notice?i`<span class="notice">${this.notice}</span>`:r}
      <span class="selected-path" title=${this.selectedNode?.path??""}>${this.selectedNode?.path??""}</span>
      ${this.selectedNode?i`
        <button class="tool-button" @click=${this.#x}>Copy path</button>
        <button class="tool-button is-optional" @click=${this.#K}>Copy value</button>`:r}
    </footer>`}#D(){const e=this.documentState;return e.status===o.EMPTY?"No input":e.status===o.INVALID?`Invalid JSON at line ${e.error.line}`:i`Valid<span class="is-optional"> · ${u.format(e.nodeCount)} nodes · ${f(e.textLength)} · parsed in ${e.parseMilliseconds.toFixed(0)} ms</span>`}#E(){return this.documentState.status===o.INVALID?"Fix the error in the input to see the tree.":"Paste JSON on the left, open a file, or drop one here."}#R(){const{query:e,nodeIndices:t,activeMatch:s,isSearching:l,errorMessage:h,isTruncated:n}=this.search;if(!e)return"";if(l)return"\u2026";if(h)return h;if(t.length===0)return"No matches";const d=`${u.format(t.length)}${n?"+":""}`;return s>=0?`${u.format(s+1)} / ${d}`:`${d} ${t.length===1&&!n?"match":"matches"}`}#P(){clearTimeout(this.#n);const e=this.#a();this.#n=setTimeout(()=>{this.#t=e.readText(),this.#m()},_(this.#t.length))}async#m(){clearTimeout(this.#n);const e=++this.#r,t=await this.#e.request("load",{text:this.#t});e===this.#r&&this.#b(t)}#b(e){const t=this.documentState.nodeCount;this.documentState=e,this.rowCount=e.rowCount,this.layoutRevision=e.layoutRevision,e.status!==o.INVALID&&((e.status===o.EMPTY||e.nodeCount!==t)&&(this.selectedNode=null),e.status===o.EMPTY?this.documentShape=null:this.#T(),this.search.query&&this.#$({shouldJumpToFirst:!1}))}#i(e,t){this.#t=e,this.#s=t,this.isSourceDetached=e.length>E,this.selectedNode=null,this.updateComplete.then(()=>{this.isSourceDetached||this.#a().setText(e)}),this.#m()}async#q(){this.isSourceDetached=!1,await this.updateComplete,await this.#a().updateComplete,this.#a().setText(this.#t)}async#v(e){const{text:t}=await this.#e.request("format",{indentUnit:e});this.#i(t,this.#s)}#F(e){const t=e.target.value;e.target.value="",this.#O(t)}#O(e){const t=e===p.LARGE?"sample-orders.json":"sample.json";this.#i(D(e),t)}#j(){this.renderRoot.querySelector(".file-input").click()}async#_(e){const[t]=e.target.files;e.target.value="",t&&await this.#f(t)}async#f(e){this.#d(`Reading ${e.name}\u2026`),this.#i(await e.text(),e.name)}#V(e){e.dataTransfer.types.includes("Files")&&(e.preventDefault(),this.isDraggingFile=!0)}#U(e){e.relatedTarget&&this.renderRoot.contains(e.relatedTarget)||(this.isDraggingFile=!1)}async#z(e){e.preventDefault(),this.isDraggingFile=!1;const[t]=e.dataTransfer.files;t&&await this.#f(t)}async#J(){await this.#h(this.#t,"Copied input")}#W(){const e=document.createElement("a");e.href=URL.createObjectURL(new Blob([this.#t],{type:"application/json"})),e.download=this.#s,e.click(),setTimeout(()=>URL.revokeObjectURL(e.href),0)}async#g(e){this.#o(await this.#e.request(e))}#o({rowCount:e,layoutRevision:t}){this.rowCount=e,this.layoutRevision=t}async#B(e){this.#o(await this.#e.request("toggle",{nodeIndex:e.detail.nodeIndex}))}async#w(e){const t=await this.#e.request("describeNode",{nodeIndex:e.detail.nodeIndex});this.selectedNode=t}async#Y(e){this.#o(await this.#e.request("chooseItemLabel",e.detail)),this.selectedNode&&(this.selectedNode=await this.#e.request("describeNode",{nodeIndex:this.selectedNode.nodeIndex}));const{activeMatch:t,nodeIndices:s}=this.search;if(t<0)return;const{itemTrail:l}=await this.#e.request("describeNode",{nodeIndex:s[t]});this.search={...this.search,matchTrail:l}}async#y(e){const t=await this.#e.request("reveal",{nodeIndex:e});this.#o(t),this.selectedNode=await this.#e.request("describeNode",{nodeIndex:e}),await this.updateComplete,this.#oe().scrollToRow(t.rowIndex,"center")}async#x(){await this.#h(this.selectedNode.path,"Copied path")}async#K(){await this.#S(this.selectedNode.nodeIndex,"value")}async#X(e){await this.#S(e.detail.nodeIndex,e.detail.part)}async#S(e,t){const{text:s}=await this.#e.request("copyPart",{nodeIndex:e,part:t});await this.#h(s,t==="key"?"Copied key":"Copied value")}async#G(e){try{const t=await this.#e.request("editNode",e);return this.#t=t.text,this.isSourceDetached||this.#a().setText(t.text),this.#r++,this.#b(t),{isSaved:!0}}catch(t){return{isSaved:!1,message:t.message}}}#H(e){this.search={...v(),...e.detail},this.#$({shouldJumpToFirst:!0})}async#$({shouldJumpToFirst:e}){const t=++this.#l;e&&(this.#c=!0);const{query:s,isCaseSensitive:l,scope:h}=this.search;if(!s||this.rowCount===0){this.search={...this.search,nodeIndices:new Int32Array(0),activeMatch:-1,isSearching:!1,milliseconds:null};return}this.search={...this.search,isSearching:!0,errorMessage:""};try{const n=await this.#e.request("search",{query:s,isCaseSensitive:l,scope:h});if(t!==this.#l)return;this.search={...this.search,nodeIndices:n.nodeIndices,isTruncated:n.isTruncated,milliseconds:n.milliseconds,activeMatch:-1,isSearching:!1};const d=this.#c;this.#c=!1,d&&n.nodeIndices.length>0&&await this.#I(0)}catch(n){if(t!==this.#l)return;this.search={...this.search,nodeIndices:new Int32Array(0),activeMatch:-1,isSearching:!1,errorMessage:n.message}}}async#Q(e){const t=this.search.nodeIndices.length;if(t===0)return;const s=(this.search.activeMatch+e.detail.direction+t)%t;await this.#I(this.search.activeMatch<0&&e.detail.direction>0?0:s)}async#I(e){this.search={...this.search,activeMatch:e},await this.#y(this.search.nodeIndices[e]),this.search={...this.search,matchTrail:this.selectedNode.itemTrail}}#Z(e){!((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==="f")||!this.searchAvailability.isAvailable||this.isCanvasOpen||(e.preventDefault(),this.renderRoot.querySelector("json-search-bar").focusInput())}async#ee(){this.isCanvasOpen=!0,await this.updateComplete,this.renderRoot.querySelector(".canvas-dialog").showModal(),this.#N()?.focusCanvas(),this.#T()}#te(){this.renderRoot.querySelector(".canvas-dialog").close()}#se(){this.isCanvasOpen=!1}async#T(){const{status:e,documentVersion:t}=this.documentState;if(!this.isCanvasOpen||e!==o.VALID||this.documentShape?.documentVersion===t)return;const s=await this.#e.request("shape");s.documentVersion===this.documentState.documentVersion&&(this.documentShape=s)}#ae(e){const t=e.currentTarget,s=this.renderRoot.querySelector(".panes");t.setPointerCapture(e.pointerId);const l=n=>{const d=s.getBoundingClientRect();this.#C((n.clientX-d.left)/d.width*100)},h=()=>{t.removeEventListener("pointermove",l),t.removeEventListener("pointerup",h),g(this.splitPercent)};t.addEventListener("pointermove",l),t.addEventListener("pointerup",h)}#ie(e){const t={ArrowLeft:-c.KEYBOARD_STEP,ArrowRight:c.KEYBOARD_STEP};e.key in t&&(e.preventDefault(),this.#C(this.splitPercent+t[e.key]),g(this.splitPercent))}#C(e){this.splitPercent=Math.min(c.MAX,Math.max(c.MIN,e))}async#h(e,t){try{await navigator.clipboard.writeText(e),this.#d(t)}catch{this.#d("Copy was blocked by the browser")}}#d(e){clearTimeout(this.#u),this.notice=e,this.#u=setTimeout(()=>{this.notice=""},q)}#a(){return this.renderRoot.querySelector("json-source-pane")}#N(){return this.renderRoot.querySelector("json-canvas-view")}#oe(){return this.renderRoot.querySelector("json-tree-view")}}function v(){return{query:"",isCaseSensitive:!1,scope:"all",nodeIndices:new Int32Array(0),activeMatch:-1,matchTrail:[],isTruncated:!1,isSearching:!1,errorMessage:"",milliseconds:null}}function j(a){return a.fields.map(e=>`${e.keyText}: ${e.valueText}${e.isValueTruncated?"\u2026":""}`).join(", ")}function _(a){return a<R?m.SMALL:a<P?m.MEDIUM:m.LARGE}function f(a){return a<1024?`${a} B`:a<1024*1024?`${(a/1024).toFixed(1)} KB`:`${(a/(1024*1024)).toFixed(1)} MB`}function V(){try{const a=Number(localStorage.getItem(b));return a>=c.MIN&&a<=c.MAX?a:c.DEFAULT}catch{return c.DEFAULT}}function g(a){try{localStorage.setItem(b,String(Math.round(a)))}catch{return}}customElements.define("json-workbench",JsonWorkbench);
