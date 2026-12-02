import 'dotenv/config';
import { buildApp } from "./app.ts";

const app = buildApp()

await app.listen({ port: Number(process.env['PORT'] ?? 3333), host: '0.0.0.0' })

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    app.close().catch((error) => {
      app.log.error(error)
      process.exitCode = 1
    })
  })
}
