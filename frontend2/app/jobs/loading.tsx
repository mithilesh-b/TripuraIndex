import styles from '@/components/jobs-listing.module.css';

export default function Loading() {
  return (
    <div className={styles.shell}>
      <div className={`container-x ${styles.page}`}>
        <div role="status" aria-live="polite" aria-busy="true">
          <span className="sr-only">Loading jobs and recruitment notices…</span>
          <div aria-hidden="true">
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 18 }}>
              <span className={styles.skBlock} style={{ width: 42, height: 11 }} />
              <span className={styles.skBlock} style={{ width: 6, height: 6 }} />
              <span className={styles.skBlock} style={{ width: 38, height: 11 }} />
            </div>
            <div className={styles.mastheadRow}>
              <div className={styles.mastheadCopy}>
                <span className={styles.skBlock} style={{ width: 96, height: 11 }} />
                <span className={styles.skBlock} style={{ width: 280, maxWidth: '82%', height: 44, marginTop: 12 }} />
                <span className={styles.skBlock} style={{ width: 420, maxWidth: '94%', height: 13, marginTop: 16 }} />
                <span className={styles.skBlock} style={{ width: 330, maxWidth: '84%', height: 13, marginTop: 8 }} />
              </div>
              <span className={styles.skBlock} style={{ width: 140, height: 14 }} />
            </div>

            <div className={styles.categoriesWrap}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', paddingBottom: 10, marginBottom: 14, borderBottom: '2px solid var(--jobs-ink)' }}>
                <span className={styles.skBlock} style={{ width: 260, height: 28 }} />
                <span className={styles.skBlock} style={{ width: 120, height: 12 }} />
              </div>
              <div className={styles.skCategories}>
                {[0, 1, 2, 3, 4, 5, 6, 7].map(index => (
                  <div key={index} className={styles.skCatCard}>
                    <span className={styles.skBlock} style={{ width: 19, height: 19 }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <span className={styles.skBlock} style={{ width: index % 3 === 1 ? '66%' : '78%', height: 14 }} />
                      <span className={styles.skBlock} style={{ width: '92%', height: 10, marginTop: 7 }} />
                      <span className={styles.skBlock} style={{ width: '68%', height: 10, marginTop: 4 }} />
                      <span className={styles.skBlock} style={{ width: 58, height: 9, marginTop: 9 }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className={styles.listings}>
              <div className={styles.sectionHead}>
                <span className={styles.skBlock} style={{ width: 190, height: 26 }} />
                <span className={styles.skBlock} style={{ width: 78, height: 12 }} />
              </div>
              <div className={styles.tabs} style={{ marginTop: 16 }}>
                {[58, 76, 62, 104, 86].map((width, index) => (
                  <span key={index} className={styles.skBlock} style={{ width, height: 12, margin: '12px 0' }} />
                ))}
              </div>
              <div className={styles.filters} style={{ marginTop: 16 }}>
                <div className={`${styles.field} ${styles.fieldSearch}`}>
                  <span className={styles.skBlock} style={{ width: 110, height: 9 }} />
                  <span className={styles.skBlock} style={{ width: '100%', height: 38 }} />
                </div>
                <div className={`${styles.field} ${styles.fieldCategory}`}>
                  <span className={styles.skBlock} style={{ width: 60, height: 9 }} />
                  <span className={styles.skBlock} style={{ width: '100%', height: 38 }} />
                </div>
                <div className={`${styles.field} ${styles.fieldDistrict}`}>
                  <span className={styles.skBlock} style={{ width: 52, height: 9 }} />
                  <span className={styles.skBlock} style={{ width: '100%', height: 38 }} />
                </div>
                <span className={styles.skBlock} style={{ width: 78, height: 38 }} />
                <span className={styles.skBlock} style={{ width: 150, height: 12, marginTop: 4 }} />
              </div>
              <span className={styles.skBlock} style={{ width: 140, height: 12, margin: '18px 0 12px' }} />
              <div className={styles.jobGrid}>
                {[0, 1, 2, 3].map(index => (
                  <div key={index} className={styles.jobCard}>
                    <div className={styles.jobDate} style={{ borderRight: '1px solid var(--jobs-line)' }}>
                      <span className={styles.skBlock} style={{ width: 26, height: 20 }} />
                      <span className={styles.skBlock} style={{ width: 24, height: 9, marginTop: 5 }} />
                    </div>
                    <div className={styles.jobBody}>
                      <span className={styles.skBlock} style={{ width: 96, height: 10 }} />
                      <span className={styles.skBlock} style={{ width: index % 2 ? '72%' : '86%', height: 17, marginTop: 9 }} />
                      <span className={styles.skBlock} style={{ width: '64%', height: 17, marginTop: 6 }} />
                      <span className={styles.skBlock} style={{ width: '70%', height: 11, marginTop: 11 }} />
                      <span className={styles.skBlock} style={{ width: 112, height: 11, marginTop: 9 }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
