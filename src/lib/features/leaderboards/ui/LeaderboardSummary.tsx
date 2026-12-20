import { Card, CardContent } from '@/components/ui';
import { Trophy } from 'lucide-react';
import { formatNumber } from '@/lib/utils';
import type { LeaderboardSummaryInput } from '../featureTypes';

export type LeaderboardSummaryProps = LeaderboardSummaryInput;

export function LeaderboardSummary({ entries, title, isLoading = false }: LeaderboardSummaryProps) {
  return <Card className="bg-white/90 backdrop-blur-sm border-0 shadow-xl"><CardContent className="p-3">
    <div className="font-semibold text-sm mb-2 flex items-center gap-1 text-wine"><Trophy className="h-4 w-4" />{title}</div>
    {isLoading ? <div className="text-xs text-muted-foreground">Loading...</div> : entries.length === 0 ? <div className="text-xs text-muted-foreground">No data</div> : <div className="space-y-1">
      {entries.map((entry, index) => <div key={entry.id} className="flex flex-wrap justify-between gap-2 text-xs lg:flex-nowrap lg:gap-0"><span className="min-w-0 break-words lg:truncate lg:max-w-[100px]">{index + 1}. {entry.companyName}</span><span className="font-medium">{formatNumber(entry.value, { currency: true, decimals: 0 })}</span></div>)}
    </div>}
  </CardContent></Card>;
}
