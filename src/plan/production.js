// Broiler production over a year: flocks per house, birds sold, live weight and feed.
// z holds the sizing assumptions (settings.sizing); heads is chicks placed per house; houses is the count.
export function production(z, heads, houses) {
  const cycle = z.growDays + z.cleanDays;
  const perYear = 365 / cycle;
  const sold = heads * (1 - z.mortalityPct / 100);
  const liveKgCycle = sold * z.liveKg;
  const feedCycle = liveKgCycle * z.fcr;
  return {
    cycle, perYear, sold, liveKgCycle, feedCycle,
    bagsCycle: Math.ceil(feedCycle / z.feedBagKg),
    yearBirds: sold * perYear * houses,
    yearLive: liveKgCycle * perYear * houses,
    yearFeed: feedCycle * perYear * houses,
    gap: houses && z.stagger ? cycle / houses : 0,   // days between placements when staggered
  };
}
