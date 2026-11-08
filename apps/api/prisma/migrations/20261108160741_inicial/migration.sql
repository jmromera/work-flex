-- CreateEnum
CREATE TYPE "Rol" AS ENUM ('CLIENTE', 'GESTOR', 'ADMIN');

-- CreateEnum
CREATE TYPE "EstadoMembresia" AS ENUM ('ACTIVA', 'SUSPENDIDA', 'CANCELADA', 'CADUCADA');

-- CreateEnum
CREATE TYPE "TipoEspacio" AS ENUM ('PUESTO', 'DESPACHO', 'SALA');

-- CreateEnum
CREATE TYPE "EstadoEspacio" AS ENUM ('OPERATIVO', 'MANTENIMIENTO', 'FUERA_DE_SERVICIO');

-- CreateEnum
CREATE TYPE "EstadoReserva" AS ENUM ('PENDIENTE', 'CONFIRMADA', 'EN_CURSO', 'COMPLETADA', 'CANCELADA');

-- CreateEnum
CREATE TYPE "MetodoAcceso" AS ENUM ('QR', 'NFC', 'RECEPCION');

-- CreateEnum
CREATE TYPE "EstadoPago" AS ENUM ('PENDIENTE', 'COMPLETADO', 'FALLIDO', 'REEMBOLSADO');

-- CreateTable
CREATE TABLE "empresa" (
    "id" SERIAL NOT NULL,
    "cif" TEXT NOT NULL,
    "razon_social" TEXT NOT NULL,

    CONSTRAINT "empresa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "usuario" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "telefono" TEXT,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "rol" "Rol" NOT NULL DEFAULT 'CLIENTE',
    "nif" TEXT,
    "direccion_facturacion" TEXT,
    "empresa_id" INTEGER,
    "sede_id" INTEGER,
    "creado_en" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plan_membresia" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT,
    "precio_mensual" DECIMAL(10,2) NOT NULL,
    "horas_incluidas" INTEGER NOT NULL,
    "descuento_reservas" DECIMAL(4,3) NOT NULL,
    "acceso_todas_sedes" BOOLEAN NOT NULL,

    CONSTRAINT "plan_membresia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "membresia" (
    "id" SERIAL NOT NULL,
    "usuario_id" INTEGER NOT NULL,
    "plan_id" INTEGER NOT NULL,
    "fecha_inicio" TIMESTAMPTZ NOT NULL,
    "fecha_fin" TIMESTAMPTZ NOT NULL,
    "estado" "EstadoMembresia" NOT NULL DEFAULT 'ACTIVA',
    "horas_consumidas" DECIMAL(6,2) NOT NULL DEFAULT 0,

    CONSTRAINT "membresia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sede" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "ciudad" TEXT NOT NULL,
    "direccion" TEXT NOT NULL,
    "descripcion" TEXT,
    "imagen" TEXT,
    "horario_apertura" TEXT NOT NULL,
    "horario_cierre" TEXT NOT NULL,
    "zona_horaria" TEXT NOT NULL DEFAULT 'Europe/Madrid',

    CONSTRAINT "sede_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "espacio" (
    "id" SERIAL NOT NULL,
    "sede_id" INTEGER NOT NULL,
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "tipo" "TipoEspacio" NOT NULL,
    "capacidad" INTEGER NOT NULL,
    "precio_hora" DECIMAL(10,2) NOT NULL,
    "estado" "EstadoEspacio" NOT NULL DEFAULT 'OPERATIVO',
    "imagen" TEXT,
    "zona" TEXT,
    "num_puestos" INTEGER,
    "precio_mensual" DECIMAL(10,2),
    "tiene_videoconferencia" BOOLEAN,

    CONSTRAINT "espacio_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "equipamiento" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT,

    CONSTRAINT "equipamiento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "espacio_equipamiento" (
    "espacio_id" INTEGER NOT NULL,
    "equipamiento_id" INTEGER NOT NULL,

    CONSTRAINT "espacio_equipamiento_pkey" PRIMARY KEY ("espacio_id","equipamiento_id")
);

-- CreateTable
CREATE TABLE "bloqueo" (
    "id" SERIAL NOT NULL,
    "espacio_id" INTEGER NOT NULL,
    "inicio" TIMESTAMPTZ NOT NULL,
    "fin" TIMESTAMPTZ NOT NULL,
    "motivo" TEXT NOT NULL,
    "creado_por" INTEGER,

    CONSTRAINT "bloqueo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reserva" (
    "id" SERIAL NOT NULL,
    "cliente_id" INTEGER NOT NULL,
    "espacio_id" INTEGER NOT NULL,
    "inicio" TIMESTAMPTZ NOT NULL,
    "fin" TIMESTAMPTZ NOT NULL,
    "estado" "EstadoReserva" NOT NULL DEFAULT 'PENDIENTE',
    "importe" DECIMAL(10,2) NOT NULL,
    "horas_plan" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "codigo_acceso" TEXT,
    "expira_en" TIMESTAMPTZ,
    "creada_en" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reserva_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "registro_acceso" (
    "id" SERIAL NOT NULL,
    "cliente_id" INTEGER NOT NULL,
    "sede_id" INTEGER NOT NULL,
    "reserva_id" INTEGER,
    "entrada" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "salida" TIMESTAMPTZ,
    "metodo" "MetodoAcceso" NOT NULL,

    CONSTRAINT "registro_acceso_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pago" (
    "id" SERIAL NOT NULL,
    "reserva_id" INTEGER,
    "membresia_id" INTEGER,
    "factura_id" INTEGER,
    "importe" DECIMAL(10,2) NOT NULL,
    "estado" "EstadoPago" NOT NULL DEFAULT 'PENDIENTE',
    "referencia_pasarela" TEXT NOT NULL,
    "fecha" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pago_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "factura" (
    "id" SERIAL NOT NULL,
    "numero" TEXT NOT NULL,
    "cliente_id" INTEGER NOT NULL,
    "fecha_emision" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "base_imponible" DECIMAL(10,2) NOT NULL,
    "iva" DECIMAL(10,2) NOT NULL,
    "total" DECIMAL(10,2) NOT NULL,

    CONSTRAINT "factura_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "linea_factura" (
    "id" SERIAL NOT NULL,
    "factura_id" INTEGER NOT NULL,
    "concepto" TEXT NOT NULL,
    "cantidad" DECIMAL(8,2) NOT NULL,
    "precio_unitario" DECIMAL(10,2) NOT NULL,

    CONSTRAINT "linea_factura_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notificacion" (
    "id" SERIAL NOT NULL,
    "usuario_id" INTEGER,
    "tipo" TEXT NOT NULL,
    "canal" TEXT NOT NULL DEFAULT 'EMAIL',
    "asunto" TEXT NOT NULL,
    "cuerpo" TEXT NOT NULL,
    "creada_en" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notificacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auditoria" (
    "id" SERIAL NOT NULL,
    "usuario_id" INTEGER,
    "accion" TEXT NOT NULL,
    "entidad" TEXT NOT NULL,
    "entidad_id" TEXT,
    "detalle" JSONB,
    "fecha" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auditoria_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "empresa_cif_key" ON "empresa"("cif");

-- CreateIndex
CREATE UNIQUE INDEX "usuario_email_key" ON "usuario"("email");

-- CreateIndex
CREATE UNIQUE INDEX "plan_membresia_nombre_key" ON "plan_membresia"("nombre");

-- CreateIndex
CREATE INDEX "membresia_usuario_id_estado_idx" ON "membresia"("usuario_id", "estado");

-- CreateIndex
CREATE UNIQUE INDEX "espacio_sede_id_codigo_key" ON "espacio"("sede_id", "codigo");

-- CreateIndex
CREATE UNIQUE INDEX "equipamiento_nombre_key" ON "equipamiento"("nombre");

-- CreateIndex
CREATE INDEX "bloqueo_espacio_id_inicio_idx" ON "bloqueo"("espacio_id", "inicio");

-- CreateIndex
CREATE UNIQUE INDEX "reserva_codigo_acceso_key" ON "reserva"("codigo_acceso");

-- CreateIndex
CREATE INDEX "reserva_espacio_id_inicio_idx" ON "reserva"("espacio_id", "inicio");

-- CreateIndex
CREATE INDEX "reserva_cliente_id_estado_idx" ON "reserva"("cliente_id", "estado");

-- CreateIndex
CREATE UNIQUE INDEX "pago_referencia_pasarela_key" ON "pago"("referencia_pasarela");

-- CreateIndex
CREATE UNIQUE INDEX "factura_numero_key" ON "factura"("numero");

-- CreateIndex
CREATE INDEX "auditoria_entidad_entidad_id_idx" ON "auditoria"("entidad", "entidad_id");

-- AddForeignKey
ALTER TABLE "usuario" ADD CONSTRAINT "usuario_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresa"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usuario" ADD CONSTRAINT "usuario_sede_id_fkey" FOREIGN KEY ("sede_id") REFERENCES "sede"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membresia" ADD CONSTRAINT "membresia_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membresia" ADD CONSTRAINT "membresia_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "plan_membresia"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "espacio" ADD CONSTRAINT "espacio_sede_id_fkey" FOREIGN KEY ("sede_id") REFERENCES "sede"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "espacio_equipamiento" ADD CONSTRAINT "espacio_equipamiento_espacio_id_fkey" FOREIGN KEY ("espacio_id") REFERENCES "espacio"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "espacio_equipamiento" ADD CONSTRAINT "espacio_equipamiento_equipamiento_id_fkey" FOREIGN KEY ("equipamiento_id") REFERENCES "equipamiento"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bloqueo" ADD CONSTRAINT "bloqueo_espacio_id_fkey" FOREIGN KEY ("espacio_id") REFERENCES "espacio"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bloqueo" ADD CONSTRAINT "bloqueo_creado_por_fkey" FOREIGN KEY ("creado_por") REFERENCES "usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reserva" ADD CONSTRAINT "reserva_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reserva" ADD CONSTRAINT "reserva_espacio_id_fkey" FOREIGN KEY ("espacio_id") REFERENCES "espacio"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registro_acceso" ADD CONSTRAINT "registro_acceso_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registro_acceso" ADD CONSTRAINT "registro_acceso_sede_id_fkey" FOREIGN KEY ("sede_id") REFERENCES "sede"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registro_acceso" ADD CONSTRAINT "registro_acceso_reserva_id_fkey" FOREIGN KEY ("reserva_id") REFERENCES "reserva"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pago" ADD CONSTRAINT "pago_reserva_id_fkey" FOREIGN KEY ("reserva_id") REFERENCES "reserva"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pago" ADD CONSTRAINT "pago_membresia_id_fkey" FOREIGN KEY ("membresia_id") REFERENCES "membresia"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pago" ADD CONSTRAINT "pago_factura_id_fkey" FOREIGN KEY ("factura_id") REFERENCES "factura"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "factura" ADD CONSTRAINT "factura_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "linea_factura" ADD CONSTRAINT "linea_factura_factura_id_fkey" FOREIGN KEY ("factura_id") REFERENCES "factura"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auditoria" ADD CONSTRAINT "auditoria_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ═════════════════════════════════════════════════════════════════════
-- SQL añadido a mano: lo que Prisma no sabe modelar.
-- ═════════════════════════════════════════════════════════════════════

-- RNF-02: nunca dos reservas activas solapadas sobre el mismo espacio.
-- La base de datos tiene la última palabra, incluso con peticiones simultáneas.
-- '[)' = intervalo cerrado al inicio y abierto al final: 10-12 y 12-14 no se solapan.
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "reserva" ADD CONSTRAINT "reserva_sin_solape"
  EXCLUDE USING gist ("espacio_id" WITH =, tstzrange("inicio", "fin", '[)') WITH &&)
  WHERE ("estado" IN ('PENDIENTE', 'CONFIRMADA', 'EN_CURSO'));

-- Una franja tiene que terminar después de empezar.
ALTER TABLE "reserva" ADD CONSTRAINT "reserva_franja_valida" CHECK ("fin" > "inicio");
ALTER TABLE "bloqueo" ADD CONSTRAINT "bloqueo_franja_valida" CHECK ("fin" > "inicio");

-- IDs con aspecto "real" para la demo (cuadra con el ejemplo del enunciado: espacio 1024, reserva 88231).
ALTER SEQUENCE "espacio_id_seq" RESTART WITH 1001;
ALTER SEQUENCE "reserva_id_seq" RESTART WITH 88000;
