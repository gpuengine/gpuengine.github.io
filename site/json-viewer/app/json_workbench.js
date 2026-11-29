import{LitElement as g,html as i,css as S,nothing as l}from"lit";import{JsonDocumentClient as y}from"./json_document_client.js";import{boxSizingStyles as w,toolbarStyles as x}from"./shared_styles.js";import"./json_source_pane.js";import"./json_tree_view.js";import"./json_canvas_view.js";import{canvasIcon as $,expandAllIcon as T,collapseAllIcon as I}from"./toolbar_icons.js";import"./json_search_bar.js";const C=16e6,N=2e5,k=5e6,u=Object.freeze({SMALL:120,MEDIUM:350,LARGE:800}),r=Object.freeze({DEFAULT:42,MIN:20,MAX:80,KEYBOARD_STEP:4}),m="json-viewer-split-percent",D=1800,A="  ",E="",o=Object.freeze({VALID:"valid",INVALID:"invalid",EMPTY:"empty"}),M={store:"Northwind Books",isOpen:!0,rating:4.7,manager:null,address:{street:"12 Harbour Road",city:"Lisbon",postcode:"1100-148",coordinates:[38.7071,-9.1355]},tags:["fiction","travel","children","caf\xE9"],books:[{id:1,title:"The Long Coast",author:"In\xEAs Duarte",price:18.5,inStock:!0,formats:["hardback","ebook"]},{id:2,title:"Maps of Small Islands",author:"Tom Reyes",price:24,inStock:!1,formats:["paperback"]},{id:3,title:"Night Trains",author:"Ada Okafor",price:12.99,inStock:!0,formats:[]}],openingHours:{monday:"09:00-19:00",saturday:"10:00-14:00",sunday:null}},p=new Intl.NumberFormat;export class JsonWorkbench extends g{static properties={documentState:{state:!0},rowCount:{state:!0},layoutRevision:{state:!0},selectedNode:{state:!0},search:{state:!0},searchAvailability:{state:!0},isSourceDetached:{state:!0},isSourceWrapped:{state:!0},splitPercent:{state:!0},notice:{state:!0},isDraggingFile:{state:!0},isCanvasOpen:{state:!0},documentShape:{state:!0}};static styles=[w,x,S`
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
  `];#e=new y;#t="";#s="data.json";#o=0;#n=0;#r=0;#l=!1;#u=0;#p=e=>this.#K(e);constructor(){super(),this.documentState={status:o.EMPTY},this.rowCount=0,this.layoutRevision=0,this.selectedNode=null,this.search=v(),this.searchAvailability={isAvailable:!0,reason:""},this.isSourceDetached=!1,this.isSourceWrapped=!0,this.splitPercent=R(),this.notice="",this.isDraggingFile=!1,this.isCanvasOpen=!1,this.documentShape=null,this.rowProvider=(e,t)=>this.#e.request("rows",{startRow:e,rowCount:t}),this.nodeTextProvider=async(e,t)=>(await this.#e.request("nodeText",{nodeIndex:e,part:t})).text,this.editHandler=e=>this.#B(e)}connectedCallback(){super.connectedCallback(),window.addEventListener("keydown",this.#p),this.#e.request("probeSearch").then(e=>{this.searchAvailability=e})}disconnectedCallback(){super.disconnectedCallback(),window.removeEventListener("keydown",this.#p)}render(){const e=this.documentState.status===o.VALID;return i`
      <div class="panes" style="--split-percent: ${this.splitPercent}%"
        @dragover=${this.#F} @dragleave=${this.#j} @drop=${this.#_}>
        <section class="pane" aria-label="JSON input">
          <div class="pane-header">
            <h2 class="pane-title">Input</h2>
            <button class="tool-button" @click=${this.#O}>Open file</button>
            <button class="tool-button" ?disabled=${!e} @click=${()=>this.#b(A)}>Format</button>
            <button class="tool-button" ?disabled=${!e} @click=${()=>this.#b(E)}>Minify</button>
            <button class="tool-button" aria-pressed=${String(this.isSourceWrapped)} title="Wrap long lines"
              @click=${()=>{this.isSourceWrapped=!this.isSourceWrapped}}>Wrap</button>
            <button class="tool-button is-optional" ?disabled=${!this.#t} @click=${this.#V}>Copy</button>
            <button class="tool-button is-optional" ?disabled=${!this.#t} @click=${this.#U}>Download</button>
            <button class="tool-button is-optional" @click=${this.#P}>Sample</button>
            <button class="tool-button" ?disabled=${!this.#t} @click=${()=>this.#i("","data.json")}>Clear</button>
            <input class="file-input" type="file" accept=".json,application/json,text/plain" @change=${this.#q}>
          </div>
          <div class="pane-body">
            <json-source-pane .errorInfo=${this.documentState.status===o.INVALID?this.documentState.error:null}
              .isDetached=${this.isSourceDetached} .isWrapped=${this.isSourceWrapped} .detachedSummary=${`${this.#s} \xB7 ${b(this.#t.length)}`}
              @source-input=${this.#L} @attach-request=${this.#R}></json-source-pane>
          </div>
        </section>
        <div class="splitter" role="separator" aria-orientation="vertical" aria-label="Resize panes" tabindex="0"
          aria-valuemin=${r.MIN} aria-valuemax=${r.MAX} aria-valuenow=${Math.round(this.splitPercent)}
          @pointerdown=${this.#Z} @keydown=${this.#ee}></div>
        <section class="pane" aria-label="JSON tree">
          <div class="pane-header">
            <h2 class="pane-title">Tree</h2>
            <button class="tool-button tool-button--primary" ?disabled=${this.rowCount===0} title="See the whole structure on a full-screen canvas"
              @click=${this.#X}>${$}Canvas</button>
            <span class="button-group" role="group" aria-label="Fold the tree">
              <button class="tool-button tool-button--icon" ?disabled=${this.rowCount===0} title="Expand all" aria-label="Expand all"
                @click=${()=>this.#g("expandAll")}>${T}</button>
              <button class="tool-button tool-button--icon" ?disabled=${this.rowCount===0} title="Collapse all" aria-label="Collapse all"
                @click=${()=>this.#g("collapseAll")}>${I}</button>
            </span>
            <json-search-bar class="tree-search" .resultLabel=${this.#M()} .hasResults=${this.search.nodeIndices.length>0}
              .isDisabled=${!this.searchAvailability.isAvailable} .disabledReason=${this.searchAvailability.reason||""}
              @search-change=${this.#Y} @search-step=${this.#H}></json-search-bar>
          </div>
          <div class="pane-body">
            ${this.documentState.status===o.INVALID&&this.documentState.hasPreviousDocument?i`<div class="stale-banner">The input has an error. Showing the last valid JSON.</div>`:l}
            ${this.#k()}
          </div>
        </section>
        ${this.isDraggingFile?i`<div class="drop-overlay">Drop a JSON file to open it</div>`:l}
      </div>
      ${this.#D()}
      ${this.#N()}
    `}#N(){return i`<dialog class="canvas-dialog" aria-label="JSON structure canvas" @close=${this.#Q}>
      ${this.isCanvasOpen?i`
        <header class="canvas-header">
          <h2 class="canvas-title">Structure</h2>
          <span class="canvas-file">${this.#s}</span>
          <button class="tool-button" ?disabled=${!this.documentShape} title="Zoom out to show the whole structure (0)"
            @click=${()=>this.#C().zoomToFit()}>Show all</button>
          <span class="canvas-legend is-optional">
            <span>Lines lead from a key to the box it holds</span>
            <span><span class="legend-array">− +</span> fold or unfold a branch</span>
            <span><span class="legend-array">[ ]</span> array, shown as one merged item</span>
            <span><span class="legend-optional">?</span> key missing in some items</span>
          </span>
          <span class="header-spacer"></span>
          ${this.notice?i`<span class="notice">${this.notice}</span>`:l}
          <button class="tool-button" title="Close (Esc)" @click=${this.#G}>Close</button>
        </header>
        <div class="canvas-body">
          <json-canvas-view .shape=${this.documentShape?.root??null}
            .selectedNodeIndex=${this.selectedNode?this.selectedNode.nodeIndex:-1}
            .placeholderText=${this.documentShape?"":"Reading the structure\u2026"} @node-select=${this.#S}></json-canvas-view>
          ${this.selectedNode?i`<div class="canvas-path-bar">
            <span class="canvas-path">${this.selectedNode.path}</span>
            <button class="tool-button" @click=${this.#y}>Copy path</button>
          </div>`:l}
        </div>`:l}
    </dialog>`}#k(){const e=this.documentState.status===o.VALID;return i`<json-tree-view .rowCount=${this.rowCount} .layoutRevision=${this.layoutRevision}
              .selectedNodeIndex=${this.selectedNode?this.selectedNode.nodeIndex:-1}
              .highlightQuery=${this.search.query} .isHighlightCaseSensitive=${this.search.isCaseSensitive}
              .isEditable=${e} .placeholderText=${this.#E()}
              .rowProvider=${this.rowProvider} .nodeTextProvider=${this.nodeTextProvider} .editHandler=${this.editHandler}
              @node-toggle=${this.#z} @node-select=${this.#S}
              @node-copy=${this.#W}></json-tree-view>`}#D(){const{status:e}=this.documentState;return i`<footer class="status-bar" aria-live="polite">
      <span class="status-chip"><span class="status-dot is-${e}"></span>${this.#A()}</span>
      ${this.search.milliseconds!==null?i`<span class="is-optional">WebGPU search ${this.search.milliseconds.toFixed(1)} ms</span>`:l}
      ${this.notice?i`<span class="notice">${this.notice}</span>`:l}
      <span class="selected-path" title=${this.selectedNode?.path??""}>${this.selectedNode?.path??""}</span>
      ${this.selectedNode?i`
        <button class="tool-button" @click=${this.#y}>Copy path</button>
        <button class="tool-button is-optional" @click=${this.#J}>Copy value</button>`:l}
    </footer>`}#A(){const e=this.documentState;return e.status===o.EMPTY?"No input":e.status===o.INVALID?`Invalid JSON at line ${e.error.line}`:i`Valid<span class="is-optional"> · ${p.format(e.nodeCount)} nodes · ${b(e.textLength)} · parsed in ${e.parseMilliseconds.toFixed(0)} ms</span>`}#E(){return this.documentState.status===o.INVALID?"Fix the error in the input to see the tree.":"Paste JSON on the left, open a file, or drop one here."}#M(){const{query:e,nodeIndices:t,activeMatch:s,isSearching:d,errorMessage:c,isTruncated:n}=this.search;if(!e)return"";if(d)return"\u2026";if(c)return c;if(t.length===0)return"No matches";const h=`${p.format(t.length)}${n?"+":""}`;return s>=0?`${p.format(s+1)} / ${h}`:`${h} ${t.length===1&&!n?"match":"matches"}`}#L(){clearTimeout(this.#o);const e=this.#a();this.#o=setTimeout(()=>{this.#t=e.readText(),this.#m()},L(this.#t.length))}async#m(){clearTimeout(this.#o);const e=++this.#n,t=await this.#e.request("load",{text:this.#t});e===this.#n&&this.#v(t)}#v(e){const t=this.documentState.nodeCount;this.documentState=e,this.rowCount=e.rowCount,this.layoutRevision=e.layoutRevision,e.status!==o.INVALID&&((e.status===o.EMPTY||e.nodeCount!==t)&&(this.selectedNode=null),e.status===o.EMPTY?this.documentShape=null:this.#T(),this.search.query&&this.#x({shouldJumpToFirst:!1}))}#i(e,t){this.#t=e,this.#s=t,this.isSourceDetached=e.length>C,this.selectedNode=null,this.updateComplete.then(()=>{this.isSourceDetached||this.#a().setText(e)}),this.#m()}async#R(){this.isSourceDetached=!1,await this.updateComplete,await this.#a().updateComplete,this.#a().setText(this.#t)}async#b(e){const{text:t}=await this.#e.request("format",{indentUnit:e});this.#i(t,this.#s)}#P(){this.#i(JSON.stringify(M,null,2),"sample.json")}#O(){this.renderRoot.querySelector(".file-input").click()}async#q(e){const[t]=e.target.files;e.target.value="",t&&await this.#f(t)}async#f(e){this.#d(`Reading ${e.name}\u2026`),this.#i(await e.text(),e.name)}#F(e){e.dataTransfer.types.includes("Files")&&(e.preventDefault(),this.isDraggingFile=!0)}#j(e){e.relatedTarget&&this.renderRoot.contains(e.relatedTarget)||(this.isDraggingFile=!1)}async#_(e){e.preventDefault(),this.isDraggingFile=!1;const[t]=e.dataTransfer.files;t&&await this.#f(t)}async#V(){await this.#h(this.#t,"Copied input")}#U(){const e=document.createElement("a");e.href=URL.createObjectURL(new Blob([this.#t],{type:"application/json"})),e.download=this.#s,e.click(),setTimeout(()=>URL.revokeObjectURL(e.href),0)}async#g(e){this.#c(await this.#e.request(e))}#c({rowCount:e,layoutRevision:t}){this.rowCount=e,this.layoutRevision=t}async#z(e){this.#c(await this.#e.request("toggle",{nodeIndex:e.detail.nodeIndex}))}async#S(e){const t=await this.#e.request("describeNode",{nodeIndex:e.detail.nodeIndex});this.selectedNode=t}async#y(){await this.#h(this.selectedNode.path,"Copied path")}async#J(){await this.#w(this.selectedNode.nodeIndex,"value")}async#W(e){await this.#w(e.detail.nodeIndex,e.detail.part)}async#w(e,t){const{text:s}=await this.#e.request("copyPart",{nodeIndex:e,part:t});await this.#h(s,t==="key"?"Copied key":"Copied value")}async#B(e){try{const t=await this.#e.request("editNode",e);return this.#t=t.text,this.isSourceDetached||this.#a().setText(t.text),this.#n++,this.#v(t),{isSaved:!0}}catch(t){return{isSaved:!1,message:t.message}}}#Y(e){this.search={...v(),...e.detail},this.#x({shouldJumpToFirst:!0})}async#x({shouldJumpToFirst:e}){const t=++this.#r;e&&(this.#l=!0);const{query:s,isCaseSensitive:d,scope:c}=this.search;if(!s||this.rowCount===0){this.search={...this.search,nodeIndices:new Int32Array(0),activeMatch:-1,isSearching:!1,milliseconds:null};return}this.search={...this.search,isSearching:!0,errorMessage:""};try{const n=await this.#e.request("search",{query:s,isCaseSensitive:d,scope:c});if(t!==this.#r)return;this.search={...this.search,nodeIndices:n.nodeIndices,isTruncated:n.isTruncated,milliseconds:n.milliseconds,activeMatch:-1,isSearching:!1};const h=this.#l;this.#l=!1,h&&n.nodeIndices.length>0&&await this.#$(0)}catch(n){if(t!==this.#r)return;this.search={...this.search,nodeIndices:new Int32Array(0),activeMatch:-1,isSearching:!1,errorMessage:n.message}}}async#H(e){const t=this.search.nodeIndices.length;if(t===0)return;const s=(this.search.activeMatch+e.detail.direction+t)%t;await this.#$(this.search.activeMatch<0&&e.detail.direction>0?0:s)}async#$(e){const t=this.search.nodeIndices[e];this.search={...this.search,activeMatch:e};const s=await this.#e.request("reveal",{nodeIndex:t});this.#c(s),this.selectedNode=await this.#e.request("describeNode",{nodeIndex:t}),await this.updateComplete,this.#te().scrollToRow(s.rowIndex,"center")}#K(e){!((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==="f")||!this.searchAvailability.isAvailable||this.isCanvasOpen||(e.preventDefault(),this.renderRoot.querySelector("json-search-bar").focusInput())}async#X(){this.isCanvasOpen=!0,await this.updateComplete,this.renderRoot.querySelector(".canvas-dialog").showModal(),this.#C()?.focusCanvas(),this.#T()}#G(){this.renderRoot.querySelector(".canvas-dialog").close()}#Q(){this.isCanvasOpen=!1}async#T(){const{status:e,documentVersion:t}=this.documentState;if(!this.isCanvasOpen||e!==o.VALID||this.documentShape?.documentVersion===t)return;const s=await this.#e.request("shape");s.documentVersion===this.documentState.documentVersion&&(this.documentShape=s)}#Z(e){const t=e.currentTarget,s=this.renderRoot.querySelector(".panes");t.setPointerCapture(e.pointerId);const d=n=>{const h=s.getBoundingClientRect();this.#I((n.clientX-h.left)/h.width*100)},c=()=>{t.removeEventListener("pointermove",d),t.removeEventListener("pointerup",c),f(this.splitPercent)};t.addEventListener("pointermove",d),t.addEventListener("pointerup",c)}#ee(e){const t={ArrowLeft:-r.KEYBOARD_STEP,ArrowRight:r.KEYBOARD_STEP};e.key in t&&(e.preventDefault(),this.#I(this.splitPercent+t[e.key]),f(this.splitPercent))}#I(e){this.splitPercent=Math.min(r.MAX,Math.max(r.MIN,e))}async#h(e,t){try{await navigator.clipboard.writeText(e),this.#d(t)}catch{this.#d("Copy was blocked by the browser")}}#d(e){clearTimeout(this.#u),this.notice=e,this.#u=setTimeout(()=>{this.notice=""},D)}#a(){return this.renderRoot.querySelector("json-source-pane")}#C(){return this.renderRoot.querySelector("json-canvas-view")}#te(){return this.renderRoot.querySelector("json-tree-view")}}function v(){return{query:"",isCaseSensitive:!1,scope:"all",nodeIndices:new Int32Array(0),activeMatch:-1,isTruncated:!1,isSearching:!1,errorMessage:"",milliseconds:null}}function L(a){return a<N?u.SMALL:a<k?u.MEDIUM:u.LARGE}function b(a){return a<1024?`${a} B`:a<1024*1024?`${(a/1024).toFixed(1)} KB`:`${(a/(1024*1024)).toFixed(1)} MB`}function R(){try{const a=Number(localStorage.getItem(m));return a>=r.MIN&&a<=r.MAX?a:r.DEFAULT}catch{return r.DEFAULT}}function f(a){try{localStorage.setItem(m,String(Math.round(a)))}catch{return}}customElements.define("json-workbench",JsonWorkbench);
