export interface BlueLineStation {
  station_id: string;
  name: string;
  estimated_segment_travel_min: number;
  latitude: number | null;
  longitude: number | null;
  coordinate_status: string;
  coordinate_source: string | null;
}

// Ported from Railway_Tracker/data/Blue_line.csv + blue_line_coordinates.csv
export const BLUE_LINE_STATIONS: BlueLineStation[] = [
  { station_id: "BL-MAR", name: "Marina",          estimated_segment_travel_min: 0,    latitude: 6.4461596, longitude: 3.3950293, coordinate_status: "unverified_railway_candidate", coordinate_source: "https://www.openstreetmap.org/node/10776098576" },
  { station_id: "BL-EER", name: "Ebute Ero",       estimated_segment_travel_min: 2.92, latitude: 6.4627403, longitude: 3.3824785, coordinate_status: "unverified_area_candidate",    coordinate_source: "https://www.openstreetmap.org/node/12814705879" },
  { station_id: "BL-ID",  name: "Iddo",            estimated_segment_travel_min: 2.92, latitude: 6.4701718, longitude: 3.3811132, coordinate_status: "unverified_area_candidate",    coordinate_source: "https://www.openstreetmap.org/node/501396306" },
  { station_id: "BL-NAT", name: "National Theatre", estimated_segment_travel_min: 2.92, latitude: 6.4747838, longitude: 3.3688469, coordinate_status: "unverified_railway_candidate", coordinate_source: "https://www.openstreetmap.org/node/10777382247" },
  { station_id: "BL-IGA", name: "Iganmu",          estimated_segment_travel_min: 2.92, latitude: 6.4775535, longitude: 3.3431174, coordinate_status: "unverified_railway_candidate", coordinate_source: "https://www.openstreetmap.org/node/10777382244" },
  { station_id: "BL-ALA", name: "Alaba",           estimated_segment_travel_min: 2.92, latitude: 6.4643875, longitude: 3.3244790, coordinate_status: "unverified_railway_candidate", coordinate_source: "https://www.openstreetmap.org/node/10777382246" },
  { station_id: "BL-MIL", name: "Mile 2",          estimated_segment_travel_min: 2.92, latitude: 6.4598759, longitude: 3.3117011, coordinate_status: "unverified_railway_candidate", coordinate_source: "https://www.openstreetmap.org/node/10777382245" },
  { station_id: "BL-FES", name: "Festac",          estimated_segment_travel_min: 2.92, latitude: 6.4682727, longitude: 3.2839374, coordinate_status: "unverified_area_candidate",    coordinate_source: "https://www.openstreetmap.org/node/6295450969" },
  { station_id: "BL-ALK", name: "Alakija",         estimated_segment_travel_min: 2.92, latitude: 6.4637,    longitude: 3.2769,    coordinate_status: "user_supplied_approximate",    coordinate_source: null },
  { station_id: "BL-TRD", name: "Trade Fair",      estimated_segment_travel_min: 2.92, latitude: 6.4692652, longitude: 3.2535747, coordinate_status: "unverified_area_candidate",    coordinate_source: "https://www.openstreetmap.org/node/14161661414" },
  { station_id: "BL-VOL", name: "Volkswagen",      estimated_segment_travel_min: 2.92, latitude: 6.4667729, longitude: 3.2170030, coordinate_status: "unverified_area_candidate",    coordinate_source: "https://www.openstreetmap.org/way/671813874" },
  { station_id: "BL-LAS", name: "LASU",            estimated_segment_travel_min: 2.92, latitude: 6.4737891, longitude: 3.1994722, coordinate_status: "unverified_area_candidate",    coordinate_source: "https://www.openstreetmap.org/way/591396726" },
  { station_id: "BL-OKO", name: "Okokomaiko",      estimated_segment_travel_min: 2.92, latitude: 6.4748063, longitude: 3.1905347, coordinate_status: "unverified_area_candidate",    coordinate_source: "https://www.openstreetmap.org/node/13943393312" },
];

export const BLUE_LINE_BY_ID = Object.fromEntries(
  BLUE_LINE_STATIONS.map((s) => [s.station_id, s])
);

export const BLUE_LINE_INDEX = Object.fromEntries(
  BLUE_LINE_STATIONS.map((s, i) => [s.station_id, i])
);

export function getRoutePlan(originId: string, destId: string) {
  const oi = BLUE_LINE_INDEX[originId];
  const di = BLUE_LINE_INDEX[destId];
  if (oi === undefined || di === undefined) throw new Error("Select valid Blue Line origin and destination stations.");
  if (di <= oi) throw new Error("Destination must be after the origin on the Blue Line.");
  const stations = BLUE_LINE_STATIONS.slice(oi, di + 1);
  const totalMin = stations.slice(1).reduce((s, st) => s + st.estimated_segment_travel_min, 0);
  return { origin: stations[0], destination: stations[stations.length - 1], stations, estimated_travel_min: Math.round(totalMin * 100) / 100 };
}

export function getDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371.0088;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.asin(Math.sqrt(Math.max(0, Math.min(1, a))));
}

export function getTripStatus(delayMinutes: number) {
  const abs = Math.abs(delayMinutes);
  if (abs <= 10) return { code: "in_plan", label: "Trip in plan", summary: "The trip is on schedule and within the acceptable delay window." };
  if (abs <= 30) return { code: "slight_delay", label: "Slight delay", summary: "The trip is slightly behind the planned schedule." };
  return { code: "major_delay", label: "Delay", summary: "The trip is significantly behind the planned schedule." };
}
