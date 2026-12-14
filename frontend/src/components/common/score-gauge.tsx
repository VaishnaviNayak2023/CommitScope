import { useId } from 'react';
import { cn } from '@/lib/utils';
import { clamp } from '@/lib/utils';

interface ScoreGaugeProps {
  score: number;
  grade?: string;
  size?: number;
  strokeWidth?: number;
  showGrade?: boolean;
  className?: string;
}

function colorForScore(score: number): { from: string; to: string; text: string } {
  if (score >= 70) return { from: '#34d399', to: '#10b981', text: 'text-emerald-400' };
  if (score >= 50) return { from: '#60a5fa', to: '#3b82f6', text: 'text-blue-400' };
  if (score >= 30) return { from: '#fbbf24', to: '#f59e0b', text: 'text-amber-400' };
  return { from: '#fb7185', to: '#f43f5e', text: 'text-rose-400' };
}

export function ScoreGauge({
  score,
  grade,
  size = 176,
  strokeWidth = 12,
  showGrade = true,
  className,
}: ScoreGaugeProps) {
  const safeScore = clamp(Math.round(score), 0, 100);
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (safeScore / 100) * circumference;
  const gradientId = `score-${useId().replace(/:/g, '')}`;
  const color = colorForScore(safeScore);

  return (
    <div
      className={cn('relative inline-flex items-center justify-center', className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={`GitHub Activity Score: ${safeScore} out of 100${grade ? `, ${grade}` : ''}`}
    >
      <svg width={size} height={size} className="-rotate-90 transform">
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={color.from} />
            <stop offset="100%" stopColor={color.to} />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-secondary"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={`url(#${gradientId})`}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 900ms cubic-bezier(0.16, 1, 0.3, 1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-extrabold tabular-nums leading-none tracking-tight">{safeScore}</span>
        <span className="mt-1 text-[11px] font-medium uppercase tracking-widest text-muted-foreground">
          / 100
        </span>
        {showGrade && grade ? (
          <span className={cn('mt-2 text-xs font-semibold', color.text)}>{grade}</span>
        ) : null}
      </div>
    </div>
  );
}
