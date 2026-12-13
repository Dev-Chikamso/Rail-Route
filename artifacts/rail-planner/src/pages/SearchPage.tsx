import { STATIONS } from "@/lib/data";
import { RouteSearchForm } from "@/components/RouteSearchForm";
import { FavoritesHistoryPanel, useFavoritesHistory } from "@/components/FavoritesHistory";

export default function SearchPage() {
  const { favorites, history, addToHistory, toggleFavorite, isFavorite, clearHistory } = useFavoritesHistory();

  const handleSearch = (from: string, to: string, date: string, fromUserLocation?: boolean) => {
    const fromStation = STATIONS.find((s) => s.id === from);
    const toStation = STATIONS.find((s) => s.id === to);
    if (!fromStation || !toStation) return;
    addToHistory({ from, to, fromLabel: fromStation.name, toLabel: toStation.name, date, fromUserLocation });
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-12">
      <section className="bg-primary pt-16 pb-24 px-4 text-center text-primary-foreground relative overflow-hidden">
        <div className="absolute inset-0 bg-primary/95" />
        <div className="relative z-10 max-w-3xl mx-auto">
          <div className="flex items-center justify-center mb-6">
            <img src="/logo.png" alt="NRC Logo" className="h-20 w-20 object-contain drop-shadow-lg" />
          </div>
          <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight mb-4 leading-tight">
            Plan your journey across Nigeria.
          </h1>
          <p className="text-lg md:text-xl text-primary-foreground/80 max-w-2xl mx-auto font-medium">
            Fast, reliable train schedules for Lagos–Ibadan, Abuja–Kaduna, and more.
          </p>
        </div>
      </section>

      <div className="px-4">
        <RouteSearchForm onSearch={handleSearch} />
      </div>

      {(history.length > 0 || favorites.length > 0) && (
        <div className="container mx-auto px-4 mt-8 max-w-5xl">
          <FavoritesHistoryPanel
            favorites={favorites}
            history={history}
            onClearHistory={clearHistory}
            onToggleFavorite={toggleFavorite}
            isFavorite={isFavorite}
          />
        </div>
      )}
    </div>
  );
}
