-- Apply once after 001 with psql ON_ERROR_STOP before enabling product claims.
BEGIN;
SET LOCAL lock_timeout = '5s';
-- CreateTable
CREATE TABLE "ProductClaim" (
    "id" TEXT NOT NULL,
    "merchantId" TEXT NOT NULL,
    "scanId" TEXT NOT NULL,
    "clientKey" TEXT NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'draft',
    "lossType" TEXT NOT NULL,
    "lossDate" TEXT NOT NULL,
    "estimatePaise" INTEGER NOT NULL,
    "coverCeiling" INTEGER,
    "checks" JSONB NOT NULL,
    "lines" JSONB NOT NULL,
    "summary" JSONB NOT NULL,
    "digest" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sealedAt" TIMESTAMP(3),

    CONSTRAINT "ProductClaim_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductClaimPhoto" (
    "id" TEXT NOT NULL,
    "claimId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sha256" TEXT NOT NULL,
    "image" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProductClaimPhoto_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ProductClaim_merchantId_createdAt_idx" ON "ProductClaim"("merchantId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ProductClaim_merchantId_clientKey_key" ON "ProductClaim"("merchantId", "clientKey");

-- CreateIndex
CREATE INDEX "ProductClaimPhoto_claimId_createdAt_idx" ON "ProductClaimPhoto"("claimId", "createdAt");

-- AddForeignKey
ALTER TABLE "ProductClaim" ADD CONSTRAINT "ProductClaim_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "Merchant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductClaimPhoto" ADD CONSTRAINT "ProductClaimPhoto_claimId_fkey" FOREIGN KEY ("claimId") REFERENCES "ProductClaim"("id") ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
