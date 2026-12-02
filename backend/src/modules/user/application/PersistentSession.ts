import { createHash, randomBytes } from 'node:crypto'
import { InvalidTokenError } from '../domain/errors.ts'
import type { User } from '../domain/User.ts'
import type { UserRepository } from '../domain/UserRepository.ts'
import type { PersistentSessionStore, TokenService } from './ports.ts'

const fingerprint = (value: string) => createHash('sha256').update(value).digest('hex')

export class PersistentSession {
  constructor(
    private readonly users: UserRepository,
    private readonly sessions: PersistentSessionStore,
    private readonly tokens: TokenService,
  ) {}

  async start(user: Pick<User, 'id' | 'senhaHash'>): Promise<string> {
    const token = randomBytes(32).toString('base64url')
    await this.sessions.save({ tokenHash: fingerprint(token), userId: user.id, passwordFingerprint: fingerprint(user.senhaHash) })
    return token
  }

  async renew(refreshToken: string): Promise<{ token: string }> {
    if (!/^[A-Za-z0-9_-]{43}$/.test(refreshToken)) throw new InvalidTokenError()
    const tokenHash = fingerprint(refreshToken)
    const session = await this.sessions.findByTokenHash(tokenHash)
    if (!session) throw new InvalidTokenError()
    const user = await this.users.findById(session.userId)
    if (!user?.ativo || session.passwordFingerprint !== fingerprint(user.senhaHash)) {
      await this.sessions.remove(tokenHash)
      throw new InvalidTokenError()
    }
    return { token: this.tokens.sign(user.id) }
  }

  async end(refreshToken: string): Promise<void> {
    await this.sessions.remove(fingerprint(refreshToken))
  }
}
