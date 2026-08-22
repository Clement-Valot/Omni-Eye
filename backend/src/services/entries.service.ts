// backend/src/services/entries.service.ts
import { Prisma } from '@prisma/client'
import { prisma } from '../lib/prisma'
import type { CreateEntryDto, UpdateEntryDto, EntryQuery } from '../types/entry'

// Toute requête est systématiquement scopée par userId : c'est la seule barrière
// d'isolation tant que les policies RLS ne sont pas actives côté Postgres
// (voir prisma/migrations/*_enable_rls). Ne jamais retirer ce filtre.
export const entriesService = {
  async list(userId: string, query: EntryQuery) {
    const where = {
      userId,
      ...(query.domain && { domain: query.domain }),
      ...((query.from ?? query.to)
        ? {
            date: {
              ...(query.from && { gte: new Date(query.from) }),
              ...(query.to && { lte: new Date(query.to) }),
            },
          }
        : {}),
    }

    const [data, total] = await Promise.all([
      prisma.entry.findMany({
        where,
        orderBy: { date: 'desc' },
        take: query.limit,
        skip: query.offset,
      }),
      prisma.entry.count({ where }),
    ])

    return { data, total }
  },

  async getById(userId: string, id: string) {
    return prisma.entry.findFirst({ where: { id, userId } })
  },

  async create(userId: string, dto: CreateEntryDto) {
    return prisma.entry.create({
      data: {
        userId,
        domain: dto.domain,
        date: new Date(dto.date),
        // Zod garantit déjà un objet JSON-safe (CreateEntrySchema) — Prisma exige
        // le type InputJsonValue plutôt que Record<string, unknown>, plus strict
        // structurellement (il exclut fonctions, Date, undefined imbriqués...).
        metrics: dto.metrics as Prisma.InputJsonValue,
        notes: dto.notes,
      },
    })
  },

  async update(userId: string, id: string, dto: UpdateEntryDto) {
    const existing = await prisma.entry.findFirst({ where: { id, userId } })
    if (!existing) return null

    return prisma.entry.update({
      where: { id },
      data: {
        ...(dto.date && { date: new Date(dto.date) }),
        ...(dto.metrics && { metrics: dto.metrics as Prisma.InputJsonValue }),
        ...(dto.notes !== undefined && { notes: dto.notes }),
      },
    })
  },

  async remove(userId: string, id: string): Promise<boolean> {
    const existing = await prisma.entry.findFirst({ where: { id, userId } })
    if (!existing) return false

    await prisma.entry.delete({ where: { id } })
    return true
  },
}
