/* =========================================================================
   CLASSPECT GLYPH — Scryer copy.
   Structurally identical to the Connector's classpect-glyph.js.

   Layers, z-order top to bottom:
     1. Disc (colored CSS circle, aspect BG color)
     2. Aspect symbol (aspects/no-bg/*.svg centered on the disc)
     3. Rotating ring group:
          a. Ring fill (classes/rings/*.svg, colored via mask-image)
          b. Ring stroke overlay (only when outline mode is on)
     4. Substance layer (top-arc text, bottom-arc icons, side labels)

   Rotation timing mirrors Python tool:
     0.3125° per frame at 24 fps = 7.5°/sec per unit of |class-sign|
       Sylph/Maid (|sign|=1) → 48 sec/rev
       Lord/Muse  (|sign|=7) → ~6.9 sec/rev
   Direction: active classes clockwise, passive counterclockwise.

   Assets expected at:
     ./images/classes/rings/{class}.svg           — ring silhouette
     ./images/aspects/no-bg/{aspect}.svg          — aspect symbol
     ./images/playericons-deco/*.png              — bottom-arc crown icons

   Requires: session-constants.js (classesNumeric, aspectsNumeric)
             settings.js          (ScryerSettings, scryer-setting-change)
   ========================================================================= */

/* Ring color per aspect, */
const RING_COLORS = {
  breath: '#47dff9', blood:  '#ba1016', doom:  '#306800', heart:  '#bd1864',
  hope:   '#fdfdfd', life:   '#72eb34', light: '#f6fa4e', mind:   '#06ffc9',
  rage:   '#9c4dad', space:  '#ffffff', time:  '#ff2106', void:   '#104ea2',
};

/* Aspect BG color. */
const BG_COLORS = {
  breath: '#4379e6', blood:  '#3e1601', doom:  '#306800', heart:  '#55142a',
  hope:   '#ffde55', life:   '#a49787', light: '#f0840c', mind:   '#00923d',
  rage:   '#520c61', space:  '#000000', time:  '#b70d0e', void:   '#104ea2',
};

/* Aspect FG color. */
const FG_COLORS = {
  breath: '#47dff9', blood:  '#ba1016', doom:  '#000000', heart:  '#bd1864',
  hope:   '#fdfdfd', life:   '#72eb34', light: '#f6fa4e', mind:   '#06ffc9',
  rage:   '#9c4dad', space:  '#ffffff', time:  '#ff2106', void:   '#001957',
};

/* Signed class value. Same table as the Connector uses. */
const GLYPH_CLASS_SIGN = {
  Lord:  -7, Witch: -6, Prince: -5, Thief: -4,
  Knight:-3, Mage:  -2, Sylph:  -1, Maid:   1,
  Seer:   2, Page:   3, Rogue:   4, Bard:   5,
  Heir:   6, Muse:   7,
};

/* Grayscale endpoints — Lord/Muse are the darkest/lightest. */
const GS_LORD_DARK  = '#3F3F3F';
const GS_MUSE_LIGHT = '#929292';

/* Outline stroke color per lunar sway. */
const OUTLINE_COLORS = {
  prospit: '#ffff01',
  derse:   '#ff01fe',
  neutral: '#808080',
};

/* Gradient inner-darken factor. */
const GRADIENT_DARKEN = 0.85;

/* Hex color helpers. */
function hexToRgb(hex) {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
function rgbToHex(r, g, b) {
  const c = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return '#' + c(r) + c(g) + c(b);
}
function darkenHex(hex, factor) {
  const [r, g, b] = hexToRgb(hex);
  return rgbToHex(r * (1 - factor), g * (1 - factor), b * (1 - factor));
}
function interpHex(a, b, t) {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  return rgbToHex(ar + (br - ar) * t, ag + (bg - ag) * t, ab + (bb - ab) * t);
}

/* Resolve the ring color for a (mode, class, aspect) tuple. For modes
   that need character data (lunarSway), canonChars + nonCanonChars are
   also consulted. */
function resolveRingColor(mode, className, aspectName, canonChars, nonCanonChars) {
  const asp = aspectName.toLowerCase();
  const cls = className;

  if (mode === 'canonical') return { kind: 'solid', color: RING_COLORS[asp] };
  if (mode === 'background') {
    if (asp === 'space') return { kind: 'solid', color: '#ffffff' };
    return { kind: 'solid', color: BG_COLORS[asp] };
  }
  if (mode === 'grayscale') {
    const sign = GLYPH_CLASS_SIGN[cls] || 0;
    const t = (sign - (-7)) / 14;
    return { kind: 'solid', color: interpHex(GS_LORD_DARK, GS_MUSE_LIGHT, t) };
  }
  if (mode === 'lunarSway') {
    // Flat ring colored by the first member's lunar sway. Prospit=yellow,
    // Derse=magenta, None/Dual/absent=neutral gray.
    const SWAY_COLOR = { prospit: '#ffff01', derse: '#ff01fe' };
    const pickSway = (list) => {
      if (!list) return null;
      for (const ch of list) {
        if (ch && ch.lunarsway) {
          const key = ch.lunarsway.toLowerCase();
          if (key === 'prospit' || key === 'derse') return key;
        }
      }
      return null;
    };
    const sway = pickSway(canonChars) || pickSway(nonCanonChars);
    return { kind: 'solid', color: sway ? SWAY_COLOR[sway] : '#808080' };
  }
  if (mode === 'gradient' || mode === 'gradientR') {
    // If FG is dark enough that darkening would blow out to pure black
    // (Doom's FG is literal black, Void's is near-black navy), fall
    // back to the aspect's BACKGROUND color.
    let bright = FG_COLORS[asp];
    const [r, g, b] = hexToRgb(bright);
    if (r + g + b < 150) bright = BG_COLORS[asp];
    const dark = darkenHex(bright, GRADIENT_DARKEN);
    // Gradient:  dark at inner hole,  bright at outer edge.
    // GradientR: bright at inner hole, dark at outer edge (reversed).
    return mode === 'gradientR'
      ? { kind: 'gradient', inner: bright, outer: dark }
      : { kind: 'gradient', inner: dark, outer: bright };
  }
  return { kind: 'solid', color: RING_COLORS[asp] };
}

/* Resolve outline mode + character list into a stroke color (or null).
   For 'automatic', first canon character's lunar sway wins. Scryer
   members always have a lunarsway. */
function resolveOutlineColor(mode, canonChars, nonCanonChars) {
  if (mode === 'none' || !mode) return null;
  if (mode === 'automatic') {
    const SWAY_TO_KEY = { prospit: 'prospit', derse: 'derse', dual: 'neutral' };
    const pickKey = (list) => {
      if (!list) return null;
      for (const ch of list) {
        if (ch && ch.lunarsway) {
          const key = SWAY_TO_KEY[ch.lunarsway.toLowerCase()];
          if (key) return key;
        }
      }
      return null;
    };
    const key = pickKey(canonChars) || pickKey(nonCanonChars);
    return key ? OUTLINE_COLORS[key] : null;
  }
  if (mode === 'text') {
    // First member with a color wins.
    const pickColor = (list) => {
      if (!list) return null;
      for (const ch of list) {
        if (ch && typeof ch.color === 'string' && ch.color) return ch.color;
      }
      return null;
    };
    const found = pickColor(canonChars) || pickColor(nonCanonChars);
    if (found) return found;
    return resolveOutlineColor('automatic', canonChars, nonCanonChars);
  }
  return OUTLINE_COLORS[mode] || null;
}

const DISC_OVERSHOOT = 1.05;
const DISC_INSET     = 0.92;

/* Per-aspect vertical/horizontal offset inside the disc. */
const ASPECT_DISC_OFFSET_FRAC = {
  blood: { y:  0.045 },
  mind:  { x:  0.018, y: -0.022 },
};
const ASPECT_DISC_Y_OFFSET_FRAC = Object.fromEntries(
  Object.entries(ASPECT_DISC_OFFSET_FRAC).map(([k, v]) => [k, v.y || 0])
);

const aspectAssetCache  = {};
const ringGeometryCache = {};
const ringSvgTextCache  = {};
const ringStrokeCache   = {};

async function fetchRingSvgText(className) {
  if (ringSvgTextCache[className]) return ringSvgTextCache[className];
  const resp = await fetch(`./images/classes/rings/${className}.svg`);
  const text = await resp.text();
  ringSvgTextCache[className] = text;
  return text;
}

async function loadRingStrokeOverlay(className, outlineColor, strokeW = 1) {
  const key = `${className}|${outlineColor}|${strokeW}`;
  if (ringStrokeCache[key]) return ringStrokeCache[key];

  const text = await fetchRingSvgText(className);
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
  const svgEl = doc.documentElement;
  svgEl.querySelectorAll('style').forEach((s) => s.remove());

  const SHAPE_SEL = 'path, ellipse, circle, rect, polygon, polyline, line';
  const shapes = Array.from(svgEl.querySelectorAll(SHAPE_SEL));

  const holder = document.createElement('div');
  holder.style.cssText = 'position:absolute;left:-99999px;top:-99999px;visibility:hidden;pointer-events:none;';
  holder.appendChild(svgEl);
  document.body.appendChild(holder);

  const bboxes = shapes.map((s) => {
    try { return s.getBBox(); } catch { return { width: 0, height: 0 }; }
  });
  const maxExtent = bboxes.reduce((m, b) => Math.max(m, b.width, b.height), 0);
  // Only drop truly negligible shapes.
  const KEEP_THRESHOLD = 0.02;

  const SUBPATH_EXTENT_THRESHOLD = 0.005;
  const SUBPATH_AREA_THRESHOLD   = 0.0001;
  const maxArea = maxExtent * maxExtent;

  const scratchPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  svgEl.appendChild(scratchPath);

  shapes.forEach((s, i) => {
    const b = bboxes[i];
    const extent = Math.max(b.width, b.height);
    if (extent < maxExtent * KEEP_THRESHOLD) { s.remove(); return; }
    s.removeAttribute('class');
    if (s.tagName === 'path') {
      const d = s.getAttribute('d');
      if (d) {
        const parts = d.match(/M[^M]*/g) || [d];
        if (parts.length > 1) {
          const kept = parts.filter((part) => {
            scratchPath.setAttribute('d', part);
            try {
              const bb = scratchPath.getBBox();
              const spExtent = Math.max(bb.width, bb.height);
              const spArea   = bb.width * bb.height;
              return spExtent >= maxExtent * SUBPATH_EXTENT_THRESHOLD
                  || spArea   >= maxArea   * SUBPATH_AREA_THRESHOLD;
            } catch {
              return true;
            }
          });
          s.setAttribute('d', kept.join(''));
        }
      }
    }
    s.setAttribute('fill', 'none');
    s.setAttribute('stroke', outlineColor);
    s.setAttribute('stroke-width', String(strokeW));
    s.setAttribute('vector-effect', 'non-scaling-stroke');
    s.setAttribute('stroke-linejoin', 'round');
    s.setAttribute('stroke-linecap',  'round');
  });

  svgEl.removeChild(scratchPath);
  document.body.removeChild(holder);

  // Two serializations: imgSvg, inlineSvg
  const imgSvg = svgWithIntrinsicSize(new XMLSerializer().serializeToString(svgEl));
  svgEl.setAttribute('width',  '100%');
  svgEl.setAttribute('height', '100%');
  svgEl.setAttribute('style',  'display:block;');
  const inlineSvg = new XMLSerializer().serializeToString(svgEl);
  const dataUrl = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(imgSvg);
  const img = new Image();
  await new Promise((resolve) => {
    img.onload  = resolve;
    img.onerror = resolve;
    img.src = dataUrl;
  });

  const result = { dataUrl, img, svg: inlineSvg };
  ringStrokeCache[key] = result;
  return result;
}

/* Give an SVG an explicit pixel width/height taken from its viewBox. */
function svgWithIntrinsicSize(svgText) {
  try {
    const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
    const el = doc.documentElement;
    if (!el || el.nodeName.toLowerCase() !== 'svg') return svgText;
    const isPx = (v) => v && !String(v).includes('%') && parseFloat(v) > 0;
    if (isPx(el.getAttribute('width')) && isPx(el.getAttribute('height'))) return svgText;
    const vb = (el.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
    if (vb.length === 4 && vb[2] > 0 && vb[3] > 0) {
      el.setAttribute('width',  String(vb[2]));
      el.setAttribute('height', String(vb[3]));
    }
    return new XMLSerializer().serializeToString(el);
  } catch {
    return svgText;
  }
}

async function rasterize(url, targetLongSide) {
  const img = new Image();
  let src = url;
  let sizedUrl = null;
  if (/\.svg(\?|$)/i.test(url)) {
    try {
      const text = await (await fetch(url)).text();
      sizedUrl = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgWithIntrinsicSize(text));
      src = sizedUrl;
    } catch { /* fall back to the plain URL */ }
  }
  try {
    await new Promise((resolve, reject) => {
      img.onload  = resolve;
      img.onerror = () => reject(new Error(`Failed to load ${url}`));
      img.src = src;
    });
  } catch (err) { console.error(err); return null; }
  // Preserve the source SVG's aspect ratio when rasterizing.
  const natW = img.naturalWidth  || targetLongSide;
  const natH = img.naturalHeight || targetLongSide;
  const scale = targetLongSide / Math.max(natW, natH);
  const w = Math.max(1, Math.round(natW * scale));
  const h = Math.max(1, Math.round(natH * scale));
  const canvas = document.createElement('canvas');
  canvas.width  = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, w, h);
  return { img, rgba: ctx.getImageData(0, 0, w, h).data, w, h, size: w, sizedUrl };
}

function pixelBboxFraction(rgba, w, h, alphaThresh = 32) {
  // Both w and h required — the old single-`size` shim was masking a
  // bug where a numeric alpha threshold in the h slot truncated the
  // scan to 32 rows.
  let minX = w, maxX = -1, minY = h, maxY = -1;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      if (rgba[(row + x) * 4 + 3] >= alphaThresh) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;
  return {
    xFrac: minX / w,
    yFrac: minY / h,
    wFrac: (maxX - minX + 1) / w,
    hFrac: (maxY - minY + 1) / h,
  };
}

async function loadRingGeometry(className) {
  if (ringGeometryCache[className]) return ringGeometryCache[className];
  const url = `./images/classes/rings/${className}.svg`;
  const raster = await rasterize(url, 400);
  if (!raster) return { outerFrac: 0.9, holeFrac: 0.46, holeCxFrac: 0.5, holeCyFrac: 0.5, img: null, url };

  const { rgba, size } = raster;
  const A = 32;
  // Rings are square-ish; pass size for both dims explicitly.
  const outerBbox = pixelBboxFraction(rgba, size, size, A);
  if (!outerBbox) return { outerFrac: 0.9, holeFrac: 0.46, holeCxFrac: 0.5, holeCyFrac: 0.5, img: raster.img, url };

  const outerCxFrac = outerBbox.xFrac + outerBbox.wFrac / 2;
  const outerCyFrac = outerBbox.yFrac + outerBbox.hFrac / 2;
  const outerFrac   = Math.max(outerBbox.wFrac, outerBbox.hFrac);

  const cxPx = Math.round(outerCxFrac * size);
  const cyPx = Math.round(outerCyFrac * size);
  const visited = new Uint8Array(size * size);
  const stack = [cyPx * size + cxPx];
  let hMinX = size, hMaxX = -1, hMinY = size, hMaxY = -1;
  const xMin = Math.floor(outerBbox.xFrac * size);
  const xMax = Math.ceil((outerBbox.xFrac + outerBbox.wFrac) * size);
  const yMin = Math.floor(outerBbox.yFrac * size);
  const yMax = Math.ceil((outerBbox.yFrac + outerBbox.hFrac) * size);
  while (stack.length) {
    const p = stack.pop();
    if (visited[p]) continue;
    visited[p] = 1;
    const x = p % size, y = (p - x) / size;
    if (x < xMin || x >= xMax || y < yMin || y >= yMax) continue;
    if (rgba[p * 4 + 3] >= A) continue;
    if (x < hMinX) hMinX = x;
    if (x > hMaxX) hMaxX = x;
    if (y < hMinY) hMinY = y;
    if (y > hMaxY) hMaxY = y;
    if (x + 1 < size) stack.push(p + 1);
    if (x - 1 >= 0)   stack.push(p - 1);
    if (y + 1 < size) stack.push(p + size);
    if (y - 1 >= 0)   stack.push(p - size);
  }

  const holeCxFrac = ((hMinX + hMaxX) / 2) / size;
  const holeCyFrac = ((hMinY + hMaxY) / 2) / size;
  const holeFrac = ((hMaxX - hMinX + 1) + (hMaxY - hMinY + 1)) / (4 * size);

  const result = {
    outerFrac, holeFrac, holeCxFrac, holeCyFrac,
    outerCxFrac, outerCyFrac, img: raster.img, url,
    maskUrl: raster.sizedUrl || url,
  };
  ringGeometryCache[className] = result;
  return result;
}

async function loadAspectBboxCropped(aspect) {
  if (aspectAssetCache[aspect]) return aspectAssetCache[aspect];
  const url = `./images/aspects/no-bg/${aspect}.svg`;
  const raster = await rasterize(url, 400);
  if (!raster) return null;
  // Pass the raster's actual W and H so fractions map 1:1 onto the
  // source's coordinate system regardless of browser aspect-ratio
  // handling during rasterization (see rasterize() comment above).
  const bboxFrac = pixelBboxFraction(raster.rgba, raster.w, raster.h);
  if (!bboxFrac) return null;

  const resp = await fetch(url);
  const svgText = await resp.text();
  const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
  const svgEl = doc.documentElement;
  const vbAttr = svgEl.getAttribute('viewBox');
  let vbX = 0, vbY = 0, vbW = 100, vbH = 100;
  if (vbAttr) {
    const p = vbAttr.split(/[\s,]+/).map(Number);
    if (p.length === 4) [vbX, vbY, vbW, vbH] = p;
  } else {
    vbW = parseFloat(svgEl.getAttribute('width'))  || 100;
    vbH = parseFloat(svgEl.getAttribute('height')) || 100;
  }
  const cropX = vbX + bboxFrac.xFrac * vbW;
  const cropY = vbY + bboxFrac.yFrac * vbH;
  const cropW = bboxFrac.wFrac * vbW;
  const cropH = bboxFrac.hFrac * vbH;

  svgEl.setAttribute('viewBox', `${cropX} ${cropY} ${cropW} ${cropH}`);
  svgEl.setAttribute('width',  String(cropW));
  svgEl.setAttribute('height', String(cropH));

  const serialized = new XMLSerializer().serializeToString(svgEl);
  const dataUrl = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(serialized);
  const finalImg = new Image();
  await new Promise((resolve) => {
    finalImg.onload  = resolve;
    finalImg.onerror = resolve;
    finalImg.src = dataUrl;
  });

  const result = { dataUrl, bboxW: cropW, bboxH: cropH, cropX, cropY, img: finalImg };
  aspectAssetCache[aspect] = result;
  return result;
}

/* Glowing variant of an aspect symbol. */
const GLOW_PAD = 36;
const aspectGlowCache = {};
async function loadAspectGlowCropped(aspect) {
  if (aspectGlowCache[aspect]) return aspectGlowCache[aspect];
  const base = await loadAspectBboxCropped(aspect);
  if (!base) return null;
  let text;
  try {
    text = await (await fetch(`./images/aspects/outline/${aspect}.svg`)).text();
  } catch { return null; }
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
  const svgEl = doc.documentElement;
  const x = base.cropX - GLOW_PAD, y = base.cropY - GLOW_PAD;
  const w = base.bboxW + 2 * GLOW_PAD, h = base.bboxH + 2 * GLOW_PAD;
  svgEl.setAttribute('viewBox', `${x} ${y} ${w} ${h}`);
  svgEl.setAttribute('width',  String(w));
  svgEl.setAttribute('height', String(h));
  const dataUrl = 'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(new XMLSerializer().serializeToString(svgEl));
  const img = new Image();
  await new Promise((resolve) => { img.onload = resolve; img.onerror = resolve; img.src = dataUrl; });
  const result = { dataUrl, img, growW: w / base.bboxW, growH: h / base.bboxH };
  aspectGlowCache[aspect] = result;
  return result;
}

const DEG_PER_SEC_PER_SIGN = 7.5;

/* Cache of base64 data-URLs for fonts we've inlined into exported
   SVGs. */
const embeddedFontCache = {};

async function loadEmbeddedFont(fontName, url) {
  if (embeddedFontCache[fontName]) return embeddedFontCache[fontName];
  try {
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`Font fetch failed: ${resp.status}`);
    const blob = await resp.blob();
    const dataUrl = await new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload  = () => resolve(r.result);
      r.onerror = reject;
      r.readAsDataURL(blob);
    });
    embeddedFontCache[fontName] = dataUrl;
    return dataUrl;
  } catch (err) {
    console.error(`[classpect-glyph] failed to load embedded font ${fontName}:`, err);
    return null;
  }
}

if (typeof document !== 'undefined' && !document.getElementById('classpect-glyph-keyframes')) {
  const styleEl = document.createElement('style');
  styleEl.id = 'classpect-glyph-keyframes';
  styleEl.textContent = `
    @keyframes classpect-glyph-spin {
      from { transform: rotate(0deg); }
      to   { transform: rotate(360deg); }
    }
    .classpect-glyph-btn {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 7px 14px; background: #f4f4f4;
      border: 1px solid rgba(0, 0, 0, 0.25); border-radius: 3px;
      color: #1a1a1a; font-family: 'Courier New', monospace;
      font-size: 11px; letter-spacing: 1.5px; text-transform: uppercase;
      cursor: pointer; box-shadow: 0 2px 6px rgba(0, 0, 0, 0.35);
      transition: background 0.15s, border-color 0.15s, color 0.15s, box-shadow 0.15s;
    }
    .classpect-glyph-btn:hover:not(:disabled) {
      background: #ffffff; border-color: rgba(0, 0, 0, 0.5);
      color: #000; box-shadow: 0 3px 10px rgba(109, 209, 244, 0.35);
    }
  `;
  document.head.appendChild(styleEl);
}


const ClasspectGlyph = React.forwardRef(({
  className, aspectName, theme, size = 240,
  ringMode:        ringModeProp,
  outlineMode:     outlineModeProp,
  canonCharacters,
  nonCanonCharacters,
  showButtons = true,
  animate = true,
  substance = null,
  // Externally-driven rotation angle (degrees).
  spinAngle = null,
  // Drops the dark card chrome (background, border, rounded corners,
  // padding) around the glyph so it renders as a bare ring + disc +
  // aspect symbol.
  frameless = false,
}, ref) => {
  const cls  = className.toLowerCase();
  const asp  = aspectName.toLowerCase();
  const sign = classesNumeric[className];
  const absSign = Math.abs(sign);
  const secPerTurn = 360 / (DEG_PER_SEC_PER_SIGN * absSign);

  const isActive = sign < 0;
  const direction = isActive ? 'normal' : 'reverse';

  // Subscribes to ScryerSettings (namespace 'scryer.setting.') and the
  // 'scryer-setting-change' broadcast event, not the Connector's.
  const [ringModeSetting,    setRingModeSetting]    = React.useState(() => ScryerSettings.get('glyphRingMode'));
  const [outlineModeSetting, setOutlineModeSetting] = React.useState(() => ScryerSettings.get('glyphOutlineMode'));
  const [outlineThkSetting,  setOutlineThkSetting]  = React.useState(() => ScryerSettings.get('glyphOutlineThickness'));
  const [imageFmtSetting,    setImageFmtSetting]    = React.useState(() => ScryerSettings.get('imageExportFormat'));
  const [aspectStyleSetting, setAspectStyleSetting] = React.useState(() => ScryerSettings.get('glyphAspectStyle'));
  React.useEffect(() => {
    const onChange = (ev) => {
      if (ev.detail?.name === 'glyphRingMode')         setRingModeSetting(ScryerSettings.get('glyphRingMode'));
      if (ev.detail?.name === 'glyphOutlineMode')      setOutlineModeSetting(ScryerSettings.get('glyphOutlineMode'));
      if (ev.detail?.name === 'glyphOutlineThickness') setOutlineThkSetting(ScryerSettings.get('glyphOutlineThickness'));
      if (ev.detail?.name === 'imageExportFormat')     setImageFmtSetting(ScryerSettings.get('imageExportFormat'));
      if (ev.detail?.name === 'glyphAspectStyle')      setAspectStyleSetting(ScryerSettings.get('glyphAspectStyle'));
    };
    window.addEventListener('scryer-setting-change', onChange);
    return () => window.removeEventListener('scryer-setting-change', onChange);
  }, []);
  // SVG export can't currently embed the substance layer; drop if selected.
  if (imageFmtSetting === 'svg') substance = null;
  const ringMode    = ringModeProp    ?? ringModeSetting    ?? 'canonical';
  const rawOutlineMode = outlineModeProp ?? outlineModeSetting ?? 'none';
  // When the ring is colored by lunar sway, lunar-sway-based outlines
  // (auto / prospit / derse / neutral) would just redraw the same color
  // at the edges. Force to 'none'; keep 'text' and 'none' usable.
  const outlineMode = (ringMode === 'lunarSway'
                       && rawOutlineMode !== 'none'
                       && rawOutlineMode !== 'text')
                        ? 'none'
                        : rawOutlineMode;
  const outlineThickness = Math.max(1, parseInt(outlineThkSetting, 10) || 1);

  const ringPaint         = resolveRingColor(ringMode, className, aspectName, canonCharacters, nonCanonCharacters);
  const glyphOutlineColor = resolveOutlineColor(outlineMode, canonCharacters, nonCanonCharacters);
  const bgColor           = BG_COLORS[asp] || '#000000';

  const BORDER    = frameless ? 0 : 2;
  const padding   = frameless ? 0 : Math.round(size * 0.09);
  const innerSize = size - 2 * padding - 2 * BORDER;

  const [ringGeom, setRingGeom] = React.useState(null);
  React.useEffect(() => {
    let cancelled = false;
    loadRingGeometry(cls).then((g) => { if (!cancelled) setRingGeom(g); });
    return () => { cancelled = true; };
  }, [cls]);

  const ringOuterFrac  = ringGeom?.outerFrac  ?? 0.9;
  const ringHoleFrac   = ringGeom?.holeFrac   ?? 0.46;
  const outerCxFrac    = ringGeom?.outerCxFrac ?? 0.5;
  const outerCyFrac    = ringGeom?.outerCyFrac ?? 0.5;
  const holeCxFrac     = ringGeom?.holeCxFrac  ?? 0.5;
  const holeCyFrac     = ringGeom?.holeCyFrac  ?? 0.5;

  // Safety margin so the ring's cardinal-direction spike tips (and
  // their non-scaling-stroke halo) aren't flattened against the inner
  // box edges during rotation.
  const RING_SAFETY_MARGIN = Math.min(0.18,
    Math.max(0.08, (outlineThickness * 4 + 8) / Math.max(innerSize, 1)));
  const ringFillFrac = 1 - RING_SAFETY_MARGIN;
  const ringScale    = ringFillFrac / ringOuterFrac;
  const ringScalePct = (100 * ringScale).toFixed(2) + '%';
  const mxPct = ringScale > 1
    ? (100 * (outerCxFrac * ringScale - 0.5) / (ringScale - 1)).toFixed(2) + '%'
    : '50%';
  const myPct = ringScale > 1
    ? (100 * (outerCyFrac * ringScale - 0.5) / (ringScale - 1)).toFixed(2) + '%'
    : '50%';

  const holeSize = innerSize * (ringHoleFrac / ringOuterFrac) * 2 * ringFillFrac;
  const discSize = Math.round(holeSize * DISC_OVERSHOOT);
  const discCxPx = innerSize * ((holeCxFrac - outerCxFrac) * ringScale + 0.5);
  const discCyPx = innerSize * ((holeCyFrac - outerCyFrac) * ringScale + 0.5);

  const ringMaskUrl = ringGeom?.maskUrl || `./images/classes/rings/${cls}.svg`;
  const holeRadiusPct = (holeSize / innerSize) * 100;
  // Hold each color for a small band at its own end so the ring body
  // shows pure color near its two edges.
  const GRAD_HOLD_FRAC = 0.08;
  const outerStop = 100 * ringFillFrac;
  const bodySpan = outerStop - holeRadiusPct;
  const innerHoldPct = holeRadiusPct + bodySpan * GRAD_HOLD_FRAC;
  const outerHoldPct = outerStop     - bodySpan * GRAD_HOLD_FRAC;
  const ringBackground = ringPaint.kind === 'gradient'
    ? `radial-gradient(circle closest-side at 50% 50%, `
      + `${ringPaint.inner} ${holeRadiusPct.toFixed(2)}%, `
      + `${ringPaint.inner} ${innerHoldPct.toFixed(2)}%, `
      + `${ringPaint.outer} ${outerHoldPct.toFixed(2)}%, `
      + `${ringPaint.outer} ${outerStop.toFixed(2)}%)`
    : ringPaint.color;

  // When `spinAngle` is a number, the physics loop is driving rotation
  // — use a plain transform and skip the CSS animation entirely.
  // Otherwise fall back to the canonical CSS spin (or nothing if
  // animate=false). `will-change: transform` hints the compositor to
  // keep the ring on its own layer when driven per-frame.
  const ringRotatorStyle = (typeof spinAngle === 'number')
    ? {
        position: 'absolute', inset: 0,
        transform: `rotate(${spinAngle}deg)`,
        willChange: 'transform',
        pointerEvents: 'none',
      }
    : {
        position: 'absolute', inset: 0,
        animation: animate ? `classpect-glyph-spin ${secPerTurn}s linear infinite` : 'none',
        animationDirection: direction, pointerEvents: 'none',
      };
  const ringStyle = {
    position: 'absolute', inset: 0, background: ringBackground,
    maskImage: `url(${ringMaskUrl})`, WebkitMaskImage: `url(${ringMaskUrl})`,
    maskSize: ringScalePct, WebkitMaskSize: ringScalePct,
    maskRepeat: 'no-repeat', WebkitMaskRepeat: 'no-repeat',
    maskPosition: `${mxPct} ${myPct}`, WebkitMaskPosition: `${mxPct} ${myPct}`,
    pointerEvents: 'none',
  };

  const [ringStroke, setRingStroke] = React.useState(null);
  React.useEffect(() => {
    if (!glyphOutlineColor) { setRingStroke(null); return; }
    let cancelled = false;
    loadRingStrokeOverlay(cls, glyphOutlineColor, outlineThickness).then((s) => { if (!cancelled) setRingStroke(s); });
    return () => { cancelled = true; };
  }, [cls, glyphOutlineColor, outlineThickness]);

  const strokeOverlayWrapperStyle = {
    position: 'absolute', inset: 0,
    transform: `scale(${ringScale})`,
    transformOrigin: `${(outerCxFrac * 100).toFixed(2)}% ${(outerCyFrac * 100).toFixed(2)}%`,
    pointerEvents: 'none',
  };
  const strokeOverlayImgStyle = { display: 'block', width: '100%', height: '100%' };
  const boxBorderColor = theme?.accentBg || '#a0a0a0';

  const glyphInnerRef = React.useRef(null);
  const [copied, setCopied]         = React.useState(false);
  const [downloaded, setDownloaded] = React.useState(false);

  const [aspectAsset, setAspectAsset] = React.useState(null);
  React.useEffect(() => {
    let cancelled = false;
    loadAspectBboxCropped(asp).then((asset) => { if (!cancelled) setAspectAsset(asset); });
    return () => { cancelled = true; };
  }, [asp]);

  let aspectRenderW = 0, aspectRenderH = 0;
  if (aspectAsset) {
    const { bboxW, bboxH } = aspectAsset;
    const bboxDiag = Math.sqrt(bboxW * bboxW + bboxH * bboxH);
    const scale = (holeSize * DISC_INSET) / bboxDiag;
    aspectRenderW = bboxW * scale;
    aspectRenderH = bboxH * scale;
  }
  // Glowing symbols (Settings > Aspect symbol, unlocked at 1/3 secrets).
  const glowWanted = aspectStyleSetting === 'glow';
  const [aspectGlow, setAspectGlow] = React.useState(null);
  React.useEffect(() => {
    setAspectGlow(null);
    if (!glowWanted) return;
    let cancelled = false;
    loadAspectGlowCropped(asp).then((g) => { if (!cancelled) setAspectGlow(g || false); });
    return () => { cancelled = true; };
  }, [asp, glowWanted]);
  const useGlow  = glowWanted && !!aspectGlow;
  const artUrl   = useGlow ? aspectGlow.dataUrl : aspectAsset?.dataUrl;
  const artImg   = useGlow ? aspectGlow.img     : aspectAsset?.img;
  const artW     = aspectRenderW * (useGlow ? aspectGlow.growW : 1);
  const artH     = aspectRenderH * (useGlow ? aspectGlow.growH : 1);
  // Per-aspect nudge inside the disc (see ASPECT_DISC_OFFSET_FRAC).
  const _aspOff      = ASPECT_DISC_OFFSET_FRAC[asp] || {};
  const aspectXOffset = (_aspOff.x || 0) * discSize;
  const aspectYOffset = (_aspOff.y || 0) * discSize;

  // Compose the glyph — disc + aspect + ring + substance — into a
  // transparent-background PNG blob at the requested outputSize.
  const composeStaticPng = async (outputSize = 1024) => {
    if (!ringGeom || !aspectAsset) return null;

    const OUT     = outputSize;
    const scaleUp = OUT / innerSize;               // maps inner-glyph px → canvas px
    // When the outline is on, pad the canvas on all four sides so the
    // ring stroke overlay doesn't get clipped at the top / bottom / left / right
    // cardinal tips. With no outline, output stays exactly OUT × OUT.
    const PAD = glyphOutlineColor ? Math.max(8, Math.ceil(outlineThickness * scaleUp * 2)) : 0;
    const CANVAS = OUT + 2 * PAD;
    const canvas  = document.createElement('canvas');
    canvas.width  = CANVAS;
    canvas.height = CANVAS;
    const ctx = canvas.getContext('2d');
    ctx.translate(PAD, PAD);
    // Canvas is transparent by default — no fill needed.

    const cs = (v) => v * scaleUp;

    // 1. Disc + optional outline stroke.
    ctx.fillStyle = bgColor;
    ctx.beginPath();
    ctx.arc(cs(discCxPx), cs(discCyPx), cs(discSize / 2), 0, Math.PI * 2);
    ctx.fill();
    if (glyphOutlineColor) {
      ctx.strokeStyle = glyphOutlineColor;
      ctx.lineWidth   = outlineThickness * scaleUp;
      ctx.stroke();
    }

    // 2. Aspect symbol.
    if (artImg && artImg.complete) {
      const aw = cs(artW);
      const ah = cs(artH);
      ctx.drawImage(artImg, cs(discCxPx + aspectXOffset) - aw / 2, cs(discCyPx + aspectYOffset) - ah / 2, aw, ah);
    }

    // 3. Ring (mask + fill), tinted via scratch canvas + source-in. The
    // scratch canvas gets the same PAD so the ring + its halo have room.
    if (ringGeom.img) {
      const scratch = document.createElement('canvas');
      scratch.width  = CANVAS;
      scratch.height = CANVAS;
      const sctx = scratch.getContext('2d');
      sctx.translate(PAD, PAD);
      const ringDrawSize = OUT * ringScale;
      const rx = OUT / 2 - outerCxFrac * ringDrawSize;
      const ry = OUT / 2 - outerCyFrac * ringDrawSize;
      sctx.drawImage(ringGeom.img, rx, ry, ringDrawSize, ringDrawSize);
      sctx.globalCompositeOperation = 'source-in';
      if (ringPaint.kind === 'gradient') {
        // Gradient coordinates are ABSOLUTE canvas pixels (not affected
        // by the current transform), so shift by PAD so the center
        // lands on the glyph's center. Outer radius lands on the ring's
        // actual outer edge (shrunk by the safety margin), matching
        // the DOM gradient so edge pixels hit the full outer stop.
        const gcx = OUT / 2 + PAD;
        const gcy = OUT / 2 + PAD;
        const grad = sctx.createRadialGradient(
          gcx, gcy, cs(holeSize / 2),
          gcx, gcy, (OUT / 2) * ringFillFrac,
        );
        // Hold each color at its own end so the ring body shows pure
        // color near both edges.
        const H = 0.08;
        grad.addColorStop(0,     ringPaint.inner);
        grad.addColorStop(H,     ringPaint.inner);
        grad.addColorStop(1 - H, ringPaint.outer);
        grad.addColorStop(1,     ringPaint.outer);
        sctx.fillStyle = grad;
      } else {
        sctx.fillStyle = ringPaint.color;
      }
      sctx.setTransform(1, 0, 0, 1, 0, 0);
      sctx.fillRect(0, 0, CANVAS, CANVAS);
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(scratch, 0, 0);
      ctx.restore();

      // 4. Ring stroke overlay (only when outline mode is on).
      if (glyphOutlineColor && ringStroke?.img && ringStroke.img.complete) {
        ctx.drawImage(ringStroke.img, rx, ry, ringDrawSize, ringDrawSize);
      }
    }

    // 5. Substance layer.
    if (substance) {
      const substanceSvg = glyphInnerRef.current?.querySelector('svg[data-substance]');
      if (substanceSvg) {
        const clone = substanceSvg.cloneNode(true);

        const usesTypostuck = Array.from(clone.querySelectorAll('text')).some(
          (t) => ((t.getAttribute('style') || '') + (t.style?.fontFamily || ''))
                    .includes('Typostuck')
        );
        if (usesTypostuck) {
          const fontDataUrl = await loadEmbeddedFont('Typostuck', './fonts/TYPOSTUCK.ttf');
          if (fontDataUrl) {
            const styleEl = document.createElementNS('http://www.w3.org/2000/svg', 'style');
            styleEl.textContent =
              `@font-face { font-family: 'Typostuck'; ` +
              `src: url('${fontDataUrl}') format('truetype'); }`;
            clone.insertBefore(styleEl, clone.firstChild);
          }
        }

        const imgs = Array.from(clone.querySelectorAll('image'));
        await Promise.all(imgs.map(async (img) => {
          const href = img.getAttribute('href') || img.getAttribute('xlink:href');
          if (!href || /^data:/.test(href)) return;
          try {
            const absUrl = new URL(href, document.baseURI).href;
            const resp = await fetch(absUrl);
            const blob = await resp.blob();
            const dataUrl = await new Promise((resolve, reject) => {
              const r = new FileReader();
              r.onload  = () => resolve(r.result);
              r.onerror = reject;
              r.readAsDataURL(blob);
            });
            img.setAttribute('href', dataUrl);
            img.removeAttribute('xlink:href');
          } catch (err) {
            console.error(`Failed to inline substance image ${href}:`, err);
          }
        }));
        const svgString = new XMLSerializer().serializeToString(clone);
        const dataUrl = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgString);
        const subImg = new Image();
        await new Promise((resolve) => {
          subImg.onload  = resolve;
          subImg.onerror = resolve;
          subImg.src = dataUrl;
        });
        if (subImg.complete && subImg.naturalWidth > 0) {
          ctx.drawImage(subImg, 0, 0, OUT, OUT);
        }
      }
    }

    // Honor the user's image-format setting.
    const fmt = (() => {
      try { return ScryerSettings.get('imageExportFormat') || 'png'; }
      catch { return 'png'; }
    })();
    const mime = fmt === 'webp' ? 'image/webp'
               : fmt === 'jpg'  ? 'image/jpeg'
               :                  'image/png';
    if (mime === 'image/jpeg') {
      const flat = document.createElement('canvas');
      flat.width = canvas.width; flat.height = canvas.height;
      const fctx = flat.getContext('2d');
      fctx.fillStyle = '#ffffff';
      fctx.fillRect(0, 0, flat.width, flat.height);
      fctx.drawImage(canvas, 0, 0);
      return await new Promise((resolve) => flat.toBlob(resolve, mime, 0.92));
    }
    return await new Promise((resolve) => canvas.toBlob(resolve, mime));
  };

  /* True-vector SVG composer. */
  const composeStaticSvg = async (outputSize = 1024) => {
    if (!ringGeom || !aspectAsset) return null;
    const OUT     = outputSize;
    const scaleUp = OUT / innerSize;
    const cs = (v) => v * scaleUp;
    const PAD = glyphOutlineColor ? Math.max(8, Math.ceil(outlineThickness * scaleUp * 2)) : 0;
    const CANVAS = OUT + 2 * PAD;

    const ringDrawSize = OUT * ringScale;
    const rx = OUT / 2 - outerCxFrac * ringDrawSize;
    const ry = OUT / 2 - outerCyFrac * ringDrawSize;
    const ringX = PAD + rx, ringY = PAD + ry;
    const discR = cs(discSize / 2);
    const discX = PAD + cs(discCxPx), discY = PAD + cs(discCyPx);
    const aw = cs(artW), ah = cs(artH);
    const asX = PAD + cs(discCxPx + aspectXOffset) - aw / 2;
    const asY = PAD + cs(discCyPx + aspectYOffset) - ah / 2;

    const ringText = await fetchRingSvgText(cls);
    const ringDoc  = new DOMParser().parseFromString(ringText, 'image/svg+xml');
    const ringEl   = ringDoc.documentElement;
    ringEl.querySelectorAll('style').forEach((s) => s.remove());
    const SHAPES = 'path, ellipse, circle, rect, polygon, polyline, line';
    const vbAttr = ringEl.getAttribute('viewBox');
    let rvbX = 0, rvbY = 0, rvbW = 100, rvbH = 100;
    if (vbAttr) {
      const p = vbAttr.split(/[\s,]+/).map(Number);
      if (p.length === 4) [rvbX, rvbY, rvbW, rvbH] = p;
    }

    // Gradient def scoped inside the nested ring <svg>.
    let ringFillVal, ringGradientDef = '';
    if (ringPaint.kind === 'gradient') {
      const gcx = rvbX + outerCxFrac * rvbW;
      const gcy = rvbY + outerCyFrac * rvbH;
      const outerR = (Math.max(rvbW, rvbH) / 2) * ringOuterFrac;
      const innerR = ringHoleFrac * rvbW;
      // Hold each color for the inner/outer 8% so the ring body shows
      // pure color near both edges without a visible band — same shape
      // as the DOM/canvas stops.
      const H = 8;
      ringGradientDef =
        `<defs><radialGradient id="ring-grad" gradientUnits="userSpaceOnUse" ` +
        `cx="${gcx}" cy="${gcy}" r="${outerR}" ` +
        `fx="${gcx}" fy="${gcy}" fr="${innerR}">` +
          `<stop offset="0%" stop-color="${ringPaint.inner}"/>` +
          `<stop offset="${H}%" stop-color="${ringPaint.inner}"/>` +
          `<stop offset="${100 - H}%" stop-color="${ringPaint.outer}"/>` +
          `<stop offset="100%" stop-color="${ringPaint.outer}"/>` +
        `</radialGradient></defs>`;
      ringFillVal = 'url(#ring-grad)';
    } else {
      ringFillVal = ringPaint.color;
    }
    ringEl.querySelectorAll(SHAPES).forEach((s) => {
      s.removeAttribute('class');
      s.removeAttribute('style');
      s.setAttribute('fill', ringFillVal);
    });
    const ser = new XMLSerializer();
    const ringInner = Array.from(ringEl.childNodes)
      .map((n) => n.nodeType === 1 ? ser.serializeToString(n) : '')
      .join('');

    const escAttr = (v) => String(v).replace(/[&<>"']/g, (c) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    ));

    let out = `<?xml version="1.0" encoding="UTF-8"?>\n`;
    out += `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" `;
    out += `viewBox="0 0 ${CANVAS} ${CANVAS}" width="${CANVAS}" height="${CANVAS}">`;
    out += `<circle cx="${discX}" cy="${discY}" r="${discR}" fill="${escAttr(bgColor)}"`;
    if (glyphOutlineColor) {
      out += ` stroke="${escAttr(glyphOutlineColor)}" stroke-width="${outlineThickness * scaleUp}"`;
    }
    out += `/>`;
    out += `<image href="${escAttr(artUrl)}" x="${asX}" y="${asY}" `;
    out += `width="${aw}" height="${ah}" preserveAspectRatio="xMidYMid meet"/>`;
    out += `<svg x="${ringX}" y="${ringY}" width="${ringDrawSize}" height="${ringDrawSize}" `;
    out += `viewBox="${rvbX} ${rvbY} ${rvbW} ${rvbH}" preserveAspectRatio="xMidYMid meet">`;
    out += ringGradientDef;
    out += ringInner;
    out += `</svg>`;
    if (glyphOutlineColor && ringStroke?.dataUrl) {
      out += `<image href="${escAttr(ringStroke.dataUrl)}" x="${ringX}" y="${ringY}" `;
      out += `width="${ringDrawSize}" height="${ringDrawSize}" preserveAspectRatio="xMidYMid meet"/>`;
    }
    out += `</svg>`;
    return new Blob([out], { type: 'image/svg+xml;charset=utf-8' });
  };

  const getExportFormat = () => {
    let f;
    try { f = ScryerSettings.get('imageExportFormat') || 'png'; } catch { f = 'png'; }
    switch (f) {
      case 'webp': return { ext: 'webp', mime: 'image/webp' };
      case 'jpg':  return { ext: 'jpg',  mime: 'image/jpeg' };
      case 'svg':  return { ext: 'svg',  mime: 'image/svg+xml' };
      default:     return { ext: 'png',  mime: 'image/png'  };
    }
  };

  const handleDownload = async () => {
    const { ext, mime } = getExportFormat();
    const blob = mime === 'image/svg+xml'
      ? await composeStaticSvg()
      : await composeStaticPng();
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${cls}-of-${asp}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setDownloaded(true);
    setTimeout(() => setDownloaded(false), 1200);
  };

  const handleCopy = async () => {
    const { mime } = getExportFormat();
    // Browsers don't accept image/svg+xml on the clipboard — fall back
    // to PNG for the clipboard payload. Downloads still get real SVG.
    const clipMime = mime === 'image/svg+xml' ? 'image/png' : mime;
    const blob = await composeStaticPng();
    if (!blob) return;
    try {
      try {
        await navigator.clipboard.write([new ClipboardItem({ [clipMime]: blob })]);
      } catch (e) {
        const pngBlob = await composeStaticPng();
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch (err) {
      alert('Copy failed — your browser may not support image clipboard writes. Try the Download button instead.');
      console.error(err);
    }
  };

  // Imperative handle — lets parent components (e.g. the Scryer's
  // gallery zip-download flow) trigger PNG or SVG composition on any
  // glyph instance.
  React.useImperativeHandle(ref, () => ({
    composeStaticPng: (outputSize) => composeStaticPng(outputSize),
    composeStaticSvg: (outputSize) => composeStaticSvg(outputSize),
    isReady:          () => Boolean(ringGeom && aspectAsset && (!glowWanted || aspectGlow !== null)),
  }));

  const substanceUid = React.useId();
  const substanceLayer = (substance && ringGeom) ? (() => {
    const cx = discCxPx;
    const cy = discCyPx;
    const discR  = discSize / 2;
    const outerR = innerSize / 2;
    const bandThickness = Math.max(4, outerR - discR);
    const subBand = bandThickness / 7;
    // Text sits at 0.42 of the band (was 0.5 → pushed inward a
    // smidge so glyphs stop kissing the outer edge of the 1/7 ring).
    const arcR    = discR + subBand * 0.42;
    const baseFontPx = Math.max(5, subBand * 0.9);
    const iconPx  = Math.max(6, subBand);

    const font    = substance.fontFamily || "'Courier New', 'Courier', monospace";
    const color   = substance.color || '#ffffff';
    const stroke  = '#121314';

    // Group font-scaling — each arc spans a half-circle geometrically,
    // but we cap the angular reach of the TEXT to keep long labels
    // from crashing into the neighboring arc at the 12/6 corners.
    // Cap ≈ 90° per arc: top stays within 45°→135°, left within
    // 135°→225°, right within 315°→45°, meeting exactly at the
    // corners with no overlap. All three arcs share the same scaled
    // font size.
    //
    // Measurement uses a shared offscreen canvas.
    const MAX_ARC_ANGLE_DEG = 90;
    const LETTER_SPACING_PX = 1;
    const CHAR_ADVANCE_RATIO_FALLBACK = 0.62;
    const maxArcLen = (MAX_ARC_ANGLE_DEG * Math.PI / 180) * arcR;

    const measureCtx = (typeof document !== 'undefined')
      ? document.createElement('canvas').getContext('2d')
      : null;
    const textLenAt = (str, size) => {
      if (!str) return 0;
      const s = String(str);
      const spacing = Math.max(0, s.length - 1) * LETTER_SPACING_PX;
      if (measureCtx) {
        measureCtx.font = `bold ${size}px ${font}`;
        return measureCtx.measureText(s).width + spacing;
      }
      return s.length * size * CHAR_ADVANCE_RATIO_FALLBACK + spacing;
    };
    const naturalMax = Math.max(
      textLenAt(substance.top,   baseFontPx),
      textLenAt(substance.left,  baseFontPx),
      textLenAt(substance.right, baseFontPx),
    );
    const fontPx = (naturalMax > maxArcLen && naturalMax > 0)
      ? Math.max(4, baseFontPx * (maxArcLen / naturalMax))
      : baseFontPx;
    const strokeW = Math.max(1, fontPx * 0.14);

    const pt = (deg) => {
      const r = deg * Math.PI / 180;
      return [cx + arcR * Math.cos(r), cy - arcR * Math.sin(r)];
    };

    // Three half-circle arc paths — one each for top, left, right.
    // Each arc's endpoints are diametrically opposite.
    const arcAt = (ax, ay, bx, by, sweep) =>
      `M ${ax.toFixed(2)},${ay.toFixed(2)} ` +
      `A ${arcR.toFixed(2)},${arcR.toFixed(2)} 0 0 ${sweep} ` +
      `${bx.toFixed(2)},${by.toFixed(2)}`;

    const topArcD   = arcAt(cx - arcR, cy,        cx + arcR, cy,        1); // 9→3 via 12 (CW, reads L→R)
    // Left arc: start at 6, end at 12, sweep-flag=1 to route via 9
    // (the left side). Path direction is UP the left side; default
    // textPath placement puts characters on the OUTER side of the
    // curve so their tops face away from center — matches the right
    // arc's outward orientation. Reading order is bottom-to-top on
    // the left, top-to-bottom on the right — the classic seal
    // "wrapped-around" look where text flows continuously from
    // bottom-left, up and over the top, then down the right.
    const leftArcD  = arcAt(cx,        cy + arcR, cx,        cy - arcR, 1); // 6→12 via 9  (CW,  reads B→T)
    const rightArcD = arcAt(cx,        cy - arcR, cx,        cy + arcR, 1); // 12→6 via 3  (CW,  reads T→B)

    const bottomIcons = substance.bottomIcons || [];

    const arcTextStyle = {
      fontFamily:    font,
      fontSize:      `${fontPx}px`,
      fontWeight:    'bold',
      fill:          color,
      stroke:        stroke,
      strokeWidth:   `${strokeW}px`,
      paintOrder:    'stroke fill',
      letterSpacing: '1px',
      dominantBaseline: 'central',
    };

    return (
      <svg
        style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}
        viewBox={`0 0 ${innerSize} ${innerSize}`}
        xmlns="http://www.w3.org/2000/svg"
        data-substance="true"
      >
        <defs>
          <path id={`sub-top-${substanceUid}`}   d={topArcD}   fill="none"/>
          <path id={`sub-left-${substanceUid}`}  d={leftArcD}  fill="none"/>
          <path id={`sub-right-${substanceUid}`} d={rightArcD} fill="none"/>
        </defs>
        {substance.top && (
          <text style={arcTextStyle}>
            <textPath href={`#sub-top-${substanceUid}`} startOffset="50%" textAnchor="middle">
              {substance.top}
            </textPath>
          </text>
        )}
        {substance.left && (
          <text style={arcTextStyle}>
            {/* Left-arc path runs 6→12 (bottom-to-top). */}
            <textPath href={`#sub-left-${substanceUid}`} startOffset="50%" textAnchor="middle">
              {substance.left}
            </textPath>
          </text>
        )}
        {substance.right && (
          <text style={arcTextStyle}>
            <textPath href={`#sub-right-${substanceUid}`} startOffset="50%" textAnchor="middle">
              {substance.right}
            </textPath>
          </text>
        )}

        {/* Bottom-arc icons. */}
        {(() => {
          const ICON_SPACING_DEG = 22;
          const n = bottomIcons.length;
          const totalSpan = (n - 1) * ICON_SPACING_DEG;
          const firstAngle = 270 - totalSpan / 2;
          return bottomIcons.map((icon, i) => {
            const angleDeg = firstAngle + i * ICON_SPACING_DEG;
            const [ix, iy] = pt(angleDeg);
            const scale = icon.scale || 1;
            if (icon.kind === 'image') {
              const s = (icon.size || iconPx) * scale;
              const iconOutline =
                'drop-shadow(1px 0 0 #000)'  +
                ' drop-shadow(-1px 0 0 #000)' +
                ' drop-shadow(0 1px 0 #000)'  +
                ' drop-shadow(0 -1px 0 #000)';
              return (
                <image key={i} href={icon.src}
                       x={ix - s / 2} y={iy - s / 2}
                       width={s} height={s}
                       preserveAspectRatio="xMidYMid meet"
                       style={{filter: iconOutline}}/>
              );
            }
            if (icon.kind === 'text') {
              return (
                <text key={i} x={ix} y={iy} dy="0.35em"
                      textAnchor="middle"
                      style={{
                        fontFamily: font, fontSize: `${fontPx * 1.35 * scale}px`,
                        fontWeight: 'bold', fill: icon.color || color,
                        stroke: stroke, strokeWidth: `${strokeW}px`,
                        paintOrder: 'stroke fill',
                      }}>
                  {icon.char}
                </text>
              );
            }
            return null;
          });
        })()}
      </svg>
    );
  })() : null;

  return (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', flexShrink: 0}}>
      <div
        style={{
          width:  `${size}px`, height: `${size}px`,
          // Chrome (dark bg + border + rounded corners + padding) is
          // suppressed when frameless is set.
          background: frameless ? 'transparent' : '#121314',
          border:     frameless ? 'none' : `${BORDER}px solid ${boxBorderColor}`,
          borderRadius: frameless ? 0 : '12px',
          position: 'relative',
          // overflow:visible so a wide-spiked ring (small ringOuterFrac →
          // large ringScale) isn't squared off at the cardinal tips by
          // the box edge during rotation. A thin halo/tip extending
          // past the border is cheaper than clipping it flat.
          overflow: 'visible',
          padding: `${padding}px`, boxSizing: 'border-box',
        }}
      >
        <div ref={glyphInnerRef} style={{position: 'relative', width: '100%', height: '100%'}}>
          {ringGeom && (
            <div
              style={{
                position: 'absolute',
                top:  `${discCyPx - discSize / 2 - (glyphOutlineColor ? outlineThickness : 0)}px`,
                left: `${discCxPx - discSize / 2 - (glyphOutlineColor ? outlineThickness : 0)}px`,
                width:  `${discSize + (glyphOutlineColor ? 2 * outlineThickness : 0)}px`,
                height: `${discSize + (glyphOutlineColor ? 2 * outlineThickness : 0)}px`,
                borderRadius: '50%', background: bgColor, boxSizing: 'border-box',
                border: glyphOutlineColor ? `${outlineThickness}px solid ${glyphOutlineColor}` : 'none',
              }}
            />
          )}
          {aspectAsset && ringGeom && (
            <img src={artUrl} alt=""
                 style={{
                   position: 'absolute',
                   top:  `${discCyPx + aspectYOffset - artH / 2}px`,
                   left: `${discCxPx + aspectXOffset - artW / 2}px`,
                   width:  `${artW}px`, height: `${artH}px`,
                   pointerEvents: 'none',
                 }}/>
          )}
          <div style={ringRotatorStyle}>
            <div style={ringStyle}/>
            {/* Inline the SVG. */}
            {ringStroke && (
              <div
                style={strokeOverlayWrapperStyle}
                dangerouslySetInnerHTML={{ __html: ringStroke.svg }}
              />
            )}
          </div>
          {substanceLayer}
        </div>
      </div>

      {showButtons && (() => {
        const fmtLabel = imageFmtSetting === 'webp' ? 'WebP'
                       : imageFmtSetting === 'jpg'  ? 'JPG'
                       : imageFmtSetting === 'svg'  ? 'SVG'
                       :                              'PNG';
        return (
        <div style={{display: 'flex', gap: '10px'}}>
          <button className="classpect-glyph-btn" onClick={handleCopy}
                  title={`Copy static image to clipboard (${fmtLabel === 'SVG' ? 'as PNG — clipboard doesn’t accept SVG' : fmtLabel})`}>
            <svg width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <rect x="9" y="2" width="6" height="4" rx="1"/>
              <path d="M8 4H6a2 2 0 00-2 2v14a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-2"/>
            </svg>
            {copied ? '✓ Copied' : 'Copy'}
          </button>
          <button className="classpect-glyph-btn" onClick={handleDownload}
                  title={`Download static ${fmtLabel}`}>
            <svg width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path d="M12 5v10m0 0l-4-4m4 4l4-4" strokeLinecap="round"/>
              <path d="M4 17v2a1 1 0 001 1h14a1 1 0 001-1v-2" strokeLinecap="round"/>
            </svg>
            {downloaded ? '✓ Saved' : `Save ${fmtLabel}`}
          </button>
        </div>
        );
      })()}
    </div>
  );
});
