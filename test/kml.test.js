// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import { parseKml, ringArea } from '../src/site/kml.js';

const KML = `<?xml version="1.0"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document>
<Placemark><name>Farm</name><Polygon><outerBoundaryIs><LinearRing><coordinates>
121.0,13.0,0 121.001,13.0,0 121.001,13.001,0 121.0,13.001,0 121.0,13.0,0
</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>
<Placemark><name>Well</name><Point><coordinates>121.0005,13.0005,42</coordinates></Point></Placemark>
</Document></kml>`;

describe('kml', () => {
  it('reads a boundary polygon and survey points', () => {
    const { polygons, points } = parseKml(KML);
    expect(polygons).toHaveLength(1);
    expect(polygons[0]).toHaveLength(5);
    expect(points).toEqual([{ name: 'Well', lon: 121.0005, lat: 13.0005, alt: 42 }]);
  });
  it('finds nothing in a file without shapes', () => {
    expect(parseKml('<kml><Document><name>Empty</name></Document></kml>')).toEqual({ polygons: [], points: [] });
  });
  it('measures a square ring', () => {
    expect(Math.abs(ringArea([[0, 0], [100, 0], [100, 100], [0, 100]]))).toBeCloseTo(10000);
  });
});
