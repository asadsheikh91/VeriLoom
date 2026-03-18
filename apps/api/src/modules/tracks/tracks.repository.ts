import { prisma } from '../../db/prisma';

type CreateTrackInput = {
  title: string;
  slug: string;
  description?: string | null;
};

type UpdateTrackInput = {
  title?: string;
  slug?: string;
  description?: string | null;
};

export const tracksRepository = {
  findAll: () => {
    return prisma.skillTrack.findMany({
      orderBy: { title: 'asc' }
    });
  },

  findById: (id: string) => {
    return prisma.skillTrack.findUnique({
      where: { id }
    });
  },

  findBySlug: (slug: string) => {
    return prisma.skillTrack.findUnique({
      where: { slug }
    });
  },

  create: (input: CreateTrackInput) => {
    return prisma.skillTrack.create({
      data: {
        title: input.title,
        slug: input.slug,
        description: input.description ?? undefined
      }
    });
  },

  update: (id: string, input: UpdateTrackInput) => {
    return prisma.skillTrack.update({
      where: { id },
      data: {
        ...(input.title !== undefined && { title: input.title }),
        ...(input.slug !== undefined && { slug: input.slug }),
        ...(input.description !== undefined && { description: input.description })
      }
    });
  }
};
