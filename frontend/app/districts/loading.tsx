import styles from './districts.module.css';

export default function Loading() {
  return (
    <div className={styles.shell}>
      <div className={`container-x ${styles.page}`}>
        <div role="status" aria-live="polite" aria-busy="true">
          <span className="sr-only">Loading Tripura districts…</span>
          <div aria-hidden="true">
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 18 }}>
              <span className={styles.skBlock} style={{ width: 42, height: 11 }} />
              <span className={styles.skBlock} style={{ width: 6, height: 6 }} />
              <span className={styles.skBlock} style={{ width: 48, height: 11 }} />
            </div>
            <span className={styles.skBlock} style={{ width: 92, height: 11 }} />
            <div className={styles.mastheadRow}>
              <div className={styles.mastheadCopy}>
                <span className={styles.skBlock} style={{ width: 320, maxWidth: '86%', height: 40, marginTop: 12 }} />
                <span className={styles.skBlock} style={{ width: 430, maxWidth: '94%', height: 13, marginTop: 16 }} />
              </div>
              <span className={styles.skBlock} style={{ width: 156, height: 12 }} />
            </div>

            <div className={styles.mapSection} style={{ marginTop: 24 }}>
              <div className={styles.mapGrid}>
                <div className={styles.skMapCard}>
                  <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
                    <span className={styles.skBlock} style={{ flex: 1, height: 34 }} />
                    <span className={styles.skBlock} style={{ width: 34, height: 34 }} />
                    <span className={styles.skBlock} style={{ width: 34, height: 34 }} />
                    <span className={styles.skBlock} style={{ width: 68, height: 34 }} />
                  </div>
                  <div className={styles.skMapViewport}>
                    <span className={`${styles.skBlock} ${styles.skMapShape}`} style={{ width: 150, height: 270 }} />
                  </div>
                  <span className={styles.skBlock} style={{ width: '62%', height: 10, marginTop: 12 }} />
                </div>
                <div>
                  {[0, 1, 2, 3, 4, 5, 6, 7].map(index => (
                    <div key={index} className={styles.skDistrictRow}>
                      <div style={{ flex: 1 }}>
                        <span className={styles.skBlock} style={{ width: index % 3 === 1 ? 108 : 96, height: 16 }} />
                        <span className={styles.skBlock} style={{ width: index % 2 ? 78 : 64, height: 11, marginTop: 7 }} />
                      </div>
                      <span className={styles.skBlock} style={{ width: 74, height: 11 }} />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className={styles.faqSection}>
              <div className={styles.sectionHead}>
                <span className={styles.skBlock} style={{ width: 176, height: 24 }} />
              </div>
              {[0, 1].map(index => (
                <div key={index} className={styles.faqItem}>
                  <span className={styles.skBlock} style={{ width: index ? 190 : 230, height: 18 }} />
                  <span className={styles.skBlock} style={{ width: '78%', height: 11, marginTop: 10 }} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
