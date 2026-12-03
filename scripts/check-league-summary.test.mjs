import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkLeagueSummary, preserveLeagueResults, reconcileLeagueSummary } from './league-summary.mjs';

const game = (id, home, away, status = 'completed') => ({
  id, status, date: '2026-11-28T15:00Z', competitionGroup: 'league',
  home: { id: '360', score: home }, away: { id: '2', score: away }
});
const fixtures = [game('a', 2, 1), game('b', 0, 0), game('c', 0, 2)];
const current = { id: '360', position: 19, played: 3, wins: 1, draws: 1, losses: 1, points: 4, goalDifference: -1 };
const table = [current, ...Array.from({ length: 19 }, (_, i) => ({
  id: String(i + 1), position: i < 18 ? i + 1 : 20
}))];
const data = (standings, input = fixtures) => ({ fixtures: input, ...reconcileLeagueSummary(standings, input) });

test('valid table retains ranking; both directions of stale standings are suppressed', () => {
  assert.equal(data(table).summary.position, 19);
  assert.equal(checkLeagueSummary(data(table)), null);
  for (const played of [2, 4]) {
    const result = data([{ ...current, played }, ...table.slice(1)]);
    assert.deepEqual(result.standings, []);
    assert.equal(result.standingsStatus, 'unverified');
    assert.deepEqual(result.summary, { position: null, played: 3, points: 4, goalDifference: -1 });
    assert.equal(checkLeagueSummary(result), null);
  }
});

test('points, goal difference, record, bad ranks and partial standings are checked even at the same match count', () => {
  for (const bad of [{ points: 3 }, { goalDifference: 1 }, { wins: 2 }, { position: 20 }]) {
    assert.equal(data([{ ...current, ...bad }, ...table.slice(1)]).summary.position, null);
  }
  assert.equal(data([current]).summary.position, null);
  assert.match(checkLeagueSummary({ ...data(table), summary: { ...data(table).summary, points: 0 } }), /points/);
  assert.match(checkLeagueSummary({ ...data([]), standings: table }), /summary.position|inconsistent/);
});

test('missing scores are not treated as nil-nil, duplicates are not counted, cup games are ignored', () => {
  const input = [...fixtures, fixtures[0], { ...game('cup', 2, 0), competitionGroup: 'cup' }];
  assert.equal(data(table, input).summary.played, 3);
  const bad = data(table, [...fixtures, game('bad', null, null)]);
  assert.deepEqual(bad.summary, { position: null, played: null, points: null, goalDifference: null });
});

test('a partial scoreboard cannot replace or forget a previously scored result', () => {
  const merged = preserveLeagueResults([game('a', null, null, 'upcoming'), game('b', null, 1), game('d', 1, 0)], fixtures);
  assert.deepEqual(merged.map(x => [x.id, x.home.score]).sort(), [['a', 2], ['b', 0], ['c', 0], ['d', 1]]);
});

test('historical 12-game snapshot rejects the four-game standings', () => {
  const scores = [[0,2],[5,2],[2,2],[0,1],[1,1],[1,1],[1,1],[0,3],[0,2],[4,4],[0,4],[0,4]];
  const matches = scores.map(([forUnited, against], index) => game(String(index), forUnited, against));
  const stale = { summary: { position: 13, played: 4, points: 4, goalDifference: 0 }, standings: [], fixtures: matches };
  assert.match(checkLeagueSummary(stale), /played=4; expected 12/);
  assert.deepEqual(reconcileLeagueSummary([], matches).summary, { position: null, played: 12, points: 8, goalDifference: -13 });
});
