import { pgTable, text, boolean, real, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// ── Journeys ──────────────────────────────────────────────────────────────────
export const journeysTable = pgTable("journeys", {
  journeyId: text("journey_id").primaryKey(),
  originStationId: text("origin_station_id").notNull(),
  originStation: text("origin_station").notNull(),
  destinationStationId: text("destination_station_id").notNull(),
  destinationStation: text("destination_station").notNull(),
  routeStationIds: jsonb("route_station_ids").notNull().$type<string[]>(),
  proposedTripDurationMin: real("proposed_trip_duration_min").notNull(),
  autoStopAtDestination: boolean("auto_stop_at_destination").notNull().default(false),
  arrivalFixCount: real("arrival_fix_count").notNull().default(0),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  tripStartedAt: timestamp("trip_started_at", { withTimezone: true }),
  lastUpdatedAt: timestamp("last_updated_at", { withTimezone: true }),
  currentLocation: jsonb("current_location").$type<{
    latitude: number;
    longitude: number;
    gps_accuracy_m: number | null;
    timestamp: string;
  } | null>(),
  measuredSpeedKmh: real("measured_speed_kmh"),
  distanceToDestinationKm: real("distance_to_destination_km"),
  estimatedTimeToDestinationMin: real("estimated_time_to_destination_min"),
  status: text("status").notNull().default("waiting_for_location"),
  statusCode: text("status_code").notNull().default("waiting_for_location"),
  report: text("report"),
  delayMinutes: real("delay_minutes"),
  scheduledRemainingTimeMin: real("scheduled_remaining_time_min"),
  endedAt: timestamp("ended_at", { withTimezone: true }),
});

export const insertJourneySchema = createInsertSchema(journeysTable).omit({ createdAt: true });
export type InsertJourney = z.infer<typeof insertJourneySchema>;
export type Journey = typeof journeysTable.$inferSelect;
