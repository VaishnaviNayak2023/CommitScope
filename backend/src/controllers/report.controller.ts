import type { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { analyzeUser } from '../services/analysis.service.js';
import { buildCsvReport, buildPdfReport } from '../services/report.service.js';

function usernameFrom(req: Request): string {
  return String(req.params.username).toLowerCase();
}

export const downloadPdf = asyncHandler(async (req: Request, res: Response) => {
  const username = usernameFrom(req);
  const bundle = await analyzeUser(username);
  const doc = buildPdfReport(bundle);

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="github-analysis-${username}.pdf"`);
  res.setHeader('Cache-Control', 'no-store');
  doc.pipe(res);
  doc.end();
});

export const downloadCsv = asyncHandler(async (req: Request, res: Response) => {
  const username = usernameFrom(req);
  const bundle = await analyzeUser(username);
  const csv = buildCsvReport(bundle);

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="github-repositories-${username}.csv"`);
  res.setHeader('Cache-Control', 'no-store');
  res.send(csv);
});
