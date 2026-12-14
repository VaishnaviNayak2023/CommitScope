import { Badge } from '@/components/common/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/common/card';
import { ScoreGauge } from '@/components/common/score-gauge';
import { cn } from '@/lib/utils';
import type { ActivityScore } from '@/types/api';

function confidenceVariant(confidence: ActivityScore['confidence']) {
  if (confidence === 'high') return 'success' as const;
  if (confidence === 'medium') return 'warning' as const;
  return 'destructive' as const;
}

export function ScorePanel({ score }: { score: ActivityScore }) {
  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
        <div>
          <CardTitle className="flex flex-wrap items-center gap-2">
            GitHub Activity Score
            <Badge variant="outline" className="font-normal">
              Not a skill rating
            </Badge>
          </CardTitle>
          <p className="mt-1 text-sm text-muted-foreground">
            A transparent, weighted view of public GitHub signals.
          </p>
        </div>
        <Badge variant={confidenceVariant(score.confidence)}>{score.confidence} confidence</Badge>
      </CardHeader>
      <CardContent>
        <div className="grid gap-6 lg:grid-cols-[200px_1fr] lg:items-start">
          <div className="flex flex-col items-center gap-3">
            <ScoreGauge score={score.score} grade={score.grade} />
            <div className="text-center text-xs text-muted-foreground">
              <p className="font-semibold text-foreground">Band {score.band}</p>
              <p className="mt-0.5 max-w-[190px] leading-relaxed">{score.confidenceLabel}</p>
            </div>
          </div>

          <div className="space-y-3.5">
            {score.components.map((component) => {
              const percent = component.max > 0 ? (component.score / component.max) * 100 : 0;
              return (
                <div key={component.key} title={component.description}>
                  <div className="mb-1 flex items-baseline justify-between gap-3">
                    <span className="text-xs font-medium">{component.label}</span>
                    <span className="text-[11px] tabular-nums text-muted-foreground">
                      {component.score.toFixed(1)} / {component.max}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-secondary">
                    <div
                      className={cn(
                        'h-full rounded-full transition-[width] duration-700',
                        percent >= 70
                          ? 'bg-gradient-to-r from-emerald-500 to-emerald-400'
                          : percent >= 40
                            ? 'bg-gradient-to-r from-violet-500 to-blue-500'
                            : 'bg-gradient-to-r from-amber-500 to-orange-500',
                      )}
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{component.evidence}</p>
                </div>
              );
            })}
          </div>
        </div>

        <details className="group mt-6 rounded-lg border border-border/70 bg-secondary/20">
          <summary className="cursor-pointer list-none px-4 py-3 text-xs font-semibold text-foreground">
            How this score works <span className="ml-1 font-normal text-muted-foreground">(methodology and limits)</span>
          </summary>
          <div className=" space-y-3 border-t border-border/60 px-4 py-4">
            <p className="text-xs leading-relaxed text-muted-foreground">{score.methodology.summary}</p>
            <ul className="space-y-1.5 text-xs leading-relaxed text-muted-foreground">
              {score.notes.map((note) => (
                <li key={note} className="flex gap-2">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-primary" />
                  <span>{note}</span>
                </li>
              ))}
            </ul>
            <p className="text-[11px] text-muted-foreground/80">Scoring model v{score.methodology.version}</p>
          </div>
        </details>
      </CardContent>
    </Card>
  );
}
