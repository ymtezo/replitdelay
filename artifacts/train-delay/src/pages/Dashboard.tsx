import { useState } from "react";
import { Header } from "@/components/layout/Header";
import { DelayMap } from "@/components/map/DelayMap";
import { RankingPanel } from "@/components/ranking/RankingPanel";
import { MapIcon, BarChart3 } from "lucide-react";
import { cn } from "@/lib/utils";

export function Dashboard() {
  const [mobileView, setMobileView] = useState<'map' | 'ranking'>('map');

  return (
    <div className="flex flex-col h-[100dvh] w-full bg-background overflow-hidden dark text-foreground">
      <Header />
      
      <main className="flex-1 flex flex-col lg:flex-row overflow-hidden relative">
        
        {/* Mobile View Toggle */}
        <div className="lg:hidden flex p-2 bg-card border-b border-border gap-2 shrink-0 z-20 shadow-md">
          <button 
            onClick={() => setMobileView('map')}
            className={cn(
              "flex-1 flex items-center justify-center py-2.5 px-4 rounded-lg font-medium text-sm transition-all",
              mobileView === 'map' 
                ? "bg-primary text-primary-foreground shadow-lg shadow-primary/20" 
                : "bg-muted text-muted-foreground hover:bg-muted/80"
            )}
          >
            <MapIcon className="mr-2 h-4 w-4"/> マップ
          </button>
          <button 
            onClick={() => setMobileView('ranking')}
            className={cn(
              "flex-1 flex items-center justify-center py-2.5 px-4 rounded-lg font-medium text-sm transition-all",
              mobileView === 'ranking' 
                ? "bg-primary text-primary-foreground shadow-lg shadow-primary/20" 
                : "bg-muted text-muted-foreground hover:bg-muted/80"
            )}
          >
            <BarChart3 className="mr-2 h-4 w-4"/> ランキング
          </button>
        </div>

        {/* Map Area */}
        <div className={cn(
          "flex-1 relative lg:flex h-full", 
          mobileView === 'map' ? 'block' : 'hidden'
        )}>
          <DelayMap />
          
          {/* Subtle overlay shadow to blend map edges into dark theme on desktop */}
          <div className="hidden lg:block pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-background to-transparent z-[15]"></div>
        </div>

        {/* Ranking Panel Area */}
        <div className={cn(
          "w-full lg:w-[420px] xl:w-[480px] h-full shrink-0 border-l border-border bg-card/95 backdrop-blur-xl z-20 flex flex-col",
          mobileView === 'ranking' ? 'block' : 'hidden lg:flex'
        )}>
          <RankingPanel />
        </div>
        
      </main>
    </div>
  );
}
