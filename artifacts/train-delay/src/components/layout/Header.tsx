import { RefreshCcw, TrainTrack, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useUpdateDelays, useDelaysData } from "@/hooks/use-delays";
import { formatDistanceToNow } from "date-fns";
import { ja } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";

export function Header() {
  const { mutate: updateDelays, isPending } = useUpdateDelays();
  const { data: delays } = useDelaysData();
  const { toast } = useToast();

  const handleRefresh = () => {
    updateDelays(undefined, {
      onSuccess: (result) => {
        toast({
          title: "データを更新しました",
          description: result.message || `${result.fetchedCount}件の最新情報を取得しました。`,
        });
      },
      onError: () => {
        toast({
          title: "更新エラー",
          description: "データの取得に失敗しました。時間をおいて再試行してください。",
          variant: "destructive",
        });
      }
    });
  };

  const latestFetch = delays && delays.length > 0 
    ? new Date(Math.max(...delays.map(d => new Date(d.fetchedAt).getTime())))
    : null;

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="flex h-16 items-center px-4 md:px-6 w-full justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-red-500 to-orange-600 shadow-lg shadow-red-500/20">
            <TrainTrack className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg md:text-xl font-bold tracking-tight delay-gradient-text">
              鉄道遅延マップ
            </h1>
            <p className="text-xs text-muted-foreground hidden sm:block">
              Japan Railway Delay Tracker
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {latestFetch && (
            <div className="hidden md:flex items-center text-xs text-muted-foreground bg-muted/50 px-3 py-1.5 rounded-full">
              <Clock className="mr-1.5 h-3.5 w-3.5" />
              最終更新: {formatDistanceToNow(latestFetch, { addSuffix: true, locale: ja })}
            </div>
          )}
          
          <Button 
            onClick={handleRefresh} 
            disabled={isPending}
            variant="outline"
            size="sm"
            className="group border-border/50 hover:bg-primary/10 hover:text-primary hover:border-primary/50 transition-all duration-300"
          >
            <RefreshCcw className={`mr-2 h-4 w-4 ${isPending ? 'animate-spin' : 'group-hover:rotate-180 transition-transform duration-500'}`} />
            {isPending ? '更新中...' : '最新データを取得'}
          </Button>
        </div>
      </div>
    </header>
  );
}
