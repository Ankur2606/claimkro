'use client';

/**
 * The shop's name and city, as rows a merchant can actually correct. Nothing
 * else on the profile is editable, and a saved change says so in place rather
 * than reloading the screen under the person's finger.
 */
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function EditShop({ name, city, canEdit }: { name: string; city: string; canEdit: boolean }) {
  const router = useRouter();
  const [shop, setShop] = useState(name);
  const [town, setTown] = useState(city);
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [error, setError] = useState('');

  if (!canEdit) return null;

  async function save() {
    setState('saving');
    setError('');
    const response = await fetch('/api/shop/profile', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: shop, city: town }),
    });
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      setError(body.error ?? 'That did not save.');
      setState('error');
      return;
    }
    setState('saved');
    router.refresh();
  }

  const field = {
    width: '100%',
    minHeight: 44,
    padding: '0 12px',
    borderRadius: 12,
    border: '1px solid var(--line)',
    background: 'transparent',
    color: 'var(--ink)',
    font: 'inherit',
    fontSize: 15,
  } as const;

  return (
    <div style={{ display: 'grid', gap: 10, marginTop: 14 }}>
      <label className="k-label" htmlFor="shop-name">Shop name</label>
      <input id="shop-name" style={field} value={shop} onChange={(e) => setShop(e.target.value)} autoComplete="organization" />
      <label className="k-label" htmlFor="shop-city">City</label>
      <input id="shop-city" style={field} value={town} onChange={(e) => setTown(e.target.value)} autoComplete="address-level2" />
      <button
        type="button"
        className="k-btn"
        onClick={save}
        disabled={state === 'saving'}
        style={{ marginTop: 6, opacity: state === 'saving' ? 0.7 : 1 }}
      >
        {state === 'saving' ? 'Saving' : state === 'saved' ? 'Saved' : 'Save these two rows'}
      </button>
      {state === 'error' ? <p className="k-sec" style={{ color: 'var(--signal)' }}>{error}</p> : null}
    </div>
  );
}
