import type { Request, Response } from 'express';
import { ok, fail } from '../../utils/responses';
import { tracksService } from './tracks.service';
import type { CreateTrackBody, UpdateTrackBody } from './tracks.validation';

type ValidatedReq = Request & {
  auth?: { userId: string; role: string };
  validated?: { body?: unknown; params?: unknown };
};

export const listTracks = async (_req: Request, res: Response) => {
  const tracks = await tracksService.listTracks();
  ok(res, tracks);
};

export const getTrackBySlugOrId = async (req: Request, res: Response) => {
  const slugOrId = (req.params as { slugOrId?: string }).slugOrId;
  if (!slugOrId) {
    fail(res, 400, 'Missing slug or id', { code: 'BAD_REQUEST' });
    return;
  }
  const track = await tracksService.getTrackBySlugOrId(slugOrId);
  ok(res, track);
};

export const createTrack = async (req: ValidatedReq, res: Response) => {
  const body = (req.validated?.body ?? req.body) as CreateTrackBody;
  const track = await tracksService.createTrack(body);
  ok(res, track, 201);
};

export const updateTrack = async (req: ValidatedReq, res: Response) => {
  const params = (req.validated?.params ?? req.params) as { trackId: string };
  const body = (req.validated?.body ?? req.body) as UpdateTrackBody;
  const track = await tracksService.updateTrack(params.trackId, body);
  ok(res, track);
};
