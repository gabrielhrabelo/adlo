import type { PrismaClient } from '../../../generated/prisma/client.ts'
import type { PersistentSessionRecord, PersistentSessionStore } from '../application/ports.ts'

export class PostgresPersistentSessionStore implements PersistentSessionStore {
  constructor(private readonly db: PrismaClient) {}

  async save(session: PersistentSessionRecord): Promise<void> {
    await this.db.sessaoPersistente.create({ data: { tokenHash: session.tokenHash, usuarioId: session.userId, senhaFingerprint: session.passwordFingerprint } })
  }

  async findByTokenHash(tokenHash: string): Promise<PersistentSessionRecord | null> {
    const row = await this.db.sessaoPersistente.findUnique({ where: { tokenHash } })
    return row ? { tokenHash: row.tokenHash, userId: row.usuarioId, passwordFingerprint: row.senhaFingerprint } : null
  }

  async remove(tokenHash: string): Promise<void> {
    await this.db.sessaoPersistente.deleteMany({ where: { tokenHash } })
  }
}
