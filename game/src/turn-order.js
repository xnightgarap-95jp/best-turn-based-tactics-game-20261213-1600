// Initiative turn order: every unit acts once per round, fastest first, heroes and enemies
// interleaved. Slow pushes a unit later, Haste pulls it sooner — the queue on screen is
// exactly this list, so planning around "who acts next" is a real decision.
export function initiativeOf(unit) {
  return unit.spd + (unit.status.haste ? 3 : 0) - (unit.status.slow ? 3 : 0);
}
export function buildQueue(units) {
  return units.filter(u => u.hp > 0)
    .slice()
    .sort((a, b) => initiativeOf(b) - initiativeOf(a) || (a.side === b.side ? a.id - b.id : a.side === 'player' ? -1 : 1))
    .map(u => u.id);
}
export function nextAlive(state) {
  while (state.queue.length) {
    const id = state.queue[0];
    const unit = state.units.find(u => u.id === id);
    if (unit && unit.hp > 0) return unit;
    state.queue.shift();
  }
  return null;
}
export function queuePreview(state, count = 9) {
  const seen = [];
  for (const id of state.queue) {
    const u = state.units.find(x => x.id === id);
    if (u && u.hp > 0) seen.push(u);
    if (seen.length >= count) break;
  }
  return seen;
}
