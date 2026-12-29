import styles from './tourism.module.css';

export default function Loading() {
  return (
    <div className={styles.shell}>
      <div className={`container-x ${styles.page}`}>
        <div role="status" aria-live="polite" aria-busy="true">
          <span className="sr-only">Loading the Tripura tourism guide…</span>
          <div aria-hidden="true" className={styles.layout}>
            <div className={styles.hero}>
              <div className={styles.skHeroCopy}>
                <span className={styles.skBlock} style={{ width: 130, height: 11 }} />
                <span className={styles.skBlock} style={{ width: '72%', height: 44 }} />
                <span className={styles.skBlock} style={{ width: '92%', height: 13 }} />
                <span className={styles.skBlock} style={{ width: '68%', height: 13 }} />
                <span className={styles.skBlock} style={{ width: 150, height: 38, marginTop: 8 }} />
                <span className={styles.skBlock} style={{ width: '100%', height: 1, marginTop: 8 }} />
                <span className={styles.skBlock} style={{ width: 180, height: 20 }} />
                <span className={styles.skBlock} style={{ width: '84%', height: 12 }} />
                <span className={styles.skBlock} style={{ width: '62%', height: 12 }} />
              </div>
              <span className={styles.skBlock} style={{ minHeight: 280, height: '100%', borderRadius: 0 }} />
            </div>

            <div className={styles.events}>
              <span className={styles.skBlock} style={{ width: 210, height: 22 }} />
              <span className={styles.skBlock} style={{ width: 170, height: 18, marginTop: 18 }} />
              <span className={styles.skBlock} style={{ width: 120, height: 11, marginTop: 8 }} />
              <div className={styles.nextStop}>
                <span className={styles.skBlock} style={{ width: 110, height: 10 }} />
                <span className={styles.skBlock} style={{ width: '72%', height: 16, marginTop: 8 }} />
                <span className={styles.skBlock} style={{ width: '52%', height: 11, marginTop: 8 }} />
              </div>
              {[0, 1, 2, 3, 4].map(index => (
                <div key={index} style={{ padding: '11px 0', borderTop: index === 0 ? 0 : '1px solid var(--tour-line)' }}>
                  <span className={styles.skBlock} style={{ width: 82, height: 10 }} />
                  <span className={styles.skBlock} style={{ width: index % 2 ? '48%' : '58%', height: 15, marginTop: 7 }} />
                  <span className={styles.skBlock} style={{ width: '78%', height: 11, marginTop: 7 }} />
                </div>
              ))}
            </div>

            <div className={styles.placesCol}>
              <div className={styles.sectionHead}>
                <span className={styles.skBlock} style={{ width: 180, height: 24 }} />
                <span className={styles.skBlock} style={{ width: 96, height: 12 }} />
              </div>
              <div className={styles.placesGrid}>
                {[0, 1, 2, 3, 4, 5].map(index => (
                  <div key={index} className={styles.skCard}>
                    <span className={styles.skBlock} style={{ width: '100%', aspectRatio: '4 / 3', borderRadius: 0 }} />
                    <div className={styles.skCardBody}>
                      <span className={styles.skBlock} style={{ width: index % 2 ? '58%' : '70%', height: 17 }} />
                      <span className={styles.skBlock} style={{ width: 96, height: 11 }} />
                      <span className={styles.skBlock} style={{ width: '94%', height: 11 }} />
                      <span className={styles.skBlock} style={{ width: '76%', height: 11 }} />
                      <span className={styles.skBlock} style={{ width: 132, height: 11, marginTop: 4 }} />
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
