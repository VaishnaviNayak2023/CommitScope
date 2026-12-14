import { AlertTriangle, ArrowUpRight, Info, TrendingUp } from 'lucide-react';
import type { Insight } from '@/types/api';
import { Card } from '@/components/common/card';
import { cn } from '@/lib/utils';

const toneStyles = {
  positive: {
    icon: TrendingUp,
    iconClass: 'text-success bg-success/10 border-success/20',
  },
  neutral: {
    icon: Info,
    iconClass: 'text-accent bg-accent/10 border-accent/20',
  },
  caution: {
    icon: AlertTriangle,
    iconClass: 'text-warning bg-warning/10 border-warning/20',
  },
} as const;

export function InsightsList({ insights }: { insights: Insight[] }) {
  if (insights.length === 0) return null;

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {insights.map((insight) => {
        const style = toneStyles[insight.tone];
        const Icon = style.icon;
        return (
          <Card
            key={insight.key}
            className="p-4 transition-colors hover:border-primary/25"
          >
            <div className="flex gap-3">
              <span
                className={cn(
                  'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border',
                  style.iconClass,
                )}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold leading-snug">{insight.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{insight.description}</p>
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
}

export function InsightLink({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
    >
      {label} <ArrowUpRight className="h-3 w-3" />
    </a>
  );
}
