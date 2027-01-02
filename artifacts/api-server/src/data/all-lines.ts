export interface Station {
  station_id: string;
  name: string;
  line: string;
  latitude: number;
  longitude: number;
  estimated_segment_travel_min: number;
}

// All stations across all lines with GPS coordinates
export const ALL_STATIONS: Station[] = [
  // LAMATA Blue Line — Marina to Okokomaiko
  { station_id: "BL-MAR", name: "Marina",           line: "LAMATA Blue Line", latitude: 6.4461596, longitude: 3.3950293, estimated_segment_travel_min: 0 },
  { station_id: "BL-EER", name: "Ebute Ero",        line: "LAMATA Blue Line", latitude: 6.4627403, longitude: 3.3824785, estimated_segment_travel_min: 2.92 },
  { station_id: "BL-ID",  name: "Iddo",             line: "LAMATA Blue Line", latitude: 6.4701718, longitude: 3.3811132, estimated_segment_travel_min: 2.92 },
  { station_id: "BL-NAT", name: "National Theatre", line: "LAMATA Blue Line", latitude: 6.4747838, longitude: 3.3688469, estimated_segment_travel_min: 2.92 },
  { station_id: "BL-IGA", name: "Iganmu",           line: "LAMATA Blue Line", latitude: 6.4775535, longitude: 3.3431174, estimated_segment_travel_min: 2.92 },
  { station_id: "BL-ALA", name: "Alaba",            line: "LAMATA Blue Line", latitude: 6.4643875, longitude: 3.3244790, estimated_segment_travel_min: 2.92 },
  { station_id: "BL-MIL", name: "Mile 2",           line: "LAMATA Blue Line", latitude: 6.4598759, longitude: 3.3117011, estimated_segment_travel_min: 2.92 },
  { station_id: "BL-FES", name: "Festac",           line: "LAMATA Blue Line", latitude: 6.4682727, longitude: 3.2839374, estimated_segment_travel_min: 2.92 },
  { station_id: "BL-ALK", name: "Alakija",          line: "LAMATA Blue Line", latitude: 6.4637,    longitude: 3.2769,    estimated_segment_travel_min: 2.92 },
  { station_id: "BL-TRD", name: "Trade Fair",       line: "LAMATA Blue Line", latitude: 6.4692652, longitude: 3.2535747, estimated_segment_travel_min: 2.92 },
  { station_id: "BL-VOL", name: "Volkswagen",       line: "LAMATA Blue Line", latitude: 6.4667729, longitude: 3.2170030, estimated_segment_travel_min: 2.92 },
  { station_id: "BL-LAS", name: "LASU",             line: "LAMATA Blue Line", latitude: 6.4737891, longitude: 3.1994722, estimated_segment_travel_min: 2.92 },
  { station_id: "BL-OKO", name: "Okokomaiko",       line: "LAMATA Blue Line", latitude: 6.4748063, longitude: 3.1905347, estimated_segment_travel_min: 2.92 },

  // LAMATA Red Line — Agbado to Marina
  { station_id: "RL-ABD", name: "Agbado",           line: "LAMATA Red Line", latitude: 6.6667,    longitude: 3.2167,    estimated_segment_travel_min: 0 },
  { station_id: "RL-IJU", name: "Iju",              line: "LAMATA Red Line", latitude: 6.6333,    longitude: 3.2833,    estimated_segment_travel_min: 7.5 },
  { station_id: "RL-AGG", name: "Agege",            line: "LAMATA Red Line", latitude: 6.6167,    longitude: 3.3167,    estimated_segment_travel_min: 7.5 },
  { station_id: "RL-IKJ", name: "Ikeja",            line: "LAMATA Red Line", latitude: 6.6000,    longitude: 3.3500,    estimated_segment_travel_min: 7.5 },
  { station_id: "RL-MSH", name: "Mushin",           line: "LAMATA Red Line", latitude: 6.5333,    longitude: 3.3583,    estimated_segment_travel_min: 7.5 },
  { station_id: "RL-YBA", name: "Yaba",             line: "LAMATA Red Line", latitude: 6.5000,    longitude: 3.3833,    estimated_segment_travel_min: 7.5 },
  { station_id: "RL-EBM", name: "Ebute Metta",      line: "LAMATA Red Line", latitude: 6.4833,    longitude: 3.3667,    estimated_segment_travel_min: 7.5 },
  { station_id: "RL-MAR", name: "Marina",           line: "LAMATA Red Line", latitude: 6.4474,    longitude: 3.3903,    estimated_segment_travel_min: 7.5 },

  // NRC Western Line — Lagos to Kano
  { station_id: "WL-IDO", name: "Iddo (Lagos)",     line: "NRC Western Line", latitude: 6.4698,   longitude: 3.3852,    estimated_segment_travel_min: 0 },
  { station_id: "WL-EBM", name: "Ebute Metta",      line: "NRC Western Line", latitude: 6.4833,   longitude: 3.3667,    estimated_segment_travel_min: 10 },
  { station_id: "WL-AGG", name: "Agege",            line: "NRC Western Line", latitude: 6.6167,   longitude: 3.3167,    estimated_segment_travel_min: 20 },
  { station_id: "WL-ABD", name: "Agbado",           line: "NRC Western Line", latitude: 6.6667,   longitude: 3.2167,    estimated_segment_travel_min: 15 },
  { station_id: "WL-ABK", name: "Abeokuta",         line: "NRC Western Line", latitude: 7.1557,   longitude: 3.3451,    estimated_segment_travel_min: 60 },
  { station_id: "WL-IBD", name: "Ibadan",           line: "NRC Western Line", latitude: 7.3775,   longitude: 3.9470,    estimated_segment_travel_min: 90 },
  { station_id: "WL-ILR", name: "Ilorin",           line: "NRC Western Line", latitude: 8.4966,   longitude: 4.5426,    estimated_segment_travel_min: 120 },
  { station_id: "WL-JEB", name: "Jebba",            line: "NRC Western Line", latitude: 9.1333,   longitude: 4.8167,    estimated_segment_travel_min: 90 },
  { station_id: "WL-MNA", name: "Minna",            line: "NRC Western Line", latitude: 9.6139,   longitude: 6.5569,    estimated_segment_travel_min: 120 },
  { station_id: "WL-KDN", name: "Kaduna",           line: "NRC Western Line", latitude: 10.5264,  longitude: 7.4382,    estimated_segment_travel_min: 150 },
  { station_id: "WL-ZAR", name: "Zaria",            line: "NRC Western Line", latitude: 11.0667,  longitude: 7.7000,    estimated_segment_travel_min: 60 },
  { station_id: "WL-KNO", name: "Kano",             line: "NRC Western Line", latitude: 12.0022,  longitude: 8.5920,    estimated_segment_travel_min: 90 },

  // NRC Abuja–Kaduna SGR
  { station_id: "AK-IDU", name: "Idu (Abuja)",      line: "Abuja–Kaduna SGR", latitude: 9.0333,   longitude: 7.4167,    estimated_segment_travel_min: 0 },
  { station_id: "AK-RGC", name: "Rigachikun",       line: "Abuja–Kaduna SGR", latitude: 10.6167,  longitude: 7.3167,    estimated_segment_travel_min: 60 },
  { station_id: "AK-KDN", name: "Kaduna",           line: "Abuja–Kaduna SGR", latitude: 10.5264,  longitude: 7.4382,    estimated_segment_travel_min: 60 },

  // NRC Eastern Line — Port Harcourt to Enugu
  { station_id: "EL-PHC", name: "Port Harcourt",    line: "NRC Eastern Line", latitude: 4.8156,   longitude: 7.0498,    estimated_segment_travel_min: 0 },
  { station_id: "EL-ABA", name: "Aba",              line: "NRC Eastern Line", latitude: 5.1066,   longitude: 7.3667,    estimated_segment_travel_min: 90 },
  { station_id: "EL-ENU", name: "Enugu",            line: "NRC Eastern Line", latitude: 6.4584,   longitude: 7.5464,    estimated_segment_travel_min: 180 },

  // NRC Warri–Lagos
  { station_id: "WR-WAR", name: "Warri",            line: "Warri–Lagos Line", latitude: 5.5167,   longitude: 5.7500,    estimated_segment_travel_min: 0 },
  { station_id: "WR-SAP", name: "Sapele",           line: "Warri–Lagos Line", latitude: 5.8833,   longitude: 5.6833,    estimated_segment_travel_min: 60 },
  { station_id: "WR-BNC", name: "Benin City",       line: "Warri–Lagos Line", latitude: 6.3350,   longitude: 5.6037,    estimated_segment_travel_min: 90 },
  { station_id: "WR-IDO", name: "Iddo (Lagos)",     line: "Warri–Lagos Line", latitude: 6.4698,   longitude: 3.3852,    estimated_segment_travel_min: 300 },
];

export const STATIONS_BY_ID = Object.fromEntries(ALL_STATIONS.map((s) => [s.station_id, s]));
export const STATIONS_INDEX = Object.fromEntries(ALL_STATIONS.map((s, i) => [s.station_id, i]));

// Group stations by line in order
export const LINES: Record<string, Station[]> = {};
for (const s of ALL_STATIONS) {
  if (!LINES[s.line]) LINES[s.line] = [];
  LINES[s.line].push(s);
}

export function getRoutePlan(originId: string, destId: string) {
  const origin = STATIONS_BY_ID[originId];
  const dest = STATIONS_BY_ID[destId];
  if (!origin || !dest) throw new Error("Invalid station IDs.");

  // Find a line that contains both stations in order
  for (const [lineName, stations] of Object.entries(LINES)) {
    const oi = stations.findIndex((s) => s.station_id === originId);
    const di = stations.findIndex((s) => s.station_id === destId);
    if (oi === -1 || di === -1) continue;
    if (di <= oi) continue; // must travel forward
    const slice = stations.slice(oi, di + 1);
    const totalMin = slice.slice(1).reduce((sum, s) => sum + s.estimated_segment_travel_min, 0);
    return {
      line: lineName,
      origin: slice[0],
      destination: slice[slice.length - 1],
      stations: slice,
      estimated_travel_min: Math.round(totalMin * 100) / 100,
    };
  }

  // Try reverse direction
  for (const [lineName, stations] of Object.entries(LINES)) {
    const oi = stations.findIndex((s) => s.station_id === originId);
    const di = stations.findIndex((s) => s.station_id === destId);
    if (oi === -1 || di === -1) continue;
    if (oi <= di) continue;
    const slice = stations.slice(di, oi + 1).reverse();
    const totalMin = slice.slice(1).reduce((sum, s) => sum + s.estimated_segment_travel_min, 0);
    return {
      line: lineName,
      origin: slice[0],
      destination: slice[slice.length - 1],
      stations: slice,
      estimated_travel_min: Math.round(totalMin * 100) / 100,
    };
  }

  throw new Error(`No route found between ${origin.name} and ${dest.name} on the same line.`);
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
  if (abs <= 10) return { code: "in_plan", label: "Trip in plan", summary: "The trip is on schedule." };
  if (abs <= 30) return { code: "slight_delay", label: "Slight delay", summary: "The trip is slightly behind schedule." };
  return { code: "major_delay", label: "Delay", summary: "The trip is significantly behind schedule." };
}
