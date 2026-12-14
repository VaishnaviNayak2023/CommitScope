import PDFDocument from 'pdfkit';
import type { AnalysisBundle } from './analysis.service.js';
import type { RepositoryView } from '../types/analytics.js';

const COLORS = {
  ink: '#0f172a',
  muted: '#475569',
  faint: '#94a3b8',
  accent: '#6d28d9',
  accentSoft: '#ede9fe',
  border: '#e2e8f0',
  success: '#047857',
};

function pdfText(value: string): string {
  // Standard PDF fonts use WinAnsi; replace characters outside it to avoid broken glyphs.
  return value.replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, '?');
}

function ensureSpace(doc: PDFKit.PDFDocument, space = 80): void {
  if (doc.y > doc.page.height - doc.page.margins.bottom - space) {
    doc.addPage();
  }
}

function sectionTitle(doc: PDFKit.PDFDocument, title: string): void {
  ensureSpace(doc, 70);
  doc.moveDown(0.9);
  doc.font('Helvetica-Bold').fontSize(12).fillColor(COLORS.accent).text(title.toUpperCase(), {
    characterSpacing: 0.6,
  });
  doc.moveDown(0.15);
  doc
    .moveTo(doc.page.margins.left, doc.y)
    .lineTo(doc.page.width - doc.page.margins.right, doc.y)
    .strokeColor(COLORS.border)
    .lineWidth(1)
    .stroke();
  doc.moveDown(0.5);
}

function labelValue(doc: PDFKit.PDFDocument, label: string, value: string): void {
  ensureSpace(doc, 26);
  doc.font('Helvetica-Bold').fontSize(9).fillColor(COLORS.muted).text(`${label}: `, { continued: true });
  doc.font('Helvetica').fillColor(COLORS.ink).text(pdfText(value));
}

function paragraph(doc: PDFKit.PDFDocument, text: string, options: { bullet?: boolean } = {}): void {
  ensureSpace(doc, 40);
  doc.font('Helvetica').fontSize(9.5).fillColor(COLORS.muted).text(pdfText(text), {
    lineGap: 2,
    ...(options.bullet ? { indent: 10 } : {}),
  });
  doc.moveDown(0.2);
}

function repoLine(doc: PDFKit.PDFDocument, repo: RepositoryView, index: number): void {
  ensureSpace(doc, 54);
  doc
    .font('Helvetica-Bold')
    .fontSize(10)
    .fillColor(COLORS.ink)
    .text(`${index + 1}. ${pdfText(repo.fullName)}${repo.archived ? ' [archived]' : ''}`, {
      continued: false,
    });
  doc
    .font('Helvetica')
    .fontSize(8.5)
    .fillColor(COLORS.muted)
    .text(
      pdfText(
        `${repo.stars} stars | ${repo.forks} forks | ${repo.language ?? 'No primary language'} | Updated ${new Date(
          repo.pushedAt ?? repo.updatedAt,
        ).toLocaleDateString('en-US')}`,
      ),
    );
  if (repo.description) {
    doc.fontSize(8.5).fillColor(COLORS.muted).text(pdfText(repo.description), { lineGap: 1 });
  }
  doc.moveDown(0.35);
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Unknown'
    : date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

/**
 * Builds a fully buffered PDF report. The caller pipes the returned document
 * to the HTTP response. Every figure is derived from the GitHub analysis bundle
 * (no hardcoded profile data).
 */
export function buildPdfReport(bundle: AnalysisBundle): PDFKit.PDFDocument {
  const { profileView, analytics } = bundle;
  const doc = new PDFDocument({
    size: 'A4',
    margins: { top: 48, bottom: 56, left: 48, right: 48 },
    bufferPages: true,
    info: {
      Title: `GitHub Profile Analysis - ${profileView.login}`,
      Author: 'GitHub Profile Analyzer',
      Subject: 'Developer insights report generated from the public GitHub API',
    },
  });

  // Header
  doc.rect(0, 0, doc.page.width, 8).fill(COLORS.accent);
  doc.moveDown(1.2);
  doc.font('Helvetica-Bold').fontSize(22).fillColor(COLORS.ink).text('GitHub Profile Analyzer');
  doc
    .font('Helvetica')
    .fontSize(10)
    .fillColor(COLORS.muted)
    .text('Developer Insights Report', { characterSpacing: 1 });
  doc.moveDown(0.6);
  doc
    .font('Helvetica-Bold')
    .fontSize(16)
    .fillColor(COLORS.ink)
    .text(`${profileView.name ?? profileView.login} (@${profileView.login})`);
  doc.font('Helvetica').fontSize(9).fillColor(COLORS.faint);
  doc.text(`Generated ${formatDate(analytics.generatedAt)} at ${new Date(analytics.generatedAt).toLocaleTimeString('en-US')}`);
  doc.text('Data source: GitHub REST API (public data only)');
  doc.moveDown(0.6);

  // Score card
  doc
    .roundedRect(doc.page.margins.left, doc.y, doc.page.width - doc.page.margins.left - doc.page.margins.right, 74, 8)
    .fillAndStroke(COLORS.accentSoft, COLORS.border);
  const cardY = doc.y;
  doc
    .font('Helvetica-Bold')
    .fontSize(30)
    .fillColor(COLORS.accent)
    .text(`${analytics.score.score}`, doc.page.margins.left + 16, cardY + 14, { continued: true, width: 80 });
  doc.font('Helvetica').fontSize(12).fillColor(COLORS.muted).text(' / 100');
  doc
    .font('Helvetica-Bold')
    .fontSize(11)
    .fillColor(COLORS.ink)
    .text(`GitHub Activity Score: ${analytics.score.grade}`, doc.page.margins.left + 110, cardY + 18);
  doc
    .font('Helvetica')
    .fontSize(8.5)
    .fillColor(COLORS.muted)
    .text(pdfText(analytics.score.confidenceLabel), doc.page.margins.left + 110, cardY + 34, {
      width: doc.page.width - doc.page.margins.left - doc.page.margins.right - 130,
    });
  doc.y = cardY + 84;

  // Profile
  sectionTitle(doc, 'Profile summary');
  labelValue(doc, 'Username', `@${profileView.login}`);
  labelValue(doc, 'Name', profileView.name ?? 'Not provided');
  labelValue(doc, 'Bio', profileView.bio ?? 'Not provided');
  labelValue(doc, 'Location', profileView.location ?? 'Not provided');
  labelValue(doc, 'Company', profileView.company ?? 'Not provided');
  labelValue(doc, 'Website', profileView.blog ?? 'Not provided');
  labelValue(doc, 'GitHub profile', profileView.htmlUrl);
  labelValue(doc, 'Account created', `${formatDate(profileView.createdAt)} (${profileView.accountAge.label})`);
  labelValue(doc, 'Profile completeness', `${profileView.completeness.percentage}% (${profileView.completeness.filled}/${profileView.completeness.total} fields)`);
  labelValue(
    doc,
    'Community',
    `${profileView.followers.toLocaleString('en-US')} followers | ${profileView.following.toLocaleString('en-US')} following | ${profileView.publicRepos.toLocaleString('en-US')} public repositories`,
  );

  // Score methodology
  sectionTitle(doc, 'GitHub Activity Score breakdown');
  paragraph(doc, analytics.score.methodology.summary);
  for (const component of analytics.score.components) {
    ensureSpace(doc, 28);
    doc
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .fillColor(COLORS.ink)
      .text(`${component.label}: ${component.score.toFixed(1)} / ${component.max}`, { continued: true });
    doc.font('Helvetica').fillColor(COLORS.muted).text(`  (${pdfText(component.evidence)})`);
  }
  doc.moveDown(0.3);
  for (const note of analytics.score.notes.slice(0, 3)) {
    paragraph(doc, `- ${note}`);
  }

  // Repositories
  sectionTitle(doc, 'Repository statistics');
  const repos = analytics.repositories;
  labelValue(
    doc,
    'Repositories',
    `${repos.total} public (${repos.originals} original, ${repos.forks} forked, ${repos.archived} archived)`,
  );
  labelValue(doc, 'Stars received', repos.totalStars.toLocaleString('en-US'));
  labelValue(doc, 'Forks received', repos.totalForks.toLocaleString('en-US'));
  labelValue(doc, 'Open issues', repos.totalOpenIssues.toLocaleString('en-US'));
  labelValue(doc, 'Average stars per original repository', repos.averageStarsPerOriginal.toFixed(2));
  labelValue(doc, 'Pushed within 30 / 90 days', `${repos.activeLast30Days} / ${repos.activeLast90Days} repositories`);
  labelValue(doc, 'Original repositories maintained (180 days)', `${Math.round(repos.originalActiveRatio * 100)}%`);

  // Languages
  sectionTitle(doc, 'Language distribution');
  if (analytics.languages.languages.length === 0) {
    paragraph(doc, 'No language byte data was available for the analyzed repositories.');
  } else {
    paragraph(doc, analytics.languages.methodologyNote);
    for (const language of analytics.languages.languages.slice(0, 10)) {
      ensureSpace(doc, 22);
      doc
        .font('Helvetica-Bold')
        .fontSize(9)
        .fillColor(COLORS.ink)
        .text(`${language.language}`, { continued: true });
      doc
        .font('Helvetica')
        .fillColor(COLORS.muted)
        .text(
          `  ${language.percentage.toFixed(1)}% of bytes | ${language.repositories} repositories (${language.repositoryPercentage.toFixed(0)}%) | ${language.bytes.toLocaleString('en-US')} bytes`,
        );
    }
    doc.moveDown(0.3);
    labelValue(
      doc,
      'Language diversity',
      `${analytics.languages.diversity.distinctLanguages} distinct languages, ${analytics.languages.diversity.normalizedEntropy}/100 normalized entropy (${analytics.languages.diversity.level})`,
    );
  }

  // Top repositories
  sectionTitle(doc, 'Top repositories by stars');
  if (analytics.topRepositories.length === 0) {
    paragraph(doc, 'No public repositories were returned by GitHub.');
  } else {
    analytics.topRepositories.forEach((repo, index) => repoLine(doc, repo, index));
  }

  // Activity
  sectionTitle(doc, 'Recent public activity');
  labelValue(doc, 'Public events in feed', analytics.activity.totalEvents.toLocaleString('en-US'));
  labelValue(doc, 'Pushes / pull requests / issues', `${analytics.activity.pushes} / ${analytics.activity.pullRequests} / ${analytics.activity.issues}`);
  labelValue(doc, 'Active days (last 30 / 90)', `${analytics.activity.activeDaysLast30} / ${analytics.activity.activeDaysLast90}`);
  labelValue(doc, 'Commits pushed (last 30 days, from push events)', String(analytics.activity.commitsPushedLast30Days));
  labelValue(doc, 'Last public event', analytics.activity.lastEventAt ? formatDate(analytics.activity.lastEventAt) : 'No events returned');
  paragraph(doc, analytics.activity.note);

  // Insights
  sectionTitle(doc, 'Developer insights');
  if (analytics.insights.length === 0) {
    paragraph(doc, 'Not enough public data was available to generate insights.');
  } else {
    for (const insight of analytics.insights.slice(0, 9)) {
      paragraph(doc, `${insight.title}: ${insight.description}`, { bullet: true });
    }
  }

  // Methodology and limitations
  sectionTitle(doc, 'Data limitations and methodology');
  paragraph(doc, analytics.score.methodology.summary);
  for (const limitation of analytics.limitations.slice(0, 8)) {
    paragraph(doc, `- ${limitation}`);
  }
  paragraph(
    doc,
    'This report is generated from public GitHub API data at the time shown above. It is not affiliated with GitHub and must not be used as an objective measure of developer skill or employability.',
  );

  // Footer on every page
  const range = doc.bufferedPageRange();
  for (let index = 0; index < range.count; index += 1) {
    doc.switchToPage(range.start + index);
    doc
      .font('Helvetica')
      .fontSize(7.5)
      .fillColor(COLORS.faint)
      .text(
        `GitHub Profile Analyzer | @${pdfText(profileView.login)} | Page ${index + 1} of ${range.count}`,
        doc.page.margins.left,
        doc.page.height - 30,
        { width: doc.page.width - doc.page.margins.left - doc.page.margins.right, align: 'center' },
      );
  }
  doc.flushPages();

  return doc;
}

function csvCell(value: unknown): string {
  let text = value === null || value === undefined ? '' : String(value);
  // Neutralize spreadsheet formula injection.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function buildCsvReport(bundle: AnalysisBundle): string {
  const headers = [
    'name',
    'full_name',
    'description',
    'url',
    'language',
    'stars',
    'forks',
    'open_issues',
    'size_kb',
    'created_at',
    'updated_at',
    'pushed_at',
    'default_branch',
    'archived',
    'fork',
    'topics',
    'license',
  ];

  const rows = bundle.repositories.map((repo) =>
    [
      repo.name,
      repo.fullName,
      repo.description ?? '',
      repo.htmlUrl,
      repo.language ?? '',
      repo.stars,
      repo.forks,
      repo.openIssues,
      repo.sizeKb,
      repo.createdAt,
      repo.updatedAt,
      repo.pushedAt ?? '',
      repo.defaultBranch,
      repo.archived,
      repo.fork,
      repo.topics.join(' '),
      repo.license ?? '',
    ]
      .map(csvCell)
      .join(','),
  );

  // BOM keeps non-ASCII repository names intact in Excel.
  return `\uFEFF${headers.join(',')}\n${rows.join('\n')}\n`;
}
