import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CompareUser } from '@/types/api';
import { formatNumber } from '@/lib/utils';

interface Metric {
  label: string;
  user1: number;
  user2: number;
}

export function CompareBar({ user1, user2 }: { user1: CompareUser; user2: CompareUser }) {
  const metrics: Metric[] = [
    { label: 'Followers', user1: user1.profile.followers, user2: user2.profile.followers },
    { label: 'Following', user1: user1.profile.following, user2: user2.profile.following },
    { label: 'Original repos', user1: user1.originalRepositories, user2: user2.originalRepositories },
    { label: 'Stars', user1: user1.totalStars, user2: user2.totalStars },
    { label: 'Forks', user1: user1.totalForks, user2: user2.totalForks },
    { label: 'Events (30d)', user1: user1.activity.eventsLast30Days, user2: user2.activity.eventsLast30Days },
  ];

  const data = metrics.map((metric) => {
    const max = Math.max(metric.user1, metric.user2, 1);
    return {
      ...metric,
      user1Pct: Math.round((metric.user1 / max) * 100),
      user2Pct: Math.round((metric.user2 / max) * 100),
    };
  });

  return (
    <div>
      <div className="h-72" role="img" aria-label="Comparison bar chart normalized per metric.">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              domain={[0, 100]}
              tickFormatter={(value: number) => `${value}%`}
              tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: 'hsl(var(--secondary) / 0.4)' }}
              contentStyle={{
                backgroundColor: 'hsl(var(--popover))',
                border: '1px solid hsl(var(--border))',
                borderRadius: 10,
                fontSize: 12,
              }}
              formatter={(value: number, name: string) => {
                const metric = data.find((entry) => entry.label === name);
                if (!metric) return [`${value}%`, name];
                const actual = name === user1.username ? metric.user1 : metric.user2;
                return [`${formatNumber(actual)} (${value}% of pair max)`, name];
              }}
            />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            <Bar dataKey="user1Pct" name={user1.username} fill="#8b5cf6" radius={[4, 4, 0, 0]} />
            <Bar dataKey="user2Pct" name={user2.username} fill="#3b82f6" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground">
        Bars are normalized to the larger value of each metric so different scales remain readable. Hover for
        actual values.
      </p>
    </div>
  );
}
