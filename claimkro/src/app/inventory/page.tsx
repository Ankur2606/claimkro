import { WorkspaceShell } from '@/components/product/shell';
import { workspacePage } from '@/lib/product/page-access';
import { loadInventory } from '@/lib/inventory/data';
import { InventoryClient } from '@/components/product/inventory';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Stock · ClaimKro' };

/**
 * The inventory half. What the shop holds and what it paid, kept current by a
 * catalogue file and by the owner speaking, with every movement traceable to the
 * words and the clip that made it.
 */
export default async function Inventory() {
  const access = await workspacePage();
  const data = await loadInventory(access);
  return (
    <WorkspaceShell
      active="/inventory"
      label={access.shop.name}
      title="Stock"
      detail="What you hold and what it cost. Set it once from your price list, then keep it current by speaking."
    >
      <InventoryClient initial={data} />
    </WorkspaceShell>
  );
}
