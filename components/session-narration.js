/* =========================================================================
   SESSION NARRATION
   ========================================================================= */

function narrateSession(session) {
  if (!Array.isArray(session) || session.length === 0) return null;

  const cp = (c, a) => `${c} of ${a}`;
  const toDescriptor = s => (s || '').replace(/[.!?]+$/g, '').toLowerCase();
  const titleCase = s => s ? s.split(' ').map(w => w.length > 0 ? w[0].toUpperCase() + w.slice(1) : w).join(' ') : s;
  const pluralizeClass = (cls) => cls === 'Witch' ? 'Witches' : cls === 'Thief' ? 'Thieves' : cls + 's';

  const ESS_OVERRIDES = {
    'Not too important, not too unimportant.': 'neither too important nor too unimportant',
    'of Importance unknown.':                  'of unknown importance',
  };
  const CON_OVERRIDES = {
    'Not in array, nor disarray.': 'neither in array nor disarray',
    'All internal.':               'alone \u2014 no conflict to see here',
    'Divided!':                    'divided from each other',
    'Harmonious!':                 'in harmony with one another',
  };

  const bal  = computeBalance(session);
  const cen  = computeCentroid(session);
  const rep  = computeRepresentativeRung(session);
  const ess  = computeEssentiality(session);
  const con  = computeConflict(session);
  const ord  = computeOrder(session);
  const odd  = computeOddest(session);
  const knit = computeClosestKnit(session);
  const lead = computeLeaders(session);
  const luna = computeLunarBalance(session);

  const orbs = {};
  if (bal) {
    orbs.balance = { orb: titleCase(toDescriptor(bal.label)), text: `This session's activity seems ${toDescriptor(bal.label)}.` };
  }
  if (cen) {
    orbs.avatar = {
      orb: cen.label,
      text: cen.isNexus
        ? "This session's arc resembles that of the Nexus \u2014 many paths lie ahead."
        : `This session's arc resembles that of a ${cp(cen.repClass, cen.repAspect)}, in microcosm.`,
    };
  }
  if (rep) {
    const article = rep.rungName.startsWith('The ') ? '' : 'the ';
    orbs.repRung = {
      orb: `#${rep.finalRung} \u00B7 ${rep.rungName}`,
      text: `This session could be represented by ${article}${rep.rungName}. (#${rep.finalRung})`,
    };
  }
  if (ess) {
    const key = ESS_OVERRIDES[ess.label] || toDescriptor(ess.label);
    orbs.essence = { orb: titleCase(key), text: `Every member of this session is ${key} to the overall effort.` };
  }
  if (con) {
    const key = CON_OVERRIDES[con.label] || toDescriptor(con.label);
    orbs.discord = { orb: titleCase(key), text: `Your members are ${key}.` };
  }
  if (ord) {
    orbs.gameQuality = { orb: ord.cellLabel, text: `This game seems like it'll be ${ord.cellLabel}.` };
  }

  const cards = {};
  if (odd) {
    cards.oddest = { text: `This session's single most-opposed member is the ${cp(odd.player.class, odd.player.aspect)}.` };
  }
  if (knit) {
    if (knit.kind === 'clique') {
      const groups = [];
      const idx = new Map();
      for (const p of knit.players) {
        const key = `${p.class}|${p.aspect}`;
        if (idx.has(key)) groups[idx.get(key)].count += 1;
        else { idx.set(key, groups.length); groups.push({ p, count: 1 }); }
      }
      const hasMulti = groups.some(g => g.count > 1);
      const entries = groups.map((g, i) => {
        const base = g.count === 1 ? cp(g.p.class, g.p.aspect) : `${g.count} ${pluralizeClass(g.p.class)} of ${g.p.aspect}`;
        return (i > 0 && hasMulti && g.count === 1 ? 'the ' : '') + base;
      });
      let listed;
      if (entries.length === 1) listed = entries[0];
      else if (entries.length === 2) listed = `${entries[0]} and ${entries[1]}`;
      else listed = `${entries.slice(0, -1).join(', ')}, and ${entries[entries.length - 1]}`;
      cards.closestKnit = { text: `The ${listed} have a very strong synergy.` };
    } else {
      cards.closestKnit = { text: `The ${cp(knit.player.class, knit.player.aspect)} seems to be on best terms with every other member of this session.` };
    }
  }
  if (lead && lead.top) {
    const topImplicit = lead.ranked.find(r => r.side === 'Implicit');
    const topExplicit = lead.ranked.find(r => r.side === 'Explicit');
    const n = (r) => cp(r.player.class, r.player.aspect);
    let text;
    if (session.length === 1) {
      text = `Your sole member, the ${n(lead.top)}, leads by default.`;
    } else if (!topImplicit && !topExplicit) {
      text = `No clear leader \u2014 every member's pull is balanced.\nBy tiebreak, the ${n(lead.top)} edges ahead.`;
    } else if (topImplicit && !topExplicit) {
      text = `Your most likely group leader is the ${n(topImplicit)}, leading from behind the scenes.`;
    } else if (!topImplicit && topExplicit) {
      text = `Your most likely group leader seems to be the ${n(topExplicit)}, leading from the front.`;
    } else {
      const explicitTops = lead.top.side === 'Explicit';
      text = `Your group's likely leader is the ${n(topExplicit)} \u2014 though the ${n(topImplicit)} ` +
             (explicitTops ? 'is certainly helping run things.' : 'may quietly hold more sway.');
    }
    cards.leader = { text };
  }

  let lunar = null;
  if (luna) {
    lunar = {};
    for (const side of ['prospit', 'derse']) {
      const data = side === 'prospit' ? luna.prospit : luna.derse;
      const other = side === 'prospit' ? luna.derse : luna.prospit;
      const c = data.centroid, b = data.balance;
      const r = computeRepresentativeRung(data.members);
      const dual = luna.counts.dual;
      const pure = side === 'prospit' ? luna.counts.prospitPure : luna.counts.dersePure;
      const total = pure + dual;
      const kingdom = side === 'prospit' ? 'kingdom of light' : 'kingdom of darkness';
      const sideName = side === 'prospit' ? 'Prospit' : 'Derse';
      const centerName = side === 'prospit' ? 'center of brilliance' : 'core of darkness';
      const offType = b && b.direction && b.band && b.band.max >= 2 &&
        ((side === 'prospit' && b.direction === 'Active') || (side === 'derse' && b.direction === 'Passive'));
      const bothNexus = c.isNexus && other.centroid && other.centroid.isNexus;
      const article = r && r.rungName.startsWith('The ') ? '' : 'the ';
      lunar[side] = {
        header: `For the ${kingdom}, there ${total === 1 ? 'is' : 'are'} ${total} dreamer${total === 1 ? '' : 's'}` +
                `${dual > 0 ? `, ${dual} happening to be on both moons` : ''}.`,
        activity: `Its activity seems ${b.label}${offType ? '... hm' : ''}.`,
        center: bothNexus ? 'As expected, they meet on the Battlefield.'
              : c.isNexus ? `The ${centerName} is the Nexus.`
              : `The ${centerName} is the ${cp(c.repClass, c.repAspect)}.`,
        rep: r ? `The disposition of the ${sideName} dreamers could be represented by ${article}${r.rungName}. (#${r.finalRung})` : null,
      };
    }
  }
  return { orbs, cards, lunar };
}

if (typeof window !== 'undefined') window.narrateSession = narrateSession;
