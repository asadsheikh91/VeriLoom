import { ApiError } from '../../errors/ApiError';
import { tracksRepository } from './tracks.repository';
import type { CreateTrackBody, UpdateTrackBody } from './tracks.validation';

export type TrackDto = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
};

function toDto(row: Awaited<ReturnType<typeof tracksRepository.findById>>): TrackDto {
  if (!row) throw new ApiError('Track not found', 404, { code: 'NOT_FOUND' });
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    description: row.description,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  };
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const tracksService = {
  listTracks: async (): Promise<TrackDto[]> => {
    const rows = await tracksRepository.findAll();
    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      slug: r.slug,
      description: r.description,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt
    }));
  },

  getTrackBySlugOrId: async (slugOrId: string): Promise<TrackDto> => {
    const isUuid = UUID_REGEX.test(slugOrId);
    const row = isUuid
      ? await tracksRepository.findById(slugOrId)
      : await tracksRepository.findBySlug(slugOrId);
    if (!row) throw new ApiError('Track not found', 404, { code: 'NOT_FOUND' });
    return toDto(row);
  },

  createTrack: async (input: CreateTrackBody): Promise<TrackDto> => {
    const existing = await tracksRepository.findBySlug(input.slug);
    if (existing) {
      throw new ApiError('A track with this slug already exists', 409, { code: 'SLUG_TAKEN' });
    }
    const row = await tracksRepository.create({
      title: input.title,
      slug: input.slug,
      description: input.description ?? null
    });
    return toDto(row);
  },

  updateTrack: async (trackId: string, input: UpdateTrackBody): Promise<TrackDto> => {
    const existing = await tracksRepository.findById(trackId);
    if (!existing) throw new ApiError('Track not found', 404, { code: 'NOT_FOUND' });
    if (input.slug !== undefined && input.slug !== existing.slug) {
      const slugTaken = await tracksRepository.findBySlug(input.slug);
      if (slugTaken) {
        throw new ApiError('A track with this slug already exists', 409, { code: 'SLUG_TAKEN' });
      }
    }
    const row = await tracksRepository.update(trackId, {
      title: input.title,
      slug: input.slug,
      description: input.description
    });
    return toDto(row);
  }
};
