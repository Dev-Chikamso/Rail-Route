import { STATIONS, SYSTEM_STATUS } from "@/lib/data";
import { RouteSearchForm } from "@/components/RouteSearchForm";
import { FavoritesHistoryPanel, useFavoritesHistory } from "@/components/FavoritesHistory";
import { Clock, ShieldCheck, Map, ArrowRight, Radio, MapPin, Train, Navigation, Users, Zap, TrendingUp, AlertCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Link } from "wouter";
import { useGeolocation } from "@/hooks/useGeolocation";

const STATS = [
  { label: "Train Routes", value: "35+", icon: Train },
  { label: "Stations", value: "44", icon: MapPin },
  { label: "Daily Services", value: "28", icon: Clock },
  { label: "Lines Active", value: "6", icon: Zap },
];

const POPULAR_ROUTES = [
  { from: "marina-blue", to: "okokomaiko", fl: "Marina", tl: "Okokomaiko", line: "Blue", color: "blue" },
  { from: "agbado", to: "marina-red", fl: "Agbado", tl: "Marina", line: "Red", color: "red" },
  { from: "iddo", to: "ibadan", fl: "Lagos", tl: "Ibadan", line: "NRC", color: "green" },
  { from: "idu", to: "kaduna", fl: "Abuja", tl: "Kaduna", line: "SGR", color: "purple" },
];

const LINE_COLORS: Record<string, string> = {
  blue: "bg-blue-600",
  red: "bg-red-600",
  green: "bg-green-700",
  purple: "bg-purple-700",
};

export default function SearchPage() {
  const { favorites, history, addToHistory, toggleFavorite, isFavorite, clearHistory } = useFavoritesHistory();
  const { status: geoStatus, location } = useGeolocation();
  const hasDisruptions = SYSTEM_STATUS.activeDisruptions.length > 0;

  const handleSearch = (from: string, to: string, date: string, fromUserLocation?: boolean) => {
    const fromStation = STATIONS.find((s) => s.id === from);
    const toStation = STATIONS.find((s) => s.id === to);
    if (!fromStation || !toStation) return;
    addToHistory({ from, to, fromLabel: fromStation.name, toLabel: toStation.name, date, fromUserLocation });
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* ── Hero ── */}
      <section className="relative bg-primary overflow-hidden">
        {/* Background pattern */}
        <div className="absolute inset-0 opacity-10"
          style={{ backgroundImage: "repeating-linear-gradient(45deg, transparent, transparent 40px, rgba(255,255,255,.15) 40px, rgba(255,255,255,.15) 41px)" }}
        />
        {/* Glow blobs */}
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-secondary/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-16 -left-16 w-72 h-72 bg-white/5 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 pt-14 pb-10 px-4 text-center text-primary-foreground max-w-4xl mx-auto">
          {/* Logo + badges */}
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

          {/* CTA buttons */}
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

          {/* Stats row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-2xl mx-auto">
            {STATS.map(({ label, value, icon: Icon }) => (
              <div key={label} className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-xl p-3 text-center">
                <Icon className="w-5 h-5 mx-auto mb-1 text-secondary" />
                <div className="text-2xl font-extrabold">{value}</div>
                <div className="text-xs text-primary-foreground/70">{label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Search Form ── */}
      <div className="px-4 -mt-4 relative z-20">
        <RouteSearchForm onSearch={handleSearch} />
      </div>

      <div className="container mx-auto px-4 mt-8 max-w-5xl pb-16">

        {/* Favorites / History */}
        {(history.length > 0 || favorites.length > 0) && (
          <div className="mb-10">
            <FavoritesHistoryPanel favorites={favorites} history={history} onClearHistory={clearHistory} onToggleFavorite={toggleFavorite} isFavorite={isFavorite} />
          </div>
        )}

        {/* Popular Routes */}
        <div className="mb-10">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="w-5 h-5 text-primary" />
            <h2 className="text-xl font-bold">Popular Routes</h2>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {POPULAR_ROUTES.map(({ from, to, fl, tl, line, color }) => (
              <a key={`${from}-${to}`} href={`/results?from=${from}&to=${to}`}
                className="bg-card border rounded-xl p-4 hover:border-primary hover:shadow-md transition-all group">
                <div className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full text-white mb-3 ${LINE_COLORS[color]}`}>
                  {line}
                </div>
                <div className="flex items-center gap-2 text-sm font-semibold flex-wrap">
                  <span>{fl}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-muted-foreground shrink-0 group-hover:text-primary transition-colors" />
                  <span>{tl}</span>
                </div>
              </a>
            ))}
          </div>
        </div>

        {/* Feature cards */}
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

        {/* LAMATA Lines */}
        <div className="mb-10">
          <h2 className="text-xl font-bold mb-1">Lagos LAMATA Rail Lines</h2>
          <p className="text-muted-foreground text-sm mb-5">Urban rail services operated by the Lagos Metropolitan Area Transport Authority.</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Blue Line */}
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
            {/* Red Line */}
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

        {/* Trip Tracker promo */}
        <div className="bg-gradient-to-r from-primary to-emerald-700 rounded-2xl p-6 text-primary-foreground flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-lg">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Navigation className="w-5 h-5 text-secondary" />
              <span className="font-bold text-lg">Live Trip Tracker</span>
              <Badge className="bg-secondary text-secondary-foreground border-transparent text-xs">New</Badge>
            </div>
            <p className="text-primary-foreground/80 text-sm max-w-md">
              Share your real-time GPS location while travelling so other passengers can see live train speed and ETA.
            </p>
          </div>
          <div className="flex gap-2 shrink-0">
            <Link href="/trip" className="bg-white text-primary font-bold px-5 py-2.5 rounded-full text-sm hover:bg-white/90 transition-colors">
              Start Trip
            </Link>
            <Link href="/live-status" className="bg-white/15 border border-white/25 text-primary-foreground font-semibold px-5 py-2.5 rounded-full text-sm hover:bg-white/25 transition-colors">
              View Status
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
