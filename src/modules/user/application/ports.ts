export interface PasswordHasher {
  hash(plain: string): Promise<string>
  compare(plain: string, hash: string): Promise<boolean>
}

export interface TokenService {
  sign(userId: string): string
  verify(token: string): {userId: string}
}

export interface PersistentSessionRecord {
  tokenHash: string
  userId: string
  passwordFingerprint: string
}

export interface PersistentSessionStore {
  save(session: PersistentSessionRecord): Promise<void>
  findByTokenHash(tokenHash: string): Promise<PersistentSessionRecord | null>
  remove(tokenHash: string): Promise<void>
}
