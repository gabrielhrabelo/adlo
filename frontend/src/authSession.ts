export const SESSION_KEY = 'adlo.session'
export const SESSION_CHANGED = 'adlo:session-changed'
const legacyTokenKey = 'adlo.accessToken'

export interface StoredSession {
  token: string
  refreshToken?: string
}

export function readSession(): StoredSession | null {
  try {
    const value = localStorage.getItem(SESSION_KEY)
    if (value) {
      const session = JSON.parse(value) as StoredSession
      if (typeof session?.token !== 'string' || !session.token) return null
      if (session.refreshToken !== undefined && typeof session.refreshToken !== 'string') return null
      return session
    }
    // Preserve an existing login when upgrading from tab-only storage.
    const token = sessionStorage.getItem(legacyTokenKey) ?? localStorage.getItem(legacyTokenKey)
    if (!token) return null
    const session = { token }
    localStorage.setItem(SESSION_KEY, JSON.stringify(session))
    sessionStorage.removeItem(legacyTokenKey)
    localStorage.removeItem(legacyTokenKey)
    return session
  } catch { return null }
}

export function saveSession(session: StoredSession): void {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session))
    sessionStorage.removeItem(legacyTokenKey)
    localStorage.removeItem(legacyTokenKey)
  } catch { throw new Error('Não foi possível salvar a sessão. Permita o armazenamento de dados deste site no navegador.') }
  window.dispatchEvent(new Event(SESSION_CHANGED))
}

export function clearSession(): void {
  try {
    localStorage.removeItem(SESSION_KEY)
    localStorage.removeItem(legacyTokenKey)
    sessionStorage.removeItem(legacyTokenKey)
  } catch {
    // Still end the in-memory session if browser storage becomes unavailable.
  } finally { window.dispatchEvent(new Event(SESSION_CHANGED)) }
}
