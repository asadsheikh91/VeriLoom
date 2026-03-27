import type { Request, Response } from 'express';
import { ok } from '../../utils/responses';
import { tracksService } from './tracks.service';
import type { CreateTrackBody, UpdateTrackBody } from './tracks.validation';

export const listTracks = async (req: Request, res: Response): Promise<void> => {
  const tracks = await tracksService.listTracks();
  ok(res, tracks);
};

export const getTrackBySlugOrId = async (req: Request, res: Response): Promise<void> => {
  const { slugOrId } = (req.validated?.params ?? req.params) as { slugOrId: string };
  const track = await tracksService.getTrackBySlugOrId(slugOrId);
  ok(res, track);
};

export const createTrack = async (req: Request, res: Response): Promise<void> => {
  const body = (req.validated?.body ?? req.body) as CreateTrackBody;
  const track = await tracksService.createTrack(body);
  ok(res, track, 201);
};

export const updateTrack = async (req: Request, res: Response): Promise<void> => {
  const params = (req.validated?.params ?? req.params) as { trackId: string };
  const body = (req.validated?.body ?? req.body) as UpdateTrackBody;
  const track = await tracksService.updateTrack(params.trackId, body);
  ok(res, track);
};
