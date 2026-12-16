-- Apply once with psql ON_ERROR_STOP before deploying the PWA branch.
BEGIN;
SET LOCAL lock_timeout = '5s';
-- CreateTable
CREATE TABLE "ProductSweep" (
    "id" TEXT NOT NULL,
    "merchantId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'open',
    "scanId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProductSweep_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductFrame" (
    "id" TEXT NOT NULL,
    "sweepId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "sha256" TEXT NOT NULL,
    "image" BYTEA NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'queued',
    "lease" TEXT,
    "leaseAt" TIMESTAMP(3),
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "reader" TEXT,
    "lines" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProductFrame_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductTrace" (
    "id" TEXT NOT NULL,
    "sweepId" TEXT NOT NULL,
    "frameId" TEXT,
    "stage" TEXT NOT NULL,
    "outcome" TEXT NOT NULL,
    "detail" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProductTrace_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ProductSweep_scanId_key" ON "ProductSweep"("scanId");

-- CreateIndex
CREATE INDEX "ProductSweep_merchantId_createdAt_idx" ON "ProductSweep"("merchantId", "createdAt");

-- CreateIndex
CREATE INDEX "ProductFrame_sweepId_createdAt_idx" ON "ProductFrame"("sweepId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ProductFrame_sweepId_sha256_key" ON "ProductFrame"("sweepId", "sha256");

-- CreateIndex
CREATE INDEX "ProductTrace_sweepId_createdAt_idx" ON "ProductTrace"("sweepId", "createdAt");

-- AddForeignKey
ALTER TABLE "ProductSweep" ADD CONSTRAINT "ProductSweep_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "Merchant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductFrame" ADD CONSTRAINT "ProductFrame_sweepId_fkey" FOREIGN KEY ("sweepId") REFERENCES "ProductSweep"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductTrace" ADD CONSTRAINT "ProductTrace_sweepId_fkey" FOREIGN KEY ("sweepId") REFERENCES "ProductSweep"("id") ON DELETE CASCADE ON UPDATE CASCADE;


COMMIT;
