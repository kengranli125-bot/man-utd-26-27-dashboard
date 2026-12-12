const TEAM_ID = '360';
const fields = ['played', 'wins', 'draws', 'losses', 'points', 'goalDifference'];
const isLeague = fixture => fixture.competitionGroup === 'league';
const scoreValid = score => Number.isInteger(score) && score >= 0;
const hasResult = fixture => fixture?.status === 'completed' &&
  scoreValid(fixture.home?.score) && scoreValid(fixture.away?.score);

export function preserveLeagueResults(next, previous = []) {
  const byId = new Map(next.map(fixture => [fixture.id, fixture]));
  for (const fixture of previous) {
    if (isLeague(fixture) && hasResult(fixture) && !hasResult(byId.get(fixture.id))) {
      byId.set(fixture.id, fixture);
    }
  }
  return [...byId.values()].sort((a, b) => new Date(a.date) - new Date(b.date));
}

function leagueRecord(fixtures = []) {
  const result = Object.fromEntries(fields.map(field => [field, 0]));
  const seen = new Set();
  for (const fixture of fixtures) {
    if (!isLeague(fixture) || fixture.status !== 'completed') continue;
    const home = fixture.home?.id === TEAM_ID;
    if (!home && fixture.away?.id !== TEAM_ID) continue;
    if (!fixture.id || !hasResult(fixture)) return null;
    if (seen.has(fixture.id)) continue;
    seen.add(fixture.id);
    const difference = (fixture.home.score - fixture.away.score) * (home ? 1 : -1);
    result.played++;
    result.goalDifference += difference;
    if (difference > 0) { result.wins++; result.points += 3; }
    else if (difference === 0) { result.draws++; result.points++; }
    else result.losses++;
  }
  return result;
}

export function reconcileLeagueSummary(rows = [], fixtures = []) {
  const record = leagueRecord(fixtures);
  const united = rows.find(row => row.id === TEAM_ID);
  const complete = rows.length === 20 && new Set(rows.map(row => row.id).filter(Boolean)).size === 20 &&
    new Set(rows.map(row => row.position)).size === 20 &&
    rows.every(row => Number.isInteger(row.position) && row.position >= 1 && row.position <= 20);
  const verified = Boolean(complete && record && united && fields.every(field => united[field] === record[field]));
  return {
    standings: verified ? rows : [],
    standingsStatus: verified ? 'verified' : (record?.played === 0 ? 'not_started' : 'unverified'),
    summary: {
      position: verified ? united.position : null,
      played: record?.played ?? null,
      points: record?.points ?? null,
      goalDifference: record?.goalDifference ?? null
    }
  };
}

export function checkLeagueSummary(data) {
  const actualRows = data.standings || [];
  const expected = reconcileLeagueSummary(actualRows, data.fixtures);
  for (const key of ['played', 'points', 'goalDifference', 'position']) {
    if (data.summary?.[key] !== expected.summary[key]) {
      return `summary.${key}=${data.summary?.[key]}; expected ${expected.summary[key]} from validated data`;
    }
  }
  if (data.standingsStatus !== expected.standingsStatus || actualRows.length !== expected.standings.length) {
    return `table is ${expected.standingsStatus}; the snapshot exposes inconsistent standings or a wrong status`;
  }
  return null;
}
