/**
 * The wall. Eight screens, all of them the shipped app, at the two widths the
 * page is built for. It stands where a logo wall would stand, because a logo
 * wall of companies that never bought anything is the fastest way to lose a
 * judge on a project this young. The screenshots are captured from the live
 * build by scripts/capture-screens.mjs and served as WebP.
 */
import { LANDING } from '@/lib/landing-copy';
import styles from './landing.module.css';

/** Two of the eight screens are phone first: the camera and the sweep. They sit
 *  in the wall as phones, on the same paper, so the wall says which surface each
 *  screen lives on instead of pretending everything is a laptop. */
const ON_A_PHONE = new Set(['setup', 'sweep']);

export function Wall() {
  return (
    <section className={styles.wall} id="screens">
      <div className={styles.shell}>
        <div className={styles.wallHead}>
          <div>
            <p className={styles.folio}>
              <b>{LANDING.wall.folio[0]}</b>
              {LANDING.wall.folio[1]}
            </p>
            <p className={styles.kicker}>{LANDING.wall.kicker}</p>
            <h2 className={styles.wallH} style={{ marginTop: 18 }}>
              {LANDING.wall.h}
            </h2>
          </div>
          <p className={styles.wallNote}>{LANDING.wall.note}</p>
        </div>

        <div className={styles.grid}>
          {LANDING.wall.items.map((item) => (
            <figure key={item.file} className={styles.cell}>
              {ON_A_PHONE.has(item.file) ? (
                <a className={`${styles.cellShot} ${styles.cellMat}`} href={item.route} aria-label={`${item.name}, ${item.route}`}>
                  <span className={styles.wallPhone}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/shots/${item.file}-390.webp`}
                      alt={`${item.name}, a screen from the shipped app on a phone`}
                      width={780}
                      height={1688}
                      loading="lazy"
                      decoding="async"
                    />
                  </span>
                </a>
              ) : (
                <a className={styles.cellShot} href={item.route} aria-label={`${item.name}, ${item.route}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/shots/${item.file}-1440-crop.webp`}
                    alt={`${item.name}, a screen from the shipped app`}
                    width={860}
                    height={800}
                    loading="lazy"
                    decoding="async"
                  />
                </a>
              )}
              <figcaption className={styles.cellCap}>
                <span>{item.name}</span>
                <b>{item.route}</b>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
