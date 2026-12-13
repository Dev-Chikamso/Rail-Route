import { useState, useEffect, useRef, useCallback } from "react";
import { BLUE_LINE_STATIONS_FRONTEND } from "@/lib/data";
import { journeyApi, persistJourneyId, getPersistedJourneyId, type JourneyResponse, type MatchingJourney } from "@/lib/journeyApi";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Navigation, MapPin, StopCircle, Radio, AlertCircle, CheckCircle2, RefreshCw, Info, Users, AlertTriangle } from "lucide-react";

function fmt(mins: number | null | undefined): string {
  if (mins == null || mins < 0) return "—";
  if (mins < 1) return `${Math.round(mins * 60)} sec`;
  if (mins < 60) return `${Math.round(mins)} min`;
  return `${Math.floor(mins / 60)}h ${Math.round(mins % 60)}m`;
}

function fmtNum(v: number | null | undefined, decimals = 2): string {
  if (v == null) return "Unavailable";
  return v.toLocaleString(undefined, { maximumFractionDigits: decimals });
}

const INTERVAL_MS = 120_000;
const POLL_INTERVAL = 30_000;

// Shared route selector used by both tabs
function RouteSelector({
  fromId, toId, onFromChange, onToChange, disabled,
}: {
  fromId: string; toId: string;
  onFromChange: (v: string) => void; onToChange: (v: string) => void;
  disabled?: boolean;
}) {
  const originIdx = BLUE_LINE_STATIONS_FRONTEND.findIndex((s) => s.id === fromId);
  const destOptions = originIdx >= 0 ? BLUE_LINE_STATIONS_FRONTEND.slice(originIdx + 1) : BLUE_LINE_STATIONS_FRONTEND;
  const routeSummary = (() => {
    const fi = BLUE_LINE_STATIONS_FRONTEND.findIndex((s) => s.id === fromId);
    const ti = BLUE_LINE_STATIONS_FRONTEND.findIndex((s) => s.id === toId);
    if (fi < 0 || ti <= fi) return null;
    return `${BLUE_LINE_STATIONS_FRONTEND.slice(fi, ti + 1).map((s) => s.name).join(" → ")} · ${((ti - fi) * 2.92).toFixed(1)} min scheduled`;
  })();

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1 block">From</label>
          <Select value={fromId} onValueChange={(v) => { onFromChange(v); onToChange(""); }} disabled={disabled}>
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
          <Select value={toId} onValueChange={onToChange} disabled={!fromId || disabled}>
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
    </div>
  );
}

// ── My Trip tab ──────────────────────────────────────────────────────────────
function MyTripTab({ fromId, toId, onFromChange, onToChange }: {
  fromId: string; toId: string;
  onFromChange: (v: string) => void; onToChange: (v: string) => void;
}) {
  const [consent, setConsent] = useState(false);
  const [autoStop, setAutoStop] = useState(false);
  const [journey, setJourney] = useState<JourneyResponse | null>(null);
  const [geoStatus, setGeoStatus] = useState<"idle" | "waiting" | "error">("idle");
  const [geoError, setGeoError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeIdRef = useRef<string | null>(null);

  const clearTimer = () => {
    if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
  };

  const scheduleNext = useCallback((delayMs = INTERVAL_MS) => {
    clearTimer();
    timerRef.current = setTimeout(() => captureAndSend(), delayMs);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const captureAndSend = useCallback(() => {
    const journeyId = activeIdRef.current;
    if (!journeyId) return;
    if (!navigator.geolocation) { setGeoError("Geolocation not supported."); return; }
    setGeoStatus("waiting");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        setGeoError(null);
        try {
          const updated = await journeyApi.updateLocation(journeyId, pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy);
          setJourney(updated);
          setGeoStatus("idle");
          if (updated.arrived || !updated.active) {
            clearTimer(); activeIdRef.current = null; persistJourneyId(null);
          } else {
            scheduleNext();
          }
        } catch (e: unknown) {
          setGeoError((e as Error).message); setGeoStatus("error"); scheduleNext();
        }
      },
      (err) => {
        const msgs: Record<number, string> = { 1: "Location permission denied.", 2: "GPS position unavailable.", 3: "GPS request timed out." };
        setGeoError(msgs[err.code] ?? "Unable to obtain GPS."); setGeoStatus("error");
        if (err.code !== 1) scheduleNext();
      },
      { enableHighAccuracy: true, timeout: 30_000, maximumAge: 0 }
    );
  }, [scheduleNext]);

  useEffect(() => {
    const savedId = getPersistedJourneyId();
    if (!savedId) return;
    journeyApi.getJourney(savedId).then((j) => {
      if (j.active) {
        activeIdRef.current = j.journey_id; setJourney(j);
        onFromChange(j.origin_station_id); onToChange(j.destination_station_id);
        if (j.current_location && j.last_updated_at) {
          const elapsed = Date.now() - new Date(j.last_updated_at).getTime();
          scheduleNext(Math.max(0, INTERVAL_MS - elapsed));
        } else { captureAndSend(); }
      } else { persistJourneyId(null); }
    }).catch(() => persistJourneyId(null));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => clearTimer(), []);

  const startTrip = async () => {
    if (!consent) { setGeoError("Confirm automatic location sharing before starting."); return; }
    if (!fromId || !toId) return;
    setLoading(true); setGeoError(null);
    try {
      const j = await journeyApi.startJourney(fromId, toId, autoStop);
      activeIdRef.current = j.journey_id; persistJourneyId(j.journey_id); setJourney(j); captureAndSend();
    } catch (e: unknown) { setGeoError((e as Error).message); }
    finally { setLoading(false); }
  };

  const endTrip = async () => {
    clearTimer(); const id = activeIdRef.current; activeIdRef.current = null; persistJourneyId(null);
    if (id) { try { await journeyApi.endJourney(id); } catch { /* ignore */ } }
    setJourney(null); setConsent(false); setAutoStop(false); setGeoStatus("idle"); setGeoError(null);
  };

  const isTracking = journey?.active === true;

  return (
    <div className="space-y-4">
      <Card className="shadow-sm">
        <CardContent className="p-4 space-y-3">
          <RouteSelector fromId={fromId} toId={toId} onFromChange={onFromChange} onToChange={onToChange} disabled={isTracking} />

          <label className="flex items-start gap-2 text-sm cursor-pointer">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} disabled={isTracking} className="mt-0.5 accent-primary" />
            <span>I consent to automatically sharing my location about every two minutes until I stop or arrive.</span>
          </label>

          <label className="flex items-start gap-2 text-sm cursor-pointer">
            <input type="checkbox" checked={autoStop} onChange={(e) => setAutoStop(e.target.checked)} disabled={isTracking} className="mt-0.5 accent-primary" />
            <span>Auto-stop after two GPS fixes within 150 m of destination.</span>
          </label>

          <div className="flex gap-2 flex-wrap">
            <Button className="flex-1" disabled={isTracking || !fromId || !toId || loading} onClick={startTrip}>
              <Radio className="w-4 h-4 mr-2 animate-pulse" />
              {loading ? "Starting…" : "Start journey"}
            </Button>
            <Button variant="secondary" className="flex-1" disabled={!isTracking || geoStatus === "waiting"} onClick={() => { clearTimer(); captureAndSend(); }}>
              <RefreshCw className="w-4 h-4 mr-2" /> Share now
            </Button>
            <Button variant="destructive" className="flex-1" disabled={!isTracking} onClick={endTrip}>
              <StopCircle className="w-4 h-4 mr-2" /> End
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Status card */}
      <Card className="shadow-sm">
        <CardContent className="p-4">
          {geoError && (
            <p className="text-destructive flex items-center gap-1 mb-3 text-sm">
              <AlertCircle className="w-4 h-4 shrink-0" /> {geoError}
            </p>
          )}
          {!journey ? (
            <p className="text-sm text-muted-foreground text-center py-4">
              {geoStatus === "waiting" ? "Waiting for GPS…" : "No active journey."}
            </p>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <p className="font-bold">{journey.origin_station} → {journey.destination_station}</p>
                <Badge className={journey.active ? "bg-green-600 text-white border-transparent" : "bg-muted text-muted-foreground"}>
                  {journey.active ? <><span className="w-1.5 h-1.5 rounded-full bg-white mr-1.5 animate-pulse inline-block" />Live</> : "Ended"}
                </Badge>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {[
                  ["Latest GPS", journey.current_location ? `${fmtNum(journey.current_location.latitude, 6)}, ${fmtNum(journey.current_location.longitude, 6)}` : "Unavailable"],
                  ["Speed", journey.measured_speed_kmh != null ? `${fmtNum(journey.measured_speed_kmh, 2)} km/h` : "Waiting…"],
                  ["Distance to destination", journey.distance_to_destination_km != null ? `${fmtNum(journey.distance_to_destination_km, 3)} km` : "Unavailable"],
                  ["ETA", journey.estimated_time_to_destination_min != null ? fmt(journey.estimated_time_to_destination_min) : "Waiting…"],
                ].map(([label, value]) => (
                  <div key={label} className="bg-muted/50 rounded-lg p-3 border">
                    <p className="text-xs text-muted-foreground mb-1">{label}</p>
                    <p className="font-bold text-sm break-words">{value}</p>
                  </div>
                ))}
              </div>

              {journey.status && journey.status !== "waiting_for_location" && (
                <div className={`rounded-lg p-3 flex items-start gap-2 ${
                  journey.status_code === "arrived" || journey.status_code === "in_plan" ? "bg-green-50 border border-green-200"
                  : journey.status_code === "slight_delay" ? "bg-amber-50 border border-amber-200"
                  : "bg-red-50 border border-red-200"
                }`}>
                  {journey.status_code === "arrived" || journey.status_code === "in_plan"
                    ? <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0 mt-0.5" />
                    : <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />}
                  <div>
                    <p className="font-semibold text-sm">{journey.status}</p>
                    {journey.report && <p className="text-xs mt-0.5 text-muted-foreground">{journey.report}</p>}
                  </div>
                </div>
              )}

              {journey.current_location?.gps_accuracy_m != null && (
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  <MapPin className="w-3 h-3" /> GPS accuracy: ±{journey.current_location.gps_accuracy_m.toFixed(0)} m
                </p>
              )}

              <p className="text-xs text-muted-foreground border-t pt-2">
                Last updated: {journey.last_updated_at ? new Date(journey.last_updated_at).toLocaleTimeString() : "—"}
                {journey.active && " · Next update in ~2 min"}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      <p className="text-xs text-amber-700 flex items-start gap-1.5">
        <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
        Keep this page open for automatic updates. Station coordinates are approximate.
      </p>
    </div>
  );
}

// ── Live Status tab ──────────────────────────────────────────────────────────
function LiveStatusTab({ fromId, toId, onFromChange, onToChange }: {
  fromId: string; toId: string;
  onFromChange: (v: string) => void; onToChange: (v: string) => void;
}) {
  const [matches, setMatches] = useState<MatchingJourney[]>([]);
  const [boardingStation, setBoardingStation] = useState("");
  const [status, setStatus] = useState<"idle" | "searching" | "waiting" | "found" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");

  const fetchMatches = useCallback(async () => {
    if (!fromId || !toId) return;
    setStatus("searching");
    try {
      const excludeId = getPersistedJourneyId() ?? undefined;
      const data = await journeyApi.getMatchingJourneys(fromId, toId, excludeId);
      setMatches(data.matches); setBoardingStation(data.boarding_station);
      setStatus(data.matches.length > 0 ? "found" : "waiting");
    } catch (e: unknown) { setErrorMsg((e as Error).message); setStatus("error"); }
  }, [fromId, toId]);

  useEffect(() => {
    if (!fromId || !toId) { setMatches([]); setStatus("idle"); return; }
    fetchMatches();
    const id = setInterval(fetchMatches, POLL_INTERVAL);
    return () => clearInterval(id);
  }, [fromId, toId, fetchMatches]);

  return (
    <div className="space-y-4">
      <Card className="shadow-sm">
        <CardContent className="p-4">
          <RouteSelector fromId={fromId} toId={toId} onFromChange={onFromChange} onToChange={onToChange} />
        </CardContent>
      </Card>

      <Card className="shadow-sm">
        <CardHeader className="p-4 pb-2">
          <CardTitle className="text-base flex items-center justify-between">
            <span>Matching trains</span>
            {status === "searching" && (
              <span className="text-xs text-muted-foreground font-normal flex items-center gap-1">
                <Radio className="w-3 h-3 animate-pulse" /> Searching…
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
            {status === "idle" && <p className="text-sm text-muted-foreground text-center py-6">Select your route above to see matching trains.</p>}
            {status === "searching" && <p className="text-sm text-muted-foreground">Searching…</p>}
            {status === "error" && <p className="text-sm text-destructive">{errorMsg}</p>}
            {status === "waiting" && <p className="text-sm text-muted-foreground">No fresh matching train updates yet.</p>}

            {status === "found" && matches.map((match) => {
              const isStale = match.location_is_stale;
              const isFarFromRoute = match.is_near_route === false;
              const loc = match.current_location;
              const coords = loc ? `${fmtNum(loc.latitude, 6)}, ${fmtNum(loc.longitude, 6)}` : "Unavailable";
              const etaValue = isStale ? "Unavailable (stale)" : match.estimated_time_to_boarding_min == null ? "Waiting for speed estimate" : `${fmtNum(match.estimated_time_to_boarding_min, 1)} min`;
              const distValue = match.distance_to_boarding_km == null ? "Unavailable" : `${fmtNum(match.distance_to_boarding_km, 3)} km`;
              const speedValue = match.measured_speed_kmh == null ? "Waiting…" : `${fmtNum(match.measured_speed_kmh, 2)} km/h`;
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
                    <Badge className={isStale || isFarFromRoute ? "bg-amber-100 text-amber-800 border-amber-300" : "bg-green-100 text-green-800 border-green-300"}>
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

      <p className="text-xs text-amber-700 flex items-start gap-1.5">
        <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
        Keep this page open for automatic updates. Station coordinates are approximate.
      </p>
    </div>
  );
}

// ── Main page ────────────────────────────────────────────────────────────────
export default function TripPage() {
  const [tab, setTab] = useState<"my-trip" | "live-status">("my-trip");
  const [fromId, setFromId] = useState("");
  const [toId, setToId] = useState("");

  return (
    <div className="min-h-screen bg-gray-50 pb-20 pt-8">
      <div className="container mx-auto px-4 max-w-2xl">
        <div className="mb-6">
          <h1 className="text-3xl font-extrabold tracking-tight mb-1">Track Your Trip</h1>
          <p className="text-muted-foreground text-sm">Blue Line · Marina – Okokomaiko</p>
        </div>

        {/* Tab switcher */}
        <div className="flex rounded-xl border bg-card p-1 mb-6 shadow-sm">
          <button
            onClick={() => setTab("my-trip")}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
              tab === "my-trip" ? "bg-primary text-primary-foreground shadow" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Navigation className="w-4 h-4" /> My Trip
          </button>
          <button
            onClick={() => setTab("live-status")}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
              tab === "live-status" ? "bg-primary text-primary-foreground shadow" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Users className="w-4 h-4" /> Live Status
          </button>
        </div>

        {tab === "my-trip" ? (
          <MyTripTab fromId={fromId} toId={toId} onFromChange={setFromId} onToChange={setToId} />
        ) : (
          <LiveStatusTab fromId={fromId} toId={toId} onFromChange={setFromId} onToChange={setToId} />
        )}
      </div>
    </div>
  );
}
