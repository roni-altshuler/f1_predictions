// Closed longitude/latitude centreline, with local WGS84 scales in metres.
// The public distance axis is scaled to the documented length of the GP course.
export type Point = [number, number];

export function measure(line: Point[]) {
  const [lon, lat] = line[0],
    phi = (lat * Math.PI) / 180;
  const k = 1 - 0.00669437999014 * Math.sin(phi) ** 2;
  const n = (6378137 * Math.PI) / 180 / Math.sqrt(k);
  let total = 0;
  const points = line.map(([a, b], i) => {
    const x = (a - lon) * n * Math.cos(phi),
      y = ((lat - b) * n * 0.99330562000986) / k;
    if (i) {
      const [prevLon, prevLat] = line[i - 1];
      total += Math.hypot(
        (a - prevLon) * n * Math.cos(phi),
        ((b - prevLat) * n * 0.99330562000986) / k,
      );
    }
    return { x, y, d: total, lon: a, lat: b };
  });
  return { points, total };
}

export type Course = ReturnType<typeof measure>;
export function locate({ points, total }: Course, ratio: number) {
  const distance = ratio * total;
  const end = points.findIndex((p, i) => i > 0 && p.d >= distance);
  const b = points[end],
    a = points[end - 1];
  const t = (distance - a.d) / (b.d - a.d);
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    lon: a.lon + (b.lon - a.lon) * t,
    lat: a.lat + (b.lat - a.lat) * t,
  };
}

// Signed, variable-length coordinate deltas preserve all seven OSM decimals.
export function decode(data: string): Point[] {
  const bytes = atob(data);
  let i = 0,
    lon = 0,
    lat = 0;
  function read() {
    let value = 0,
      scale = 1;
    while (i < bytes.length && scale <= 2 ** 28) {
      const b = bytes.charCodeAt(i++);
      value += (b & 127) * scale;
      if (b < 128) return value % 2 ? -(value + 1) / 2 : value / 2;
      scale *= 128;
    }
    throw Error("Invalid route delta");
  }
  const line: Point[] = [];
  while (i < bytes.length)
    line.push([(lon += read()) / 1e7, (lat += read()) / 1e7]);
  return line;
}
