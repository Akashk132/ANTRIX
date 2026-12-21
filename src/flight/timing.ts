type Waypoint = { scroll: number; progress: number };
export type Stop = Waypoint & { tangent: number };

export function smoothStops(waypoints: Waypoint[]): Stop[] {
  return waypoints.map((point, index) => {
    const before = waypoints[index - 1];
    const after = waypoints[index + 1];
    const left = before ? (point.progress - before.progress) / (point.scroll - before.scroll) : 0;
    const right = after ? (after.progress - point.progress) / (after.scroll - point.scroll) : 0;
    // A shared monotone tangent keeps speed continuous without overshooting chapter positions.
    const tangent = before && after ? (left && right ? 2 * left * right / (left + right) : 0) : left || right;
    return { ...point, tangent };
  });
}

export function progressAt(scroll: number, stops: Stop[]) {
  const index = stops.findIndex((stop) => stop.scroll > scroll);
  if (index === 0 || stops.length === 0) return 0;
  if (index === -1) return stops[stops.length - 1].progress;
  const before = stops[index - 1];
  const after = stops[index];
  const span = after.scroll - before.scroll;
  const fraction = (scroll - before.scroll) / span;
  const inverse = 1 - fraction;
  return before.progress + (after.progress - before.progress) * fraction * fraction * (3 - 2 * fraction) +
    span * fraction * inverse * (before.tangent * inverse - after.tangent * fraction);
}
