import styles from './advertisements.module.css';

export default function Loading() {
  return (
    <div className={styles.shell}>
      <div className={`container-x ${styles.page}`}>
        <div role="status" aria-live="polite" aria-busy="true">
          <span className="sr-only">Loading advertisements…</span>
          <div aria-hidden="true">
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 18 }}>
              <span className={styles.skBlock} style={{ width: 42, height: 11 }} />
              <span className={styles.skBlock} style={{ width: 6, height: 6 }} />
              <span className={styles.skBlock} style={{ width: 72, height: 11 }} />
            </div>
            <span className={styles.skBlock} style={{ width: 86, height: 11 }} />
            <div className={styles.mastheadRow}>
              <div className={styles.mastheadCopy}>
                <span className={styles.skBlock} style={{ width: 310, maxWidth: '86%', height: 40, marginTop: 12 }} />
                <span className={styles.skBlock} style={{ width: 430, maxWidth: '94%', height: 13, marginTop: 16 }} />
              </div>
              <span className={styles.skBlock} style={{ width: 158, height: 36 }} />
            </div>
            <div className={styles.filters} style={{ marginTop: 22 }}>
              <span className={styles.skBlock} style={{ width: 190, height: 36 }} />
              <span className={styles.skBlock} style={{ width: 170, height: 36 }} />
              <span className={styles.skBlock} style={{ width: 74, height: 36 }} />
            </div>
            <div className={`${styles.listings} ${styles.grid}`}>
              {[0, 1, 2, 3, 4, 5].map(index => (
                <div key={index} className={styles.adCard}>
                  <span className={styles.skBlock} style={{ width: '100%', aspectRatio: '16 / 9', borderRadius: 0 }} />
                  <div className={styles.adBody}>
                    <span className={styles.skBlock} style={{ width: 72, height: 16 }} />
                    <span className={styles.skBlock} style={{ width: index % 2 ? '68%' : '82%', height: 18, marginTop: 10 }} />
                    <span className={styles.skBlock} style={{ width: '94%', height: 11, marginTop: 10 }} />
                    <span className={styles.skBlock} style={{ width: '72%', height: 11, marginTop: 7 }} />
                    <span className={styles.skBlock} style={{ width: 138, height: 10, marginTop: 16 }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
