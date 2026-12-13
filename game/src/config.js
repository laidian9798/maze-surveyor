// Blueprint Surveyor — every tuning number and colour in one place.
// The drawing board is a fixed 1280x720 logical sheet; the renderer scales
// it to the window, so no rule depends on the screen size.

export const SHEET = { width: 1280, height: 720 };

/** The maze grid: 21 columns by 15 rows of rooms. */
export const GRID = { cols: 21, rows: 15, cell: 37, x: 48, y: 112 };

export const RUN = {
  seconds: 120, // one survey run, counted down
  gateCoverage: 0.6, // fraction of the sheet that must be inked
  keysNeeded: 3, // brass keys scattered in the dead ends
  collapses: 4, // rotten floors that rub out part of the drawing
  loops: 42, // extra walls knocked through so the maze has circuits
  stepMs: 118, // one room per step, tweened
};

/** Cyanotype palette: Prussian blue sheet, bone-white ink, red pencil, amber. */
export const INK = {
  sheet: '#0B2545',
  sheetDeep: '#071A33',
  sheetPanel: '#0E2C52',
  bone: '#E8F1F2',
  boneDim: 'rgba(232,241,242,0.55)',
  boneFaint: 'rgba(232,241,242,0.28)',
  floor: 'rgba(232,241,242,0.10)',
  floorSeen: 'rgba(232,241,242,0.045)',
  dot: 'rgba(232,241,242,0.20)',
  pencil: '#E63946',
  pencilDeep: '#C1121F',
  amber: '#E8A33D',
  brass: '#F2C14E',
  good: '#7BD88F',
};

export const FONT = 'Georgia, "Times New Roman", serif';
export const FONT_SANS = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const FONT_MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

export const BEST_KEY = 'blueprint-surveyor.best';
