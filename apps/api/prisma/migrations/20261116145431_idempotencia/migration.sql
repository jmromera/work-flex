-- CreateTable
CREATE TABLE "clave_idempotencia" (
    "id" SERIAL NOT NULL,
    "usuario_id" INTEGER NOT NULL,
    "ruta" TEXT NOT NULL,
    "clave" TEXT NOT NULL,
    "huella" TEXT NOT NULL,
    "codigo_http" INTEGER,
    "respuesta" JSONB,
    "creada_en" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "clave_idempotencia_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "clave_idempotencia_creada_en_idx" ON "clave_idempotencia"("creada_en");

-- CreateIndex
CREATE UNIQUE INDEX "clave_idempotencia_usuario_id_ruta_clave_key" ON "clave_idempotencia"("usuario_id", "ruta", "clave");
