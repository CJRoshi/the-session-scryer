/* =========================================================================
   ENTRY WIDGETS
   The three entry surfaces for building a session: free-form text,
   click-to-paint grid, and paste-a-code field. Plus the read-only
   member list shown next to them.

   Extracted from session-prototype/index.html in the LOC-reduction pass.

   Dependencies (global, defined elsewhere):
     - MOON_COLORS, classesNumeric, aspectsNumeric (session-constants.js)
     - sortPlayers (session-parser.js)
     - useState (React hook, destructured in index.html's inline script)
   ========================================================================= */

const MoonCursor = ({ value, onChange }) => (
  <div className="flex items-center gap-3">
    <span className="text-sm">Cursor:</span>
    {['Dual', 'Prospit', 'Derse'].map(m => (
      <button
        key={m}
        title={m}
        className={`moon-btn ${value === m ? 'active' : ''}`}
        style={{ backgroundColor: MOON_COLORS[m] }}
        onClick={() => onChange(m)}
      />
    ))}
    <span className="text-xs ml-1 text-gray-400">{value}</span>
  </div>
);

const TextEntry = ({ text, onTextChange, parseResult }) => {
  const customCount = (parseResult.customMembers || []).length;
  return (
  <div>
    <textarea
      className="w-full"
      rows="6"
      placeholder={`One player per line or comma-separated, e.g.\nderse nt time, d sr lgt\nProspit Heir of Breath\nWitch Space (Prospit)\nKnight of Time, Derse, "Dave Strider", #E00707`}
      value={text}
      onChange={e => onTextChange(e.target.value)}
    />
    <div className="text-xs mt-2">
      {parseResult.errors.length === 0
        ? <span className="ok">
            {parseResult.players.length} player{parseResult.players.length === 1 ? '' : 's'} parsed
            {customCount > 0 ? ` (${customCount} custom)` : ''}.
          </span>
        : <span className="err">
            {parseResult.errors.map((e, i) => (
              <div key={i}>Line {e.line} ("{e.chunk}"): {e.errors.join('; ')}</div>
            ))}
          </span>}
    </div>
    <details className="text-xs mt-2 text-gray-400">
      <summary style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" style={{ flex: 'none' }}>
          <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="1.5"/>
          <rect x="7.25" y="7" width="1.5" height="4.5" fill="currentColor"/>
          <circle cx="8" cy="4.9" r="0.95" fill="currentColor"/>
        </svg>
        Custom Members
      </summary>
      <div className="mt-2 space-y-2">
        <div>
          Add a <span className="font-mono">"name"</span> and/or a <span className="font-mono">#color</span> to a
          line for one custom member. Moon optional.
        </div>
        <pre className="font-mono" style={{ background: '#111', padding: '6px 8px', border: '1px solid #333', whiteSpace: 'pre-wrap' }}>
{`Knight of Time, Derse, "Dave Strider", #E00707
Seer of Light "Rose Lalonde" #B536DA`}
        </pre>
      </div>
    </details>
  </div>
  );
};

const CodeIO = ({ code, onCodePaste, decodeErrors }) => {
  const [pasteValue, setPasteValue] = useState('');
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    });
  };
  return (
    <div className="space-y-3">
      <div>
        <div className="text-xs text-gray-400 mb-1">Current code (read-only):</div>
        <div className="flex gap-2 items-center">
          <input type="text" value={code} readOnly className="flex-1 font-mono"/>
          <button
            onClick={handleCopy}
            className="px-3 py-1 text-xs rounded bg-blue-700 hover:bg-blue-600 disabled:opacity-50"
            disabled={!code}
          >
            {copied ? 'Copied!' : 'Copy'}
          </button>
        </div>
      </div>
      <div>
        <div className="text-xs text-gray-400 mb-1">Paste a code to load:</div>
        <div className="flex gap-2">
          <input
            type="text"
            value={pasteValue}
            onChange={e => setPasteValue(e.target.value)}
            placeholder="e.g. 2C1572922D51"
            className="flex-1 font-mono"
          />
          <button
            onClick={() => { onCodePaste(pasteValue); }}
            className="px-3 py-1 text-xs rounded bg-green-700 hover:bg-green-600"
          >
            Load
          </button>
        </div>
        {decodeErrors.length > 0 && (
          <div className="text-xs err mt-1">
            {decodeErrors.map((e, i) => <div key={i}>{e}</div>)}
          </div>
        )}
      </div>
    </div>
  );
};

/* MemberList groups the session by (class, aspect, moon) — dupes within
   the same triple collapse to one row with an `(xN)` suffix. So a
   session with two Derse Knights of Time, one Prospit Knight of Time,
   and one Dual Knight of Time renders three rows (sorted Dual →
   Prospit → Derse by moonToCode):
     Knight of Time (Dual)
     Knight of Time (Prospit)
     Knight of Time (Derse) (x2)
   The X button removes that specific (class, aspect, moon) group; if
   onRemoveMoon isn't wired (older callers), falls back to onRemove,
   which wipes all moons of the classpect. */
const MemberList = ({ session, onRemove, onRemoveMoon }) => {
  // Polarity — sitewide sign convention.
  const [polarity, setPolarity] = React.useState(() => ScryerSettings.get('polarityMode'));
  React.useEffect(() => {
    const onChange = (ev) => {
      if (ev.detail?.name === 'polarityMode') setPolarity(ScryerSettings.get('polarityMode'));
    };
    window.addEventListener('scryer-setting-change', onChange);
    return () => window.removeEventListener('scryer-setting-change', onChange);
  }, []);

  if (session.length === 0) {
    return <div className="text-xs text-gray-500 italic">(no players yet)</div>;
  }
  // Group by (class|aspect|moon). sortPlayers gives the canonical
  // class/aspect/moon ordering; consecutive matches collapse into
  // one row with a count.
  const sorted = sortPlayers(session);
  const groups = [];
  for (const p of sorted) {
    const last = groups[groups.length - 1];
    if (last && last.class === p.class && last.aspect === p.aspect && last.moon === p.moon) {
      last.count += 1;
    } else {
      groups.push({ class: p.class, aspect: p.aspect, moon: p.moon, count: 1 });
    }
  }
  return (
    <ul className="text-sm space-y-1">
      {groups.map((g, i) => {
        const sum = classesNumeric[g.class] + aspectsNumeric[g.aspect];
        const handleRemove = onRemoveMoon
          ? () => onRemoveMoon(g.class, g.aspect, g.moon)
          : () => onRemove(g.class, g.aspect);
        return (
          <li key={`${g.class}|${g.aspect}|${g.moon}`} className="flex items-center gap-2">
            <span style={{ color: MOON_COLORS[g.moon], fontSize: '14px' }}>●</span>
            <span className="flex-1">
              {g.class} of {g.aspect} <span className="text-gray-500">({g.moon})</span>
              {g.count > 1 && <span className="text-gray-400"> (x{g.count})</span>}
            </span>
            <span className="text-xs text-gray-400">[{polarityValueString(sum, polarity)}]</span>
            <button onClick={handleRemove}
                    title={g.count > 1
                      ? `Remove all ${g.count} ${g.moon} ${g.class}s of ${g.aspect}`
                      : `Remove ${g.moon} ${g.class} of ${g.aspect}`}
                    className="text-xs text-red-400 hover:text-red-300">×</button>
          </li>
        );
      })}
    </ul>
  );
};


/* =========================================================================
   RANDOM ENTRY
   Rolls a random session. Pure generator + a small settings panel.
   ========================================================================= */


/* opts: { players, dupes, moons, ... }
     dupes: 'none'    — every class AND aspect unique
            'classes' — classes may repeat, aspects unique
            'aspects' — aspects may repeat, classes unique
            'any'     — anything goes (even a repeated classpect)
     moons: 'sides' (Prospit/Derse) | 'any' (incl. Dual) | 'dual'
     lunar: 'none' | 'equal' | 'approx'   — head count on each moon
     moonSums:    each moon's class+aspect total is 0
     noMasters:   no Lord or Muse
     sumTarget:   exact session total (raw, i.e. Cal polarity) or null
     balanceBand: 'any' | 'Balanced' | 'Weakly' | 'Moderately' | 'Unusually' | 'Extremely'
     balanceDir:  'either' | 'Active' | 'Passive'   (ignored for Balanced)
     required:    [{ class?, aspect? }] — locked-in members (a lone class or
                  aspect means "someone with this", the other half is random)
     banClasses / banAspects: names to leave out
     shadowPairs / siblingPairs: "at least N" forced pairs
   Throws if the options can't be satisfied. */
function randomSession({ players: n = 12, dupes = 'none', moons = 'sides',
                         shadowPairs = 0, siblingPairs = 0, lunar = 'none', moonSums = false,
                         noMasters = false, sumTarget = null,
                         balanceBand = 'any', balanceDir = 'either',
                         required = [], banClasses = [], banAspects = [] } = {}, rng = Math.random) {
  n = Math.round(Number(n));
  if (!Number.isFinite(n) || n < 1) throw new Error('Enter a player count of at least 1.');
  // Master classes = Lord and Muse (the Singleton group).
  const classes = Object.keys(classesNumeric)
    .filter(c => !(noMasters && CLASS_TO_GROUP[c] === 'Singleton') && !banClasses.includes(c));
  const aspects = Object.keys(aspectsNumeric).filter(a => !banAspects.includes(a));
  const uniqueClasses = dupes === 'none' || dupes === 'aspects';
  const uniqueAspects = dupes === 'none' || dupes === 'classes';
  let target = (sumTarget === null || sumTarget === '' || !Number.isFinite(Number(sumTarget))) ? null : Math.round(Number(sumTarget));
  // With each moon summing to 0 the whole session sums to 0 too (every member
  // is on at least one moon and Duals only count extra), unless Duals sit on
  // both moons at once. So the target is implied; a different one can't work.
  if (moonSums && moons !== 'any') {
    if (target !== null && target !== 0) throw new Error("\"Each moon's total is 0\" makes the whole session total 0, so the sum target has to be 0 (or blank).");
    target = 0;
  }
  if (!classes.length) throw new Error('Every class is excluded.');
  if (!aspects.length) throw new Error('Every aspect is excluded.');
  if (uniqueClasses && n > classes.length) {
    throw new Error(`${n} players can't all have unique classes (only ${classes.length} available). Allow repeated classes, include more classes, or lower the count.`);
  }
  if (uniqueAspects && n > aspects.length) {
    throw new Error(`${n} players can't all have unique aspects (only ${aspects.length} available). Allow repeated aspects, include more aspects, or lower the count.`);
  }
  if (required.length > n) throw new Error(`${required.length} required members won't fit in ${n} players.`);
  // Locked members come first in the list; only their free halves can change.
  const lockC = [], lockA = [];
  const base = required.map((r, i) => {
    if (r.class  && !classes.includes(r.class))   throw new Error(`${r.class} is required but excluded (or banned by No Master Classes).`);
    if (r.aspect && !aspects.includes(r.aspect))  throw new Error(`${r.aspect} is required but excluded.`);
    lockC[i] = !!r.class; lockA[i] = !!r.aspect;
    return { class: r.class || null, aspect: r.aspect || null, moon: null };
  });
  const dupCheck = (key, label, isUnique) => {
    const seen = new Set();
    base.forEach(p => { if (p[key]) { if (isUnique && seen.has(p[key])) throw new Error(`${p[key]} is required twice, but ${label} can't repeat with this Duplicates setting.`); seen.add(p[key]); } });
  };
  dupCheck('class', 'classes', uniqueClasses);
  dupCheck('aspect', 'aspects', uniqueAspects);
  while (base.length < n) { base.push({ class: null, aspect: null, moon: null }); lockC.push(false); lockA.push(false); }

  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  const shuffled = (arr) => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const moonList = moons === 'dual' ? ['Dual'] : moons === 'any' ? ['Dual', 'Prospit', 'Derse'] : ['Prospit', 'Derse'];
  // A fresh random session that honors the locks and duplicate rules.
  const build = () => {
    const usedC = new Set(base.filter(p => p.class).map(p => p.class));
    const usedA = new Set(base.filter(p => p.aspect).map(p => p.aspect));
    const cp = shuffled(classes.filter(c => !(uniqueClasses && usedC.has(c))));
    const ap = shuffled(aspects.filter(a => !(uniqueAspects && usedA.has(a))));
    return base.map((p, i) => ({
      class:  lockC[i] ? p.class  : (uniqueClasses ? cp.pop() : pick(classes)),
      aspect: lockA[i] ? p.aspect : (uniqueAspects ? ap.pop() : pick(aspects)),
      moon:   pick(moonList),
    }));
  };
  const out = build();
  const wantShadow = Math.max(0, Math.round(Number(shadowPairs) || 0));
  const wantSibling = Math.max(0, Math.round(Number(siblingPairs) || 0));
  const needsSearch = wantShadow || wantSibling || lunar !== 'none' || moonSums || target !== null || balanceBand !== 'any';
  if (!needsSearch) return out;
  return refineSession(out, { dupes, moons, wantShadow, wantSibling, lunar, moonSums, classes, aspects, target,
                              balanceBand, balanceDir, lockC, lockA, build }, rng);
}

/* ---- Constraint search ------------------------------------------------
   Starting from a valid random session, nudge classpects/moons by simulated
   annealing until every forced constraint holds. Locked members and the
   duplicate rules are kept as invariants throughout. Throws if no solution
   turns up in the time budget.

   Definitions (match the Scryer's own stats):
     shadow pair  — two members where one is in shadowsOf() the other
     sibling pair — two members where one is in siblingsOf() the other
     lunar 'equal'  — equal numbers of Prospit and Derse dreamers
     lunar 'approx' — the two moons differ by at most one dreamer
     moonSums       — Prospit's and Derse's class+aspect totals are each 0
   (Dual members sit on both moons.) */
function countRelatedPairs(players) {
  const key = (p) => `${p.class}|${p.aspect}`;
  const keys = players.map(key);
  const rel = new Map();
  const relSet = (p, fn, tag) => {
    const k = tag + key(p);
    if (!rel.has(k)) rel.set(k, new Set(fn(p.class, p.aspect).map(([c, a]) => `${c}|${a}`)));
    return rel.get(k);
  };
  let shadow = 0, sibling = 0;
  for (let i = 0; i < players.length; i++) {
    const sh = relSet(players[i], shadowsOf, 'h'), sb = relSet(players[i], siblingsOf, 'b');
    for (let j = i + 1; j < players.length; j++) {
      if (keys[i] === keys[j]) continue;
      if (sh.has(keys[j])) shadow++;
      if (sb.has(keys[j])) sibling++;
    }
  }
  return { shadow, sibling };
}

const RANDOM_BAND_ORDER = ['Balanced', 'Weakly', 'Moderately', 'Unusually', 'Extremely'];

function refineSession(start, { dupes, moons, wantShadow, wantSibling, lunar, moonSums, classes, aspects, target,
                                balanceBand, balanceDir, lockC, lockA, build }, rng) {
  const n = start.length;
  const uniqueClasses = dupes === 'none' || dupes === 'aspects';
  const uniqueAspects = dupes === 'none' || dupes === 'classes';
  const moonList = moons === 'dual' ? ['Dual'] : moons === 'any' ? ['Dual', 'Prospit', 'Derse'] : ['Prospit', 'Derse'];
  if (lunar !== 'none' && moons === 'dual') {
    throw new Error('Lunar balance needs dreamers on Prospit and Derse. Change Moons to something other than All Dual.');
  }
  if (lunar === 'equal' && n % 2 === 1 && moons !== 'any') {
    throw new Error(`${n} dreamers can't split evenly between two moons. Use "Approximately equal" or change the player count.`);
  }
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  const bandIdx = RANDOM_BAND_ORDER.indexOf(balanceBand);
  const BAND_MAX = [0, 1, 2, 3, Infinity];

  const cost = (pl) => {
    let c = 0;
    let sum = 0, sP = 0, sD = 0, nP = 0, nD = 0;
    for (const p of pl) {
      const v = classesNumeric[p.class] + aspectsNumeric[p.aspect];
      sum += v;
      if (p.moon !== 'Derse')   sP += v;
      if (p.moon !== 'Prospit') sD += v;
      if (p.moon === 'Prospit') nP++;
      if (p.moon === 'Derse')   nD++;
    }
    if (lunar !== 'none') {
      const diff = Math.abs(nP - nD);
      c += 2 * (lunar === 'equal' ? diff : Math.max(0, diff - 1));
    }
    if (moonSums) c += Math.abs(sP) + Math.abs(sD);
    // The lunar readout needs at least one pure member on each moon.
    if ((lunar !== 'none' || moonSums) && moons !== 'dual') c += 3 * ((nP === 0 ? 1 : 0) + (nD === 0 ? 1 : 0));
    if (target !== null) c += Math.abs(sum - target);
    if (bandIdx >= 0) {
      if (bandIdx === 0) {
        c += Math.abs(sum);
      } else {
        const b = computeBalance(pl);
        const lo = BAND_MAX[bandIdx - 1], hi = BAND_MAX[bandIdx];
        if (sum === 0) c += 1;
        else if (b.sigmaDist <= lo) c += (lo - b.sigmaDist) * b.sigma + 0.5;
        else if (b.sigmaDist > hi)  c += (b.sigmaDist - hi) * b.sigma;
        if (balanceDir === 'Passive' && sum <= 0) c += Math.abs(sum) + 1;
        if (balanceDir === 'Active'  && sum >= 0) c += Math.abs(sum) + 1;
      }
    }
    if (wantShadow || wantSibling) {
      const { shadow, sibling } = countRelatedPairs(pl);
      c += 2 * Math.max(0, wantShadow - shadow) + 2 * Math.max(0, wantSibling - sibling);
    }
    return c;
  };

  const pairCap = n * (n - 1) / 2;
  if (wantShadow > pairCap || wantSibling > pairCap) {
    throw new Error(`${n} players only make ${pairCap} possible pairs, so that many forced shadow or sibling pairs can't fit.`);
  }
  const deadline = Date.now() + 4000;   // search budget
  for (let restart = 0; restart < 200 && Date.now() < deadline; restart++) {
    let cur = restart === 0 ? start.map(p => ({ ...p })) : build();
    let curCost = cost(cur);
    const ITER = 3000;
    for (let it = 0; it < ITER && curCost > 0; it++) {
      const temp = 1.2 * (1 - it / ITER) + 0.05;
      const i = Math.floor(rng() * n);
      const next = cur.map(p => ({ ...p }));
      // Give player i a class and/or aspect. If the duplicate rule makes that
      // value unique and another player holds it, they trade (so a full
      // 12-of-12 session can still be reshuffled). Locked halves never move.
      const assign = (c, a) => {
        if (c !== undefined) {
          if (lockC[i]) return false;
          if (uniqueClasses) {
            const k = next.findIndex((p, idx) => idx !== i && p.class === c);
            if (k >= 0) { if (lockC[k]) return false; next[k].class = next[i].class; }
          }
          next[i].class = c;
        }
        if (a !== undefined) {
          if (lockA[i]) return false;
          if (uniqueAspects) {
            const k = next.findIndex((p, idx) => idx !== i && p.aspect === a);
            if (k >= 0) { if (lockA[k]) return false; next[k].aspect = next[i].aspect; }
          }
          next[i].aspect = a;
        }
        return true;
      };
      // Pair-targeted move: re-roll player i into a sibling or shadow of
      // another player, so forced pairs get built directly instead of by luck.
      let moved = false, ok = true;
      if ((wantShadow > 0 || wantSibling > 0) && n > 1 && rng() < 0.5) {
        let j = Math.floor(rng() * n);
        if (j === i) j = (j + 1) % n;
        const useShadow = wantShadow > 0 && (wantSibling === 0 || rng() < 0.5);
        const cands = (useShadow ? shadowsOf : siblingsOf)(cur[j].class, cur[j].aspect)
          .filter(([c, a]) => classes.includes(c) && aspects.includes(a));
        if (cands.length) {
          const [c, a] = pick(cands);
          ok = assign(c, a);
          if (ok && rng() < 0.3) next[i].moon = pick(moonList);
          moved = true;
        }
      }
      if (!moved) {
        const kind = Math.floor(rng() * 4);
        if (kind === 0 || kind === 2) ok = assign(pick(classes), undefined) && ok;
        if (kind === 1 || kind === 2) ok = ok && assign(undefined, pick(aspects));
        if (kind === 3) next[i].moon = pick(moonList);
      }
      if (!ok) continue;
      const nc = cost(next);
      if (nc <= curCost || rng() < Math.exp((curCost - nc) / temp)) { cur = next; curCost = nc; }
    }
    if (curCost === 0) return cur;
  }
  throw new Error("Couldn't build a session that meets all of those constraints. Try a different sum target or player count, fewer forced pairs, or relaxing the lunar balance, balance band, locked members or duplicate rule.");
}

/* Parse the free-text Required / Exclude boxes. */
function parseRandomRequired(text) {
  const out = [];
  for (const chunk of String(text || '').split(/[,;\n]+/)) {
    let tokens = tokenize(chunk);
    if (!tokens.length) continue;
    let count = 1;
    if (/^\d+$/.test(tokens[0])) { count = Math.max(1, parseInt(tokens[0], 10)); tokens = tokens.slice(1); }
    let cls = null, asp = null;
    for (const tok of tokens) {
      const t = classifyToken(tok);
      if (t.type === 'filler') continue;
      if (t.type === 'class' && !cls)  { cls = t.value; continue; }
      if (t.type === 'aspect' && !asp) { asp = t.value; continue; }
      throw new Error(`Couldn't read "${chunk.trim()}" in Required members (use e.g. "Heir of Hope", "Knight", or "Time").`);
    }
    if (!cls && !asp) continue;
    for (let k = 0; k < count; k++) out.push({ class: cls, aspect: asp });
  }
  return out;
}
function parseRandomExclude(text) {
  const classes = [], aspects = [];
  for (const tok of tokenize(String(text || '').replace(/[;\n]/g, ' '))) {
    const t = classifyToken(tok);
    if (t.type === 'filler') continue;
    if (t.type === 'class')  { classes.push(t.value); continue; }
    if (t.type === 'aspect') { aspects.push(t.value); continue; }
    throw new Error(`"${tok}" in Excluded isn't a class or aspect.`);
  }
  return { classes, aspects };
}

const RandomEntry = ({ onRoll }) => {
  const load = (k, d) => { try { const v = localStorage.getItem('scryer.random.' + k); return v == null ? d : v; } catch { return d; } };
  const [players, setPlayers] = useState(() => load('players', '12'));
  const [dupes,   setDupes]   = useState(() => load('dupes', 'none'));
  const [moons,   setMoons]   = useState(() => load('moons', 'sides'));
  const [lunar,   setLunar]   = useState(() => { const v = load('lunar', 'none'); return ['none', 'equal', 'approx'].includes(v) ? v : 'none'; });
  const [moonSums, setMoonSums] = useState(() => load('moonSums', '0') === '1');
  const [shadows, setShadows] = useState(() => load('shadows', '0'));
  const [siblings, setSiblings] = useState(() => load('siblings', '0'));
  const [noMasters, setNoMasters] = useState(() => load('noMasters', '0') === '1');
  const [sumTarget, setSumTarget] = useState(() => load('sumTarget', ''));
  const [band,    setBand]    = useState(() => load('band', 'any'));
  const [bandDir, setBandDir] = useState(() => load('bandDir', 'either'));
  const [required, setRequired] = useState(() => load('required', ''));
  const [exclude,  setExclude]  = useState(() => load('exclude', ''));
  const [error,   setError]   = useState('');
  const save = (k, v) => { try { localStorage.setItem('scryer.random.' + k, String(v)); } catch {} };
  // Bind a state setter + storage key + error reset.
  const bind = (setter, key) => (e) => {
    const v = e.target.type === 'checkbox' ? (e.target.checked ? '1' : '0') : e.target.value;
    setter(e.target.type === 'checkbox' ? e.target.checked : v);
    save(key, v); setError('');
  };
  // Each moon at 0 means the whole session is 0: overwrite any typed target.
  const forceZero = () => { setSumTarget('0'); save('sumTarget', '0'); };
  const roll = () => {
    try {
      // The target is typed in the polarity the Scryer is currently showing.
      const shown = (moonSums && moons !== 'any') ? 0 : (sumTarget.trim() === '' ? null : Number(sumTarget));
      if (shown !== null && !Number.isFinite(shown)) throw new Error('The sum target must be a number (or blank).');
      const mode = (typeof ScryerSettings !== 'undefined') ? ScryerSettings.get('polarityMode') : 'huss';
      const raw = shown === null ? null : (typeof polaritySign === 'function' ? polaritySign(shown, mode) : shown);
      const ex = parseRandomExclude(exclude);
      // Balance direction is shown in the Scryer's own words (Active / Passive).
      onRoll(randomSession({ players, dupes, moons, lunar, moonSums, shadowPairs: shadows, siblingPairs: siblings,
                             noMasters, sumTarget: raw, balanceBand: band, balanceDir: bandDir,
                             required: parseRandomRequired(required), banClasses: ex.classes, banAspects: ex.aspects }));
      setError('');
    } catch (e) {
      setError(e.message);
    }
  };
  const impliedZero = moonSums && moons !== 'any';
  const grid = { display: 'grid', gridTemplateColumns: 'minmax(9rem, 11rem) 1fr', gap: '8px 12px', alignItems: 'center' };
  const lbl = 'text-xs text-gray-400';
  const head = (t) => <div className="text-xs uppercase tracking-wider text-gray-500 mt-2" style={{ gridColumn: '1 / -1', borderBottom: '1px solid #3a3a3a', paddingBottom: 2 }}>{t}</div>;
  const field = (label, control, note) => (
    <>
      <span className={lbl}>{label}</span>
      <div className="flex gap-2 items-center flex-wrap">{control}{note && <span className="text-xs text-gray-500">{note}</span>}</div>
    </>
  );
  const num = (value, setter, key, w, extra = {}) => (
    <input type="number" value={value} className="font-mono" style={{ width: w }} onChange={bind(setter, key)} {...extra}/>
  );
  return (
    <div className="space-y-3">
      <div style={grid}>
        {head('Session')}
        {field('Players', num(players, setPlayers, 'players', '5rem', { min: 1 }))}
        {field('Duplicates',
          <select value={dupes} onChange={bind(setDupes, 'dupes')}>
            <option value="none">None (unique classes and aspects)</option>
            <option value="classes">Classes may repeat</option>
            <option value="aspects">Aspects may repeat</option>
            <option value="any">Anything goes</option>
          </select>)}
        {field('Master Classes',
          <label className="text-xs flex items-center gap-2">
            <input type="checkbox" checked={noMasters} onChange={bind(setNoMasters, 'noMasters')}/>
            No Master Classes (no Lord or Muse)
          </label>)}

        {head('Members')}
        {field('Required',
          <input type="text" value={required} placeholder="e.g. Heir of Hope, Knight, Time" className="font-mono flex-1"
                 style={{ minWidth: '12rem' }} onChange={bind(setRequired, 'required')}/>)}
        {field('Excluded',
          <input type="text" value={exclude} placeholder="classes and/or aspects, e.g. Lord, Doom" className="font-mono flex-1"
                 style={{ minWidth: '12rem' }} onChange={bind(setExclude, 'exclude')}/>)}

        {head('Moons')}
        {field('Moons',
          <select value={moons} onChange={(e) => { bind(setMoons, 'moons')(e); if (moonSums && e.target.value !== 'any') forceZero(); }}>
            <option value="sides">Prospit / Derse</option>
            <option value="any">Any (including Dual)</option>
            <option value="dual">All Dual</option>
          </select>)}
        {field('Balance',
          <select value={lunar} onChange={bind(setLunar, 'lunar')}>
            <option value="none">Don't force head count</option>
            <option value="equal">Equal (same number on each moon)</option>
            <option value="approx">Approximately equal (within one)</option>
          </select>)}
        {field('Moon totals',
          <label className="text-xs flex items-center gap-2">
            <input type="checkbox" checked={moonSums}
                   onChange={(e) => { bind(setMoonSums, 'moonSums')(e); if (e.target.checked && moons !== 'any') forceZero(); }}/>
            Each moon's total is 0
          </label>,
          impliedZero ? '(also makes the session total 0)' : null)}

        {head('Targets')}
        {field('Sum target',
          num(impliedZero ? 0 : sumTarget, setSumTarget, 'sumTarget', '5rem', { placeholder: 'any', disabled: impliedZero }),
          impliedZero ? '(set by the moon totals)' : "session total, in the polarity you've chosen; blank = don't force")}
        {field('Session balance',
          <>
            <select value={band} onChange={bind(setBand, 'band')}>
              <option value="any">Don't force</option>
              <option value="Balanced">Balanced</option>
              <option value="Weakly">Weakly</option>
              <option value="Moderately">Moderately</option>
              <option value="Unusually">Unusually</option>
              <option value="Extremely">Extremely</option>
            </select>
            <select value={bandDir} onChange={bind(setBandDir, 'bandDir')} disabled={band === 'any' || band === 'Balanced'}>
              <option value="either">Active or Passive</option>
              <option value="Active">Active</option>
              <option value="Passive">Passive</option>
            </select>
          </>)}
        {field('Shadow pairs', num(shadows, setShadows, 'shadows', '4rem', { min: 0 }), 'at least')}
        {field('Sibling pairs', num(siblings, setSiblings, 'siblings', '4rem', { min: 0 }), 'at least')}
      </div>
      <button onClick={roll} className="px-3 py-1 text-xs rounded bg-green-700 hover:bg-green-600">
        Roll a random session
      </button>
      {error && <div className="text-xs err">{error}</div>}
    </div>
  );
};
