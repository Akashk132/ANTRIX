import { CatmullRomCurve3, Vector3 } from 'three';
import { projectWaypoints } from '../content';
import { progressAt, smoothStops, type Stop } from './timing';

export type Coord = [number, number, number];

export interface FlightState {
  scroll: number;
  stops: Stop[];
  skill: number | null;
  signal: number;
}

export const projectCenters: Coord[] = [
  [7.8, -.6, -248], [9.5, 1, -272], [6.4, -1.3, -296], [8.3, .9, -320], [8.8, -.7, -344],
];

export const skillCenters: Coord[] = [
  [2.6, 2.9, -215], [12.4, 3.5, -216], [15, -.9, -217], [8, .5, -213],
  [11, -3.1, -217], [2.8, -2.7, -218], [15.7, -3.5, -220], [5.3, -.7, -220],
  [7, 4.6, -218], [7, -4.3, -218],
];

type Shot = [progress: number, position: Coord, aim: Coord, bank: number];

const shots: Shot[] = [
  [0, [1, 4.5, 30], [-5, -.4, -1], -.024],
  [.067, [4.6, 4.8, 23], [-3.7, -.9, -4], -.06],
  [.11, [10, 4.3, 12], [1, -1.9, -12], -.11],
  [.148, [11.1, 1.1, 1], [9, .2, -21], -.14],
  [.181, [13.8, -.6, -19], [7, 0, -43], -.07],
  [.226, [7.2, 1.6, -47], [3.2, 1.2, -80], .075],
  [.265, [1, 4.3, -76], [-3, 2.9, -105], .10],
  [.318, [-8.2, 2.7, -112], [-15, 2.1, -145], -.062],
  [.367, [-11, .2, -141], [-7.3, 1.1, -170], -.06],
  [.435, [3.4, 2.1, -159], [1.2, 1.1, -174], .022],
  [.476, [4.6, 2.3, -178], [2.8, 1.4, -203], .062],
  [.525, [1.2, 2.3, -194], [4.7, .4, -216], -.025],
  [.563, [-.8, 2.8, -211], [3.8, .1, -246], -.065],
  ...projectCenters.map(([x, y, z], index): Shot => [
    projectWaypoints[index], [-.85 + Math.sin(index * 1.9), 2.4 + index * .13, z + 17],
    [x - 4.5, y + .1, z - 4], index % 2 ? .055 : -.032,
  ]),
  [.833, [-3, 2.3, -356], [1.8, 1.8, -381], -.037],
  [.887, [-5, 2.4, -383], [.5, 1.8, -413], .038],
  [.926, [3.1, 1.9, -403], [0, -.35, -432], .095],
  [.966, [-1.25, .55, -423], [0, 0, -454], -.07],
  [1, [.35, -.32, -452], [0, 0, -480], .08],
];

const path = new CatmullRomCurve3(shots.map(([, position]) => new Vector3(...position)));
const aims = new CatmullRomCurve3(shots.map(([, , aim]) => new Vector3(...aim)));

const shotTiming = smoothStops(shots.map(([scroll], index) => ({ scroll, progress: index / (shots.length - 1) })));

export function sampleFlight(progress: number, position: Vector3, aim: Vector3) {
  const bounded = Math.min(1, Math.max(0, progress));
  const next = shots.findIndex(([at]) => at > bounded);
  const index = next === -1 ? shots.length - 2 : Math.max(0, next - 1);
  const from = shots[index];
  const to = shots[index + 1];
  const mix = (bounded - from[0]) / (to[0] - from[0]);
  const time = progressAt(bounded, shotTiming);
  path.getPoint(time, position);
  aims.getPoint(time, aim);
  return from[3] + (to[3] - from[3]) * mix * mix * (3 - 2 * mix);
}

export function randomGenerator(seed: number) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}
