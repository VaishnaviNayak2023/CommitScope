import type { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { createSnapshot, getSnapshot } from '../services/snapshot.service.js';

export const create = asyncHandler(async (req: Request, res: Response) => {
  const { username } = req.body as { username: string };
  const snapshot = await createSnapshot(username, req.userId);
  sendSuccess(
    res,
    {
      snapshotId: snapshot.snapshotId,
      username: snapshot.username,
      generatedAt: snapshot.generatedAt,
      createdAt: snapshot.createdAt,
      persistent: snapshot.persistent,
      url: `/snapshots/${snapshot.snapshotId}`,
    },
    201,
  );
});

export const get = asyncHandler(async (req: Request, res: Response) => {
  const snapshotId = String(req.params.snapshotId).toLowerCase();
  const snapshot = await getSnapshot(snapshotId);
  sendSuccess(res, {
    snapshotId: snapshot.snapshotId,
    username: snapshot.username,
    generatedAt: snapshot.generatedAt,
    createdAt: snapshot.createdAt,
    persistent: snapshot.persistent,
    data: snapshot.data,
  });
});
