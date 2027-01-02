import { Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { db } from "@workspace/db";
import { journeysTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  ALL_STATIONS,
  STATIONS_BY_ID,
  LINES,
  getRoutePlan,
  getDistanceKm,
  getTripStatus,
} from "../data/all-lines";

const router = Router();

const LOCATION_STALE_AFTER_SECONDS = 5 * 60;
const MATCH_WINDOW_SECONDS = 40 * 60;
const ARRIVAL_RADIUS_METERS = 150;
const MAX_DISTANCE_FROM_ROUTE_KM = 20.0;
const MIN_TRAIN_SPEED_KMH = 5.0;
const MAX_TRAIN_SPEED_KMH = 160.0;

// GET /stations
router.get("/stations", (_req, res) => {
  res.json({ stations: ALL_STATIONS });
});

// POST /journeys
router.post("/journeys", async (req, res) => {
  const { origin_station_id, destination_station_id, auto_stop_at_destination = false } = req.body ?? {};

  if (typeof auto_stop_at_destination !== "boolean") {
    res.status(422).json({ error: "auto_stop_at_destination must be true or false." });
    return;
  }

  let route: ReturnType<typeof getRoutePlan>;
  try {
    route = getRoutePlan(origin_station_id, destination_station_id);
  } catch (e: unknown) {
    res.status(422).json({ error: (e as Error).message });
    return;
  }

  const journeyId = uuidv4();
  const now = new Date();

  await db.insert(journeysTable).values({
    journeyId,
    originStationId: route.origin.station_id,
    originStation: route.origin.name,
    destinationStationId: route.destination.station_id,
    destinationStation: route.destination.name,
    routeStationIds: route.stations.map((s) => s.station_id),
    proposedTripDurationMin: route.estimated_travel_min,
    autoStopAtDestination: auto_stop_at_destination,
    arrivalFixCount: 0,
    active: true,
    createdAt: now,
    status: "waiting_for_location",
    statusCode: "waiting_for_location",
  });

  const [created] = await db.select().from(journeysTable).where(eq(journeysTable.journeyId, journeyId));
  res.json(toResponse(created));
});

// POST /journeys/:journeyId/location
router.post("/journeys/:journeyId/location", async (req, res) => {
  const { journeyId } = req.params;
  const { lat, lng, accuracy } = req.body ?? {};

  if (!isValidCoord(lat, lng)) {
    res.status(422).json({ error: "Invalid GPS coordinates." });
    return;
  }

  const latitude = parseFloat(lat);
  const longitude = parseFloat(lng);
  const gpsAccuracy = accuracy != null ? parseFloat(accuracy) : null;

  const [journey] = await db.select().from(journeysTable).where(eq(journeysTable.journeyId, journeyId));
  if (!journey) { res.status(404).json({ error: "Journey not found." }); return; }
  if (!journey.active) { res.status(409).json({ error: "Journey sharing has ended." }); return; }

  const now = new Date();
  const prevLocation = journey.currentLocation;

  let measuredSpeedKmh: number | null = null;

  if (prevLocation) {
    const prevTime = new Date(prevLocation.timestamp);
    const elapsedSeconds = Math.max(0, (now.getTime() - prevTime.getTime()) / 1000);
    const distanceMovedKm = getDistanceKm(prevLocation.latitude, prevLocation.longitude, latitude, longitude);
    if (elapsedSeconds > 0) measuredSpeedKmh = (distanceMovedKm / elapsedSeconds) * 3600;
  }

  const dest = STATIONS_BY_ID[journey.destinationStationId];
  let distanceToDest: number | null = null;
  let etaMins: number | null = null;

  if (dest) {
    distanceToDest = getDistanceKm(latitude, longitude, dest.latitude, dest.longitude);
    if (measuredSpeedKmh && measuredSpeedKmh > 0) {
      etaMins = Math.round((distanceToDest / measuredSpeedKmh) * 60 * 10) / 10;
    }
  }

  let arrivalFixCount = journey.arrivalFixCount ?? 0;
  if (
    journey.autoStopAtDestination &&
    distanceToDest != null &&
    distanceToDest * 1000 <= ARRIVAL_RADIUS_METERS &&
    gpsAccuracy != null &&
    gpsAccuracy <= ARRIVAL_RADIUS_METERS
  ) {
    arrivalFixCount += 1;
  } else {
    arrivalFixCount = 0;
  }
  const arrived = journey.autoStopAtDestination && arrivalFixCount >= 2;

  const tripStartedAt = journey.tripStartedAt ?? now;
  const elapsedTripMins = Math.max(0, (now.getTime() - tripStartedAt.getTime()) / 60000);
  const scheduledRemainingMins = Math.max(0, journey.proposedTripDurationMin - elapsedTripMins);
  const delayMins = etaMins != null ? etaMins - scheduledRemainingMins : null;

  let tripStatus: { code: string; label: string; summary: string };
  if (arrived) {
    tripStatus = { code: "arrived", label: "Arrived; sharing stopped", summary: `Within ${ARRIVAL_RADIUS_METERS}m of destination.` };
  } else if (delayMins != null) {
    tripStatus = getTripStatus(delayMins);
  } else {
    tripStatus = { code: "awaiting_gps", label: "Waiting for another GPS update", summary: "Share another location to estimate speed." };
  }

  const currentLocation = {
    latitude: Math.round(latitude * 1e8) / 1e8,
    longitude: Math.round(longitude * 1e8) / 1e8,
    gps_accuracy_m: gpsAccuracy != null ? Math.round(gpsAccuracy * 100) / 100 : null,
    timestamp: now.toISOString(),
  };

  await db.update(journeysTable).set({
    lastUpdatedAt: now,
    tripStartedAt: journey.tripStartedAt ?? now,
    currentLocation,
    arrivalFixCount,
    active: !arrived,
    measuredSpeedKmh: measuredSpeedKmh != null ? Math.round(measuredSpeedKmh * 100) / 100 : null,
    distanceToDestinationKm: distanceToDest != null ? Math.round(distanceToDest * 1000) / 1000 : null,
    estimatedTimeToDestinationMin: etaMins,
    status: tripStatus.label,
    statusCode: tripStatus.code,
    report: tripStatus.summary,
    delayMinutes: delayMins != null ? Math.round(delayMins * 10) / 10 : null,
    scheduledRemainingTimeMin: Math.round(scheduledRemainingMins * 10) / 10,
    ...(arrived ? { endedAt: now } : {}),
  }).where(eq(journeysTable.journeyId, journeyId));

  const [updated] = await db.select().from(journeysTable).where(eq(journeysTable.journeyId, journeyId));
  res.json({ ...toResponse(updated), previous_location: prevLocation, arrived });
});

// POST /journeys/:journeyId/end
router.post("/journeys/:journeyId/end", async (req, res) => {
  const { journeyId } = req.params;
  const [journey] = await db.select().from(journeysTable).where(eq(journeysTable.journeyId, journeyId));
  if (!journey) { res.status(404).json({ error: "Journey not found." }); return; }
  await db.update(journeysTable).set({ active: false, endedAt: new Date() }).where(eq(journeysTable.journeyId, journeyId));
  const [ended] = await db.select().from(journeysTable).where(eq(journeysTable.journeyId, journeyId));
  res.json(toResponse(ended));
});

// GET /journeys/:journeyId
router.get("/journeys/:journeyId", async (req, res) => {
  const [journey] = await db.select().from(journeysTable).where(eq(journeysTable.journeyId, req.params.journeyId));
  if (!journey) { res.status(404).json({ error: "Journey not found." }); return; }
  res.json(toResponse(journey));
});

// GET /matching-journeys?origin_station_id=X&destination_station_id=Y&exclude_journey_id=Z
router.get("/matching-journeys", async (req, res) => {
  const { origin_station_id, destination_station_id, exclude_journey_id } = req.query as Record<string, string>;

  let route: ReturnType<typeof getRoutePlan>;
  try {
    route = getRoutePlan(origin_station_id ?? "", destination_station_id ?? "");
  } catch {
    // If no specific route, return all active journeys
    const now = new Date();
    const activeJourneys = await db.select().from(journeysTable).where(eq(journeysTable.active, true));
    const matches = activeJourneys
      .filter((j) => j.journeyId !== exclude_journey_id && j.currentLocation && j.lastUpdatedAt)
      .filter((j) => {
        const age = (now.getTime() - j.lastUpdatedAt!.getTime()) / 1000;
        return age >= 0 && age <= MATCH_WINDOW_SECONDS;
      })
      .map((j) => buildMatchResult(j, now, null));
    res.json({ status: matches.length ? "found" : "waiting", boarding_station: null, matches });
    return;
  }

  const boardingStation = route.origin;
  const lineStations = LINES[route.line] ?? [];
  const boardingIndex = lineStations.findIndex((s) => s.station_id === origin_station_id);
  const now = new Date();

  const activeJourneys = await db.select().from(journeysTable).where(eq(journeysTable.active, true));

  const matches = activeJourneys
    .filter((j) => j.journeyId !== exclude_journey_id)
    .filter((j) => {
      if (!j.currentLocation || !j.lastUpdatedAt) return false;
      const age = (now.getTime() - j.lastUpdatedAt.getTime()) / 1000;
      if (age < 0 || age > MATCH_WINDOW_SECONDS) return false;
      // Must be on the same line and pass through the boarding station
      const jLine = LINES[route.line] ?? [];
      const srcOi = jLine.findIndex((s) => s.station_id === j.originStationId);
      const srcDi = jLine.findIndex((s) => s.station_id === j.destinationStationId);
      if (srcOi === -1 || srcDi === -1) return false;
      const minIdx = Math.min(srcOi, srcDi);
      const maxIdx = Math.max(srcOi, srcDi);
      return minIdx <= boardingIndex && boardingIndex <= maxIdx;
    })
    .map((j) => buildMatchResult(j, now, boardingStation));

  res.json({
    status: matches.length ? "found" : "waiting",
    boarding_station: boardingStation.name,
    matches,
  });
});

// Keep old blue-line routes as aliases for backwards compatibility
router.post("/blue-line/journeys", async (req, res) => {
  // Map old blue-line station IDs if needed, then forward
  req.url = "/journeys";
  router.handle(req, res, () => {});
});

function buildMatchResult(j: typeof journeysTable.$inferSelect, now: Date, boardingStation: { station_id: string; name: string; latitude: number; longitude: number } | null) {
  const loc = j.currentLocation!;
  const ageSeconds = Math.round((now.getTime() - j.lastUpdatedAt!.getTime()) / 1000);
  const locationIsStale = ageSeconds > LOCATION_STALE_AFTER_SECONDS;

  // Distance from route
  const routeStations = (j.routeStationIds ?? []).map((id) => STATIONS_BY_ID[id]).filter(Boolean);
  const distancesFromRoute = routeStations.map((s) => getDistanceKm(loc.latitude, loc.longitude, s.latitude, s.longitude));
  const distanceFromRouteKm = distancesFromRoute.length ? Math.min(...distancesFromRoute) : null;
  const isNearRoute = distanceFromRouteKm != null ? distanceFromRouteKm <= MAX_DISTANCE_FROM_ROUTE_KM : null;

  const distanceKm = boardingStation
    ? getDistanceKm(loc.latitude, loc.longitude, boardingStation.latitude, boardingStation.longitude)
    : null;

  const speedKmh = j.measuredSpeedKmh ?? 0;
  const etaMinutes =
    distanceKm != null && speedKmh >= MIN_TRAIN_SPEED_KMH && speedKmh <= MAX_TRAIN_SPEED_KMH && !locationIsStale
      ? Math.round((distanceKm / speedKmh) * 60 * 10) / 10
      : null;

  return {
    journey_id: j.journeyId,
    origin_station: j.originStation,
    destination_station: j.destinationStation,
    boarding_station: boardingStation?.name ?? null,
    current_location: loc,
    last_updated_at: j.lastUpdatedAt!.toISOString(),
    age_seconds: ageSeconds,
    location_is_stale: locationIsStale,
    measured_speed_kmh: j.measuredSpeedKmh,
    distance_to_boarding_km: distanceKm != null ? Math.round(distanceKm * 1000) / 1000 : null,
    distance_from_route_km: distanceFromRouteKm != null ? Math.round(distanceFromRouteKm * 1000) / 1000 : null,
    is_near_route: isNearRoute,
    estimated_time_to_boarding_min: etaMinutes,
  };
}

function isValidCoord(lat: unknown, lng: unknown): boolean {
  const la = parseFloat(String(lat));
  const lo = parseFloat(String(lng));
  return !isNaN(la) && !isNaN(lo) && la >= -90 && la <= 90 && lo >= -180 && lo <= 180;
}

function toResponse(j: typeof journeysTable.$inferSelect) {
  return {
    journey_id: j.journeyId,
    origin_station_id: j.originStationId,
    origin_station: j.originStation,
    destination_station_id: j.destinationStationId,
    destination_station: j.destinationStation,
    route_station_ids: j.routeStationIds,
    proposed_trip_duration_min: j.proposedTripDurationMin,
    auto_stop_at_destination: j.autoStopAtDestination,
    arrival_fix_count: j.arrivalFixCount,
    active: j.active,
    created_at: j.createdAt?.toISOString(),
    trip_started_at: j.tripStartedAt?.toISOString() ?? null,
    last_updated_at: j.lastUpdatedAt?.toISOString() ?? null,
    current_location: j.currentLocation ?? null,
    measured_speed_kmh: j.measuredSpeedKmh ?? null,
    distance_to_destination_km: j.distanceToDestinationKm ?? null,
    estimated_time_to_destination_min: j.estimatedTimeToDestinationMin ?? null,
    status: j.status,
    status_code: j.statusCode,
    report: j.report ?? null,
    delay_minutes: j.delayMinutes ?? null,
    scheduled_remaining_time_min: j.scheduledRemainingTimeMin ?? null,
    ended_at: j.endedAt?.toISOString() ?? null,
  };
}

export default router;
