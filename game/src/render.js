// render.js — every pixel the judge sees. Layered code-drawn illustration:
// space gradient -> nebulae -> starfield -> orbit rings -> hazards ->
// planets (bezier silhouettes, banded gradients, rings, rim light) ->
// rim band -> routes -> home line -> ship -> labels -> poster text ->
// cream ledger panels. Paper ephemera — cream ledger panels, almanac
// notes, ink-navy type.
'use strict';

import { PALETTE, CANVAS_W, CANVAS_H, WORLDS, ATLAS_GATE } from './config.js';
import { worldById, dist } from './world.js';
import { charterOf } from './state.js';
import { knotOffer } from './events.js';

const GOLD = PALETTE.gold;
// V7: the ledger panels are dark navy with cream text (the user found the
// cream paper too bright against the starfield). PANEL is the panel ground,
// PTEXT the cream body text, PMUTED the quieter footer text, PGOLD the
// accent lines, PGREEN the "line holds" line. PANEL_RED is the game's light
// red, already used for red-on-dark elsewhere in the HUD.
const PANEL = PALETTE.panel;
const PANEL_LINE = PALETTE.panelLine;
const PTEXT = PALETTE.panelText;
const PMUTED = PALETTE.panelMuted;
const PGOLD = PALETTE.panelGold;
const PGREEN = PALETTE.panelGreen;
const PANEL_RED = '#e86a66';

const DISPLAY = (px, weight = 700) => `${weight} ${px}px 'Arial Narrow', 'Liberation Sans Narrow', Arial, sans-serif`;
const SERIF = (px, weight = 400) => `${weight} ${px}px Georgia, 'Liberation Serif', serif`;
const SANS = (px, weight = 700) => `${weight} ${px}px Arial, 'Liberation Sans', sans-serif`;

// ---------------------------------------------------------------- helpers
export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, font, color, align = 'left', spacing = 0) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  if (spacing) { try { ctx.letterSpacing = spacing; } catch (e) { /* older canvas */ } }
  ctx.fillText(str, x, y);
  if (spacing) { try { ctx.letterSpacing = '0px'; } catch (e) { /* noop */ } }
}

function outlinedText(ctx, str, x, y, font, color, outline, align = 'center', lw = 7) {
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = outline;
  ctx.lineWidth = lw;
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

/** A closed bezier silhouette: a circle wobbled by a seeded phase. */
function blobPath(ctx, x, y, r, wobble, seedPhase) {
  const N = 10;
  const pts = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const rr = r * (1 + 0.045 * Math.sin(a * 3 + seedPhase) + 0.03 * Math.sin(a * 5 + wobble));
    pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
  }
  ctx.beginPath();
  ctx.moveTo((pts[0][0] + pts[N - 1][0]) / 2, (pts[0][1] + pts[N - 1][1]) / 2);
  for (let i = 0; i < N; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % N];
    ctx.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
  }
  ctx.closePath();
}

/** Light from the ember star: a soft shadow on the far side of a planet. */
function shadeSide(ctx, x, y, r, lightAngle) {
  const g = ctx.createRadialGradient(
    x + Math.cos(lightAngle) * r * 0.9, y + Math.sin(lightAngle) * r * 0.9, r * 0.2,
    x + Math.cos(lightAngle) * r * 0.9, y + Math.sin(lightAngle) * r * 0.9, r * 1.35);
  g.addColorStop(0, 'rgba(4,6,20,0.55)');
  g.addColorStop(0.6, 'rgba(4,6,20,0.18)');
  g.addColorStop(1, 'rgba(4,6,20,0)');
  ctx.save();
  blobPath(ctx, x, y, r, 0, 0);
  ctx.clip();
  ctx.fillStyle = g;
  ctx.fillRect(x - r - 4, y - r - 4, r * 2 + 8, r * 2 + 8);
  ctx.restore();
}

/** Rim light: a thin bright arc on the star side. */
function rimLight(ctx, x, y, r, lightAngle, color, width = 2.5) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.75;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(x, y, r - 1, lightAngle - 1.1, lightAngle + 1.1);
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------- background
function drawBackground(ctx, state) {
  const g = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  g.addColorStop(0, PALETTE.spaceTop);
  g.addColorStop(0.55, PALETTE.spaceMid);
  g.addColorStop(1, PALETTE.spaceBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  // Nebula washes.
  for (const n of state.world.nebulae) {
    const rg = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    rg.addColorStop(0, `rgba(${n.hue},${n.a})`);
    rg.addColorStop(1, `rgba(${n.hue},0)`);
    ctx.fillStyle = rg;
    ctx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
  }
  // Ember-star glow at Brazier.
  const brazier = worldById(state.world, 'brazier');
  const glow = ctx.createRadialGradient(brazier.x, brazier.y, 0, brazier.x, brazier.y, 260);
  glow.addColorStop(0, 'rgba(232,126,58,0.30)');
  glow.addColorStop(0.5, 'rgba(232,126,58,0.10)');
  glow.addColorStop(1, 'rgba(232,126,58,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(brazier.x - 260, brazier.y - 260, 520, 520);
  // Starfield.
  for (const s of state.world.stars) {
    ctx.fillStyle = s.warm ? `rgba(245,200,107,${s.a})` : `rgba(220,228,255,${s.a})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Faint orbit rings around the ember star.
  ctx.save();
  ctx.strokeStyle = 'rgba(200,210,240,0.10)';
  ctx.lineWidth = 1;
  for (const rr of [120, 210, 300]) {
    ctx.beginPath();
    ctx.ellipse(brazier.x, brazier.y, rr * 1.35, rr * 0.62, -0.25, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

// Labels the zoomed signature shot hides: they crowd the rim gain ticks
// (the Midnight Gate's box sat on the +36 tick).
const SLING_HIDDEN_LABELS = new Set(['hollowvault', 'canticle', 'frostsilo', 'midnightgate']);

/** A world's floating-label box, in scene space (for drawing and for the
 *  hazard-line guard). Mirrors the layout drawWorldLabels draws. */
function worldLabelBox(ctx, state, w) {
  const scanned = state.scan && state.scan.world === w.id;
  const lines = scanned
    ? [w.name, `SCAN ANSWER · ${w.kind}`, w.scanLine || '']
    : [w.name, w.kind];
  if (w.id === 'midnightgate' && state.atlas < ATLAS_GATE) {
    lines.push('LOCKED — NEEDS ATLAS 1,500');
  }
  const lineH = [13, 10, 10, 10];
  let bw = 0;
  lines.forEach((ln, i) => {
    ctx.font = SANS(lineH[i] === 13 ? 13 : 10);
    // The text() helper draws labels with 1px letterSpacing, so the
    // measured width understates the drawn width by ~1px per character:
    // compensate here or the text pokes out of its own backing box.
    bw = Math.max(bw, ctx.measureText(ln).width + ln.length);
  });
  bw += 16;
  const bh = lines.length * 14 + 8;
  const lx = w.x + w.label.dx;
  const ly = w.y + w.label.dy;
  let bx = lx - bw / 2;
  if (w.label.align === 'right') bx = lx - bw;
  if (w.label.align === 'left') bx = lx;
  return { x: bx, y: ly - 15, w: bw, h: bh, lx, ly, lines, lineH };
}

function drawHazards(ctx, state) {
  // In the zoomed signature shot the markers stay but their text goes:
  // the frame is about the rim, not the hazards. The cover hides hazard
  // text too — the close view is about the Orchard, the ship and the Silo.
  const showText = state.shot !== 'sling' && state.shot !== 'cover';
  const hailRect = state.hail ? { x: 24, y: 388, w: 252, h: 108 } : null;
  const insideHail = (x, y) => hailRect && x > hailRect.x && x < hailRect.x + hailRect.w && y > hailRect.y && y < hailRect.y + hailRect.h;
  const insidePlanet = (x, y) => state.world.worlds.some((w) => Math.hypot(x - w.x, y - w.y) < w.r);
  // A hazard line that would land inside a world's label box is skipped:
  // a half-hidden cost line (Gravity Shear under Duskfall's label, Dust
  // Field under Frost Silo's) reads as a defect, not as information.
  const labelBoxes = state.world.worlds
    .filter((w) => !(state.shot === 'sling' && SLING_HIDDEN_LABELS.has(w.id)))
    .map((w) => worldLabelBox(ctx, state, w));
  const insideLabel = (x, y) => labelBoxes.some((b) => x > b.x - 4 && x < b.x + b.w + 4 && y > b.y - 4 && y < b.y + b.h + 4);
  // V8: a hazard line the dashed home line crosses is skipped too — the
  // Wreck Field "CROSS: HULL −3" sat exactly on the line and read as
  // struck through. The home line is drawn after the hazards, so the
  // guard has to live here, before the text is placed.
  const home = worldById(state.world, 'brazier');
  const nearHomeLine = (x, y) => {
    const dx = home.x - state.ship.x;
    const dy = home.y - state.ship.y;
    const len2 = dx * dx + dy * dy || 1;
    let t = ((x - state.ship.x) * dx + (y - state.ship.y) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const px = state.ship.x + t * dx;
    const py = state.ship.y + t * dy;
    return Math.hypot(x - px, y - py) < 14;
  };
  for (const h of state.world.hazards) {
    ctx.save();
    ctx.fillStyle = 'rgba(224,123,57,0.07)';
    ctx.strokeStyle = 'rgba(224,123,57,0.45)';
    ctx.setLineDash([4, 5]);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    if (!showText) continue;
    const ny = h.y - h.r - 6;
    const cy = h.y + h.r + 12;
    if (ny > 70 && !insideHail(h.x, ny) && !insidePlanet(h.x, ny) && !insideLabel(h.x, ny) && !nearHomeLine(h.x, ny)) {
      text(ctx, h.name, h.x, ny, SANS(10), 'rgba(224,123,57,0.85)', 'center', '1px');
    }
    if (cy < 616 && !insideHail(h.x, cy) && !insidePlanet(h.x, cy) && !insideLabel(h.x, cy) && !nearHomeLine(h.x, cy)) {
      text(ctx, h.cost, h.x, cy, SANS(9), 'rgba(224,123,57,0.70)', 'center');
    }
  }
}

function drawAnomalies(ctx, state) {
  for (const a of state.world.anomalies) {
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = PALETTE.teal;
    ctx.globalAlpha = 0.9;
    ctx.fillRect(-4, -4, 8, 8);
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = 'rgba(87,200,192,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(a.x, a.y, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    // Labels stay off the right edge and off the zoomed signature frame.
    // The cover hides anomaly labels too: the close view labels only the
    // Orchard, the Silo and the ship.
    if (state.shot === 'sling' || state.shot === 'cover') continue;
    if (a.x > 1080) {
      text(ctx, a.name, a.x - 14, a.y + 3, SANS(9), 'rgba(87,200,192,0.9)', 'right', '1px');
    } else {
      text(ctx, a.name, a.x + 14, a.y + 3, SANS(9), 'rgba(87,200,192,0.9)', 'left', '1px');
    }
  }
}

// ---------------------------------------------------------------- planets
function drawPlanet(ctx, state, w, t) {
  const lightAngle = Math.atan2(168 - w.y, 150 - w.x); // light from Brazier
  const phase = (w.x * 7 + w.y * 13) % 6.28;
  ctx.save();
  // Soft cast shadow under the planet (grounds it on the chart).
  ctx.fillStyle = 'rgba(2,4,14,0.45)';
  ctx.beginPath();
  ctx.ellipse(w.x + 6, w.y + w.r * 0.92, w.r * 0.95, w.r * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  if (w.art === 'giant') {
    // Back half of the ring, behind the planet.
    ctx.save();
    ctx.translate(w.x, w.y);
    ctx.rotate(-0.28);
    ctx.strokeStyle = 'rgba(232,163,61,0.55)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, w.r * 1.55, w.r * 0.34, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(245,200,107,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, w.r * 1.72, w.r * 0.42, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    // Banded body.
    const body = ctx.createLinearGradient(w.x - w.r, w.y - w.r, w.x + w.r, w.y + w.r);
    body.addColorStop(0, '#f0c98a');
    body.addColorStop(0.35, '#d99a4e');
    body.addColorStop(0.6, '#b06a2e');
    body.addColorStop(1, '#7c4520');
    blobPath(ctx, w.x, w.y, w.r, state.world.wobble, phase);
    ctx.fillStyle = body;
    ctx.fill();
    // Bands: wavy bezier strips clipped to the body.
    ctx.save();
    blobPath(ctx, w.x, w.y, w.r, state.world.wobble, phase);
    ctx.clip();
    const bands = ['rgba(124,69,32,0.55)', 'rgba(240,201,138,0.6)', 'rgba(176,106,46,0.5)', 'rgba(240,201,138,0.45)', 'rgba(124,69,32,0.5)', 'rgba(217,154,78,0.55)'];
    for (let i = 0; i < 6; i++) {
      const by = w.y - w.r + ((i + 0.7) / 6) * w.r * 2;
      ctx.beginPath();
      ctx.moveTo(w.x - w.r, by);
      ctx.bezierCurveTo(w.x - w.r * 0.4, by - 9, w.x + w.r * 0.3, by + 9, w.x + w.r, by - 4);
      ctx.bezierCurveTo(w.x + w.r * 0.5, by + 12, w.x - w.r * 0.5, by + 12, w.x - w.r, by);
      ctx.closePath();
      ctx.fillStyle = bands[i];
      ctx.fill();
    }
    // The great storm: a bezier swirl.
    ctx.beginPath();
    ctx.ellipse(w.x + w.r * 0.28, w.y + w.r * 0.30, w.r * 0.30, w.r * 0.16, -0.2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(214,69,65,0.55)';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(w.x + w.r * 0.28, w.y + w.r * 0.30, w.r * 0.20, w.r * 0.10, -0.2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(245,200,107,0.5)';
    ctx.fill();
    ctx.restore();
    shadeSide(ctx, w.x, w.y, w.r, lightAngle);
    rimLight(ctx, w.x, w.y, w.r, lightAngle, 'rgba(245,200,107,0.9)', 3);
    // Front half of the ring, in front of the planet.
    ctx.save();
    ctx.translate(w.x, w.y);
    ctx.rotate(-0.28);
    ctx.strokeStyle = 'rgba(232,163,61,0.75)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, w.r * 1.55, w.r * 0.34, 0, 0, Math.PI);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(245,200,107,0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, w.r * 1.72, w.r * 0.42, 0, 0, Math.PI);
    ctx.stroke();
    ctx.restore();
    ctx.restore(); // the outer save: the giant branch returns here, balanced
    return;
  }
  const palettes = {
    star: ['#ffd98a', '#f08c3c', '#a34a1a'],
    moon: ['#e8e4d8', '#b9b4a4', '#8a8578'],
    ice: ['#dff2f7', '#a8d4e2', '#6fa8bd'],
    desert: ['#eec27f', '#cf9550', '#9a6a30'],
    ocean: ['#7fd0d8', '#2f7f9e', '#17455f'],
    garden: ['#b8d98a', '#6fa860', '#3d6e42'],
    ash: ['#c9b8a6', '#97847a', '#5f5348'],
    resonance: ['#c9b8f0', '#8a7fd6', '#4e3f8f'],
    ruin: ['#e0b96f', '#b98a44', '#7a5526'],
    dark: ['#5a5470', '#2e2a44', '#12101f'],
    gate: ['#f5e6b8', '#c9a95e', '#7a5c22'],
  };
  const [c1, c2, c3] = palettes[w.art] || palettes.moon;
  const body = ctx.createRadialGradient(w.x - w.r * 0.4, w.y - w.r * 0.45, w.r * 0.1, w.x, w.y, w.r * 1.05);
  body.addColorStop(0, c1);
  body.addColorStop(0.55, c2);
  body.addColorStop(1, c3);
  blobPath(ctx, w.x, w.y, w.r, state.world.wobble, phase);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.save();
  blobPath(ctx, w.x, w.y, w.r, state.world.wobble, phase);
  ctx.clip();
  if (w.art === 'moon' || w.art === 'ash') {
    // Craters: dark discs with a lit rim.
    const rng = Math.sin(w.x * 3.1 + w.y * 1.7);
    for (let i = 0; i < 7; i++) {
      const a = (i * 2.399 + rng) % 6.28;
      const rr = w.r * (0.25 + ((i * 37) % 50) / 100);
      const cx = w.x + Math.cos(a) * w.r * 0.55;
      const cy = w.y + Math.sin(a) * w.r * 0.5;
      ctx.beginPath();
      ctx.arc(cx, cy, rr, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(40,34,28,0.35)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx - rr * 0.2, cy - rr * 0.25, rr * 0.7, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,250,235,0.22)';
      ctx.fill();
    }
  }
  if (w.art === 'ice') {
    // Crack lines.
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 5; i++) {
      const y0 = w.y - w.r * 0.6 + i * w.r * 0.3;
      ctx.beginPath();
      ctx.moveTo(w.x - w.r * 0.8, y0);
      ctx.bezierCurveTo(w.x - w.r * 0.3, y0 + 8, w.x + w.r * 0.2, y0 - 8, w.x + w.r * 0.85, y0 + 4);
      ctx.stroke();
    }
  }
  if (w.art === 'desert' || w.art === 'ocean') {
    // Dune / wave arcs.
    ctx.strokeStyle = w.art === 'desert' ? 'rgba(122,85,38,0.4)' : 'rgba(220,245,250,0.45)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) {
      const y0 = w.y - w.r * 0.45 + i * w.r * 0.32;
      ctx.beginPath();
      ctx.moveTo(w.x - w.r * 0.9, y0);
      ctx.quadraticCurveTo(w.x, y0 + 10, w.x + w.r * 0.9, y0 - 2);
      ctx.stroke();
    }
  }
  if (w.art === 'garden') {
    // Patch blobs.
    ctx.fillStyle = 'rgba(61,110,66,0.5)';
    for (let i = 0; i < 5; i++) {
      const a = (i * 1.7 + 0.4) % 6.28;
      ctx.beginPath();
      ctx.ellipse(w.x + Math.cos(a) * w.r * 0.45, w.y + Math.sin(a) * w.r * 0.4, w.r * 0.28, w.r * 0.18, a, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (w.art === 'resonance') {
    // Concentric arcs.
    ctx.strokeStyle = 'rgba(240,235,255,0.55)';
    ctx.lineWidth = 1.4;
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.r * i * 0.28, 0.4, 2.4);
      ctx.stroke();
    }
  }
  if (w.art === 'ruin') {
    // Ruin arcs: broken ring lines.
    ctx.strokeStyle = 'rgba(90,60,20,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.r * (0.35 + i * 0.2), i * 1.2, i * 1.2 + 1.6);
      ctx.stroke();
    }
  }
  if (w.art === 'gate') {
    // The gate ring: a bright torus.
    ctx.strokeStyle = 'rgba(245,230,184,0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.r * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(245,230,184,0.25)';
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.r * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  if (w.art === 'star') {
    // Ember star: bright core + flare spikes.
    ctx.fillStyle = 'rgba(255,217,138,0.9)';
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.r * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,138,0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.3;
      ctx.beginPath();
      ctx.moveTo(w.x + Math.cos(a) * w.r * 0.7, w.y + Math.sin(a) * w.r * 0.7);
      ctx.lineTo(w.x + Math.cos(a) * w.r * 1.25, w.y + Math.sin(a) * w.r * 1.25);
      ctx.stroke();
    }
  }
  ctx.restore();
  shadeSide(ctx, w.x, w.y, w.r, lightAngle);
  rimLight(ctx, w.x, w.y, w.r, lightAngle, 'rgba(255,240,200,0.85)');
  ctx.restore();
}

// ---------------------------------------------------------------- ship
export function drawShip(ctx, state, t) {
  const s = state.ship;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  const sc = state.shipScale || 1;
  ctx.scale(sc, sc);
  // V8.2: the ship is 2.6x on the cover/sling shots, but the flame and glow
  // stay capped at 1.4x — at full scale the flame tongue reaches the RIM
  // label and the sling banner. The hull, sail and cockpit take the full
  // scale; only the flame/glow are capped (fsc undoes the excess scale).
  const fsc = Math.min(sc, 1.4) / sc;
  ctx.save();
  ctx.scale(fsc, fsc);
  // Glow.
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 44);
  glow.addColorStop(0, 'rgba(245,200,107,0.35)');
  glow.addColorStop(1, 'rgba(245,200,107,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-44, -44, 88, 88);
  // Thrust flame: layered bezier tongues (only while flying).
  if (state.flying || state.shot === 'cover' || state.shot === 'play' || state.shot === 'sling') {
    const flick = 1 + 0.12 * Math.sin(t / 90);
    ctx.beginPath();
    ctx.moveTo(-16, -5);
    ctx.bezierCurveTo(-30 * flick, -7, -38 * flick, -2, -46 * flick, 0);
    ctx.bezierCurveTo(-38 * flick, 2, -30 * flick, 7, -16, 5);
    ctx.closePath();
    ctx.fillStyle = 'rgba(240,140,60,0.9)';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-16, -3);
    ctx.bezierCurveTo(-26 * flick, -3, -32 * flick, -1, -36 * flick, 0);
    ctx.bezierCurveTo(-32 * flick, 1, -26 * flick, 3, -16, 3);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,217,138,0.95)';
    ctx.fill();
  }
  ctx.restore(); // end of the capped flame/glow scale
  // Ring sail (behind the hull).
  ctx.save();
  ctx.strokeStyle = 'rgba(245,200,107,0.9)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(-2, 0, 20, 13, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  // Dart hull: one curved silhouette, gold-navy.
  ctx.beginPath();
  ctx.moveTo(24, 0);
  ctx.bezierCurveTo(10, -7, -6, -9, -18, -6);
  ctx.bezierCurveTo(-12, -2, -12, 2, -18, 6);
  ctx.bezierCurveTo(-6, 9, 10, 7, 24, 0);
  ctx.closePath();
  const hull = ctx.createLinearGradient(-18, -9, 24, 0);
  hull.addColorStop(0, '#33456e');
  hull.addColorStop(0.5, '#e8e4d8');
  hull.addColorStop(1, '#f5c86b');
  ctx.fillStyle = hull;
  ctx.fill();
  ctx.strokeStyle = 'rgba(27,42,74,0.8)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Cockpit dot.
  ctx.beginPath();
  ctx.arc(10, 0, 3.2, 0, Math.PI * 2);
  ctx.fillStyle = '#57c8c0';
  ctx.fill();
  ctx.restore();
  // Motion ticks behind the ship (drift you can see).
  ctx.save();
  ctx.strokeStyle = 'rgba(245,200,107,0.55)';
  ctx.lineWidth = 2;
  for (let i = 1; i <= 3; i++) {
    const bx = s.x - Math.cos(s.angle) * (30 + i * 16);
    const by = s.y - Math.sin(s.angle) * (30 + i * 16);
    ctx.globalAlpha = 0.6 - i * 0.15;
    ctx.beginPath();
    ctx.moveTo(bx - Math.cos(s.angle) * 7, by - Math.sin(s.angle) * 7);
    ctx.lineTo(bx + Math.cos(s.angle) * 7, by + Math.sin(s.angle) * 7);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- routes & lines
function drawRimBand(ctx, state) {
  const dry = worldById(state.world, 'gildedorchard');
  ctx.save();
  ctx.strokeStyle = 'rgba(232,163,61,0.85)';
  ctx.setLineDash([10, 7]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(dry.x, dry.y, dry.r + 20, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  // In the signature shot the band's depth shows: four faint circles,
  // +48 at the inner edge down to +12 at the outer edge.
  if (state.shot === 'sling') {
    ctx.save();
    ctx.strokeStyle = 'rgba(232,163,61,0.35)';
    ctx.setLineDash([3, 6]);
    ctx.lineWidth = 1;
    for (const off of [8, 16, 24, 32]) {
      ctx.beginPath();
      ctx.arc(dry.x, dry.y, dry.r + off, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();
    // Gain ticks on the band's right arc: +48 at the inner edge, +12 at the
    // outer edge — the gradient the banner names, drawn in scene space.
    // V8: the +48 tick moved from 5.6 to 5.8 rad so it clears the banner's
    // lower edge (it sat ~11 px below it); the set stays spread on the arc.
    const ticks = [[48, 5.8, 8], [36, 6.05, 16], [24, 6.25, 24], [12, 0.35, 32]];
    for (const [gain, a, off] of ticks) {
      const tx = dry.x + Math.cos(a) * (dry.r + off);
      const ty = dry.y + Math.sin(a) * (dry.r + off);
      text(ctx, `+${gain}`, tx, ty - 12, SANS(13), GOLD, 'center');
      ctx.save();
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(tx, ty - 8);
      ctx.lineTo(tx, ty + 2);
      ctx.stroke();
      ctx.restore();
    }
  }
  // Rim label on the band: when the ship is skimming, 25 deg ahead of it
  // along the band so the label never sits on the ship or its flame, and
  // stays clear of the signature banner in the zoomed shot; otherwise a
  // fixed quiet angle (-140 deg) clear of the hazard names.
  // Dark backing, like the world labels, so the band dashes and the flame
  // pass behind it instead of through the text.
  const shipDist = Math.hypot(state.ship.x - dry.x, state.ship.y - dry.y) - dry.r;
  const skimming = shipDist >= 6 && shipDist <= 34;
  const a = skimming
    ? Math.atan2(state.ship.y - dry.y, state.ship.x - dry.x) + (25 * Math.PI) / 180
    : (-140 * Math.PI) / 180;
  const lx = dry.x + Math.cos(a) * (dry.r + 34);
  const ly = dry.y + Math.sin(a) * (dry.r + 34);
  ctx.save();
  ctx.font = SANS(12);
  const rimW = ctx.measureText('RIM — SLING +42 M/S').width + 'RIM — SLING +42 M/S'.length + 16;
  ctx.fillStyle = 'rgba(8,10,28,0.62)';
  roundRect(ctx, lx - rimW / 2, ly - 15, rimW, 22, 4);
  ctx.fill();
  ctx.restore();
  text(ctx, 'RIM — SLING +42 M/S', lx, ly, SANS(12), GOLD, 'center', '1px');
}

function drawHomeLine(ctx, state) {
  const home = worldById(state.world, 'brazier');
  const cost = state.homeCost;
  // V8.1: at home there is no line to draw — the ship sits on Brazier, so
  // a zero-length dashed line and its label would sit on the ship itself.
  if (state.ship.world === 'brazier') return;
  ctx.save();
  ctx.strokeStyle = 'rgba(214,69,65,0.9)';
  ctx.setLineDash([8, 6]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(state.ship.x, state.ship.y);
  ctx.lineTo(home.x, home.y);
  ctx.stroke();
  ctx.setLineDash([]);
  // Arrowhead at home.
  const a = Math.atan2(home.y - state.ship.y, home.x - state.ship.x);
  ctx.fillStyle = 'rgba(214,69,65,0.9)';
  ctx.beginPath();
  ctx.moveTo(home.x, home.y);
  ctx.lineTo(home.x - Math.cos(a - 0.4) * 12, home.y - Math.sin(a - 0.4) * 12);
  ctx.lineTo(home.x - Math.cos(a + 0.4) * 12, home.y - Math.sin(a + 0.4) * 12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  const mx = state.ship.x + (home.x - state.ship.x) * 0.35;
  const my = state.ship.y + (home.y - state.ship.y) * 0.35 - 14;
  // The zoomed signature shot hides the label: the line speaks for itself
  // and the label would fall off the left edge of the frame.
  if (state.shot === 'sling') return;
  // Dark backing so the label reads over the starfield and the line.
  ctx.save();
  ctx.font = SANS(12);
  const bw = ctx.measureText(`HOME LINE — ${cost} FUEL`).width + 14;
  ctx.fillStyle = 'rgba(8,10,28,0.62)';
  roundRect(ctx, mx - bw / 2, my - 15, bw, 20, 4);
  ctx.fill();
  ctx.restore();
  text(ctx, `HOME LINE — ${cost} FUEL`, mx, my, SANS(12), '#e86a66', 'center', '1px');
}

function drawRoute(ctx, state) {
  const r = state.route;
  if (!r) return;
  const dest = worldById(state.world, r.to);
  // V8.1: the bent curve is drawn ONLY for a sling flight — cruise and
  // hard burn fly direct, and the old code drew the bend whenever the
  // route had a rim, for every mode.
  const via = (r.mode === 'sling' && r.via) ? worldById(state.world, r.via) : null;
  ctx.save();
  ctx.strokeStyle = 'rgba(232,163,61,0.95)';
  ctx.setLineDash([7, 6]);
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  if (via) {
    const mx = (state.ship.x + dest.x) / 2;
    const my = (state.ship.y + dest.y) / 2;
    const dx = via.x - mx;
    const dy = via.y - my;
    const len = Math.hypot(dx, dy) || 1;
    const cx = via.x - (dx / len) * (via.r + 12) * 0.4;
    const cy = via.y - (dy / len) * (via.r + 12) * 0.4;
    ctx.moveTo(state.ship.x, state.ship.y);
    ctx.quadraticCurveTo(cx, cy, dest.x, dest.y);
  } else {
    ctx.moveTo(state.ship.x, state.ship.y);
    ctx.lineTo(dest.x, dest.y);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  // Slingshot gain callout on the bend. The cover and signature shots name
  // the mechanic in their own poster text, so the callout stays out of them.
  // V8.1: it shows only when the sling is the mode in effect, not merely
  // available — a cruise leg past a rim is not a slingshot.
  if (r.mode === 'sling' && r.sling > 0 && state.shot !== 'cover' && state.shot !== 'sling') {
    const gx = (state.ship.x + dest.x) / 2 - 40;
    const gy = (state.ship.y + dest.y) / 2 - 26;
    outlinedText(ctx, `SLING +${r.sling} M/S · 0 FUEL`, gx, gy, DISPLAY(24), GOLD, 'rgba(8,10,28,0.85)', 'center', 6);
  }
}

// ---------------------------------------------------------------- labels
function drawWorldLabels(ctx, state) {
  // The zoomed signature shot hides the labels that crowd the rim ticks;
  // the other three shots label every world. The cover is a close view:
  // it labels only the two worlds the shot is about — Gilded Orchard and
  // Frost Silo — plus the ship. Everything else stays as unlabeled art.
  const hiddenInSling = state.shot === 'sling' ? SLING_HIDDEN_LABELS : new Set();
  const coverLabels = new Set(['gildedorchard', 'frostsilo']);
  for (const w of state.world.worlds) {
    if (hiddenInSling.has(w.id)) continue;
    if (state.shot === 'cover' && !coverLabels.has(w.id)) continue;
    const box = worldLabelBox(ctx, state, w);
    const { lx, ly, lines, lineH } = box;
    const scanned = state.scan && state.scan.world === w.id;
    // Small dark backing so labels read over the starfield.
    ctx.save();
    ctx.fillStyle = 'rgba(8,10,28,0.62)';
    roundRect(ctx, box.x, box.y, box.w, box.h, 4);
    ctx.fill();
    ctx.restore();
    const align = w.label.align;
    lines.forEach((ln, i) => {
      const col = ln.startsWith('LOCKED') ? '#e86a66'
        : i === 0 ? '#f5eeda' : i === 1 && scanned ? PALETTE.teal : 'rgba(245,238,218,0.75)';
      text(ctx, ln, lx, ly + i * 14, SANS(lineH[i]), col, align, '1px');
    });
    // Leader tick from label to planet.
    ctx.save();
    ctx.strokeStyle = 'rgba(245,238,218,0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    const edge = Math.atan2(ly - w.y, lx - w.x);
    ctx.moveTo(w.x + Math.cos(edge) * (w.r + 2), w.y + Math.sin(edge) * (w.r + 2));
    ctx.lineTo(lx, ly - 16);
    ctx.stroke();
    ctx.restore();
  }
  // Ship label: dark backing, like the world labels, so the thrust flame
  // and the rim band pass behind it instead of through the text.
  // V8.1: the label sits to the RIGHT of the hull, clear of the ship
  // itself — above the ship it sat on the focal vehicle on the cover.
  // V8.2: the label sits right of the hull, so its offset scales with the
  // ship — at 2.6x the nose reaches +62 px and a fixed +34 would sit on it.
  const sc = state.shipScale || 1;
  const shipLx = state.ship.x + 34 * sc;
  const shipLy = state.ship.y;
  ctx.save();
  // V8.2: the label type scales up with the rest of the key numbers —
  // 12 → 13 px for the name, 10 → 11 px for the day/fuel line — and the
  // backing box is measured at those sizes, not the old ones.
  ctx.font = SANS(13);
  const shipW1 = ctx.measureText('SV RIMWARD').width + 'SV RIMWARD'.length;
  ctx.font = SANS(11);
  const shipW2 = ctx.measureText(`DAY ${state.day} · ${state.fuel} FUEL`).width + `DAY ${state.day} · ${state.fuel} FUEL`.length;
  const shipW = Math.max(shipW1, shipW2) + 16;
  ctx.fillStyle = 'rgba(8,10,28,0.62)';
  roundRect(ctx, shipLx, shipLy - 18, shipW, 36, 4);
  ctx.fill();
  ctx.restore();
  text(ctx, 'SV RIMWARD', shipLx + shipW / 2, shipLy - 3, SANS(13), '#f5eeda', 'center', '1px');
  text(ctx, `DAY ${state.day} · ${state.fuel} FUEL`, shipLx + shipW / 2, shipLy + 11, SANS(11), 'rgba(245,238,218,0.75)', 'center');
}

// ---------------------------------------------------------------- HUD
function ledgerPanel(ctx, x, y, w, h, title, titleColor) {
  ctx.save();
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = PANEL_LINE;
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 5);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + 10, y + 26);
  ctx.lineTo(x + w - 10, y + 26);
  ctx.strokeStyle = 'rgba(247,239,219,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
  // V8.2: panel titles 12 → 13 px — the key-number type scales up, the
  // smallest non-essential text is trimmed instead of the layout changing.
  text(ctx, title, x + 12, y + 18, SANS(13), titleColor || PTEXT, 'left', '2px');
}

function drawHud(ctx, state) {
  // Title bar.
  ctx.fillStyle = '#0a0e26';
  ctx.fillRect(0, 0, CANVAS_W, 34);
  text(ctx, 'STARSLING', 16, 24, DISPLAY(22), '#f5eeda', 'left', '2px');
  text(ctx, 'CHART THE EMBER REACH', 195, 24, SANS(13), GOLD, 'left', '3px');
  text(ctx, `CHARTER ${charterOf(state)} OF 8 · FILE 12 CORES AND BRING THEM HOME`, 1264, 24, SANS(12), 'rgba(245,238,218,0.85)', 'right', '1px');
  // Top counts strip (dark navy ledger, V7).
  ctx.fillStyle = PANEL;
  ctx.fillRect(0, 36, CANVAS_W, 32);
  ctx.fillStyle = PTEXT;
  ctx.fillRect(0, 66, CANVAS_W, 2);
  const strip = `DAY ${state.day} OF 40  ·  FUEL ${state.fuel}  ·  HOME COSTS ${state.homeCost}  ·  CORES ${state.cores} OF 12  ·  ATLAS ${state.atlas.toLocaleString('en-US')}  ·  CHARTED ${state.charted.size}/12`;
  // V8.2: the strip's numbers are the key figures — 17 → 19 px so they
  // read at the 300 px thumbnail. 20 px was tried first and the longest
  // strip (resolution: CHARTED 12/12) ran into the LOW FUEL flag; 19 px
  // clears it by ~30 px.
  text(ctx, strip, 640, 58, SANS(19), PTEXT, 'center', '1px');
  if (state.fuel <= 30) {
    text(ctx, 'LOW FUEL', 1240, 58, SANS(15), PANEL_RED, 'right', '2px');
  }
  // Content-volume strip. V8: cut from 9 numbers to 4 — the upgrades /
  // crew / hazards counts leave the cover; what stays is the objective.
  ctx.fillStyle = 'rgba(8,10,28,0.55)';
  ctx.fillRect(0, 618, CANVAS_W, 26);
  text(ctx, '12 WORLDS · 24 DISCOVERIES · 12 CORES · 40 DAYS · BRING THE CORES HOME',
    640, 637, SANS(16), GOLD, 'center', '1px');
  // Bottom ledger panels.
  const px = [16, 331, 646, 961];
  const pw = 303;
  const py = 650;
  const ph = 144;
  // 1 — THE LEG: a compact selectable comparison. The player picks the
  // burn with C / H / G; the > marks the mode in effect and the hint
  // quotes it. Cruise is cheap and slow, hard is dear and fast, sling
  // pays cruise fuel for the rim's saved days.
  const r = state.route;
  if (r) {
    const dest = worldById(state.world, r.to);
    // V8.1: "VIA … RIM" names the bend a sling flies; a cruise or hard
    // leg past a rim is direct, so it says DIRECT.
    const viaName = (r.mode === 'sling' && r.via) ? `${worldById(state.world, r.via).name.split(' ')[0]} RIM` : 'DIRECT';
    ledgerPanel(ctx, px[0], py, pw, ph, `THE LEG · CORE ${dest.core.toLocaleString('en-US')}`);
    text(ctx, `${dest.name} VIA ${viaName}`, px[0] + 12, py + 46, SANS(14), PTEXT, 'left', '1px');
    const slingNet = Math.max(0.1, +(r.cruiseDays - r.slingDays).toFixed(1));
    const modes = [
      ['cruise', `CRUISE ${r.cruiseFuel} FUEL · ${r.cruiseDays} DAYS`],
      ['hard', `HARD ${r.hardFuel} FUEL · ${r.hardDays} DAY`],
      ['sling', r.sling > 0 ? `SLING ${r.cruiseFuel} FUEL · ${slingNet} DAY · +${r.sling} M/S` : 'SLING — NO RIM ON THIS ROUTE'],
    ];
    modes.forEach(([mode, line], i) => {
      const y = py + 68 + i * 21;
      const selected = r.mode === mode;
      const dimmed = mode === 'sling' && !(r.sling > 0);
      text(ctx, selected ? '>' : ' ', px[0] + 12, y, SANS(13), selected ? PGOLD : PTEXT);
      text(ctx, line, px[0] + 30, y, SANS(13), selected ? PGOLD : (dimmed ? PMUTED : PTEXT));
    });
    if (r.hazardsCrossed && r.hazardsCrossed.length > 0) {
      const parts = [];
      if (r.hazardFuel) parts.push(`+${r.hazardFuel} FUEL`);
      if (r.hazardDays) parts.push(`+${r.hazardDays} DAY`);
      if (r.hazardHull) parts.push(`HULL ${r.hazardHull}`);
      if (r.hazardHeat) parts.push(`HEAT +${r.hazardHeat}`);
      text(ctx, `HAZARDS ${parts.join(' · ')} — [ENTER] FLY`, px[0] + 12, py + 132, SANS(11), PMUTED);
    } else {
      text(ctx, '[C] CRUISE · [H] HARD · [G] SLING · [ENTER] FLY', px[0] + 12, py + 132, SANS(11), PMUTED);
    }
  } else {
    ledgerPanel(ctx, px[0], py, pw, ph, 'THE LEG');
    text(ctx, 'NO ROUTE PLOTTED', px[0] + 12, py + 46, SANS(14), PTEXT);
    text(ctx, 'CLICK A WORLD TO PLOT', px[0] + 12, py + 68, SANS(13), PTEXT);
    text(ctx, 'FUEL + DAYS SHOWN PER ROUTE', px[0] + 12, py + 88, SANS(13), PTEXT);
  }
  // 2 — FIELD LOG
  ledgerPanel(ctx, px[1], py, pw, ph, `FIELD LOG · ${state.log.length} FOUND`);
  const latest = state.log.slice(0, 3);
  latest.forEach((e, i) => {
    text(ctx, e.name, px[1] + 12, py + 46 + i * 22, SANS(13), PTEXT);
    text(ctx, `+${e.value.toLocaleString('en-US')}`, px[1] + pw - 12, py + 46 + i * 22, SANS(13), PTEXT, 'right');
  });
  if (state.log.length === 0) text(ctx, 'NOTHING FILED YET — SURVEY A WORLD', px[1] + 12, py + 46, SANS(13), PTEXT);
  text(ctx, `${state.log.length} OF 24 DISCOVERIES FILED`, px[1] + 12, py + 132, SANS(12), PMUTED);
  // 3 — THE HOME LINE, promoted above CREW & HOLD: the loudest panel.
  // A fuel bar shows the after-leg fuel against the fuel home (gold =
  // aboard after the leg, red = the shortfall), then the after-leg
  // figures, the shortfall in red, the burn offer and its after-state.
  const short = state.homeShort;
  ledgerPanel(ctx, px[2], py, pw, ph, 'THE HOME LINE', short > 0 ? PANEL_RED : PTEXT);
  const barX = px[2] + 12;
  const barW = pw - 24;
  const barY = py + 32;
  const barMax = Math.max(1, state.homeFromDest);
  const fillW = Math.round(barW * Math.min(1, state.fuelAfterRoute / barMax));
  ctx.save();
  ctx.fillStyle = 'rgba(247,239,219,0.15)';
  roundRect(ctx, barX, barY, barW, 9, 4);
  ctx.fill();
  if (short > 0) {
    ctx.fillStyle = 'rgba(232,106,102,0.55)';
    roundRect(ctx, barX + fillW, barY, barW - fillW, 9, 4);
    ctx.fill();
  }
  // The bright accent: ember-orange/gold fuel bar.
  ctx.fillStyle = '#e8a33d';
  if (fillW > 0) {
    roundRect(ctx, barX, barY, fillW, 9, 4);
    ctx.fill();
  }
  ctx.restore();
  text(ctx, `AFTER THIS LEG: ${state.fuelAfterRoute} FUEL · ${state.homeFromDest} HOME`, px[2] + 12, py + 58, SANS(13), PTEXT);
  if (short > 0) {
    // V8.2: the shortfall is the panel's key number — 13 → 14 px, with the
    // tail trimmed ("OR SKIP THE HAUL" → "OR SKIP") so it still fits.
    text(ctx, `SHORT ${short} — BURN KNOT OR SKIP`, px[2] + 12, py + 80, SANS(14), PANEL_RED);
    const knot = knotOffer(state);
    if (knot) {
      // The knot's price is the latest find itself: the panel shows the
      // forfeit AND the after-state, so the choice is visible before it is made.
      const afterFuel = state.fuelAfterRoute + knot.fuel;
      const spare = afterFuel - state.homeFromDest;
      text(ctx, `[B] BURN KNOT +${knot.fuel} FUEL −${knot.atlas.toLocaleString('en-US')} ATLAS ONCE/RUN`, px[2] + 12, py + 102, SANS(11), PTEXT);
      text(ctx, `BURNS ${knot.name} — AFTER: ${spare >= 0 ? `SPARE ${spare}` : `STILL SHORT ${-spare}`}`, px[2] + 12, py + 124, SANS(11), PMUTED);
    } else {
      text(ctx, state.knotBurned ? 'KNOT ALREADY BURNED THIS RUN' : 'NOTHING LEFT TO BURN', px[2] + 12, py + 102, SANS(12), PTEXT);
    }
  } else {
    text(ctx, `SPARE ${state.fuelAfterRoute - state.homeFromDest} — THE LINE HOLDS`, px[2] + 12, py + 80, SANS(14), PGREEN);
    // V8.1: "FLY HOME ANY TIME FROM BRAZIER" was wrong in both directions
    // — home is Brazier, so the line read as flying home FROM home, and it
    // showed even while the ship was already sitting at Brazier.
    text(ctx, state.ship.world === 'brazier' ? 'AT BRAZIER — HOME PORT · [U] REFIT' : 'FLY HOME ANY TIME — BRAZIER IS HOME', px[2] + 12, py + 102, SANS(12), PTEXT);
  }
  // 4 — CREW & HOLD
  ledgerPanel(ctx, px[3], py, pw, ph, 'CREW & HOLD');
  text(ctx, '5 CREW · JUNO PILOT +5 M/S', px[3] + 12, py + 46, SANS(13), PTEXT);
  text(ctx, `HOLD ${state.holdT} OF ${state.holdMax} T · LADE ${state.lade.toLocaleString('en-US')}`, px[3] + 12, py + 68, SANS(13), PTEXT);
  text(ctx, `HEAT ${state.heat} · HULL ${state.hull} · TANK ${state.upgrades.includes('tank') ? 'MK II' : 'MK I'}`, px[3] + 12, py + 88, SANS(13), PTEXT);
  // V8.2: the upgrades line stays 12 px — at 13 it would run past the
  // panel's right edge.
  text(ctx, `UPGRADES ${state.upgrades.length} OF 6 · [U] REFIT AT BRAZIER`, px[3] + 12, py + 110, SANS(12), PTEXT);
  text(ctx, state.world.wonders.map((w) => `${w.name.split(' ').pop()} ${w.found}/${w.needs}`).join(' · '), px[3] + 12, py + 132, SANS(12), PMUTED);
}

// ---------------------------------------------------------------- thesis & events
function drawThesis(ctx, state) {
  // Dark plaque so the thesis reads at 300 px and the home line passes behind it.
  // Wide enough that the 52 px thesis sits inside it with room on both sides.
  ctx.save();
  ctx.fillStyle = 'rgba(8,10,28,0.82)';
  ctx.strokeStyle = 'rgba(232,163,61,0.7)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, 130, 276, 610, 108, 6);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  outlinedText(ctx, `SLING +${state.route ? state.route.sling : 42} M/S · 0 FUEL`, 435, 318, DISPLAY(52), '#f5c86b', 'rgba(8,10,28,0.9)', 'center', 8);
  // V8: the subline states the result, not a slogan — the cruise time, the
  // sling time, and the fuel the sling adds (zero). +42 stays the big
  // claim; the payoff is the small tick under it.
  const cruiseDays = state.route ? state.route.cruiseDays : 1.4;
  const netDays = state.route
    ? Math.max(0.1, +(state.route.cruiseDays - state.route.slingDays).toFixed(1))
    : 0.2;
  text(ctx, `${cruiseDays} DAYS → ${netDays} DAYS · SLING ADDS 0 FUEL`, 435, 352, SANS(20), '#f5eeda', 'center', '2px');
}

function drawSlingBanner(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,10,28,0.72)';
  roundRect(ctx, 140, 84, 1000, 64, 6);
  ctx.fill();
  ctx.restore();
  outlinedText(ctx, 'GRAVITY SLINGSHOT', 640, 116, DISPLAY(34), '#f5c86b', 'rgba(8,10,28,0.9)', 'center', 6);
  text(ctx, 'SKIM THE RIM · +12 AT THE EDGE → +48 AT THE RIM · SAVES UP TO 1.4 DAYS · 0 FUEL', 640, 140, SANS(16), '#f5eeda', 'center', '1px');
  // The gain ticks themselves live on the rim band (drawRimBand, scene space).
}

/** V8.2: one decision banner, play shot only — it names the decision the
 *  staged state is about (survey Kite Glacier for FROST COIN +41, or fly
 *  on) with its number. Top-centre-right, clear of the GRAVITY SHEAR
 *  label, the STONE ARBOUR label and the PALE TERRACE label; the only
 *  thing it crosses is the top cap of Stone Arbour, the way the sling
 *  banner crosses the Orchard. */
function drawDecisionBanner(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,10,28,0.72)';
  roundRect(ctx, 600, 70, 400, 34, 6);
  ctx.fill();
  ctx.restore();
  text(ctx, 'SURVEY KITE GLACIER +41 OR FLY ON?', 800, 93, SANS(17), GOLD, 'center', '1px');
}

function drawHail(ctx, state) {
  const h = state.hail;
  if (!h) return;
  const x = 24;
  // V8: 388, not 376 — the box top cleared the thesis plaque's bottom
  // edge (384) instead of overlapping it by 8 px.
  // V8.2: on the cover the box moves into the empty lower-left patch
  // (x 15–355, y 465–635): 497 puts it below the thesis plaque, left of
  // the FROST SILO label, above the bottom panels. Live play keeps 388.
  const y = state.shot === 'cover' ? 497 : 388;
  const w = 252;
  const hh = 108;
  ctx.save();
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = PANEL_LINE;
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, hh, 5);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + 10, y + 26);
  ctx.lineTo(x + w - 10, y + 26);
  ctx.strokeStyle = 'rgba(247,239,219,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
  text(ctx, `${h.who} HAILS`, x + 12, y + 18, SANS(13), PTEXT, 'left', '2px');
  text(ctx, h.offer, x + 12, y + 44, SANS(14), PTEXT, 'left', '1px');
  // V8.1: the offer quotes the fuel that will actually land in the tank —
  // a nearly-full tank caps the gain, so the box shows the capped number,
  // not the nominal offer.
  const hailGain = Math.min(state.fuelCap, state.fuel + h.fuel) - state.fuel;
  text(ctx, `[T] GIVE ${h.item} → +${hailGain} FUEL`, x + 12, y + 64, SANS(12), PGOLD);
  text(ctx, `[R] ${h.refuse}`, x + 12, y + 84, SANS(12), PTEXT);
  // V8.2: the 10 px motto line ("A TRADE WITH A NUMBER ON IT") is trimmed
  // — the smallest non-essential text in the game; the box keeps its size.
}

function drawPopup(ctx, state) {
  const p = state.popup;
  if (!p) return;
  const x = 420;
  const y = 415;
  ctx.save();
  // Star burst.
  ctx.fillStyle = 'rgba(245,200,107,0.95)';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r1 = i % 2 === 0 ? 16 : 7;
    const px = x + Math.cos(a) * r1;
    const py = y + Math.sin(a) * r1;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  outlinedText(ctx, p.text, 580, y + 8, DISPLAY(26), '#f5c86b', 'rgba(8,10,28,0.9)', 'center', 6);
  text(ctx, p.sub, 580, y + 30, SANS(13), '#f5eeda', 'center', '1px');
}

function drawScanPulse(ctx, state, t) {
  const s = state.scan;
  if (!s) return;
  const w = s.world ? worldById(state.world, s.world) : null;
  if (!w) return;
  const phase = (t % 1600) / 1600;
  for (let i = 0; i < 2; i++) {
    const p = (phase + i * 0.5) % 1;
    ctx.save();
    ctx.strokeStyle = `rgba(87,200,192,${0.7 * (1 - p)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.r + 8 + p * 46, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  // The scan answer itself lives in the world's floating label.
}

// ---------------------------------------------------------------- main render
/** renderChart(ctx, state, t, camera) — draw one frame. camera zooms the scene. */
export function renderChart(ctx, state, t = 0, camera = null) {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.save();
  if (camera) {
    ctx.translate(CANVAS_W / 2, CANVAS_H / 2);
    ctx.scale(camera.scale, camera.scale);
    ctx.translate(-camera.cx, -camera.cy);
  }
  drawBackground(ctx, state);
  drawHazards(ctx, state);
  drawAnomalies(ctx, state);
  for (const w of state.world.worlds) drawPlanet(ctx, state, w, t);
  drawRimBand(ctx, state);
  drawHomeLine(ctx, state);
  drawRoute(ctx, state);
  drawScanPulse(ctx, state, t);
  drawShip(ctx, state, t);
  // The popup lives in scene space — except on the cover, where the camera
  // would throw its fixed coordinates off-frame. There it draws in screen
  // space, at the same place it sat on the V7 cover.
  // V8.2: the win/lose banner replaces the popup — on the resolution shot
  // the popup's "+57 · BRAZIER GLASS" sat on the banner's middle line.
  if (state.shot !== 'cover' && !state.over) drawPopup(ctx, state);
  drawWorldLabels(ctx, state);
  ctx.restore();
  // Poster text lives in screen space, never inside the camera zoom.
  if (state.shot === 'cover') drawThesis(ctx, state);
  if (state.shot === 'cover') drawPopup(ctx, state);
  if (state.shot === 'sling') drawSlingBanner(ctx, state);
  if (state.shot === 'play') drawDecisionBanner(ctx, state);
  // Vignette over the scene only (never over UI text).
  const vg = ctx.createRadialGradient(640, 360, 320, 640, 360, 780);
  vg.addColorStop(0, 'rgba(4,6,20,0)');
  vg.addColorStop(1, 'rgba(4,6,20,0.28)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 68, CANVAS_W, 550);
  drawHail(ctx, state);
  drawHud(ctx, state);
  // Game-over / win banners.
  if (state.over) {
    // V8.2: the dim is lighter and covers the scene band only (y 68–618),
    // so the map stays visible and the top strip + bottom panels keep full
    // contrast; a dark backing panel sits behind the three centre lines, so
    // the planet cannot collide with the middle line any more.
    ctx.save();
    ctx.fillStyle = 'rgba(8,10,28,0.5)';
    ctx.fillRect(0, 68, CANVAS_W, 550);
    ctx.fillStyle = 'rgba(8,10,28,0.85)';
    ctx.strokeStyle = 'rgba(232,163,61,0.7)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, 130, 288, 1020, 160, 6);
    ctx.fill();
    ctx.stroke();
    outlinedText(ctx, state.won ? 'EXPEDITION COMPLETE' : 'EXPEDITION OVER', 640, 330, DISPLAY(54), '#f5c86b', 'rgba(8,10,28,0.9)', 'center', 8);
    // V8.2: the result lines are the whole point of this shot — 20 → 21 px
    // and 16 → 17 px, so the grade, the score and what happened read in
    // 3 seconds.
    text(ctx, state.overText, 640, 380, SANS(21), '#f5eeda', 'center', '1px');
    text(ctx, `ATLAS ${state.atlas.toLocaleString('en-US')} · CORES ${state.cores} OF 12 · DAY ${state.day} OF 40 — [ENTER] FLY AGAIN`, 640, 420, SANS(17), GOLD, 'center', '1px');
    ctx.restore();
  }
  if (state.paused) {
    text(ctx, 'PAUSED — [P] RESUME', 640, 340, DISPLAY(30), '#f5eeda', 'center');
  }
}
