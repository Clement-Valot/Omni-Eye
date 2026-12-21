// backend/src/services/goals.service.ts
import { db } from '../lib/prisma'
import type { CreateGoalDto, GoalQuery, UpdateGoalDto } from '../types/goal'

// `undefined` = champ absent du PATCH (on ne touche pas), `null` = effacement
// explicite. Prisma suit la même convention, mais les dates passent en Date.
function toDate(value: string | null | undefined): Date | null | undefined {
  if (value === undefined || value === null) return value
  return new Date(value)
}

// Toute requête est scopée par userId (même règle que entries.service.ts).
export const goalsService = {
  async list(userId: string, query: GoalQuery) {
    return db().goal.findMany({
      where: {
        userId,
        ...(query.domain && { domain: query.domain }),
        ...(query.status !== 'all' && { isCompleted: query.status === 'completed' }),
      },
      // Actifs d'abord, puis échéance la plus proche (sans échéance en dernier).
      orderBy: [
        { isCompleted: 'asc' },
        { deadline: { sort: 'asc', nulls: 'last' } },
        { createdAt: 'desc' },
      ],
    })
  },

  async create(userId: string, dto: CreateGoalDto) {
    return db().goal.create({
      data: {
        userId,
        domain: dto.domain,
        title: dto.title,
        description: dto.description ?? null,
        targetValue: dto.targetValue ?? null,
        // Un objectif quantitatif démarre à 0 pour que la barre de progression
        // ait un sens dès la création.
        currentValue: dto.currentValue ?? (dto.targetValue != null ? 0 : null),
        unit: dto.unit || null,
        deadline: toDate(dto.deadline) ?? null,
      },
    })
  },

  async update(userId: string, id: string, dto: UpdateGoalDto) {
    const existing = await db().goal.findFirst({ where: { id, userId } })
    if (!existing) return null

    return db().goal.update({
      where: { id },
      data: {
        domain: dto.domain,
        title: dto.title,
        description: dto.description,
        targetValue: dto.targetValue,
        currentValue: dto.currentValue,
        unit: dto.unit === '' ? null : dto.unit,
        deadline: toDate(dto.deadline),
        isCompleted: dto.isCompleted,
      },
    })
  },

  async remove(userId: string, id: string): Promise<boolean> {
    const { count } = await db().goal.deleteMany({ where: { id, userId } })
    return count > 0
  },
}
