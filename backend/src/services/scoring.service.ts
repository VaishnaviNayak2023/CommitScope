import type { GithubRepo } from '../types/github.js';
import type { ActivityAnalysis, ActivityScore, ScoreComponent, ScoreConfidence } from '../types/analytics.js';

const DAY_MS = 86_400_000;

/** Logarithmic 0-1 scale: a handful of stars/forks/repos should not be worth nothing, but raw counts must not dominate. */
function logScale(value: number, saturation: number): number {
  if (value <= 0) return 0;
  return Math.min(1, Math.log10(1 + value) / Math.log10(1 + saturation));
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round(value: number, decimals = 1): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export interface ScoreInput {
  repositories: GithubRepo[];
  totalStars: number;
  totalForks: number;
  languageCount: number;
  languagesPartial: boolean;
  activity: ActivityAnalysis;
  now?: Date;
}

const WEIGHTS = [
  { key: 'stars', label: 'Stars received', max: 20 },
  { key: 'forks', label: 'Forks received', max: 10 },
  { key: 'repositoryActivity', label: 'Repository activity', max: 20 },
  { key: 'maintenance', label: 'Repository maintenance', max: 15 },
  { key: 'languageDiversity', label: 'Language diversity', max: 15 },
  { key: 'recentActivity', label: 'Recent public activity', max: 20 },
] as const;

function gradeFor(score: number): ActivityScore['grade'] {
  if (score >= 85) return 'Excellent';
  if (score >= 70) return 'Strong';
  if (score >= 50) return 'Moderate';
  if (score >= 30) return 'Developing';
  return 'Early';
}

function bandFor(score: number): string {
  if (score >= 85) return '85-100';
  if (score >= 70) return '70-84';
  if (score >= 50) return '50-69';
  if (score >= 30) return '30-49';
  return '0-29';
}

/**
 * Transparent 0-100 GitHub Activity Score.
 *
 * Design constraints:
 * - Repository count is only one half of a log-scaled 20-point component, so
 *   hundreds of empty repositories cannot push the score into a high band.
 * - Stars and forks are log-scaled; the 25 combined points require genuine
 *   community traction at the top end.
 * - Activity and maintenance rely on public timestamps; recent activity uses
 *   the limited public events feed and is explicitly treated as lower-confidence.
 * - The score measures public GitHub signals. It is not a skill, quality or
 *   employability rating.
 */
export function calculateActivityScore(input: ScoreInput): ActivityScore {
  const now = input.now ?? new Date();
  const repositories = input.repositories;
  const originals = repositories.filter((repo) => !repo.fork);
  const archived = repositories.filter((repo) => repo.archived).length;
  const activeLast180 = originals.filter((repo) => {
    const stamp = repo.pushed_at ?? repo.updated_at;
    return stamp ? now.getTime() - Date.parse(stamp) <= 180 * DAY_MS : false;
  }).length;

  const originalActiveRatio = originals.length > 0 ? activeLast180 / originals.length : 0;
  const archivedRatio = repositories.length > 0 ? archived / repositories.length : 0;
  const activity = input.activity;
  const recentPushes = Math.max(0, activity.commitsPushedLast30Days);

  const components: ScoreComponent[] = [];

  const starsScore = round(logScale(input.totalStars, 300) * 20, 1);
  components.push({
    key: 'stars',
    label: 'Stars received',
    score: starsScore,
    max: 20,
    description: 'Log-scaled stars across public repositories. Rewards community traction without letting a single viral repository dominate.',
    evidence: `${input.totalStars.toLocaleString('en-US')} stars`,
  });

  const forksScore = round(logScale(input.totalForks, 100) * 10, 1);
  components.push({
    key: 'forks',
    label: 'Forks received',
    score: forksScore,
    max: 10,
    description: 'Log-scaled forks, which indicate that others are building on or reusing the work.',
    evidence: `${input.totalForks.toLocaleString('en-US')} forks`,
  });

  const repoVolume = logScale(originals.length, 40) * 15;
  const pushVolume = Math.min(recentPushes / 25, 1) * 5;
  const repositoryScore = round(repoVolume + pushVolume, 1);
  components.push({
    key: 'repositoryActivity',
    label: 'Repository activity',
    score: repositoryScore,
    max: 20,
    description: 'Log-scaled original repository count (15 pts) plus commits pushed in the last 30 days (5 pts). Forked repositories are excluded.',
    evidence: `${originals.length} original repos · ${recentPushes} commits pushed (30d)`,
  });

  const maintenanceScore = round(originalActiveRatio * 12 + (1 - archivedRatio) * 3, 1);
  components.push({
    key: 'maintenance',
    label: 'Repository maintenance',
    score: maintenanceScore,
    max: 15,
    description: 'Share of original repositories pushed to in the last 180 days (12 pts) and the absence of archived repositories (3 pts).',
    evidence: `${activeLast180}/${originals.length} originals active in 180d · ${archived} archived`,
  });

  const diversityScore = round(Math.min(input.languageCount / 7, 1) * 15, 1);
  components.push({
    key: 'languageDiversity',
    label: 'Language diversity',
    score: diversityScore,
    max: 15,
    description: 'Distinct languages detected from actual repository language byte counts. Seven or more languages reach the maximum.',
    evidence: `${input.languageCount} language${input.languageCount === 1 ? '' : 's'} detected`,
  });

  const activeDays = Math.max(0, activity.activeDaysLast30);
  const recencyScore = round(Math.min(activeDays / 10, 1) * 20, 1);
  components.push({
    key: 'recentActivity',
    label: 'Recent public activity',
    score: recencyScore,
    max: 20,
    description: 'Distinct days with public events in the last 30 days. Ten active days reach the maximum. This signal depends on GitHub\u2019s limited public events feed.',
    evidence: `${activeDays} active days in the last 30 days`,
  });

  const rawScore = components.reduce((sum, component) => sum + component.score, 0);
  const hasRepositories = repositories.length > 0;
  const hasEvents = activity.totalEvents > 0;

  let confidence: ScoreConfidence = 'high';
  if (!hasRepositories && !hasEvents) confidence = 'insufficient';
  else if (!hasEvents || input.languagesPartial) confidence = 'medium';

  const confidenceLabel =
    confidence === 'high'
      ? 'High confidence: repositories, language bytes and recent public events are available.'
      : confidence === 'medium'
        ? 'Medium confidence: some signals (recent events or language bytes) are limited or partially available.'
        : 'Insufficient data: there are no public repositories or events to score.';

  const notes: string[] = [
    'The GitHub Activity Score measures public activity signals, not coding ability, code quality or employability.',
    'Repository volume is log-scaled and worth at most 15 of 100 points, so repository count alone cannot produce a high score.',
    'Forked repositories are excluded from activity, maintenance and language calculations. Archived repositories reduce the maintenance component.',
  ];

  if (!hasEvents) {
    notes.push(
      'GitHub\u2019s public events feed can be empty or incomplete. A zero recent-activity component may understate real activity; the score confidence is lowered accordingly.',
    );
  }
  if (input.languagesPartial) {
    notes.push('Some repository language requests could not be completed, so language diversity may be understated.');
  }
  if (!hasRepositories) {
    notes.push('No public repositories were returned, so only account-level and event signals are represented.');
  }

  const score = confidence === 'insufficient' ? 0 : Math.round(clamp(rawScore, 0, 100));

  return {
    score,
    grade: gradeFor(score),
    band: bandFor(score),
    confidence,
    confidenceLabel,
    components,
    notes,
    methodology: {
      version: '1.0.0',
      summary:
        'A weighted, log-scaled 0-100 score of public GitHub activity. Stars (20), forks (10), repository activity (20), maintenance (15), language diversity (15) and recent public activity (20).',
      weights: WEIGHTS.map((weight) => ({ ...weight })),
    },
  };
}

export { logScale, clamp };
