// Journey API client — talks to the Express backend (Railway_Tracker logic)

const API_ROOT = (import.meta as unknown as { env: Record<string, string> }).env.VITE_API_URL ?? "";
const BASE = `${API_ROOT}/api`;

export interface GpsPing {
  lat: number;
  lng: number;
  time: number;
}

export interface JourneyResponse {
  journey_id: string;
  origin_station_id: string;
  origin_station: string;
  destination_station_id: string;
  destination_station: string;
  route_station_ids: string[];
  proposed_trip_duration_min: number;
  active: boolean;
  created_at: string;
  trip_started_at: string | null;
  last_updated_at: string | null;
  current_location: { latitude: number; longitude: number; gps_accuracy_m: number | null; timestamp: string } | null;
  measured_speed_kmh: number | null;
  distance_to_destination_km: number | null;
  estimated_time_to_destination_min: number | null;
  status: string;
  status_code: string;
  report?: string;
  delay_minutes?: number | null;
  scheduled_remaining_time_min?: number | null;
  distance_travelled_km?: number | null;
  time_interval_seconds?: number | null;
  arrived?: boolean;
  previous_location?: JourneyResponse["current_location"];
}

export interface MatchingJourney {
  journey_id: string;
  origin_station: string;
  destination_station: string;
  boarding_station: string;
  current_location: { latitude: number; longitude: number; timestamp: string };
  last_updated_at: string;
  age_seconds: number;
  location_is_stale: boolean;
  measured_speed_kmh: number | null;
  distance_to_boarding_km: number | null;
  estimated_time_to_boarding_min: number | null;
  is_near_route: boolean | null;
  distance_from_route_km: number | null;
  coordinate_status: string;
  distance_is_approximate: boolean;
}

async function req<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, options);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Request failed");
  return data as T;
}

export const journeyApi = {
  startJourney: (originId: string, destId: string, autoStop = false) =>
    req<JourneyResponse>(`${BASE}/journeys`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ origin_station_id: originId, destination_station_id: destId, auto_stop_at_destination: autoStop }),
    }),

  updateLocation: (journeyId: string, lat: number, lng: number, accuracy?: number) =>
    req<JourneyResponse>(`${BASE}/journeys/${encodeURIComponent(journeyId)}/location`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lat, lng, accuracy }),
    }),

  endJourney: (journeyId: string) =>
    req<JourneyResponse>(`${BASE}/journeys/${encodeURIComponent(journeyId)}/end`, { method: "POST" }),

  getJourney: (journeyId: string) =>
    req<JourneyResponse>(`${BASE}/journeys/${encodeURIComponent(journeyId)}`),

  getMatchingJourneys: (originId?: string, destId?: string, excludeId?: string) => {
    const params = new URLSearchParams();
    if (originId) params.set("origin_station_id", originId);
    if (destId) params.set("destination_station_id", destId);
    if (excludeId) params.set("exclude_journey_id", excludeId);
    return req<{ status: string; boarding_station: string | null; matches: MatchingJourney[] }>(`${BASE}/matching-journeys?${params}`);
  },
};

// Haversine distance in km
export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Persist active journey ID across page reloads
const JOURNEY_KEY = "nrc_active_journey_id";
export const persistJourneyId = (id: string | null) => {
  if (id) localStorage.setItem(JOURNEY_KEY, id);
  else localStorage.removeItem(JOURNEY_KEY);
};
export const getPersistedJourneyId = () => localStorage.getItem(JOURNEY_KEY);
