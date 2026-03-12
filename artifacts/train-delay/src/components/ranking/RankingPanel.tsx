import { useState } from "react";
import { useDelayRankingData } from "@/hooks/use-delays";
import { RankingItem } from "./RankingItem";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MapPin, Train, AlertTriangle } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";

export function RankingPanel() {
  const [activeTab, setActiveTab] = useState<'station' | 'line'>('line');
  const { data: rankingData, isLoading, isError } = useDelayRankingData(activeTab);

  return (
    <div className="flex flex-col h-full bg-background/50">
      <div className="p-4 md:p-6 border-b border-border/40 shrink-0">
        <h2 className="text-xl font-bold flex items-center gap-2 mb-4">
          <AlertTriangle className="h-5 w-5 text-orange-500" />
          遅延ワーストランキング
        </h2>
        
        <Tabs 
          value={activeTab} 
          onValueChange={(val) => setActiveTab(val as 'station' | 'line')}
          className="w-full"
        >
          <TabsList className="grid w-full grid-cols-2 bg-muted/50 p-1">
            <TabsTrigger value="line" className="rounded-md data-[state=active]:bg-card data-[state=active]:shadow-sm transition-all">
              <Train className="w-4 h-4 mr-2" />
              路線別
            </TabsTrigger>
            <TabsTrigger value="station" className="rounded-md data-[state=active]:bg-card data-[state=active]:shadow-sm transition-all">
              <MapPin className="w-4 h-4 mr-2" />
              駅別
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <ScrollArea className="flex-1 px-4 md:px-6 pt-4 pb-20 lg:pb-6">
        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex gap-4 p-4 rounded-xl border border-border/50 bg-card">
                <Skeleton className="h-10 w-10 rounded-full shrink-0" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-5 w-2/3" />
                  <Skeleton className="h-4 w-1/3" />
                  <div className="grid grid-cols-2 gap-2 pt-2">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-full" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : isError ? (
          <div className="text-center py-10 px-4 text-muted-foreground">
            <AlertTriangle className="h-10 w-10 text-red-500/50 mx-auto mb-3" />
            <p>ランキングデータの取得に失敗しました。</p>
          </div>
        ) : rankingData && rankingData.length > 0 ? (
          <div className="pb-4">
            {rankingData.map((item, index) => (
              <RankingItem key={`${activeTab}-${item.name}`} item={item} index={index} />
            ))}
          </div>
        ) : (
          <div className="text-center py-12 px-4 text-muted-foreground">
            <Train className="h-12 w-12 text-muted mx-auto mb-4" />
            <p>遅延データがありません。</p>
            <p className="text-sm mt-1">平和な一日です🕊️</p>
          </div>
        )}
      </ScrollArea>
    </div>
  );
}
