import { useState, useEffect, useCallback } from "react";
import { journeyApi, type MatchingJourney } from "@/lib/journeyApi";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, Users, Radio, Info } from "lucide-react";

function fmtNum(v: number | null | undefined, decimals = 2): string {
  if (v == null) return "Unavailable";
  return v.toLocaleString(undefined, { maximumFractionDigits: decimals });
}

const POLL_INTERVAL = 30_000;

export default function LiveStatusPage() {
  const [matches, setMatches] = useState<MatchingJourney[]>([]);
  const [status, setStatus] = useState<"loading" | "found" | "empty" | "error">("loading");
  const [errorMsg, setErrorMsg] = useState("");

  const fetchAll = useCallback(async () => {
    try {
      // BL-MAR → BL-OKO covers the full Blue Line — returns all active journeys on it
      const data = await journeyApi.getMatchingJourneys("BL-MAR", "BL-OKO");
      setMatches(data.matches);
      setStatus(data.matches.length > 0 ? "found" : "empty");
    } catch (e: unknown) {
      setErrorMsg((e as Error).message);
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    fetchAll();
    const id = setInterval(fetchAll, POLL_INTERVAL);
    return () => clearInterval(id);
  }, [fetchAll]);

  return (
    <div className="min-h-screen bg-gray-50 pb-20 pt-8">
      <div className="container mx-auto px-4 max-w-2xl">
        <div className="mb-6">
          <h1 className="text-3xl font-extrabold tracking-tight mb-1 flex items-center gap-2">
            <Users className="w-7 h-7 text-primary" /> Live Train Status
          </h1>
          <p className="text-muted-foreground text-sm">
            Real-time train progress shared by passengers on the Blue Line.
          </p>
        </div>

        <Card className="shadow-sm">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-base flex items-center justify-between">
              <span>Active trains</span>
              {status === "loading" && (
                <span className="text-xs text-muted-foreground font-normal flex items-center gap-1">
                  <Radio className="w-3 h-3 animate-pulse" /> Loading...
                </span>
              )}
              {status === "found" && (
                <span className="text-xs text-muted-foreground font-normal">{matches.length} active · refreshes every 30s</span>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div aria-live="polite">
              {status === "loading" && (
                <p className="text-sm text-muted-foreground py-6 text-center">Fetching live trains...</p>
              )}
              {status === "error" && (
                <p className="text-sm text-destructive py-4">{errorMsg}</p>
              )}
              {status === "empty" && (
                <p className="text-sm text-muted-foreground py-6 text-center">No active trains being tracked right now.</p>
              )}

              {status === "found" && matches.map((match) => {
                const isStale = match.location_is_stale;
                const isFarFromRoute = match.is_near_route === false;
                const loc = match.current_location;
                const coords = loc ? `${fmtNum(loc.latitude, 6)}, ${fmtNum(loc.longitude, 6)}` : "Unavailable";
                const speedValue = match.measured_speed_kmh == null ? "Waiting..." : `${fmtNum(match.measured_speed_kmh, 2)} km/h`;
                const noteText = isStale
                  ? "Report is over 5 min old; position may be outdated."
                  : isFarFromRoute
                  ? `GPS is ${fmtNum(match.distance_from_route_km, 3)} km from the Blue Line.`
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
                        {isStale ? "Stale" : isFarFromRoute ? "GPS off-route" : "Live"}
                      </Badge>
                    </div>
                    <div className="grid grid-cols-2 gap-2 mb-3">
                      {[
                        ["Latest GPS", coords],
                        ["Measured speed", speedValue],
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
          Keep this page open for live updates. Station coordinates are approximate.
        </p>
      </div>
    </div>
  );
}
