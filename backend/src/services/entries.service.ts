// backend/src/services/entries.service.ts
import { Prisma } from '../generated/prisma/client'
import { db } from '../lib/prisma'
import type { CreateEntryDto, UpdateEntryDto, EntryQuery } from '../types/entry'
import { METRICS_SCHEMAS, metricsIssues } from '../types/metrics'
import type { AppError } from '../middleware/errorHandler'

function validationError(details: Record<string, string[]>): AppError {
  const err = new Error('Validation error') as AppError
  err.statusCode = 422
  err.details = details
  return err
}

// Toute requête est systématiquement scopée par userId : c'est la seule barrière
// d'isolation tant que les policies RLS ne sont pas actives côté Postgres
// (voir prisma/migrations/*_enable_rls). Ne jamais retirer ce filtre.
export const entriesService = {
  async list(userId: string, query: EntryQuery) {
    const where = {
      userId,
      ...(query.domain && { domain: query.domain }),
      // `source NOT IN (…)` écarterait aussi les saisies manuelles, dont la source est NULL.
      ...(query.excludeSource && { OR: [{ source: null }, { source: { notIn: query.excludeSource } }] }),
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
      db().entry.findMany({
        where,
        // createdAt en second : ordre stable (dernière saisie en tête) pour un même jour.
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        take: query.limit,
        skip: query.offset,
      }),
      db().entry.count({ where }),
    ])

    return { data, total }
  },

  async getById(userId: string, id: string) {
    return db().entry.findFirst({ where: { id, userId } })
  },

  async create(userId: string, dto: CreateEntryDto) {
    return db().entry.create({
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
    const existing = await db().entry.findFirst({ where: { id, userId } })
    if (!existing) return null

    let metrics: Record<string, unknown> | undefined
    if (dto.metrics) {
      // Entrée importée : le formulaire ne renvoie que les champs qu'il connaît,
      // on conserve les mesures de la source (distance, commits…).
      const candidate = existing.source
        ? { ...(existing.metrics as Record<string, unknown>), ...dto.metrics }
        : dto.metrics
      const result = METRICS_SCHEMAS[existing.domain].safeParse(candidate)
      if (!result.success) throw validationError(metricsIssues(result.error))
      metrics = result.data
    }

    return db().entry.update({
      where: { id },
      data: {
        ...(dto.date && { date: new Date(dto.date) }),
        ...(metrics && { metrics: metrics as Prisma.InputJsonValue }),
        ...(dto.notes !== undefined && { notes: dto.notes }),
      },
    })
  },

  async remove(userId: string, id: string): Promise<boolean> {
    const existing = await db().entry.findFirst({ where: { id, userId } })
    if (!existing) return false

    await db().entry.delete({ where: { id } })
    return true
  },
}
