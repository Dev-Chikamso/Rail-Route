import { useState, useEffect, useRef, useCallback } from "react";
import { STATIONS, SYSTEM_STATUS, toBlueLineId } from "@/lib/data";
import { RouteSearchForm } from "@/components/RouteSearchForm";
import { FavoritesHistoryPanel, useFavoritesHistory } from "@/components/FavoritesHistory";
import { Clock, ShieldCheck, Map, ArrowRight, Radio, MapPin, Navigation, Users, AlertCircle, Info, CheckCircle2, AlertTriangle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "wouter";
import { useGeolocation } from "@/hooks/useGeolocation";
import { journeyApi, persistJourneyId, getPersistedJourneyId, type JourneyResponse, type MatchingJourney } from "@/lib/journeyApi";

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

export default function SearchPage() {
  const { favorites, history, addToHistory, toggleFavorite, isFavorite, clearHistory } = useFavoritesHistory();
  const { status: geoStatus, location } = useGeolocation();
  const hasDisruptions = SYSTEM_STATUS.activeDisruptions.length > 0;

  // Trip tracker state
  const [consent, setConsent] = useState(false);
  const [autoStop, setAutoStop] = useState(false);
  const [journey, setJourney] = useState<JourneyResponse | null>(null);
  const [geoTrackerStatus, setGeoTrackerStatus] = useState<"idle" | "waiting" | "error">("idle");
  const [geoError, setGeoError] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeIdRef = useRef<string | null>(null);

  // Matching trains state
  const [matches, setMatches] = useState<MatchingJourney[]>([]);
  const [boardingStation, setBoardingStation] = useState("");
  const [matchStatus, setMatchStatus] = useState<"idle" | "searching" | "waiting" | "found" | "error">("idle");
  const [matchError, setMatchError] = useState("");

  // Route from search form (synced via journey restore)
  const [trackerFrom, setTrackerFrom] = useState("");
  const [trackerTo, setTrackerTo] = useState("");

  const clearTimer = () => { if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; } };

  const scheduleNext = useCallback((delayMs = INTERVAL_MS) => {
    clearTimer();
    timerRef.current = setTimeout(() => captureAndSend(), delayMs);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const captureAndSend = useCallback(() => {
    const journeyId = activeIdRef.current;
    if (!journeyId) return;
    if (!navigator.geolocation) { setGeoError("Geolocation not supported."); return; }
    setGeoTrackerStatus("waiting");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        setGeoError(null);
        try {
          const updated = await journeyApi.updateLocation(journeyId, pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy);
          setJourney(updated); setGeoTrackerStatus("idle");
          if (updated.arrived || !updated.active) { clearTimer(); activeIdRef.current = null; persistJourneyId(null); }
          else { scheduleNext(); }
        } catch (e: unknown) { setGeoError((e as Error).message); setGeoTrackerStatus("error"); scheduleNext(); }
      },
      (err) => {
        const msgs: Record<number, string> = { 1: "Location permission denied.", 2: "GPS position unavailable.", 3: "GPS request timed out." };
        setGeoError(msgs[err.code] ?? "Unable to obtain GPS."); setGeoTrackerStatus("error");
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
        setTrackerFrom(j.origin_station_id); setTrackerTo(j.destination_station_id);
        if (j.current_location && j.last_updated_at) {
          const elapsed = Date.now() - new Date(j.last_updated_at).getTime();
          scheduleNext(Math.max(0, INTERVAL_MS - elapsed));
        } else { captureAndSend(); }
      } else { persistJourneyId(null); }
    }).catch(() => persistJourneyId(null));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => clearTimer(), []);

  const fetchMatches = useCallback(async () => {
    const blFrom = toBlueLineId(trackerFrom);
    const blTo = toBlueLineId(trackerTo);
    if (!blFrom) return; // not a Blue Line station, skip silently
    if (!blTo) return;   // need destination too
    setMatchStatus("searching");
    try {
      const excludeId = getPersistedJourneyId() ?? undefined;
      const data = await journeyApi.getMatchingJourneys(blFrom, blTo, excludeId);
      setMatches(data.matches); setBoardingStation(data.boarding_station);
      setMatchStatus(data.matches.length > 0 ? "found" : "waiting");
    } catch (e: unknown) { setMatchError((e as Error).message); setMatchStatus("error"); }
  }, [trackerFrom, trackerTo]);

  useEffect(() => {
    const blFrom = toBlueLineId(trackerFrom);
    const blTo = toBlueLineId(trackerTo);
    if (!blFrom || !blTo) { setMatches([]); setMatchStatus("idle"); return; }
    fetchMatches();
    const id = setInterval(fetchMatches, POLL_INTERVAL);
    return () => clearInterval(id);
  }, [trackerFrom, trackerTo, fetchMatches]);

  const startTrip = useCallback(async (from: string, to: string) => {
    if (!consent) return;
    if (activeIdRef.current) return;
    const blFrom = toBlueLineId(from);
    const blTo = toBlueLineId(to);
    if (!blFrom || !blTo) return; // not a Blue Line route, skip silently
    setGeoError(null);
    try {
      const j = await journeyApi.startJourney(blFrom, blTo, autoStop);
      activeIdRef.current = j.journey_id; persistJourneyId(j.journey_id); setJourney(j); captureAndSend();
    } catch (e: unknown) { setGeoError((e as Error).message); }
  }, [consent, autoStop, captureAndSend]);

  const endTrip = async () => {
    clearTimer(); const id = activeIdRef.current; activeIdRef.current = null; persistJourneyId(null);
    if (id) { try { await journeyApi.endJourney(id); } catch { /* ignore */ } }
    setJourney(null); setGeoTrackerStatus("idle"); setGeoError(null);
  };

  const isTracking = journey?.active === true;

  const handleFromChange = (from: string) => {
    setTrackerFrom(from);
    setTrackerTo("");
  };

  const handleToChange = (to: string) => {
    setTrackerTo(to);
  };

  const handleSearch = (from: string, to: string, date: string, fromUserLocation?: boolean) => {
    const fromStation = STATIONS.find((s) => s.id === from);
    const toStation = STATIONS.find((s) => s.id === to);
    if (!fromStation || !toStation) return;
    addToHistory({ from, to, fromLabel: fromStation.name, toLabel: toStation.name, date, fromUserLocation });
    setTrackerFrom(from);
    setTrackerTo(to);
    startTrip(from, to);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* ── Hero ── */}
      <section className="relative bg-primary overflow-hidden">
        <div className="absolute inset-0 opacity-10"
          style={{ backgroundImage: "repeating-linear-gradient(45deg, transparent, transparent 40px, rgba(255,255,255,.15) 40px, rgba(255,255,255,.15) 41px)" }}
        />
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-secondary/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-16 -left-16 w-72 h-72 bg-white/5 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 pt-14 pb-10 px-4 text-center text-primary-foreground max-w-4xl mx-auto">
          <div className="flex items-center justify-center mb-5">
            <img src="/logo.png" alt="NRC Logo" className="h-20 w-20 object-contain drop-shadow-xl" />
          </div>

          <div className="flex items-center justify-center gap-2 mb-5 flex-wrap">
            <Badge variant="outline" className="border-primary-foreground/30 text-primary-foreground px-3 py-1 bg-black/20 backdrop-blur-sm">
              <span className="w-2 h-2 rounded-full mr-2 bg-amber-400 animate-pulse" />
              Static Schedule
            </Badge>
            {geoStatus === "granted" && location && (
              <Badge variant="outline" className="border-primary-foreground/30 text-primary-foreground px-3 py-1 bg-black/20 backdrop-blur-sm">
                <MapPin className="w-3 h-3 mr-1.5" />
                {location.city ?? "Location detected"}{location.region ? `, ${location.region}` : ""}
              </Badge>
            )}
            {hasDisruptions && (
              <Badge className="bg-amber-500 text-black border-transparent px-3 py-1">
                <AlertCircle className="w-3 h-3 mr-1.5" />
                {SYSTEM_STATUS.activeDisruptions.length} Active Disruption{SYSTEM_STATUS.activeDisruptions.length > 1 ? "s" : ""}
              </Badge>
            )}
          </div>

          <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight mb-4 leading-tight">
            Plan your journey<br className="hidden sm:block" /> across Nigeria.
          </h1>
          <p className="text-lg md:text-xl text-primary-foreground/80 max-w-2xl mx-auto font-medium mb-8">
            Fast, reliable train schedules for Lagos–Ibadan, Abuja–Kaduna, LAMATA Blue & Red Lines, and more.
          </p>

          <div className="flex items-center justify-center gap-3 flex-wrap mb-10">
            <Link href="/map" className="inline-flex items-center gap-2 bg-secondary text-secondary-foreground font-semibold px-6 py-3 rounded-full shadow-lg hover:bg-secondary/90 transition-colors text-sm">
              <Radio className="w-4 h-4 animate-pulse" /> Live Train Map
            </Link>
            <Link href="/trip" className="inline-flex items-center gap-2 bg-white/10 border border-white/20 text-primary-foreground font-semibold px-6 py-3 rounded-full hover:bg-white/20 transition-colors text-sm backdrop-blur-sm">
              <Navigation className="w-4 h-4" /> Track My Trip
            </Link>
            <Link href="/live-status" className="inline-flex items-center gap-2 bg-white/10 border border-white/20 text-primary-foreground font-semibold px-6 py-3 rounded-full hover:bg-white/20 transition-colors text-sm backdrop-blur-sm">
              <Users className="w-4 h-4" /> Live Status
            </Link>
          </div>
          <div className="max-w-2xl mx-auto" />
        </div>
      </section>

      {/* ── Search Form ── */}
      <div className="px-4 -mt-4 relative z-20">
        <RouteSearchForm onSearch={handleSearch} onFromChange={handleFromChange} onToChange={handleToChange} />
      </div>

      {/* ── Trip Tracker (below search form) ── */}
      <div className="px-4 mt-3 relative z-10 max-w-4xl mx-auto">
        <Card className="shadow-sm border-t-2 border-t-primary/20">
          <CardContent className="p-5 space-y-3">
            {/* Consent checkboxes */}
            <label className="flex items-start gap-2 text-sm cursor-pointer">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} disabled={isTracking} className="mt-0.5 accent-primary" />
              <span>I consent to automatically sharing my location about every two minutes until I stop or arrive.</span>
            </label>
            <label className="flex items-start gap-2 text-sm cursor-pointer">
              <input type="checkbox" checked={autoStop} onChange={(e) => setAutoStop(e.target.checked)} disabled={isTracking} className="mt-0.5 accent-primary" />
              <span>Auto-stop after two GPS fixes within 150 m of destination.</span>
            </label>

            {isTracking && (
              <Button variant="destructive" className="w-full" onClick={endTrip}>
                Stop tracking
              </Button>
            )}

            {geoError && <p className="text-destructive flex items-center gap-1 text-sm"><AlertCircle className="w-4 h-4 shrink-0" /> {geoError}</p>}

            {/* Journey status */}
            {journey && (
              <div className="space-y-3 pt-1 border-t">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <p className="font-bold text-sm">{journey.origin_station} → {journey.destination_station}</p>
                  <Badge className={journey.active ? "bg-green-600 text-white border-transparent" : "bg-muted text-muted-foreground"}>
                    {journey.active ? <><span className="w-1.5 h-1.5 rounded-full bg-white mr-1.5 animate-pulse inline-block" />Live</> : "Ended"}
                  </Badge>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    ["Speed", journey.measured_speed_kmh != null ? `${fmtNum(journey.measured_speed_kmh, 2)} km/h` : "Waiting…"],
                    ["ETA", journey.estimated_time_to_destination_min != null ? fmt(journey.estimated_time_to_destination_min) : "Waiting…"],
                    ["Distance left", journey.distance_to_destination_km != null ? `${fmtNum(journey.distance_to_destination_km, 3)} km` : "Unavailable"],
                    ["GPS accuracy", journey.current_location?.gps_accuracy_m != null ? `±${journey.current_location.gps_accuracy_m.toFixed(0)} m` : "—"],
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
                <p className="text-xs text-muted-foreground">
                  Last updated: {journey.last_updated_at ? new Date(journey.last_updated_at).toLocaleTimeString() : "—"}
                  {journey.active && " · Next update in ~2 min"}
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* ── Matching trains ── */}
        <Card className="shadow-sm mt-3">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-base flex items-center justify-between">
              <span>Matching trains</span>
              {matchStatus === "searching" && <span className="text-xs text-muted-foreground font-normal flex items-center gap-1"><Radio className="w-3 h-3 animate-pulse" /> Searching…</span>}
              {(matchStatus === "found" || matchStatus === "waiting") && <span className="text-xs text-muted-foreground font-normal">Refreshes every 30s</span>}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <p className="text-xs text-muted-foreground mb-4">
              Reports up to 40 minutes old may appear. Reports older than 5 minutes are marked stale and have no live ETA.
            </p>
            <div aria-live="polite">
              {matchStatus === "idle" && <p className="text-sm text-muted-foreground text-center py-4">{toBlueLineId(trackerFrom) ? "Select destination to see matching trains." : trackerFrom ? "Live matching is available for Blue Line routes only." : "Select your route above to see matching trains."}</p>}
              {matchStatus === "searching" && <p className="text-sm text-muted-foreground">Searching…</p>}
              {matchStatus === "error" && <p className="text-sm text-destructive">{matchError}</p>}
              {matchStatus === "waiting" && <p className="text-sm text-muted-foreground">No fresh matching train updates yet.</p>}
              {matchStatus === "found" && matches.map((match) => {
                const isStale = match.location_is_stale;
                const isFarFromRoute = match.is_near_route === false;
                const loc = match.current_location;
                const coords = loc ? `${fmtNum(loc.latitude, 6)}, ${fmtNum(loc.longitude, 6)}` : "Unavailable";
                const etaValue = isStale ? "Unavailable (stale)" : match.estimated_time_to_boarding_min == null ? "Waiting for speed estimate" : `${fmtNum(match.estimated_time_to_boarding_min, 1)} min`;
                const distValue = match.distance_to_boarding_km == null ? "Unavailable" : `${fmtNum(match.distance_to_boarding_km, 3)} km`;
                const speedValue = match.measured_speed_kmh == null ? "Waiting…" : `${fmtNum(match.measured_speed_kmh, 2)} km/h`;
                const noteText = isStale ? "Report is over 5 min old; no live ETA available."
                  : isFarFromRoute ? `GPS is ${fmtNum(match.distance_from_route_km, 3)} km from the Blue Line; ETA may be inaccurate.`
                  : match.estimated_time_to_boarding_min == null ? "ETA appears after a usable speed estimate is available." : "";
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
                    <p className="text-xs text-muted-foreground border-t pt-2">Updated {match.age_seconds}s ago · {match.journey_id.slice(0, 16)}…</p>
                  </article>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="container mx-auto px-4 mt-8 max-w-5xl pb-16">
        {(history.length > 0 || favorites.length > 0) && (
          <div className="mb-10">
            <FavoritesHistoryPanel favorites={favorites} history={history} onClearHistory={clearHistory} onToggleFavorite={toggleFavorite} isFavorite={isFavorite} />
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-10">
          <div className="bg-card border p-6 rounded-xl flex items-start gap-4 shadow-sm">
            <div className="bg-primary/10 p-3 rounded-lg text-primary shrink-0"><Clock className="w-6 h-6" /></div>
            <div>
              <h3 className="font-bold text-base mb-1">Accurate Timings</h3>
              <p className="text-muted-foreground text-sm">Schedule-based timings for all major NRC and LAMATA routes.</p>
            </div>
          </div>
          <div className="bg-card border p-6 rounded-xl flex items-start gap-4 shadow-sm">
            <div className="bg-primary/10 p-3 rounded-lg text-primary shrink-0"><ShieldCheck className="w-6 h-6" /></div>
            <div>
              <h3 className="font-bold text-base mb-1">Official Data</h3>
              <p className="text-muted-foreground text-sm">Based on Nigerian Railway Corporation and LAMATA schedules.</p>
            </div>
          </div>
          <Link href="/map" className="bg-card border p-6 rounded-xl flex items-start gap-4 shadow-sm hover:border-primary hover:shadow-md transition-all">
            <div className="bg-primary/10 p-3 rounded-lg text-primary shrink-0"><Map className="w-6 h-6" /></div>
            <div>
              <h3 className="font-bold text-base mb-1">Live Map</h3>
              <p className="text-muted-foreground text-sm">Track trains in real-time on the interactive map.</p>
            </div>
          </Link>
        </div>

        <div className="mb-10">
          <h2 className="text-xl font-bold mb-1">Lagos LAMATA Rail Lines</h2>
          <p className="text-muted-foreground text-sm mb-5">Urban rail services operated by the Lagos Metropolitan Area Transport Authority.</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="bg-card border rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-shadow">
              <div className="bg-blue-600 text-white px-5 py-4 flex items-center justify-between">
                <div>
                  <span className="font-bold text-lg">Blue Line</span>
                  <span className="ml-2 text-blue-100 text-sm">Marina – Okokomaiko</span>
                </div>
                <span className="bg-white/20 text-white text-xs font-semibold px-2 py-1 rounded-full">16 Stations · 37 km</span>
              </div>
              <div className="p-4">
                <div className="flex flex-wrap gap-1.5 mb-4">
                  {["Marina","National Theatre","Iganmu","Alaka","Surulere","Ojuelegba","Itire","Kilo","Ijesha","Oshodi","Isolo","Ikotun","Igando","Festac","Iyana-Iba","Okokomaiko"].map((s) => (
                    <span key={s} className="text-xs bg-blue-50 border border-blue-200 text-blue-800 px-2 py-0.5 rounded-full">{s}</span>
                  ))}
                </div>
                <a href="/results?from=marina-blue&to=okokomaiko" className="flex items-center gap-2 text-sm font-semibold text-blue-600 hover:text-blue-800 transition-colors">
                  Search Blue Line <ArrowRight className="w-4 h-4" />
                </a>
              </div>
            </div>
            <div className="bg-card border rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-shadow">
              <div className="bg-red-600 text-white px-5 py-4 flex items-center justify-between">
                <div>
                  <span className="font-bold text-lg">Red Line</span>
                  <span className="ml-2 text-red-100 text-sm">Agbado – Marina</span>
                </div>
                <span className="bg-white/20 text-white text-xs font-semibold px-2 py-1 rounded-full">8 Stations · 37 km</span>
              </div>
              <div className="p-4">
                <div className="flex flex-wrap gap-1.5 mb-4">
                  {["Agbado","Iju","Agege","Ikeja","Mushin","Yaba","Ebute Metta","Marina"].map((s) => (
                    <span key={s} className="text-xs bg-red-50 border border-red-200 text-red-800 px-2 py-0.5 rounded-full">{s}</span>
                  ))}
                </div>
                <a href="/results?from=agbado&to=marina-red" className="flex items-center gap-2 text-sm font-semibold text-red-600 hover:text-red-800 transition-colors">
                  Search Red Line <ArrowRight className="w-4 h-4" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
