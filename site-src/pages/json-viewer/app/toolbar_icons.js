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
