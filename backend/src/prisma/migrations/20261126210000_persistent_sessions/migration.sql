CREATE TABLE "SessaoPersistente" (
  "tokenHash" CHAR(64) NOT NULL,
  "usuarioId" TEXT NOT NULL,
  "senhaFingerprint" CHAR(64) NOT NULL,
  "criadoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SessaoPersistente_pkey" PRIMARY KEY ("tokenHash")
);

CREATE INDEX "SessaoPersistente_usuarioId_idx" ON "SessaoPersistente"("usuarioId");

ALTER TABLE "SessaoPersistente" ADD CONSTRAINT "SessaoPersistente_usuarioId_fkey"
  FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;
