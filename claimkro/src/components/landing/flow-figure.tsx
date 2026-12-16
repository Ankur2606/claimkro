/**
 * The flow figure, drawn by the design agent's generator from the register
 * payload. The drawing is used as generated; only its colour tokens are taken
 * from this page so it sits on the paper ground, and the mobile cut is the
 * vertical drawing rather than the wide one scaled down.
 *
 * Two numbers on the drawing are filled here rather than baked into the file,
 * so a figure that appears on the page comes from the same payload as the rest
 * of it: the cover it is raised to, which is the top of the register's range,
 * and the amount carried at the loss.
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

export type FlowFigures = { raised: string; carried: string };

function fill(svg: string, figures: FlowFigures): string {
  return svg.replace(/\{\{RAISED\}\}/g, figures.raised).replace(/\{\{CARRIED\}\}/g, figures.carried);
}

export function FlowFigure({ figures }: { figures: FlowFigures }) {
  return (
    <figure className={styles.wrap}>
      <div className={styles.wide} dangerouslySetInnerHTML={{ __html: fill(wide, figures) }} />
      <div className={styles.tall} dangerouslySetInnerHTML={{ __html: fill(tall, figures) }} />
      <div className={styles.print} dangerouslySetInnerHTML={{ __html: fill(print, figures) }} />
      <figcaption className={styles.cap}>
        The cover he holds against the register at the loss, the gap between them, and the cover raised to
        the top of the register&rsquo;s range after fifteen days. Drawn from the register payload, not placed
        by hand.
      </figcaption>
    </figure>
  );
}
