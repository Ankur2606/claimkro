'use client';

/**
 * The money trail chart, fetched when the card renders instead of with the page.
 *
 * The page is a server component and cannot call a browser-only dynamic import,
 * so this thin client wrapper does it. The placeholder is the chart's own height,
 * so the card does not change size when the chart arrives.
 */
import dynamic from 'next/dynamic';

export const MoneyChartLazy = dynamic(() => import('./charts').then((m) => m.MoneyChart), {
  ssr: false,
  loading: () => <div style={{ height: 210 }} aria-hidden="true" />,
});
