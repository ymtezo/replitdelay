import { motion } from "framer-motion";
import { DelayRankingItem } from "@/lib/api-client-react/src/generated/api.schemas";
import { Clock, AlertCircle, TrendingUp, TrainFront } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface RankingItemProps {
  item: DelayRankingItem;
  index: number;
}

export function RankingItem({ item, index }: RankingItemProps) {
  // Setup medal colors for top 3
  const isTop3 = item.rank <= 3;
  const rankColors = {
    1: "bg-gradient-to-br from-yellow-300 to-yellow-600 text-yellow-950 shadow-yellow-500/30",
    2: "bg-gradient-to-br from-slate-300 to-slate-500 text-slate-900 shadow-slate-500/30",
    3: "bg-gradient-to-br from-amber-500 to-amber-700 text-amber-950 shadow-amber-600/30",
  };
  
  const rankStyle = isTop3 
    ? rankColors[item.rank as keyof typeof rankColors] 
    : "bg-muted text-muted-foreground";

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05, duration: 0.3 }}
      className="group relative flex flex-col p-4 mb-3 rounded-xl border border-border/50 bg-card hover:bg-muted/30 hover:border-border transition-all duration-300 shadow-sm hover:shadow-md"
    >
      <div className="flex items-start gap-4">
        {/* Rank Badge */}
        <div className={`flex items-center justify-center w-10 h-10 rounded-full font-bold shadow-lg shrink-0 text-lg ${rankStyle}`}>
          {item.rank}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2 mb-1">
            <h4 className="font-bold text-base truncate group-hover:text-primary transition-colors">
              {item.name}
            </h4>
            <Badge variant="outline" className="shrink-0 bg-background">
              {item.companyName}
            </Badge>
          </div>

          <div className="grid grid-cols-2 gap-x-2 gap-y-1 mt-3">
            <div className="flex items-center gap-1.5 text-sm">
              <TrendingUp className="w-4 h-4 text-orange-400" />
              <span className="text-muted-foreground">頻度:</span>
              <span className="font-semibold text-foreground">{item.delayCount}回</span>
            </div>
            
            {item.avgDelayMinutes && (
              <div className="flex items-center gap-1.5 text-sm">
                <Clock className="w-4 h-4 text-red-400" />
                <span className="text-muted-foreground">平均:</span>
                <span className="font-semibold text-foreground">{Math.round(item.avgDelayMinutes)}分</span>
              </div>
            )}
          </div>

          {item.recentCauses && item.recentCauses.length > 0 && (
            <div className="mt-3 pt-3 border-t border-border/50 flex items-start gap-1.5">
              <AlertCircle className="w-4 h-4 text-yellow-500 shrink-0 mt-0.5" />
              <div className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                <span className="font-medium text-foreground/80 mr-1">主な原因:</span>
                {item.recentCauses.join("、")}
              </div>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
