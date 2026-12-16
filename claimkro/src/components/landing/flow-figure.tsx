/**
 * The flow figure, drawn by the design agent's generator from the register
 * payload. The drawing is used as generated; only its colour tokens are taken
 * from this page so it sits on the paper ground, and the mobile cut is the
 * vertical drawing rather than the wide one scaled down.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import styles from './flow-figure.module.css';

function load(file: string, ns: string): string {
  const raw = readFileSync(path.join(process.cwd(), 'src/components/landing/loop', file), 'utf8');
  // three cuts share one page, so the pattern each one draws its gap with needs
  // its own id: a duplicate id resolves to the first cut, which is display none
  // at the other width and paints nothing
  const own = raw.replace(/id="gap"/g, `id="gap-${ns}"`).replace(/url\(#gap\)/g, `url(#gap-${ns})`);
  // the generator writes its own colour into a style attribute; the page owns
  // colour, so the attribute goes and the tokens come from CSS
  return own.replace(/\sstyle="color:[^"]*"/, '').replace(/<svg /, '<svg aria-hidden="true" focusable="false" ');
}

const wide = load('loop-1440.svg', 'wide');
const tall = load('loop-390.svg', 'tall');
const print = load('loop-print.svg', 'print');

export function FlowFigure() {
  return (
    <figure className={styles.wrap}>
      <div className={styles.wide} dangerouslySetInnerHTML={{ __html: wide }} />
      <div className={styles.tall} dangerouslySetInnerHTML={{ __html: tall }} />
      <div className={styles.print} dangerouslySetInnerHTML={{ __html: print }} />
      <figcaption className={styles.cap}>
        Ten sweeps, the register moving under them, the cover he holds and the gap that opens at the
        loss. Drawn from the register payload, not placed by hand.
      </figcaption>
    </figure>
  );
}
