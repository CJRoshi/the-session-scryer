/* =========================================================================
   SESSION DESIGNER LOGIC
   ========================================================================= */

const SessionDesignerLogic = (() => {

  const ORB_SLOTS   = ['balance', 'avatar', 'repRung', 'essence', 'discord', 'gameQuality'];
  const CARD_SLOTS  = ['oddest', 'closestKnit', 'leader'];
  const LUNAR_SLOTS = ['lunarProspit', 'lunarDerse'];
  const LUNAR_LINES = ['header', 'activity', 'center', 'rep'];
  const QUIP_ORDER  = [...ORB_SLOTS, ...CARD_SLOTS, ...LUNAR_SLOTS];
  const MOONS       = ['Prospit', 'Derse', 'Dual'];
  const DIVE_SHAPES = ['default-ring', 'vriska-eye', 'light', 'time', 'mind', 'heart', 'void', 'breath',
                       'blood', 'space', 'hope', 'rage', 'life', 'doom', 'sburb', 'shurb'];

  const SLOT_LABELS = {
    balance: 'Balance', avatar: 'Avatar', repRung: 'Rung', essence: 'Weight (essence)',
    discord: 'Discord', gameQuality: 'Game Quality',
    oddest: 'Oddest One Out', closestKnit: 'Closest Knit', leader: 'Likeliest Leader',
    lunarProspit: 'Prospit card', lunarDerse: 'Derse card',
  };
  const LUNAR_LINE_LABELS = { header: 'Header', activity: 'Activity', center: 'Center', rep: 'Rung' };

  const HEX_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
  const ID_RE  = /^[a-z0-9][a-z0-9-]*$/;

  const blankLine  = () => ({ speaker: '', text: '' });
  const blankSlot  = () => ({ mode: 'none', speaker: '', orb: '', quip: '', lines: [blankLine()] });
  const blankLunar = () => ({
    enabled: false,
    header: blankLine(), activity: blankLine(), center: blankLine(), rep: blankLine(),
  });
  const blankMember = () => ({ characterKey: '', custom: false, name: '', color: '', moon: '', symbol: '', classpect: ['', ''] });

  function blankDraft() {
    const quips = {};
    ORB_SLOTS.concat(CARD_SLOTS).forEach(k => { quips[k] = blankSlot(); });
    LUNAR_SLOTS.forEach(k => { quips[k] = blankLunar(); });
    return {
      id: '', displayName: '', aliases: [], description: '', flavor: '',
      theme: { bg: '', accent: '', border: '', fontTitle: '' },
      members: [],
      assets: { bannerArt: '', gridBackground: '', layerOrbOverride: '', needs: [] },
      quips,
      dive: { enabled: false, shape: 'default-ring', flashColor: '#e50000' },
      replacing: false,   // true when loaded from an existing special session
    };
  }

  /* ---- member helpers ------------------------------------------------ */
  function memberRecord(m, charLookup) {
    const base = (!m.custom && charLookup) ? charLookup[m.characterKey] : null;
    const classpect = base && Array.isArray(base.classpect) ? base.classpect
                    : (m.classpect && m.classpect[0] && m.classpect[1] ? m.classpect : null);
    return {
      classpect,
      moon:  m.moon || (base && base.lunarsway) || null,
      color: m.color || (base && base.color) || null,
      name:  m.name || m.characterKey || '',
      known: !!base,
    };
  }

  function memberPlayers(draft, charLookup) {
    const out = [];
    for (const m of draft.members) {
      const r = memberRecord(m, charLookup);
      if (!r.classpect || !r.moon || !MOONS.includes(r.moon)) continue;
      if (!(r.classpect[0] in classesNumeric) || !(r.classpect[1] in aspectsNumeric)) continue;
      out.push({ class: r.classpect[0], aspect: r.classpect[1], moon: r.moon });
    }
    return out;
  }

  function computeCode(draft, charLookup) {
    const players = memberPlayers(draft, charLookup);
    return players.length ? encodeSession(players) : '';
  }

  /* ---- validation ---------------------------------------------------- */
  /* ctx: { charLookup, existing: SPECIAL_SESSIONS-like object, aliasIndex?: Map, codeIndex?: Map } */
  function validate(draft, ctx) {
    const errors = [], warnings = [];
    const err  = (path, msg) => errors.push({ path, msg });
    const warn = (path, msg) => warnings.push({ path, msg });
    const charLookup = ctx.charLookup || {};
    const existing = ctx.existing || {};

    if (!draft.id) err('id', 'Needs an id (lowercase letters, digits, hyphens).');
    else if (!ID_RE.test(draft.id)) err('id', 'The id can only use lowercase letters, digits and hyphens.');
    else if (existing[draft.id] && !draft.replacing) err('id', `"${draft.id}" is already a special session. Load it to edit, or pick another id.`);

    if (!draft.displayName.trim()) err('displayName', 'Needs a display name.');

    // Aliases
    const seenAlias = new Set();
    draft.aliases.forEach((a, i) => {
      if (!a.trim()) return;
      if (seenAlias.has(a)) err('aliases', `Alias "${a}" is listed twice.`);
      seenAlias.add(a);
      for (const [sid, s] of Object.entries(existing)) {
        if (sid === draft.id) continue;
        if ((s.aliases || []).includes(a)) err('aliases', `Alias "${a}" already belongs to ${sid}.`);
      }
    });
    if (!draft.aliases.some(a => a.trim())) warn('aliases', 'No aliases: this session will only open by its code.');

    // Members
    if (!draft.members.length) err('members', 'Add at least one member.');
    draft.members.forEach((m, i) => {
      const p = `members.${i}`;
      const rec = memberRecord(m, charLookup);
      if (!m.characterKey.trim()) err(p, `Member ${i + 1} needs a character key.`);
      else if (!m.custom && !rec.known) err(p, `"${m.characterKey}" isn't in characters.json. Switch the row to a custom member.`);
      if (m.custom) {
        if (!rec.classpect) err(p, `Member ${i + 1} needs a class and an aspect.`);
        if (!m.moon) err(p, `Member ${i + 1} needs a moon.`);
      }
      if (m.moon && !MOONS.includes(m.moon)) err(p, `Member ${i + 1}: moon must be Prospit, Derse or Dual.`);
      if (!rec.moon && !m.custom) err(p, `Member ${i + 1} has no moon (characters.json has none for them).`);
      if (m.color && !HEX_RE.test(m.color)) err(p, `Member ${i + 1}: color must be #RGB or #RRGGBB.`);
      if (m.symbol && !/^(\.\/|https:\/\/)/.test(m.symbol)) warn(p, `Member ${i + 1}: symbol path usually starts with "./" or "https://".`);
    });
    const keys = draft.members.map(m => m.characterKey.trim()).filter(Boolean);
    keys.forEach((k, i) => { if (keys.indexOf(k) !== i) err('members', `Character key "${k}" is used twice (keys must be unique).`); });

    // Code
    const code = computeCode(draft, charLookup);
    if (code) {
      for (const [sid, s] of Object.entries(existing)) {
        if (sid === draft.id) continue;
        if (s.code === code) err('code', `This lineup's code (${code}) already belongs to ${sid}.`);
      }
    }

    // Quips: speakers must be members
    const memberKeys = new Set(keys);
    const checkSpeaker = (path, sp) => {
      if (sp && !memberKeys.has(sp)) err(path, `Speaker "${sp}" isn't one of the members.`);
    };
    for (const k of ORB_SLOTS.concat(CARD_SLOTS)) {
      const s = draft.quips[k];
      if (s.mode === 'single') {
        checkSpeaker(`quips.${k}`, s.speaker);
        if (!s.quip.trim()) warn(`quips.${k}`, `${SLOT_LABELS[k]}: empty text, so this slot falls back to the narrator.`);
      } else if (s.mode === 'lines') {
        s.lines.forEach((l, i) => {
          checkSpeaker(`quips.${k}.${i}`, l.speaker);
          if (!l.text.trim()) warn(`quips.${k}.${i}`, `${SLOT_LABELS[k]}, line ${i + 1}: empty.`);
        });
        if (!s.lines.length) warn(`quips.${k}`, `${SLOT_LABELS[k]}: no lines.`);
      }
    }
    for (const k of LUNAR_SLOTS) {
      const s = draft.quips[k];
      if (!s.enabled) continue;
      for (const ln of LUNAR_LINES) {
        checkSpeaker(`quips.${k}.${ln}`, s[ln].speaker);
      }
    }

    // Assets / theme / dive
    const pathOk = (v) => !v || /^(\.\/|https:\/\/)/.test(v);
    ['bannerArt', 'gridBackground', 'layerOrbOverride'].forEach(k => {
      if (!pathOk(draft.assets[k])) warn(`assets.${k}`, `${k}: path usually starts with "./" or "https://".`);
    });
    if (draft.dive.enabled) {
      if (!DIVE_SHAPES.includes(draft.dive.shape)) err('dive', 'Unknown dive shape.');
      if (!HEX_RE.test(draft.dive.flashColor)) err('dive', 'Flash color must be #RGB or #RRGGBB.');
    }
    return { errors, warnings, code };
  }

  /* ---- JS emission ---------------------------------------------------- */
  const q   = (v) => (v == null || v === '') ? 'null' : JSON.stringify(String(v));
  const qs  = (v) => JSON.stringify(String(v));   // always a string

  function sortedMembers(draft, charLookup) {
    const keyOf = (m) => {
      const r = memberRecord(m, charLookup);
      if (!r.classpect) return [99, 99, 9];
      return [classesNumeric[r.classpect[0]], aspectsNumeric[r.classpect[1]], moonToCode[r.moon] ?? 9];
    };
    return draft.members.map((m, i) => ({ m, i, k: keyOf(m) }))
      .sort((a, b) => (a.k[0] - b.k[0]) || (a.k[1] - b.k[1]) || (a.k[2] - b.k[2]) || (a.i - b.i))
      .map(x => x.m);
  }

  function emitSlot(k, s, ind) {
    const I = ' '.repeat(ind);
    const isOrb = ORB_SLOTS.includes(k);
    if (s.mode === 'single') {
      const parts = [];
      parts.push(`speaker: ${q(s.speaker)}`);
      if (isOrb && s.orb.trim()) parts.push(`orb: ${q(s.orb)}`);
      parts.push(`quip: ${qs(s.quip)}`);
      return `{\n${I}  ${parts.join(`,\n${I}  `)}\n${I}}`;
    }
    if (s.mode === 'lines') {
      const lines = s.lines.map(l => `${I}    { speaker: ${q(l.speaker)}, text: ${qs(l.text)} }`).join(',\n');
      const orb = (isOrb && s.orb.trim()) ? `${I}  orb: ${q(s.orb)},\n` : '';
      return `{\n${orb}${I}  lines: [\n${lines}\n${I}  ]\n${I}}`;
    }
    return 'null';
  }

  function emitLunar(s, ind) {
    if (!s.enabled) return 'null';
    const I = ' '.repeat(ind);
    const rows = LUNAR_LINES.filter(ln => s[ln].text.trim())
      .map(ln => `${I}  ${ln}: { speaker: ${q(s[ln].speaker)}, text: ${qs(s[ln].text)} }`);
    if (!rows.length) return 'null';
    return `{\n${rows.join(',\n')}\n${I}}`;
  }

  function emitJs(draft, charLookup) {
    const code = computeCode(draft, charLookup);
    const members = sortedMembers(draft, charLookup).map(m => {
      const r = memberRecord(m, charLookup);
      const bits = [`characterKey: ${qs(m.characterKey)}`];
      if (m.custom) {
        bits.push(`name: ${q(m.name || m.characterKey)}`);
        bits.push(`classpect: [${qs(r.classpect ? r.classpect[0] : '')}, ${qs(r.classpect ? r.classpect[1] : '')}]`);
      }
      bits.push(`moon: ${q(r.moon)}`);
      if (m.color) bits.push(`color: ${qs(m.color)}`);
      bits.push(`symbol: ${q(m.symbol)}`);
      if (!m.custom) bits.push(`name: ${q(m.name)}`);
      return `      { ${bits.join(', ')} },`;
    }).join('\n');

    const aliases = draft.aliases.filter(a => a.trim()).map(qs).join(', ');
    const needs = draft.assets.needs.filter(n => n.trim()).map(qs).join(', ');
    const quipRows = QUIP_ORDER.map(k => {
      const body = LUNAR_SLOTS.includes(k) ? emitLunar(draft.quips[k], 6) : emitSlot(k, draft.quips[k], 6);
      return `      ${k}: ${body},`;
    }).join('\n');

    let out = '';
    out += `  ${qs(draft.id)}: {\n`;
    out += `    id:          ${qs(draft.id)},\n`;
    out += `    displayName: ${qs(draft.displayName)},\n`;
    out += `    aliases:     [${aliases}],\n`;
    out += `    code:        ${qs(code)},\n`;
    out += `    description: ${q(draft.description)},\n`;
    out += `    flavor:      ${q(draft.flavor)},\n\n`;
    out += `    theme: { bg: ${q(draft.theme.bg)}, accent: ${q(draft.theme.accent)}, border: ${q(draft.theme.border)}, fontTitle: ${q(draft.theme.fontTitle)} },\n\n`;
    out += `    members: [\n${members}\n    ],\n\n`;
    out += `    assets: { bannerArt: ${q(draft.assets.bannerArt)}, gridBackground: ${q(draft.assets.gridBackground)}, layerOrbOverride: ${q(draft.assets.layerOrbOverride)}, needs: [${needs}] },\n\n`;
    out += `    quips: {\n${quipRows}\n    },\n`;
    out += `  },\n`;
    return out;
  }

  /* The SPECIAL_DIVE line (goes in scry.html), or null if not enabled. */
  function emitDive(draft) {
    if (!draft.dive.enabled) return null;
    return `  ${qs(draft.id)}: { shape: ${qs(draft.dive.shape)}, flashColor: ${qs(draft.dive.flashColor)} },`;
  }

  /* ---- entry <-> draft ------------------------------------------------ */
  function slotFromEntry(v) {
    const s = blankSlot();
    if (!v) return s;
    if (Array.isArray(v.lines) && v.lines.length) {
      s.mode = 'lines';
      s.orb = v.orb || '';
      s.lines = v.lines.map(l => ({ speaker: l.speaker || '', text: l.text || '' }));
    } else if (v.quip) {
      s.mode = 'single';
      s.speaker = v.speaker || '';
      s.orb = v.orb || '';
      s.quip = v.quip;
    }
    return s;
  }
  function lunarFromEntry(v) {
    const s = blankLunar();
    if (!v) return s;
    s.enabled = true;
    for (const ln of LUNAR_LINES) {
      if (v[ln]) s[ln] = { speaker: v[ln].speaker || '', text: v[ln].text || '' };
    }
    return s;
  }

  function draftFromEntry(entry, charLookup) {
    const d = blankDraft();
    d.id = entry.id || '';
    d.displayName = entry.displayName || '';
    d.aliases = [...(entry.aliases || [])];
    d.description = entry.description || '';
    d.flavor = entry.flavor || '';
    d.theme = { bg: '', accent: '', border: '', fontTitle: '', ...Object.fromEntries(Object.entries(entry.theme || {}).map(([k, v]) => [k, v || ''])) };
    d.members = (entry.members || []).map(m => {
      const known = !!(charLookup && charLookup[m.characterKey]);
      return {
        characterKey: m.characterKey || '',
        custom: !known,
        name: m.name || '',
        color: m.color || '',
        moon: m.moon || '',
        symbol: m.symbol || '',
        classpect: Array.isArray(m.classpect) ? [...m.classpect] : ['', ''],
      };
    });
    const a = entry.assets || {};
    d.assets = { bannerArt: a.bannerArt || '', gridBackground: a.gridBackground || '', layerOrbOverride: a.layerOrbOverride || '', needs: [...(a.needs || [])] };
    ORB_SLOTS.concat(CARD_SLOTS).forEach(k => { d.quips[k] = slotFromEntry((entry.quips || {})[k]); });
    LUNAR_SLOTS.forEach(k => { d.quips[k] = lunarFromEntry((entry.quips || {})[k]); });
    d.replacing = true;
    return d;
  }

  /* Fill in anything missing from a loaded JSON draft file. */
  function normalizeDraft(raw) {
    const d = blankDraft();
    if (!raw || typeof raw !== 'object') return d;
    const str = (v) => (typeof v === 'string' ? v : '');
    d.id = str(raw.id); d.displayName = str(raw.displayName);
    d.aliases = Array.isArray(raw.aliases) ? raw.aliases.map(str) : [];
    d.description = str(raw.description); d.flavor = str(raw.flavor);
    ['bg', 'accent', 'border', 'fontTitle'].forEach(k => { d.theme[k] = str(raw.theme && raw.theme[k]); });
    d.members = Array.isArray(raw.members) ? raw.members.map(m => ({
      ...blankMember(),
      characterKey: str(m.characterKey), custom: !!m.custom, name: str(m.name), color: str(m.color),
      moon: str(m.moon), symbol: str(m.symbol),
      classpect: Array.isArray(m.classpect) ? [str(m.classpect[0]), str(m.classpect[1])] : ['', ''],
    })) : [];
    ['bannerArt', 'gridBackground', 'layerOrbOverride'].forEach(k => { d.assets[k] = str(raw.assets && raw.assets[k]); });
    d.assets.needs = Array.isArray(raw.assets && raw.assets.needs) ? raw.assets.needs.map(str) : [];
    ORB_SLOTS.concat(CARD_SLOTS).forEach(k => {
      const s = raw.quips && raw.quips[k];
      if (!s) return;
      d.quips[k] = {
        mode: ['none', 'single', 'lines'].includes(s.mode) ? s.mode : 'none',
        speaker: str(s.speaker), orb: str(s.orb), quip: str(s.quip),
        lines: Array.isArray(s.lines) && s.lines.length ? s.lines.map(l => ({ speaker: str(l.speaker), text: str(l.text) })) : [blankLine()],
      };
    });
    LUNAR_SLOTS.forEach(k => {
      const s = raw.quips && raw.quips[k];
      if (!s) return;
      d.quips[k].enabled = !!s.enabled;
      LUNAR_LINES.forEach(ln => { d.quips[k][ln] = { speaker: str(s[ln] && s[ln].speaker), text: str(s[ln] && s[ln].text) }; });
    });
    const dv = raw.dive || {};
    d.dive = { enabled: !!dv.enabled, shape: DIVE_SHAPES.includes(dv.shape) ? dv.shape : 'default-ring', flashColor: HEX_RE.test(dv.flashColor || '') ? dv.flashColor : '#e50000' };
    d.replacing = !!raw.replacing;
    return d;
  }

  function slugify(s) {
    return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }

  return {
    ORB_SLOTS, CARD_SLOTS, LUNAR_SLOTS, LUNAR_LINES, QUIP_ORDER, MOONS, DIVE_SHAPES, SLOT_LABELS, LUNAR_LINE_LABELS,
    HEX_RE, blankDraft, blankSlot, blankLine, blankMember, memberRecord, memberPlayers, computeCode,
    validate, emitJs, emitDive, draftFromEntry, normalizeDraft, slugify,
  };
})();

if (typeof window !== 'undefined') window.SessionDesignerLogic = SessionDesignerLogic;
