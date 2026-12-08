-- CreateEnum
CREATE TYPE "contact_point_type" AS ENUM ('email', 'phone');

-- CreateTable
CREATE TABLE "organization" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" VARCHAR(160) NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "timezone" VARCHAR(64) NOT NULL,
    "financial_year_start_month" SMALLINT NOT NULL,
    "email" VARCHAR(254),
    "phone" VARCHAR(32),
    "address_line1" VARCHAR(160),
    "address_line2" VARCHAR(160),
    "city" VARCHAR(80),
    "logo_content_type" VARCHAR(64),
    "logo_bytes" BYTEA,
    "setup_completed_at" TIMESTAMPTZ(3),
    "currency_frozen_at" TIMESTAMPTZ(3),
    "financial_year_frozen_at" TIMESTAMPTZ(3),
    "dual_control_enabled" BOOLEAN NOT NULL DEFAULT false,
    "recovery_code_hash" VARCHAR(255),
    "recovery_code_used_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "organization_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organization_setting" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "org_id" UUID NOT NULL,
    "key" VARCHAR(64) NOT NULL,
    "value" JSONB NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "organization_setting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "person" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "org_id" UUID NOT NULL,
    "first_name" VARCHAR(80) NOT NULL,
    "last_name" VARCHAR(80) NOT NULL,
    "display_name" VARCHAR(120),
    "created_by" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "person_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contact_point" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "org_id" UUID NOT NULL,
    "person_id" UUID NOT NULL,
    "type" "contact_point_type" NOT NULL,
    "value" VARCHAR(254) NOT NULL,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contact_point_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "organization_setting_org_id_idx" ON "organization_setting"("org_id");

-- CreateIndex
CREATE UNIQUE INDEX "organization_setting_org_id_key_key" ON "organization_setting"("org_id", "key");

-- CreateIndex
CREATE INDEX "person_org_id_last_name_first_name_idx" ON "person"("org_id", "last_name", "first_name");

-- CreateIndex
CREATE INDEX "contact_point_org_id_person_id_idx" ON "contact_point"("org_id", "person_id");

-- AddForeignKey
ALTER TABLE "contact_point" ADD CONSTRAINT "contact_point_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
