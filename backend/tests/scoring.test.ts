import { describe, expect, it } from 'vitest';
import { analyzeActivity } from '../src/services/analytics.service.js';
import { calculateActivityScore, logScale, type ScoreInput } from '../src/services/scoring.service.js';
import { daysAgo, makeEvent, makeRepo } from './helpers/fixtures.js';

function makeActivity(count = 0) {
  const events = Array.from({ length: count }, (_, index) =>
    makeEvent({
      id: `push-${index}`,
      type: 'PushEvent',
      created_at: daysAgo(index),
      payload: { ref: 'refs/heads/main', size: 2, distinct_size: 2 },
    }),
  );
  return analyzeActivity(events);
}

function makeInput(overrides: Partial<ScoreInput> = {}): ScoreInput {
  return {
    repositories: [],
    totalStars: 0,
    totalForks: 0,
    languageCount: 0,
    languagesPartial: false,
    activity: makeActivity(0),
    now: new Date(),
    ...overrides,
  };
}

describe('logScale', () => {
  it('is zero for non-positive values', () => {
    expect(logScale(0, 300)).toBe(0);
    expect(logScale(-5, 300)).toBe(0);
  });

  it('reaches the saturation point and never exceeds one', () => {
    expect(logScale(300, 300)).toBe(1);
    expect(logScale(30_000, 300)).toBe(1);
    expect(logScale(299, 300)).toBeLessThan(1);
  });

  it('grows faster at the low end than the high end', () => {
    const first = logScale(10, 300) - logScale(1, 300);
    const last = logScale(300, 300) - logScale(291, 300);
    expect(first).toBeGreaterThan(last);
  });
});

describe('calculateActivityScore', () => {
  it('returns a zero score with insufficient confidence when there is no public data', () => {
    const score = calculateActivityScore(makeInput());

    expect(score.score).toBe(0);
    expect(score.confidence).toBe('insufficient');
    expect(score.grade).toBe('Early');
    expect(score.band).toBe('0-29');
    expect(score.components).toHaveLength(6);
    expect(score.components.reduce((sum, component) => sum + component.max, 0)).toBe(100);
    expect(score.methodology.weights.reduce((sum, weight) => sum + weight.max, 0)).toBe(100);
    expect(score.notes.some((note) => /public events feed/i.test(note))).toBe(true);
  });

  it('cannot be pushed into a high band by repository volume alone', () => {
    const repositories = Array.from({ length: 300 }, (_, index) =>
      makeRepo({
        id: index + 1,
        fork: false,
        archived: false,
        stargazers_count: 0,
        forks_count: 0,
        pushed_at: daysAgo(400),
        updated_at: daysAgo(400),
      }),
    );

    const score = calculateActivityScore(
      makeInput({
        repositories,
        activity: makeActivity(0),
      }),
    );

    expect(score.score).toBe(18);
    expect(score.grade).toBe('Early');
    expect(score.confidence).toBe('medium');
    const repositoryComponent = score.components.find((c) => c.key === 'repositoryActivity');
    expect(repositoryComponent?.score).toBe(15);
    expect(score.notes.some((note) => /repository count alone/i.test(note))).toBe(true);
  });

  it('excludes forked repositories from activity and maintenance', () => {
    const repositories = Array.from({ length: 3 }, (_, index) =>
      makeRepo({
        id: 100 + index,
        fork: true,
        pushed_at: daysAgo(1),
        stargazers_count: 0,
        forks_count: 0,
      }),
    );

    const score = calculateActivityScore(makeInput({ repositories }));
    const repositoryComponent = score.components.find((c) => c.key === 'repositoryActivity');
    const maintenanceComponent = score.components.find((c) => c.key === 'maintenance');

    expect(repositoryComponent?.evidence).toContain('0 original repos');
    expect(repositoryComponent?.score).toBe(0);
    expect(maintenanceComponent?.score).toBe(3);
    expect(score.score).toBe(3);
  });

  it('rewards genuine traction and caps every component at its maximum', () => {
    const repositories = Array.from({ length: 400 }, (_, index) =>
      makeRepo({ id: 500 + index, fork: false, pushed_at: daysAgo(1) }),
    );

    const score = calculateActivityScore(
      makeInput({
        repositories,
        totalStars: 10_000,
        totalForks: 5_000,
        languageCount: 10,
        activity: makeActivity(30),
      }),
    );

    expect(score.score).toBe(100);
    expect(score.grade).toBe('Excellent');
    expect(score.band).toBe('85-100');
    expect(score.confidence).toBe('high');
    for (const component of score.components) {
      expect(component.score).toBeLessThanOrEqual(component.max);
      expect(component.score).toBeGreaterThanOrEqual(0);
    }
  });

  it('lowers confidence when language bytes are partial', () => {
    const repositories = [makeRepo({ id: 1, pushed_at: daysAgo(2), stargazers_count: 25 })];
    const activity = makeActivity(2);

    const high = calculateActivityScore(
      makeInput({ repositories, totalStars: 25, languageCount: 3, activity }),
    );
    const limited = calculateActivityScore(
      makeInput({
        repositories,
        totalStars: 25,
        languageCount: 3,
        activity,
        languagesPartial: true,
      }),
    );

    expect(high.confidence).toBe('high');
    expect(limited.confidence).toBe('medium');
    expect(limited.notes.some((note) => /language diversity may be understated/i.test(note))).toBe(
      true,
    );
  });

  it('lowers confidence when the public events feed is empty', () => {
    const score = calculateActivityScore(
      makeInput({
        repositories: [makeRepo({ id: 1, pushed_at: daysAgo(5) })],
        totalStars: 50,
        languageCount: 2,
        activity: makeActivity(0),
      }),
    );

    expect(score.confidence).toBe('medium');
  });
});
