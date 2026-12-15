/**
 * The flow figure, drawn by the design agent's generator from the register
 * payload. The drawing is used as generated; only its colour tokens are taken
 * from this page so it sits on the paper ground, and the mobile cut is the
 * vertical drawing rather than the wide one scaled down.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import styles from './flow-figure.module.css';

function load(file: string): string {
  const raw = readFileSync(path.join(process.cwd(), 'src/components/landing/loop', file), 'utf8');
  // the generator writes its own colour into a style attribute; the page owns
  // colour, so the attribute goes and the tokens come from CSS
  return raw.replace(/\sstyle="color:[^"]*"/, '').replace(/<svg /, '<svg aria-hidden="true" focusable="false" ');
}

const wide = load('loop-1440.svg');
const tall = load('loop-390.svg');

export function FlowFigure() {
  return (
    <figure className={styles.wrap}>
      <div className={styles.wide} dangerouslySetInnerHTML={{ __html: wide }} />
      <div className={styles.tall} dangerouslySetInnerHTML={{ __html: tall }} />
      <figcaption className={styles.cap}>
        Ten sweeps, the register moving under them, the cover he holds and the gap that opens at the
        loss. Drawn from the register payload, not placed by hand.
      </figcaption>
    </figure>
  );
}
