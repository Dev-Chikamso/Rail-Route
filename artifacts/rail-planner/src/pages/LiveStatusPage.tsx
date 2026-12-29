import { useState, useEffect, useCallback } from "react";
import { journeyApi, getPersistedJourneyId, type MatchingJourney } from "@/lib/journeyApi";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, Users, Radio, Info } from "lucide-react";

const BLUE_LINE_STATIONS = [
  { id: "BL-MAR", name: "Marina" },
  { id: "BL-EER", name: "Ebute Ero" },
  { id: "BL-ID",  name: "Iddo" },
  { id: "BL-NAT", name: "National Theatre" },
  { id: "BL-IGA", name: "Iganmu" },
  { id: "BL-ALA", name: "Alaba" },
  { id: "BL-MIL", name: "Mile 2" },
  { id: "BL-FES", name: "Festac" },
  { id: "BL-ALK", name: "Alakija" },
  { id: "BL-TRD", name: "Trade Fair" },
  { id: "BL-VOL", name: "Volkswagen" },
  { id: "BL-LAS", name: "LASU" },
  { id: "BL-OKO", name: "Okokomaiko" },
];

function fmtNum(v: number | null | undefined, decimals = 2): string {
  if (v == null) return "Unavailable";
  return v.toLocaleString(undefined, { maximumFractionDigits: decimals });
}

const POLL_INTERVAL = 30_000;

export default function LiveStatusPage() {
  const [fromId, setFromId] = useState("");
  const [toId, setToId] = useState("");
  const [matches, setMatches] = useState<MatchingJourney[]>([]);
  const [boardingStation, setBoardingStation] = useState("");
  const [status, setStatus] = useState<"idle" | "searching" | "waiting" | "found" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");

  // Restore route from active journey
  useEffect(() => {
    const id = getPersistedJourneyId();
    if (!id) return;
    journeyApi.getJourney(id).then((j) => {
      if (j.active) { setFromId(j.origin_station_id); setToId(j.destination_station_id); }
    }).catch(() => {});
  }, []);

  const fetchMatches = useCallback(async () => {
    if (!fromId || !toId) return;
    setStatus("searching");
    try {
      const excludeId = getPersistedJourneyId() ?? undefined;
      const data = await journeyApi.getMatchingJourneys(fromId, toId, excludeId);
      setMatches(data.matches);
      setBoardingStation(data.boarding_station);
      setStatus(data.matches.length > 0 ? "found" : "waiting");
    } catch (e: unknown) {
      setErrorMsg((e as Error).message);
      setStatus("error");
    }
  }, [fromId, toId]);

  useEffect(() => {
    if (!fromId || !toId) { setMatches([]); setStatus("idle"); return; }
    fetchMatches();
    const id = setInterval(fetchMatches, POLL_INTERVAL);
    return () => clearInterval(id);
  }, [fromId, toId, fetchMatches]);

  return (
    <div className="min-h-screen bg-gray-50 pb-20 pt-8">
      <div className="container mx-auto px-4 max-w-2xl">
        <div className="mb-6">
          <h1 className="text-3xl font-extrabold tracking-tight mb-1 flex items-center gap-2">
            <Users className="w-7 h-7 text-primary" /> Live Train Status
          </h1>
          <p className="text-muted-foreground text-sm">
            See real-time train progress shared by other passengers on the Blue Line.
          </p>
        </div>

        {/* Route selector */}
        <Card className="shadow-sm mb-3">
          <CardContent className="p-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">From</label>
                <select
                  value={fromId}
                  onChange={(e) => setFromId(e.target.value)}
                  className="w-full border rounded-lg px-3 py-2 text-sm bg-background"
                >
                  <option value="">Select station</option>
                  {BLUE_LINE_STATIONS.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">To</label>
                <select
                  value={toId}
                  onChange={(e) => setToId(e.target.value)}
                  className="w-full border rounded-lg px-3 py-2 text-sm bg-background"
                >
                  <option value="">Select station</option>
                  {BLUE_LINE_STATIONS.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Matching trains section */}
        <Card className="shadow-sm">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-base flex items-center justify-between">
              <span>Matching trains</span>
              {status === "searching" && (
                <span className="text-xs text-muted-foreground font-normal flex items-center gap-1">
                  <Radio className="w-3 h-3 animate-pulse" /> Searching...
                </span>
              )}
              {(status === "found" || status === "waiting") && (
                <span className="text-xs text-muted-foreground font-normal">Refreshes every 30s</span>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <p className="text-xs text-muted-foreground mb-4">
              Reports up to 40 minutes old may appear. Reports older than 5 minutes are marked stale and have no live ETA.
            </p>

            <div aria-live="polite">
              {status === "idle" && (
                <p className="text-sm text-muted-foreground text-center py-6">Select your route above to see matching trains.</p>
              )}
              {status === "searching" && (
                <p className="text-sm text-muted-foreground">Searching for matching journeys...</p>
              )}
              {status === "error" && (
                <p className="text-sm text-destructive">{errorMsg}</p>
              )}
              {status === "waiting" && (
                <p className="text-sm text-muted-foreground">No fresh matching train updates yet.</p>
              )}

              {status === "found" && matches.map((match) => {
                const isStale = match.location_is_stale;
                const isFarFromRoute = match.is_near_route === false;
                const loc = match.current_location;
                const coords = loc ? `${fmtNum(loc.latitude, 6)}, ${fmtNum(loc.longitude, 6)}` : "Unavailable";
                const etaValue = isStale
                  ? "Unavailable (stale)"
                  : match.estimated_time_to_boarding_min == null
                  ? "Waiting for speed estimate"
                  : `${fmtNum(match.estimated_time_to_boarding_min, 1)} min`;
                const distValue = match.distance_to_boarding_km == null ? "Unavailable" : `${fmtNum(match.distance_to_boarding_km, 3)} km`;
                const speedValue = match.measured_speed_kmh == null ? "Waiting..." : `${fmtNum(match.measured_speed_kmh, 2)} km/h`;
                const noteText = isStale
                  ? "Report is over 5 min old; no live ETA available."
                  : isFarFromRoute
                  ? `GPS is ${fmtNum(match.distance_from_route_km, 3)} km from the Blue Line; ETA may be inaccurate.`
                  : match.estimated_time_to_boarding_min == null
                  ? "ETA appears after a usable speed estimate is available."
                  : "";

                return (
                  <article key={match.journey_id} className="border rounded-xl p-4 mb-3 bg-white shadow-sm">
                    <div className="flex items-start justify-between gap-2 flex-wrap mb-3">
                      <h3 className="font-bold text-base">{match.origin_station} → {match.destination_station}</h3>
                      <Badge className={
                        isStale || isFarFromRoute
                          ? "bg-amber-100 text-amber-800 border-amber-300"
                          : "bg-green-100 text-green-800 border-green-300"
                      }>
                        {isStale ? "Stale" : isFarFromRoute ? "GPS off-route" : "Fresh"}
                      </Badge>
                    </div>
                    <div className="grid grid-cols-2 gap-2 mb-3">
                      {[
                        ["Latest GPS", coords],
                        [`Distance to ${boardingStation || "your stop"}`, distValue],
                        ["Measured speed", speedValue],
                        [`ETA to ${boardingStation || "your stop"}`, etaValue],
                      ].map(([label, value]) => (
                        <div key={label} className="bg-muted/50 rounded-lg p-3 border">
                          <p className="text-xs text-muted-foreground mb-1">{label}</p>
                          <p className="font-bold text-sm break-words">{value}</p>
                        </div>
                      ))}
                    </div>
                    {noteText && (
                      <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-lg p-3 mb-3">
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <p className="text-xs text-amber-800">{noteText}</p>
                      </div>
                    )}
                    <p className="text-xs text-muted-foreground border-t pt-2">
                      Updated {match.age_seconds}s ago · {match.journey_id.slice(0, 16)}…
                    </p>
                  </article>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <p className="text-xs text-amber-700 flex items-start gap-1.5 mt-4">
          <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          Automatic updates require this page to remain open. Station coordinates are approximate.
        </p>
      </div>
    </div>
  );
}
