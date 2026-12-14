import { describe, expect, it } from 'vitest';
import { buildCsvReport, buildPdfReport } from '../src/services/report.service.js';
import { makeAnalysisBundle } from './helpers/bundle.js';

function renderPdf(bundle: ReturnType<typeof makeAnalysisBundle>): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = buildPdfReport(bundle);
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(Buffer.from(chunk)));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.end();
  });
}

describe('buildCsvReport', () => {
  const csv = buildCsvReport(makeAnalysisBundle());
  const lines = csv.trimEnd().split('\n');

  it('starts with a UTF-8 BOM and a stable header row', () => {
    expect(csv.startsWith('\uFEFF')).toBe(true);
    const header = lines[0].replace('\uFEFF', '');
    const columns = header.split(',');
    expect(columns).toHaveLength(17);
    expect(columns[0]).toBe('name');
    expect(columns[1]).toBe('full_name');
    expect(columns[columns.length - 1]).toBe('license');
  });

  it('writes one row per repository', () => {
    expect(lines).toHaveLength(4);
    expect(lines[1]).toContain('octocat/alpha');
    expect(lines[2]).toContain('octocat/beta');
    expect(lines[3]).toContain('octocat/gamma');
  });

  it('quotes fields containing commas and quotes', () => {
    expect(lines[1]).toContain('"Primary, ""flagship"" repository"');
  });

  it('neutralizes spreadsheet formula injection', () => {
    expect(lines[2]).toContain("'=SUM(A1:A2)");
    expect(lines[2]).not.toMatch(/,=SUM/);
  });

  it('serializes booleans and empty values without crashing', () => {
    expect(lines[1]).toMatch(/,false,false,/);
    // Floors are written as a space-joined list rather than a JSON array.
    expect(lines[1]).toContain('typescript cli');
  });
});

describe('buildPdfReport', () => {
  it('produces a non-empty PDF document', async () => {
    const buffer = await renderPdf(makeAnalysisBundle());

    expect(buffer.length).toBeGreaterThan(2000);
    expect(buffer.subarray(0, 4).toString()).toBe('%PDF');
    expect(buffer.toString('latin1')).toContain('GitHub Profile Analyzer');
  });

  it('renders reports without repositories or languages', async () => {
    const bundle = makeAnalysisBundle();
    const empty = {
      ...bundle,
      repositories: [],
      rawRepositories: [],
      analytics: {
        ...bundle.analytics,
        topRepositories: [],
        topByEngagement: [],
        languages: { ...bundle.analytics.languages, languages: [], totalBytes: 0 },
        insights: [],
      },
    };

    const buffer = await renderPdf(empty);
    expect(buffer.subarray(0, 4).toString()).toBe('%PDF');
  });
});
