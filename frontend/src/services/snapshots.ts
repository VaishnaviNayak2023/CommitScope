import { api } from './api';
import type { ApiEnvelope, SnapshotCreated, SnapshotData } from '@/types/api';

export async function createSnapshot(username: string): Promise<SnapshotCreated> {
  const response = await api.post<ApiEnvelope<SnapshotCreated>>('/snapshots', { username });
  return response.data.data;
}

export async function fetchSnapshot(snapshotId: string): Promise<SnapshotData> {
  const response = await api.get<ApiEnvelope<SnapshotData>>(`/snapshots/${encodeURIComponent(snapshotId)}`);
  return response.data.data;
}
