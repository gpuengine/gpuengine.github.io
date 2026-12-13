import { svg } from "lit";

const ICON_SIZE_PX = 16;

function icon(paths) {
  return svg`<svg class="icon" width=${ICON_SIZE_PX} height=${ICON_SIZE_PX} viewBox="0 0 16 16" fill="none" stroke="currentColor"
    stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}

export const canvasIcon = icon(svg`
  <rect x="1.5" y="6" width="4" height="4" rx="1"></rect>
  <rect x="10.5" y="2" width="4" height="4" rx="1"></rect>
  <rect x="10.5" y="10" width="4" height="4" rx="1"></rect>
  <path d="M5.5 8h2.5M8 4v8M8 4h2.5M8 12h2.5"></path>`);

export const expandAllIcon = icon(svg`
  <path d="M4.5 3.5 8 7l3.5-3.5"></path>
  <path d="M4.5 9 8 12.5 11.5 9"></path>`);

export const collapseAllIcon = icon(svg`
  <path d="M4.5 7 8 3.5 11.5 7"></path>
  <path d="M4.5 12.5 8 9l3.5 3.5"></path>`);

export const searchIcon = icon(svg`
  <circle cx="7" cy="7" r="4.5"></circle>
  <path d="m10.5 10.5 3.5 3.5"></path>`);

export const previousIcon = icon(svg`<path d="M4 10 8 6l4 4"></path>`);

export const nextIcon = icon(svg`<path d="M4 6 8 10l4-4"></path>`);

export const openFileIcon = icon(svg`
  <path d="M1.5 4.5v8a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1H8L6.5 3h-4a1 1 0 0 0-1 1.5Z"></path>`);

export const wrapLinesIcon = icon(svg`
  <path d="M2 3.5h12M2 8h10a2 2 0 0 1 0 4H8.5"></path>
  <path d="m10 10.5-1.5 1.5 1.5 1.5"></path>
  <path d="M2 12.5h3.5"></path>`);

export const copyIcon = icon(svg`
  <rect x="5.5" y="5.5" width="8.5" height="8.5" rx="1.5"></rect>
  <path d="M10.5 3.5V3a1 1 0 0 0-1-1H3a1 1 0 0 0-1 1v6.5a1 1 0 0 0 1 1h.5"></path>`);

export const downloadIcon = icon(svg`
  <path d="M8 2v8.5M4.5 7 8 10.5 11.5 7"></path>
  <path d="M2.5 11.5v1.5a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-1.5"></path>`);

export const clearIcon = icon(svg`
  <path d="M2.5 4h11M6.5 4V2.5h3V4"></path>
  <path d="M3.8 4l.7 9.5a1 1 0 0 0 1 .9h5a1 1 0 0 0 1-.9l.7-9.5"></path>
  <path d="M6.7 7v4.5M9.3 7v4.5"></path>`);
