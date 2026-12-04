// Pre-match data check. Attaches a plain publish/hold decision to upcoming fixtures. Finished games and fixtures without odds are left alone.
const valid = (od) => Array.isArray(od) && od.length > 1 && od.every((x) => typeof x === 'number' && x > 1);
const finished = (m) => Array.isArray(m.sc) && m.sc[0] != null && m.sc[1] != null;

export function evaluateFixtureQuality(m, { conflicts = [] } = {}) {
  if (finished(m) || !m.o) return { decision: 'not-applicable', reasons: [] };
  const reasons = [];
  if (!valid(m.o)) reasons.push('1X2 odds incomplete');
  else {
    const book = m.o.reduce((s, x) => s + 1 / x, 0);
    if (book < 1.0) reasons.push('1X2 prices sum below 100% (impossible book)');
    else if (book > 1.25) reasons.push('1X2 margin above 25%');
  }
  for (const k of ['ou', 'o15', 'o35', 'bt']) if (m[k] && !valid(m[k])) reasons.push(`${k} odds incomplete`);
  if (conflicts.some((c) => String(c.id) === String(m.id))) reasons.push('feeds disagree on this fixture');
  return { decision: reasons.length ? 'hold' : 'publish', reasons };
}

// A held fixture keeps its page, but its confidence is marked reduced so it is never shown as a firm pick.
export function applyConfidenceGate(m, q) {
  if (!q || q.decision === 'not-applicable') return null;
  return { level: q.decision === 'publish' ? 'normal' : 'reduced', reasons: q.reasons };
}
