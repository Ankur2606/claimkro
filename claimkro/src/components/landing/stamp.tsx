/**
 * The mark the product already carries. Same box, same rotation, same mono
 * setting as .stamp in the app's stylesheet, so the landing and the register
 * are stamped by the same hand.
 */
import styles from './stamp.module.css';

export function Stamp({ tone = 'paper' }: { tone?: 'paper' | 'night' }) {
  return (
    <div className={`${styles.stamp} ${tone === 'night' ? styles.night : styles.paper}`} role="img" aria-label="Under insured">
      <span>
        UNDER
        <br />
        INSURED
      </span>
    </div>
  );
}
