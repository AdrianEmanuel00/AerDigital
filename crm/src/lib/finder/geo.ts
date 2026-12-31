import counties from "./counties.json";

/** [vest, sud, est, nord] */
export type Box = [number, number, number, number];
export const ROMANIA: Box = [20.2, 43.6, 29.8, 48.3];
export const inBox = (a: Box, b: Box) => a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];

// Contururi simplificate din Natural Earth (domeniu public), cu o precizie de aproximativ 1 km.
const SHAPES = counties as unknown as Record<string, [number, number][][]>;

export function countyBox(county: string): Box {
  const points = (SHAPES[county] ?? []).flat();
  if (!points.length) throw new Error("Județ necunoscut");
  const [x, y] = [points.map((p) => p[0]), points.map((p) => p[1])];
  return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)];
}

export function inCounty(county: string, lng: number, lat: number) {
  let inside = false;
  for (const ring of SHAPES[county] ?? []) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [[xi, yi], [xj, yj]] = [ring[i]!, ring[j]!];
      if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
}
