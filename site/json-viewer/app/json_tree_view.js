import{LitElement as $,html as n,css as T,nothing as h}from"lit";import{NODE_TYPE as d}from"./json_index.js";import{boxSizingStyles as R,jsonTokenStyles as w}from"./shared_styles.js";const a=22,g=16,b=6,v=12,m=150,I=4e3,x=4e6,E=Object.freeze({PIXEL:0,LINE:1,PAGE:2}),C=Object.freeze({CENTER:"center",NEAREST:"nearest"}),p=Object.freeze({DECODED_STRING:"decoded-string",RAW_STRING_CONTENT:"raw-string-content",RAW_LITERAL:"raw-literal"}),O=/[\n\r]/,N=5,P=3,S=Object.freeze({CHOSEN:"chosen",DETECTED:"detected",PREVIEW:"preview"}),k={[d.NULL]:"is-null",[d.BOOLEAN]:"is-boolean",[d.NUMBER]:"is-number",[d.STRING]:"is-string"};export class JsonTreeView extends ${static properties={rowCount:{type:Number},layoutRevision:{type:Number},selectedNodeIndex:{type:Number},highlightQuery:{type:String},isHighlightCaseSensitive:{type:Boolean},isEditable:{type:Boolean},placeholderText:{type:String},rowProvider:{attribute:!1},stickyRowProvider:{attribute:!1},nodeTextProvider:{attribute:!1},editHandler:{attribute:!1},editState:{state:!0}};static styles=[R,w,T`
    :host {
      display: block;
      position: relative;
      min-height: 0;
      font: 13px/${a}px var(--mono);
    }

    .scroller {
      position: absolute;
      inset: 0;
      overflow-x: hidden;
      overflow-y: auto;
      overscroll-behavior: contain;
      outline: none;
    }

    .scroller:focus-visible {
      box-shadow: inset 0 0 0 2px var(--accent);
    }

    .rows {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
    }

    .row {
      position: relative;
      height: ${a}px;
      padding-right: 0.75rem;
      white-space: pre;
      overflow: hidden;
      text-overflow: ellipsis;
      cursor: default;
    }

    .row:hover {
      background: var(--json-hover);
    }

    .row.is-selected {
      background: var(--json-selected);
      box-shadow: inset 2px 0 0 var(--accent);
    }

    .row-actions {
      position: absolute;
      top: 1px;
      right: 0.4rem;
      display: none;
      gap: 0.25rem;
    }

    .row:hover .row-actions, .row.is-selected .row-actions {
      display: flex;
    }

    .copy-button {
      height: ${a-2}px;
      padding: 0 0.45rem;
      border: 1px solid var(--line);
      border-radius: 4px;
      background: var(--surface-raised);
      color: var(--muted);
      font: 500 11px/1 system-ui, -apple-system, "Segoe UI", sans-serif;
      cursor: pointer;
    }

    .copy-button:hover {
      border-color: var(--accent);
      color: var(--text);
    }

    @media (hover: none) {
      .row:hover:not(.is-selected) .row-actions {
        display: none;
      }
    }

    .toggle, .toggle-spacer {
      display: inline-block;
      width: 1rem;
      text-align: center;
      color: var(--muted);
    }

    .toggle {
      cursor: pointer;
    }

    .toggle:hover {
      color: var(--text);
    }

    .key { color: var(--json-key); }
    .array-position { color: var(--json-punctuation); font-size: 11px; }
    .punctuation { color: var(--json-punctuation); }
    .is-string { color: var(--json-string); }
    .is-number { color: var(--json-number); }
    .is-boolean { color: var(--json-boolean); }
    .is-null { color: var(--json-null); font-style: italic; }

    .collapsed-summary {
      padding: 0 0.3rem;
      margin: 0 0.15rem;
      border-radius: 4px;
      background: var(--surface-raised);
      color: var(--muted);
      cursor: pointer;
    }

    .child-count {
      margin-left: 0.6rem;
      color: var(--muted);
      font-size: 11px;
    }

    mark {
      background: var(--json-match);
      color: inherit;
      border-radius: 2px;
    }

    .inline-editor {
      font: inherit;
      height: ${a-2}px;
      min-width: 12rem;
      width: 50%;
      padding: 0 0.3rem;
      border: 1px solid var(--accent);
      border-radius: 4px;
      background: var(--bg);
      color: var(--text);
      outline: none;
    }

    .inline-editor.has-error {
      border-color: #f87171;
    }

    .edit-error {
      margin-left: 0.5rem;
      color: #f87171;
      font: 12px system-ui, sans-serif;
    }

    .sticky-header {
      position: sticky;
      top: 0;
      z-index: 2;
      height: 0;
    }

    .sticky-rows {
      background: var(--surface);
      border-bottom: 1px solid var(--line);
      box-shadow: 0 3px 8px rgb(0 0 0 / 0.18);
    }

    .sticky-rows:empty {
      display: none;
    }

    .sticky-row {
      cursor: pointer;
    }

    .item-label {
      margin-left: 0.5rem;
      padding: 0 0.35rem;
      border: 1px solid var(--line);
      border-radius: 4px;
      background: var(--surface-raised);
      font-size: 12px;
    }

    .item-label.is-chosen, .item-label.is-detected {
      border-color: var(--accent);
    }

    .item-label.is-preview {
      border-style: dashed;
      opacity: 0.8;
    }

    .label-key {
      color: var(--json-key);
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
  `];#t=null;#e=new Map;#i=0;#n=0;#c=-1;#a={start:0,end:0};#d=!1;#f=-1;#o=[];#y="";#h=!1;#g=0;#b=new ResizeObserver(([t])=>{this.#n=t.contentRect.height,this.requestUpdate()});constructor(){super(),this.rowCount=0,this.layoutRevision=0,this.selectedNodeIndex=-1,this.highlightQuery="",this.isHighlightCaseSensitive=!1,this.isEditable=!1,this.placeholderText="",this.rowProvider=null,this.stickyRowProvider=null,this.nodeTextProvider=null,this.editHandler=null,this.editState=null}firstUpdated(){this.#t=this.renderRoot.querySelector(".scroller"),this.#b.observe(this.#t),this.#t.addEventListener("wheel",t=>this.#H(t),{passive:!1})}disconnectedCallback(){super.disconnectedCallback(),this.#b.disconnect()}willUpdate(t){t.has("layoutRevision")&&(this.#e.clear(),this.editState=null,this.#i=Math.min(this.#i,this.#p()))}updated(){this.editState?.needsFocus&&this.#Y(),this.#j(),this.#W()}focusTree(){this.#t?.focus({preventScroll:!0})}scrollToRow(t,e=C.NEAREST){if(t<0)return;const s=t*a,i=this.#n;if(e===C.CENTER){this.#r(s-(i-a)/2);return}const o=this.#E(),l=this.#o.length*a;s<o+l?this.#r(s-l):s+a>o+i&&this.#r(s+a-i)}render(){const t=this.#E(),e=Math.floor(t/a);this.#g=Math.ceil(t/a);const s=Math.ceil(this.#n/a)+1,i=Math.max(0,e-v),o=Math.min(this.rowCount,e+s+v);this.#a={start:i,end:o};const c=(this.#t?this.#t.scrollTop:0)-(t-i*a),y=[];for(let u=i;u<o;u++)y.push(u);return n`
      <div class="scroller" tabindex="0" role="tree" aria-label="JSON tree"
        @scroll=${this.#M} @keydown=${this.#z} @click=${this.#G} @dblclick=${this.#V}>
        ${this.#O()}
        <div style="height: ${this.#C()}px"></div>
        <div class="rows" style="transform: translateY(${c}px)">${y.map(u=>this.#I(u))}</div>
      </div>
      ${this.rowCount===0&&this.placeholderText?n`<div class="placeholder">${this.placeholderText}</div>`:h}
    `}#I(t){const e=this.#e.get(t);if(!e)return n`<div class="row"></div>`;const s=!e.isClosing&&e.nodeIndex===this.selectedNodeIndex,i=e.type===d.ARRAY||e.type===d.OBJECT;return n`<div class="row ${s?"is-selected":""}" data-row-index=${t}
      role="treeitem" aria-level=${e.depth+1} aria-selected=${s?"true":"false"}
      aria-expanded=${i&&!e.isClosing&&e.childCount>0?String(!e.isCollapsed):h}
      style="padding-left: ${b+e.depth*g}px">${this.#v(e,i)}${this.#P(e)}</div>`}#O(){return this.rowCount===0?h:n`<div class="sticky-header"><div class="sticky-rows" role="group" aria-label="Where the top of the view is in the tree"
      @click=${this.#U}>${this.#o.map((t,e)=>this.#N(t,e))}</div></div>`}#N(t,e){const s=t.type===d.ARRAY||t.type===d.OBJECT;return n`<div class="row sticky-row" data-sticky-level=${e} title="Go to this line"
      style="padding-left: ${b+t.depth*g}px">${this.#v(t,s)}</div>`}#P(t){return t.isClosing||this.editState?.nodeIndex===t.nodeIndex?h:n`<span class="row-actions">
      ${this.#L(t)}
      ${t.keyText!==null?n`<button class="copy-button" type="button" data-copy="key" title="Copy key">Copy key</button>`:h}
      <button class="copy-button" type="button" data-copy="value" title="Copy value">Copy value</button>
    </span>`}#v(t,e){const s=t.hasTrailingComma?n`<span class="punctuation">,</span>`:h;if(t.isClosing)return n`<span class="toggle-spacer"></span><span class="punctuation">${f(t.type)}</span>${s}`;const i=this.#A(t);if(!e)return n`<span class="toggle-spacer"></span>${i}${this.#D(t)}${s}`;const o=n`<span class="punctuation">${L(t.type)}</span>`;if(t.childCount===0)return n`<span class="toggle-spacer"></span>${i}${o}<span class="punctuation">${f(t.type)}</span>${s}`;const l=n`<span class="toggle" data-action="toggle">${t.isCollapsed?"\u25B8":"\u25BE"}</span>`,c=this.#_(t.itemLabel);return t.isCollapsed?n`${l}${i}${o}${c}<span class="collapsed-summary" data-action="toggle">…</span><span class="punctuation">${f(t.type)}</span>${s}<span class="child-count">${M(t)}</span>`:n`${l}${i}${o}${c}`}#A(t){return this.#x(t,"key")?n`${this.#m()}<span class="punctuation">: </span>`:t.keyText!==null?n`<span class="key" data-part="key">"${this.#u(t.keyText)}${t.isKeyTruncated?"\u2026":""}"</span><span class="punctuation">: </span>`:t.arrayPosition!==null?n`<span class="array-position">${t.arrayPosition}</span><span class="punctuation">: </span>`:h}#_(t){if(!t)return h;const e=t.fields.map((s,i)=>n`${i>0?", ":""}<span class="label-key">${s.keyText}</span><span
      class="punctuation">: </span><span class=${k[s.type]}>${this.#u(s.valueText)}${s.isValueTruncated?"\u2026":""}</span>`);return n`<span class="item-label is-${t.source}" title=${D(t)}>${e}</span>`}#L(t){if(!t.labelAction)return h;const e=t.labelAction==="label",s=e?"Label every item of this array by this key":"Stop labelling the items by this key";return n`<button class="copy-button" type="button" data-label-action=${t.labelAction} title=${s}>${e?"Label items":"Unlabel"}</button>`}#D(t){return this.#x(t,"value")?this.#m():n`<span class="${k[t.type]}" data-part="value">${this.#u(t.valueText)}${t.isValueTruncated?"\u2026":""}</span>`}#m(){const{draft:t,errorMessage:e}=this.editState;return n`<input class="inline-editor ${e?"has-error":""}" .value=${t} spellcheck="false" aria-label="Edit JSON value"
      @input=${s=>{this.editState={...this.editState,draft:s.target.value,errorMessage:null}}}
      @keydown=${this.#q} @blur=${()=>this.#R()}
      @click=${s=>s.stopPropagation()} @dblclick=${s=>s.stopPropagation()}
    >${e?n`<span class="edit-error">${e}</span>`:h}`}#u(t){const e=this.highlightQuery;if(!e)return t;const s=this.isHighlightCaseSensitive?t:t.toLowerCase(),i=this.isHighlightCaseSensitive?e:e.toLowerCase();if(s.length!==t.length)return t;const o=[];let l=0;for(let c=s.indexOf(i);c!==-1;c=s.indexOf(i,l))o.push(t.slice(l,c),n`<mark>${t.slice(c,c+i.length)}</mark>`),l=c+i.length;return o.length===0?t:(o.push(t.slice(l)),o)}#x(t,e){return this.editState!==null&&this.editState.nodeIndex===t.nodeIndex&&this.editState.part===e}#M(){const t=this.#t.scrollTop;if(t===this.#c){this.#c=-1;return}this.#i=t*this.#l(),this.requestUpdate()}#H(t){if(this.#l()===1)return;t.preventDefault();const e=t.deltaMode===E.LINE?t.deltaY*a:t.deltaMode===E.PAGE?t.deltaY*this.#n:t.deltaY;this.#r(this.#i+e)}#r(t){if(!this.#t)return;const e=Math.max(0,Math.min(t,this.#p()));this.#i=e,this.#t.scrollTop=e/this.#l(),this.#c=this.#t.scrollTop,this.requestUpdate()}#E(){return this.#t&&this.#l()===1&&(this.#i=this.#t.scrollTop),this.#i}#C(){return Math.min(this.rowCount*a,x)}#p(){return Math.max(0,this.rowCount*a-this.#n)}#l(){const t=this.#C()-this.#n,e=this.#p();return this.rowCount*a<=x||t<=0?1:e/t}async#W(){if(!this.stickyRowProvider||this.rowCount===0||this.#h)return;const t=Math.min(N,Math.floor(this.#n/a/P)),e=this.#g,s=`${this.layoutRevision}:${e}:${t}`;if(s!==this.#y){this.#y=s,this.#h=!0;try{const{layoutRevision:i,rows:o}=await this.stickyRowProvider(e,t);i===this.layoutRevision&&(this.#o=o)}catch{this.#o=[]}finally{this.#h=!1,this.requestUpdate()}}}async#j(){const{start:t,end:e}=this.#a;if(this.#d||!this.rowProvider||this.rowCount===0||this.#f===this.layoutRevision||this.#B(t,e))return;const s=Math.max(0,t-m),i=Math.min(this.rowCount,e+m);this.#d=!0;try{const{layoutRevision:o,rows:l}=await this.rowProvider(s,i-s);if(o!==this.layoutRevision)return;this.#e.size+l.length>I&&this.#e.clear();for(const c of l)this.#e.set(c.rowIndex,c)}catch{this.#f=this.layoutRevision}finally{this.#d=!1,this.requestUpdate()}}#B(t,e){for(let s=t;s<e;s++)if(!this.#e.has(s))return!1;return!0}#S(t){const e=t.target.closest(".row[data-row-index]");return e?this.#e.get(Number(e.dataset.rowIndex)):void 0}#G(t){const e=this.#S(t);if(!e)return;const s=t.target.closest("[data-label-action]");if(s){this.#s("item-label-change",{nodeIndex:e.nodeIndex,action:s.dataset.labelAction});return}const i=t.target.closest("[data-copy]");if(i){this.#s("node-copy",{nodeIndex:e.nodeIndex,part:i.dataset.copy});return}t.target.closest("[data-action=toggle]")&&this.#s("node-toggle",{nodeIndex:e.nodeIndex}),this.#s("node-select",{nodeIndex:e.nodeIndex})}#U(t){t.stopPropagation();const e=t.target.closest("[data-sticky-level]");if(!e)return;const s=Number(e.dataset.stickyLevel),i=this.#o[s];i&&(this.#r((i.rowIndex-s)*a),t.target.closest("[data-action=toggle]")&&this.#s("node-toggle",{nodeIndex:i.nodeIndex}),this.#s("node-select",{nodeIndex:i.nodeIndex}),this.focusTree())}#V(t){const e=this.#S(t),s=t.target.closest("[data-part]");!e||e.isClosing||!s||t.target.closest("[data-copy]")||this.#T(e,s.dataset.part)}#z(t){if(t.target!==this.#t)return;const e=this.#J(),i={ArrowDown:()=>this.#k(e?e.rowIndex+1:this.#a.start),ArrowUp:()=>this.#k(e?e.rowIndex-1:this.#a.start),ArrowRight:()=>this.#$(e,!0),ArrowLeft:()=>this.#$(e,!1),Enter:()=>e&&this.#T(e,"value")}[t.key];i&&(t.preventDefault(),i())}#k(t){if(t<0||t>=this.rowCount)return;const e=this.#e.get(t);e&&(this.#s("node-select",{nodeIndex:e.nodeIndex}),this.scrollToRow(t))}#$(t,e){!t||t.isClosing||t.childCount===void 0||t.childCount===0||t.isCollapsed===e&&this.#s("node-toggle",{nodeIndex:t.nodeIndex})}#J(){for(const t of this.#e.values())if(!t.isClosing&&t.nodeIndex===this.selectedNodeIndex)return t}async#T(t,e){const s=t.type===d.ARRAY||t.type===d.OBJECT;if(!this.isEditable||!this.nodeTextProvider||e==="key"&&t.keyText===null||e==="value"&&s)return;const i=await this.nodeTextProvider(t.nodeIndex,e),o=e==="key"||t.type===d.STRING,{draft:l,encoding:c}=A(i,o);this.editState={nodeIndex:t.nodeIndex,part:e,draft:l,initialDraft:l,encoding:c,errorMessage:null,needsFocus:!0,isCommitting:!1}}#Y(){const t=this.renderRoot.querySelector(".inline-editor");t&&(this.editState.needsFocus=!1,t.focus(),t.select())}#q(t){t.stopPropagation(),t.key==="Escape"?(t.preventDefault(),this.#w()):t.key==="Enter"&&(t.preventDefault(),this.#R())}async#R(){const t=this.editState;if(!t||t.isCommitting)return;if(t.draft===t.initialDraft){this.#w();return}this.editState={...t,isCommitting:!0};const e=await this.editHandler({nodeIndex:t.nodeIndex,part:t.part,replacementText:_(t.draft,t.encoding)});this.editState!==null&&(e.isSaved?this.editState=null:this.editState={...this.editState,isCommitting:!1,errorMessage:e.message})}#w(){this.editState=null,this.focusTree()}#s(t,e){this.dispatchEvent(new CustomEvent(t,{detail:e,bubbles:!0,composed:!0}))}}function A(r,t){if(!t)return{draft:r,encoding:p.RAW_LITERAL};const e=JSON.parse(r);return O.test(e)?{draft:r.slice(1,-1),encoding:p.RAW_STRING_CONTENT}:{draft:e,encoding:p.DECODED_STRING}}function _(r,t){return t===p.DECODED_STRING?JSON.stringify(r):t===p.RAW_STRING_CONTENT?`"${r}"`:r.trim()}function L(r){return r===d.OBJECT?"{":"["}function f(r){return r===d.OBJECT?"}":"]"}function D({source:r,fields:t}){const e=t[0].keyText;return r===S.CHOSEN?`Items are labelled by "${e}", the key you chose. Hover that key and press Unlabel to undo.`:r===S.DETECTED?`Labelled by "${e}": the only key whose value is different in every item. Hover another key and press Label items to choose it.`:"No key identifies these items for sure, so the first fields are shown. Hover a key inside an item and press Label items to choose one."}function M(r){const t=r.type===d.OBJECT?"key":"item";return`${r.childCount.toLocaleString()} ${t}${r.childCount===1?"":"s"}`}customElements.define("json-tree-view",JsonTreeView);
