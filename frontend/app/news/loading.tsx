import styles from './news.module.css';

export default function Loading() {
  return (
    <div className={styles.shell}>
      <div className={`container-x ${styles.page}`}>
        <div role="status" aria-live="polite" aria-busy="true">
          <span className="sr-only">Loading Tripura news…</span>
          <div aria-hidden="true">
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 18 }}>
              <span className={styles.skBlock} style={{ width: 42, height: 11 }} />
              <span className={styles.skBlock} style={{ width: 6, height: 6 }} />
              <span className={styles.skBlock} style={{ width: 38, height: 11 }} />
            </div>
            <header className={styles.masthead}>
              <div className={styles.mastheadRow}>
                <div className={styles.mastheadCopy}>
                  <span className={styles.skBlock} style={{ width: 74, height: 11 }} />
                  <span className={styles.skBlock} style={{ width: 260, maxWidth: '82%', height: 44, marginTop: 12 }} />
                  <span className={styles.skBlock} style={{ width: 380, maxWidth: '92%', height: 13, marginTop: 16 }} />
                </div>
                <div className={styles.search}>
                  <span className={styles.skBlock} style={{ flex: 1, height: 38 }} />
                  <span className={styles.skBlock} style={{ width: 82, height: 38 }} />
                </div>
              </div>
              <div className={styles.categories}>
                {[58, 64, 74, 62, 76, 70, 60, 82].map((width, index) => (
                  <span key={index} className={styles.skBlock} style={{ width, height: 12, margin: '12px 0' }} />
                ))}
              </div>
            </header>
            <div className={`${styles.list} ${styles.grid}`}>
              {[0, 1, 2, 3, 4, 5].map(index => (
                <div key={index} className={styles.card}>
                  <span className={styles.skBlock} style={{ width: '100%', aspectRatio: '16 / 10', borderRadius: 0 }} />
                  <div className={styles.cardBody}>
                    <span className={styles.skBlock} style={{ width: 96, height: 10 }} />
                    <span className={styles.skBlock} style={{ width: index % 2 ? '72%' : '88%', height: 18, marginTop: 10 }} />
                    <span className={styles.skBlock} style={{ width: '66%', height: 18, marginTop: 6 }} />
                    <span className={styles.skBlock} style={{ width: '94%', height: 11, marginTop: 12 }} />
                    <span className={styles.skBlock} style={{ width: '78%', height: 11, marginTop: 7 }} />
                    <span className={styles.skBlock} style={{ width: 122, height: 10, marginTop: 16 }} />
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
