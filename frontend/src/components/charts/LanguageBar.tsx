import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { LanguageStat } from '@/types/api';
import { formatBytes, formatPercent, languageColor } from '@/lib/utils';

interface BarTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: LanguageStat }>;
}

function BarTooltip({ active, payload }: BarTooltipProps) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="chart-tooltip">
      <p className="font-semibold text-foreground">{item.language}</p>
      <p className="mt-1 text-muted-foreground">
        {formatPercent(item.percentage)} of bytes · {formatBytes(item.bytes)}
      </p>
      <p className="text-muted-foreground">
        Appears in {item.repositories} repositories ({formatPercent(item.repositoryPercentage, 0)})
      </p>
    </div>
  );
}

export function LanguageBar({ languages }: { languages: LanguageStat[] }) {
  if (languages.length === 0) {
    return (
      <div className="flex h-56 items-center justify-center rounded-xl border border-dashed border-border/70 text-sm text-muted-foreground">
        No language byte data available.
      </div>
    );
  }

  const data = languages.slice(0, 9);
  const height = Math.max(260, data.length * 40);

  return (
    <div style={{ height }} role="img" aria-label="Horizontal bar chart of language byte shares.">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 24, bottom: 4, left: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={false} />
          <XAxis
            type="number"
            domain={[0, 100]}
            tickFormatter={(value: number) => `${value}%`}
            tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="language"
            width={104}
            tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip content={<BarTooltip />} cursor={{ fill: 'hsl(var(--secondary) / 0.4)' }} />
          <Bar dataKey="percentage" radius={[0, 6, 6, 0]} barSize={16}>
            {data.map((item) => (
              <Cell key={item.language} fill={languageColor(item.language)} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
