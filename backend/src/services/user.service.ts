import { SearchHistory, SavedProfile } from '../models/User.js';
import { ApiError } from '../utils/apiError.js';
import { assertDatabaseAvailable } from './auth.service.js';

const MAX_HISTORY_ENTRIES = 50;
const HISTORY_DEDUPE_WINDOW_MS = 10 * 60_000;

export interface HistoryEntry {
  id: string;
  githubUsername: string;
  searchedAt: string;
}

export interface SavedProfileEntry {
  id: string;
  githubUsername: string;
  savedAt: string;
}

export async function recordSearch(userId: string, githubUsername: string): Promise<void> {
  if (!userId) return;
  assertDatabaseAvailable();

  const latest = await SearchHistory.findOne({ userId, githubUsername })
    .sort({ searchedAt: -1 })
    .lean();

  if (latest && Date.now() - new Date(latest.searchedAt).getTime() < HISTORY_DEDUPE_WINDOW_MS) {
    return;
  }

  await SearchHistory.create({ userId, githubUsername });

  const excess = await SearchHistory.find({ userId })
    .sort({ searchedAt: -1 })
    .skip(MAX_HISTORY_ENTRIES)
    .select('_id')
    .lean();

  if (excess.length > 0) {
    await SearchHistory.deleteMany({ _id: { $in: excess.map((entry) => entry._id) } });
  }
}

export async function listHistory(userId: string): Promise<HistoryEntry[]> {
  assertDatabaseAvailable();
  const entries = await SearchHistory.find({ userId }).sort({ searchedAt: -1 }).limit(MAX_HISTORY_ENTRIES).lean();
  return entries.map((entry) => ({
    id: entry._id.toString(),
    githubUsername: entry.githubUsername,
    searchedAt: new Date(entry.searchedAt).toISOString(),
  }));
}

export async function deleteHistoryEntry(userId: string, id: string): Promise<void> {
  assertDatabaseAvailable();
  const result = await SearchHistory.deleteOne({ _id: id, userId });
  if (result.deletedCount === 0) throw ApiError.notFound('Search history entry not found.');
}

export async function clearHistory(userId: string): Promise<number> {
  assertDatabaseAvailable();
  const result = await SearchHistory.deleteMany({ userId });
  return result.deletedCount ?? 0;
}

export async function listSavedProfiles(userId: string): Promise<SavedProfileEntry[]> {
  assertDatabaseAvailable();
  const entries = await SavedProfile.find({ userId }).sort({ savedAt: -1 }).lean();
  return entries.map((entry) => ({
    id: entry._id.toString(),
    githubUsername: entry.githubUsername,
    savedAt: new Date(entry.savedAt).toISOString(),
  }));
}

export async function saveProfile(userId: string, githubUsername: string): Promise<SavedProfileEntry> {
  assertDatabaseAvailable();

  const existingCount = await SavedProfile.countDocuments({ userId });
  if (existingCount >= 100) {
    throw ApiError.badRequest('You can save up to 100 profiles. Remove one before adding another.');
  }

  const entry = await SavedProfile.findOneAndUpdate(
    { userId, githubUsername },
    { $setOnInsert: { userId, githubUsername, savedAt: new Date() } },
    { returnDocument: 'after', upsert: true },
  );

  return {
    id: entry._id.toString(),
    githubUsername: entry.githubUsername,
    savedAt: new Date(entry.savedAt).toISOString(),
  };
}

export async function removeSavedProfile(userId: string, githubUsername: string): Promise<void> {
  assertDatabaseAvailable();
  const result = await SavedProfile.deleteOne({ userId, githubUsername });
  if (result.deletedCount === 0) throw ApiError.notFound('Saved profile not found.');
}
