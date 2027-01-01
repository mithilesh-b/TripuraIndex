import styles from './calendar.module.css';

export default function Loading() {
  return (
    <div className={styles.shell}>
      <div className={`container-x ${styles.page}`}>
        <div role="status" aria-live="polite" aria-busy="true">
          <span className="sr-only">Loading recruitment calendar…</span>
          <div aria-hidden="true">
            <span className={styles.skBlock} style={{ width: 96, height: 11 }} />
            <span className={styles.skBlock} style={{ width: 280, maxWidth: '82%', height: 42, marginTop: 12 }} />
            <span className={styles.skBlock} style={{ width: 430, maxWidth: '94%', height: 13, marginTop: 16 }} />

            <div className={styles.controls} style={{ marginTop: 22 }}>
              <div className={styles.controlsTop}>
                <span className={styles.skBlock} style={{ width: 148, height: 34 }} />
                <div className={styles.controlsActions}>
                  <span className={styles.skBlock} style={{ width: 100, height: 34 }} />
                  <span className={styles.skBlock} style={{ width: 118, height: 12 }} />
                </div>
              </div>
              <div className={styles.filterRow}>
                {[0, 1, 2, 3].map(index => <span key={index} className={styles.skBlock} style={{ width: '100%', height: 36 }} />)}
              </div>
              <div className={styles.legend}>
                {[92, 74, 104, 54, 60, 84].map((width, index) => <span key={index} className={styles.skBlock} style={{ width, height: 9 }} />)}
              </div>
            </div>

            <div className={styles.monthSection}>
              <div className={styles.monthBar}>
                <span className={styles.skBlock} style={{ width: 34, height: 34 }} />
                <span className={styles.skBlock} style={{ width: 156, height: 22 }} />
                <span className={styles.skBlock} style={{ width: 34, height: 34 }} />
              </div>
              <div className={styles.calendarPanel}>
                <div className={styles.skWeekdays}>
                  {Array.from({ length: 7 }, (_, index) => (
                    <span key={index}><i className={styles.skBlock} style={{ width: 28, height: 9, margin: '0 auto' }} /></span>
                  ))}
                </div>
                <div className={styles.skCalendarGrid}>
                  {Array.from({ length: 35 }, (_, index) => (
                    <div key={index} className={styles.skDay}>
                      <i className={styles.skBlock} style={{ width: 16, height: 10 }} />
                      {index % 5 === 1 && <i className={styles.skBlock} style={{ width: '100%', height: 16 }} />}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className={styles.eventsSection}>
              <div className={styles.sectionHead}>
                <span className={styles.skBlock} style={{ width: 190, height: 26 }} />
              </div>
              <div className={styles.eventGrid}>
                {[0, 1, 2, 3].map(index => (
                  <div key={index} className={styles.eventCard}>
                    <div className={styles.eventTop}>
                      <i className={styles.skBlock} style={{ width: 108, height: 18 }} />
                      <i className={styles.skBlock} style={{ width: 92, height: 10 }} />
                    </div>
                    <i className={styles.skBlock} style={{ width: index % 2 ? '72%' : '86%', height: 18, marginTop: 12 }} />
                    <i className={styles.skBlock} style={{ width: '62%', height: 18, marginTop: 6 }} />
                    <i className={styles.skBlock} style={{ width: '78%', height: 11, marginTop: 12 }} />
                    <i className={styles.skBlock} style={{ width: 168, height: 30, marginTop: 16 }} />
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
