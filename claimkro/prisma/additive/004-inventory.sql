-- The inventory half: what the shop holds, what moved, what came in, and the
-- files it was read from. Additive only, nothing existing is altered.
CREATE TABLE IF NOT EXISTS "StockItem" (
  "id" TEXT PRIMARY KEY,
  "merchantId" TEXT NOT NULL REFERENCES "Merchant"("id") ON DELETE CASCADE,
  "name" TEXT NOT NULL,
  "unit" TEXT NOT NULL DEFAULT 'pack',
  "qty" INTEGER NOT NULL DEFAULT 0,
  "unitCost" INTEGER NOT NULL DEFAULT 0,
  "unitPrice" INTEGER,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS "StockItem_merchantId_name_key" ON "StockItem"("merchantId","name");
CREATE INDEX IF NOT EXISTS "StockItem_merchantId_idx" ON "StockItem"("merchantId");

CREATE TABLE IF NOT EXISTS "StockMovement" (
  "id" TEXT PRIMARY KEY,
  "merchantId" TEXT NOT NULL REFERENCES "Merchant"("id") ON DELETE CASCADE,
  "itemId" TEXT NOT NULL REFERENCES "StockItem"("id") ON DELETE CASCADE,
  "direction" TEXT NOT NULL,
  "qty" INTEGER NOT NULL,
  "source" TEXT NOT NULL DEFAULT 'voice',
  "transcript" TEXT,
  "clip" TEXT,
  "clipSha256" TEXT,
  "saidAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "note" TEXT
);
CREATE INDEX IF NOT EXISTS "StockMovement_merchantId_saidAt_idx" ON "StockMovement"("merchantId","saidAt");

CREATE TABLE IF NOT EXISTS "ShopPayment" (
  "id" TEXT PRIMARY KEY,
  "merchantId" TEXT NOT NULL REFERENCES "Merchant"("id") ON DELETE CASCADE,
  "amount" INTEGER NOT NULL,
  "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "method" TEXT,
  "ref" TEXT,
  "payer" TEXT,
  "movementId" TEXT UNIQUE REFERENCES "StockMovement"("id") ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS "ShopPayment_merchantId_receivedAt_idx" ON "ShopPayment"("merchantId","receivedAt");

CREATE TABLE IF NOT EXISTS "SourceDoc" (
  "id" TEXT PRIMARY KEY,
  "merchantId" TEXT NOT NULL REFERENCES "Merchant"("id") ON DELETE CASCADE,
  "kind" TEXT NOT NULL,
  "filename" TEXT NOT NULL,
  "mime" TEXT NOT NULL,
  "bytes" INTEGER NOT NULL,
  "rows" INTEGER NOT NULL DEFAULT 0,
  "summary" JSONB,
  "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "SourceDoc_merchantId_uploadedAt_idx" ON "SourceDoc"("merchantId","uploadedAt");
