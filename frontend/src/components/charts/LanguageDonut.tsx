import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import type { LanguageStat } from '@/types/api';
import { formatBytes, formatPercent, languageColor } from '@/lib/utils';

interface DonutDatum {
  name: string;
  bytes: number;
  percentage: number;
  repositories: number;
  color: string;
}

interface DonutTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: DonutDatum }>;
}

function DonutTooltip({ active, payload }: DonutTooltipProps) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="chart-tooltip">
      <p className="font-semibold text-foreground">{item.name}</p>
      <p className="mt-1 text-muted-foreground">
        {formatPercent(item.percentage)} of bytes · {formatBytes(item.bytes)}
      </p>
      <p className="text-muted-foreground">{item.repositories} repositories</p>
    </div>
  );
}

export function LanguageDonut({
  languages,
  height = 260,
}: {
  languages: LanguageStat[];
  height?: number;
}) {
  if (languages.length === 0) {
    return (
      <div className="flex h-56 items-center justify-center rounded-xl border border-dashed border-border/70 text-sm text-muted-foreground">
        No language byte data available.
      </div>
    );
  }

  const top = languages.slice(0, 7);
  const rest = languages.slice(7);
  const data: DonutDatum[] = top.map((language) => ({
    name: language.language,
    bytes: language.bytes,
    percentage: language.percentage,
    repositories: language.repositories,
    color: languageColor(language.language),
  }));

  if (rest.length > 0) {
    const bytes = rest.reduce((sum, language) => sum + language.bytes, 0);
    data.push({
      name: `Other (${rest.length})`,
      bytes,
      percentage: rest.reduce((sum, language) => sum + language.percentage, 0),
      repositories: rest.reduce((sum, language) => sum + language.repositories, 0),
      color: '#64748b',
    });
  }

  const totalBytes = data.reduce((sum, item) => sum + item.bytes, 0);
  const primary = data[0];

  return (
    <div>
      <p className="sr-only">
        {`Language byte distribution. ${primary?.name ?? 'No language'} leads with ${formatPercent(primary?.percentage ?? 0)} of ${formatBytes(totalBytes)} analyzed bytes. The legend lists every language with its share.`}
      </p>
      <div className="relative" style={{ height }} ref={(node) => { if (node) node.inert = true; }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="bytes"
              nameKey="name"
              innerRadius="62%"
              outerRadius="88%"
              paddingAngle={2}
              stroke="hsl(var(--card))"
              strokeWidth={2}
            >
              {data.map((item) => (
                <Cell key={item.name} fill={item.color} />
              ))}
            </Pie>
            <Tooltip content={<DonutTooltip />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-bold">{formatBytes(totalBytes)}</span>
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground">analyzed bytes</span>
        </div>
      </div>
      <ul className="mt-4 grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-2">
        {data.map((item) => (
          <li key={item.name} className="flex items-center justify-between gap-2 text-xs">
            <span className="flex min-w-0 items-center gap-2">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
              <span className="truncate text-muted-foreground">{item.name}</span>
            </span>
            <span className="shrink-0 font-medium tabular-nums">{formatPercent(item.percentage)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
