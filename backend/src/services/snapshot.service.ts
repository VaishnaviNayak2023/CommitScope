import { randomBytes } from 'node:crypto';
import { isDatabaseConnected } from '../config/database.js';
import { ReportSnapshot } from '../models/ReportSnapshot.js';
import { logger } from '../utils/logger.js';
import { ApiError } from '../utils/apiError.js';
import {
  analyzeUser,
  buildDashboardData,
  type AnalysisBundle,
  type DashboardViewData,
} from './analysis.service.js';

export interface StoredSnapshot {
  snapshotId: string;
  username: string;
  generatedAt: string;
  createdAt: string;
  data: DashboardViewData;
  persistent: boolean;
}

type SnapshotRecord = Omit<StoredSnapshot, 'persistent'>;

/** Process-local fallback store, used only while MongoDB is unavailable. */
const memorySnapshots = new Map<string, SnapshotRecord>();

export function clearMemorySnapshots(): void {
  memorySnapshots.clear();
}

export function generateSnapshotId(): string {
  return randomBytes(16).toString('hex');
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export async function createSnapshotFromBundle(
  bundle: AnalysisBundle,
  userId?: string,
): Promise<StoredSnapshot> {
  const data = clone(buildDashboardData(bundle));
  const snapshotId = generateSnapshotId();
  const record: SnapshotRecord = {
    snapshotId,
    username: bundle.profileView.login,
    generatedAt: data.generatedAt,
    createdAt: new Date().toISOString(),
    data,
  };

  if (isDatabaseConnected()) {
    try {
      await ReportSnapshot.create({
        snapshotId,
        username: record.username,
        generatedAt: new Date(record.generatedAt),
        payload: record.data as unknown as Record<string, unknown>,
        ...(userId ? { userId } : {}),
      });
      return { ...clone(record), persistent: true };
    } catch (error) {
      logger.warn({ err: error }, 'Snapshot persistence failed - keeping snapshot in memory only');
    }
  }

  memorySnapshots.set(snapshotId, clone(record));
  return { ...clone(record), persistent: false };
}

export async function createSnapshot(username: string, userId?: string): Promise<StoredSnapshot> {
  const bundle = await analyzeUser(username);
  return createSnapshotFromBundle(bundle, userId);
}

export async function getSnapshot(snapshotId: string): Promise<StoredSnapshot> {
  if (isDatabaseConnected()) {
    const document = await ReportSnapshot.findOne({ snapshotId }).lean();
    if (document) {
      return {
        snapshotId: document.snapshotId,
        username: document.username,
        generatedAt: new Date(document.generatedAt).toISOString(),
        createdAt: new Date(document.createdAt).toISOString(),
        data: clone(document.payload) as unknown as DashboardViewData,
        persistent: true,
      };
    }
  }

  const memoryRecord = memorySnapshots.get(snapshotId);
  if (memoryRecord) {
    return { ...clone(memoryRecord), persistent: false };
  }

  throw ApiError.notFound('This report snapshot does not exist or is no longer available.');
}
