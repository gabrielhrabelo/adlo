import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { InMemoryEventBus } from "../../../shared/infrastructure/InMemoryEventBus.ts";
import { EmailAlreadyInUseError, InvalidCredentialsError, InvalidTokenError, UserNotFoundError } from "../domain/errors.ts";
import { User } from "../domain/User.ts";
import type { UserRepository } from "../domain/UserRepository.ts";
import { ScryptPasswordHasher } from "../infrastructure/ScryptPasswordHasher.ts";
import { AuthenticateUser } from "./AuthenticateUser.ts";
import { ChangePassword } from "./ChangePassword.ts";
import { GetUserProfile } from "./GetUserProfile.ts";
import type { PersistentSessionRecord, PersistentSessionStore, TokenService } from "./ports.ts";
import { PersistentSession } from './PersistentSession.ts';
import Fastify from 'fastify';
import { userRoutes } from '../infrastructure/http/userRoutes.ts';
import { authenticate } from '../infrastructure/http/authenticate.ts';
import { JwtTokenService } from '../infrastructure/JwtTokenService.ts';
import { errorHandler } from '../../../shared/infrastructure/http/errorHandler.ts';
import { RegisterUser } from "./RegisterUser.ts";
import { UpdateUserProfile } from "./UpdateUserProfile.ts";

class InMemoryUserRepository implements UserRepository {
  readonly rows = new Map<string, User>()

  async save(user: User) {
    this.rows.set(user.id, user)
    user.markPersisted(user.version + 1)
  }

  async findById(id: string) {
    return this.rows.get(id) ?? null
  }

  async findByEmail(email: string) {
    return [...this.rows.values()].find(u => u.email === email) ?? null
  }
}

const tokens: TokenService = {
  sign: (userId) => `token:${userId}`,
  verify: (token) => ({ userId: token.replace('token:', '') }),
}

class InMemorySessionStore implements PersistentSessionStore {
  readonly rows = new Map<string, PersistentSessionRecord>()
  async save(session: PersistentSessionRecord) { this.rows.set(session.tokenHash, session) }
  async findByTokenHash(tokenHash: string) { return this.rows.get(tokenHash) ?? null }
  async remove(tokenHash: string) { this.rows.delete(tokenHash) }
}

describe('casos de uso de usuário', () => {
  const hasher = new ScryptPasswordHasher()
  let users: InMemoryUserRepository
  let events: InMemoryEventBus
  let published: string[]
  let sessionStore: InMemorySessionStore
  let sessions: PersistentSession

  beforeEach(() => {
    users = new InMemoryUserRepository()
    events = new InMemoryEventBus()
    published = []
    sessionStore = new InMemorySessionStore()
    sessions = new PersistentSession(users, sessionStore, tokens)
    for (const name of ['user.user-registered', 'user.user-updated', 'user.password-changed']) {
      events.subscribe(name, async (e) => { published.push(e.name) })
    }
  })

  const register = () => new RegisterUser(users, hasher, events)
    .execute({ nome: 'Ana', email: 'Ana@X.com', senha: 'senha123' })

  it('cadastra usuário com senha com hash e publica evento', async () => {
    const out = await register()
    const saved = await users.findById(out.id)

    assert.equal(out.email, 'ana@x.com')
    assert.notEqual(saved?.senhaHash, 'senha123')
    assert.deepEqual(published, ['user.user-registered'])
  })

  it('não cadastra email repetido', async () => {
    await register()
    await assert.rejects(register(), EmailAlreadyInUseError)
  })

  it('autentica com credenciais válidas e rejeita senha errada', async () => {
    const { id } = await register()
    const auth = new AuthenticateUser(users, hasher, tokens, sessions)

    const credentials = await auth.execute({ email: ' ANA@x.com', senha: 'senha123' })
    assert.equal(credentials.token, `token:${id}`)
    assert.match(credentials.refreshToken, /^[A-Za-z0-9_-]{43}$/)
    assert.equal(sessionStore.rows.size, 1)
    const stored = [...sessionStore.rows.values()][0]!
    assert.notEqual(stored.tokenHash, credentials.refreshToken)
    assert.equal(stored.tokenHash.length, 64)
    assert.equal(stored.userId, id)
    await assert.rejects(auth.execute({ email: 'ana@x.com', senha: 'errada123' }), InvalidCredentialsError)
    await assert.rejects(auth.execute({ email: 'ninguem@x.com', senha: 'senha123' }), InvalidCredentialsError)
    assert.equal(sessionStore.rows.size, 1)
  })

  it('consulta perfil e falha para id inexistente', async () => {
    const { id } = await register()
    const profile = new GetUserProfile(users)

    assert.equal((await profile.execute(id)).nome, 'Ana')
    await assert.rejects(profile.execute('nao-existe'), UserNotFoundError)
  })

  it('atualiza perfil sem permitir email de outro usuário', async () => {
    const { id } = await register()
    await new RegisterUser(users, hasher, events).execute({ nome: 'Bia', email: 'bia@x.com', senha: 'senha123' })
    const update = new UpdateUserProfile(users, events)

    assert.equal((await update.execute({ userId: id, nome: 'Ana Maria' })).nome, 'Ana Maria')
    await assert.rejects(update.execute({ userId: id, email: 'bia@x.com' }), EmailAlreadyInUseError)
  })

  it('altera senha somente com a senha atual correta', async () => {
    const { id } = await register()
    const change = new ChangePassword(users, hasher, events)
    const auth = new AuthenticateUser(users, hasher, tokens, sessions)

    await assert.rejects(change.execute({ userId: id, senhaAtual: 'errada123', novaSenha: 'nova12345' }), InvalidCredentialsError)
    await change.execute({ userId: id, senhaAtual: 'senha123', novaSenha: 'nova12345' })

    await assert.rejects(auth.execute({ email: 'ana@x.com', senha: 'senha123' }), InvalidCredentialsError)
    assert.ok(await auth.execute({ email: 'ana@x.com', senha: 'nova12345' }))
    assert.ok(published.includes('user.password-changed'))
  })

  it('renova o acesso repetidamente sem invalidar sessões de outras abas', async () => {
    const { id } = await register()
    const auth = new AuthenticateUser(users, hasher, tokens, sessions)
    const login = await auth.execute({ email: 'ana@x.com', senha: 'senha123' })
    for (let i = 0; i < 3; i++) assert.deepEqual(await sessions.renew(login.refreshToken), { token: `token:${id}` })
    assert.equal(sessionStore.rows.size, 1)
    await assert.rejects(sessions.renew('inválido'), InvalidTokenError)
    await assert.rejects(sessions.renew('x'.repeat(43)), InvalidTokenError)
  })

  it('sair revoga apenas a sessão atual e pode ser repetido', async () => {
    const { id } = await register()
    const auth = new AuthenticateUser(users, hasher, tokens, sessions)
    const first = await auth.execute({ email: 'ana@x.com', senha: 'senha123' })
    const second = await auth.execute({ email: 'ana@x.com', senha: 'senha123' })
    assert.notEqual(first.refreshToken, second.refreshToken)
    await sessions.end(first.refreshToken)
    await sessions.end(first.refreshToken)
    await assert.rejects(sessions.renew(first.refreshToken), InvalidTokenError)
    assert.deepEqual(await sessions.renew(second.refreshToken), { token: `token:${id}` })
  })

  it('trocar a senha invalida a renovação das sessões anteriores', async () => {
    const { id } = await register()
    const auth = new AuthenticateUser(users, hasher, tokens, sessions)
    const previous = await auth.execute({ email: 'ana@x.com', senha: 'senha123' })
    await new ChangePassword(users, hasher, events).execute({ userId: id, senhaAtual: 'senha123', novaSenha: 'nova12345' })
    await assert.rejects(sessions.renew(previous.refreshToken), InvalidTokenError)
    const current = await auth.execute({ email: 'ana@x.com', senha: 'nova12345' })
    assert.deepEqual(await sessions.renew(current.refreshToken), { token: `token:${id}` })
  })

  it('não renova sessões de usuário inativo ou removido', async () => {
    const { id } = await register()
    const auth = new AuthenticateUser(users, hasher, tokens, sessions)
    const login = await auth.execute({ email: 'ana@x.com', senha: 'senha123' })
    const removedLogin = await auth.execute({ email: 'ana@x.com', senha: 'senha123' })
    const user = (await users.findById(id))!
    users.rows.set(id, User.restore({ id, nome: user.nome, email: user.email, senhaHash: user.senhaHash, papel: user.papel, ativo: false, createdAt: user.createdAt }, user.version))
    await assert.rejects(sessions.renew(login.refreshToken), InvalidTokenError)
    await assert.rejects(auth.execute({ email: 'ana@x.com', senha: 'senha123' }), InvalidCredentialsError)
    users.rows.delete(id)
    await assert.rejects(sessions.renew(removedLogin.refreshToken), InvalidTokenError)
    assert.equal(sessionStore.rows.size, 0)
  })

  it('expõe login, renovação e logout sem cache e invalida a sessão após trocar a senha', async () => {
    await register()
    const realTokens = new JwtTokenService('test-secret-'.repeat(4))
    const persistentSession = new PersistentSession(users, sessionStore, realTokens)
    const app = Fastify()
    app.setErrorHandler(errorHandler)
    await app.register(userRoutes({
      registerUser: new RegisterUser(users, hasher, events),
      authenticateUser: new AuthenticateUser(users, hasher, realTokens, persistentSession),
      getUserProfile: new GetUserProfile(users),
      updateUserProfile: new UpdateUserProfile(users, events),
      changePassword: new ChangePassword(users, hasher, events),
      persistentSession,
    }, authenticate(realTokens)))
    try {
      const login = await app.inject({ method: 'POST', url: '/auth/login', payload: { email: 'ana@x.com', senha: 'senha123' } })
      assert.equal(login.statusCode, 200)
      assert.equal(login.headers['cache-control'], 'no-store')
      const credentials = login.json()
      const payload = { refreshToken: credentials.refreshToken }
      const renewed = await app.inject({ method: 'POST', url: '/auth/refresh', payload })
      assert.equal(renewed.statusCode, 200)
      assert.equal(renewed.headers['cache-control'], 'no-store')
      const profile = await app.inject({ method: 'GET', url: '/usuarios/me', headers: { authorization: `Bearer ${renewed.json().token}` } })
      assert.equal(profile.statusCode, 200)
      const malformed = await app.inject({ method: 'POST', url: '/auth/refresh', payload: { refreshToken: 'curto' } })
      assert.equal(malformed.statusCode, 400)
      const logout = await app.inject({ method: 'POST', url: '/auth/logout', payload })
      assert.equal(logout.statusCode, 204)
      assert.equal((await app.inject({ method: 'POST', url: '/auth/refresh', payload })).statusCode, 401)
      const nextLogin = await app.inject({ method: 'POST', url: '/auth/login', payload: { email: 'ana@x.com', senha: 'senha123' } })
      const next = nextLogin.json()
      const changed = await app.inject({ method: 'PUT', url: '/usuarios/me/senha', headers: { authorization: `Bearer ${next.token}` }, payload: { senhaAtual: 'senha123', novaSenha: 'nova12345' } })
      assert.equal(changed.statusCode, 204)
      assert.equal((await app.inject({ method: 'POST', url: '/auth/refresh', payload: { refreshToken: next.refreshToken } })).statusCode, 401)
    } finally { await app.close() }
  })
})
