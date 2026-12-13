import { useState, useEffect, useCallback } from "react";
import { BLUE_LINE_STATIONS_FRONTEND } from "@/lib/data";
import { journeyApi, getPersistedJourneyId, type MatchingJourney } from "@/lib/journeyApi";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertTriangle, Users, Radio, Info } from "lucide-react";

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

  const originIdx = BLUE_LINE_STATIONS_FRONTEND.findIndex((s) => s.id === fromId);
  const destOptions = originIdx >= 0 ? BLUE_LINE_STATIONS_FRONTEND.slice(originIdx + 1) : BLUE_LINE_STATIONS_FRONTEND;

  // Route summary
  const routeSummary = (() => {
    if (!fromId || !toId) return null;
    const fi = BLUE_LINE_STATIONS_FRONTEND.findIndex((s) => s.id === fromId);
    const ti = BLUE_LINE_STATIONS_FRONTEND.findIndex((s) => s.id === toId);
    if (fi < 0 || ti <= fi) return null;
    const seg = BLUE_LINE_STATIONS_FRONTEND.slice(fi, ti + 1);
    const dur = (ti - fi) * 2.92;
    return `${seg.map((s) => s.name).join(" → ")} | Scheduled: ${dur.toFixed(2)} min`;
  })();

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
        <Card className="shadow-sm mb-4">
          <CardHeader className="p-4 pb-2"><CardTitle className="text-sm">Your Journey</CardTitle></CardHeader>
          <CardContent className="p-4 pt-0 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">From</label>
                <Select value={fromId} onValueChange={(v) => { setFromId(v); setToId(""); }}>
                  <SelectTrigger><SelectValue placeholder="Departure" /></SelectTrigger>
                  <SelectContent>
                    {BLUE_LINE_STATIONS_FRONTEND.slice(0, -1).map((s) => (
                      <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">To</label>
                <Select value={toId} onValueChange={setToId} disabled={!fromId}>
                  <SelectTrigger><SelectValue placeholder="Destination" /></SelectTrigger>
                  <SelectContent>
                    {destOptions.map((s) => (
                      <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {routeSummary && <p className="text-xs text-muted-foreground">{routeSummary}</p>}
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
              Matching starts automatically when you choose your route and refreshes every 30 seconds. Using the 40-minute service-headway assumption, journeys with a report up to 40 minutes old can appear. Reports older than five minutes are marked stale and have no live ETA.
            </p>

            {/* Matches area */}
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

              {(status === "waiting") && (
                <p className="text-sm text-muted-foreground">No fresh matching train updates yet.</p>
              )}

              {status === "found" && matches.map((match) => {
                const isStale = match.location_is_stale;
                const isFarFromRoute = match.is_near_route === false;

                const loc = match.current_location;
                const coords = loc
                  ? `${fmtNum(loc.latitude, 6)}, ${fmtNum(loc.longitude, 6)}`
                  : "Unavailable";

                const etaValue = isStale
                  ? "Unavailable (report is stale)"
                  : match.estimated_time_to_boarding_min == null
                  ? "Waiting for a usable speed estimate"
                  : `${fmtNum(match.estimated_time_to_boarding_min, 1)} min (approx.)`;

                const distValue = match.distance_to_boarding_km == null
                  ? "Unavailable"
                  : `${fmtNum(match.distance_to_boarding_km, 3)} km (straight-line)`;

                const speedValue = match.measured_speed_kmh == null
                  ? "Waiting for another report"
                  : `${fmtNum(match.measured_speed_kmh, 2)} km/h`;

                let noteText = "";
                if (isStale) {
                  noteText = "The report is over five minutes old; the distance is from the last reported GPS and no live ETA is available.";
                } else if (isFarFromRoute) {
                  noteText = `GPS is ${fmtNum(match.distance_from_route_km, 3)} km from the mapped Blue Line; the straight-line distance and ETA may be inaccurate.`;
                } else if (match.estimated_time_to_boarding_min == null) {
                  noteText = "An ETA appears after the reports provide a usable speed estimate.";
                }

                return (
                  <article key={match.journey_id} className="border rounded-xl p-4 mb-3 bg-white shadow-sm">
                    {/* Match header */}
                    <div className="flex items-start justify-between gap-2 flex-wrap mb-3">
                      <h3 className="font-bold text-base">{match.origin_station} → {match.destination_station}</h3>
                      <Badge className={
                        isStale || isFarFromRoute
                          ? "bg-amber-100 text-amber-800 border-amber-300"
                          : "bg-green-100 text-green-800 border-green-300"
                      }>
                        {isStale ? "Stale report" : isFarFromRoute ? "GPS far from mapped line" : "Fresh report"}
                      </Badge>
                    </div>

                    {/* Metric grid — mirrors Railway_Tracker exactly */}
                    <div className="grid grid-cols-2 gap-2 mb-3">
                      {[
                        ["Latest GPS", coords],
                        [`Distance to your From stop`, distValue],
                        ["Measured speed", speedValue],
                        [`ETA to your From stop`, etaValue],
                      ].map(([label, value]) => (
                        <div key={label} className="bg-muted/50 rounded-lg p-3 border">
                          <p className="text-xs text-muted-foreground mb-1">{label}</p>
                          <p className="font-bold text-sm break-words">{value}</p>
                        </div>
                      ))}
                    </div>

                    {/* Note */}
                    {noteText && (
                      <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-lg p-3 mb-3">
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <p className="text-xs text-amber-800">{noteText}</p>
                      </div>
                    )}

                    {/* Footer */}
                    <div className="flex justify-between text-xs text-muted-foreground flex-wrap gap-1 pt-2 border-t">
                      <span>Journey ID: {match.journey_id.slice(0, 16)}…</span>
                      <span>Updated {match.age_seconds}s ago</span>
                    </div>
                  </article>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <p className="text-xs text-amber-700 flex items-start gap-1.5 mt-4">
          <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          Automatic updates require this page to remain open; browsers may delay timers in the background. Map-derived station coordinates are approximate and must be verified.
        </p>
      </div>
    </div>
  );
}
