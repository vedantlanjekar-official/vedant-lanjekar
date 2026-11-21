import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Trophy } from 'lucide-react';
import { achievementGroups, achievementsSummary, prizeMoney, type Achievement } from '../../data/achievements';
import { achievementArchive, achievementImages } from '../../data/media';
import type { Certificate } from '../../data/types';
import { canParallax, countUp, gsap, prefersReducedMotion, ScrollTrigger } from '../../lib/motion';
import { Section, SectionHeader } from '../layout/Section';
import { Reveal } from '../interactions/Reveal';
import { ImageViewer } from '../ui/ImageViewer';
import styles from './Achievements.module.css';

type YearFilter = 'all' | '2026' | '2025' | 'additional';
type TierFilter = 'all' | 'win' | 'runner' | 'finalist';
type Tier = 'win' | 'runner' | 'finalist';

interface FlatItem {
  id: string;
  year: YearFilter;
  yearLabel: string;
  achievement: Achievement;
  cert?: Certificate;
  viewerIndex: number;
}

const tierOf = (position: string): Tier =>
  /^winner|presentation winner/i.test(position) ? 'win' : /runner/i.test(position) ? 'runner' : 'finalist';

const yearOf = (title: string): { key: YearFilter; label: string } => {
  const m = title.match(/^(\d{4})/);
  if (m) return { key: m[1] as YearFilter, label: m[1] };
  return { key: 'additional', label: 'More' };
};

function buildFlat(): FlatItem[] {
  const certNums = Object.keys(achievementImages);
  const out: FlatItem[] = [];
  for (const g of achievementGroups) {
    const y = yearOf(g.title);
    for (const a of g.items) {
      out.push({
        id: a.num,
        year: y.key,
        yearLabel: y.label,
        achievement: a,
        cert: achievementImages[a.num],
        viewerIndex: certNums.indexOf(a.num),
      });
    }
  }
  return out;
}

const FLAT = buildFlat();
const CERT_NUMS = Object.keys(achievementImages);

export function Achievements() {
  const root = useRef<HTMLDivElement>(null);
  const prize = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const progressFill = useRef<HTMLDivElement>(null);
  const [viewer, setViewer] = useState<number | null>(null);
  const [year, setYear] = useState<YearFilter>('all');
  const [tier, setTier] = useState<TierFilter>('all');
  const [activeId, setActiveId] = useState<string | null>(FLAT[0]?.id ?? null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [archiveActive, setArchiveActive] = useState(0);
  const hoverLock = useRef(false);

  const viewerItems = useMemo(() => [...CERT_NUMS.map((n) => achievementImages[n]), ...achievementArchive], []);

  const counts = useMemo(() => {
    const base = year === 'all' ? FLAT : FLAT.filter((x) => x.year === year);
    return {
      all: base.length,
      win: base.filter((x) => tierOf(x.achievement.position) === 'win').length,
      runner: base.filter((x) => tierOf(x.achievement.position) === 'runner').length,
      finalist: base.filter((x) => tierOf(x.achievement.position) === 'finalist').length,
    };
  }, [year]);

  const filtered = useMemo(() => {
    return FLAT.filter((x) => {
      if (year !== 'all' && x.year !== year) return false;
      if (tier !== 'all' && tierOf(x.achievement.position) !== tier) return false;
      return true;
    });
  }, [year, tier]);

  const active = filtered.find((x) => x.id === activeId) ?? filtered[0] ?? null;
  const activeIndex = Math.max(0, filtered.findIndex((x) => x.id === active?.id));

  useLayoutEffect(() => {
    if (filtered.length && !filtered.some((x) => x.id === activeId)) {
      setActiveId(filtered[0].id);
      setExpanded(null);
    }
  }, [filtered, activeId]);

  /* Calm prize count + light parallax + board progress */
  useLayoutEffect(() => {
    if (prefersReducedMotion()) return;
    const amountEl = prize.current?.querySelector<HTMLElement>(`.${styles.amount}`);
    const ctx = gsap.context(() => {
      if (amountEl) countUp(amountEl, 154500, { prefix: '₹', suffix: '+', duration: 1.6 });

      if (canParallax() && prize.current) {
        gsap.fromTo(
          prize.current,
          { xPercent: -3 },
          {
            xPercent: 3,
            ease: 'none',
            scrollTrigger: {
              trigger: prize.current.parentElement,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 1.1,
              invalidateOnRefresh: true,
            },
          },
        );
      }

      if (boardRef.current && progressFill.current) {
        gsap.fromTo(
          progressFill.current,
          { scaleY: 0 },
          {
            scaleY: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: boardRef.current,
              start: 'top 55%',
              end: 'bottom 45%',
              scrub: true,
            },
          },
        );
      }
    }, root);

    return () => ctx.revert();
  }, []);

  /* Side card follows scroll: whichever row is nearest viewport center becomes active */
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const rows = Array.from(list.querySelectorAll<HTMLElement>('[data-ach-row]'));
    if (!rows.length) return;

    const pick = () => {
      if (hoverLock.current) return;
      const mid = window.innerHeight * 0.42;
      let bestId = rows[0]?.dataset.id ?? null;
      let bestDist = Infinity;
      for (const row of rows) {
        const r = row.getBoundingClientRect();
        const center = r.top + r.height / 2;
        const dist = Math.abs(center - mid);
        if (dist < bestDist) {
          bestDist = dist;
          bestId = row.dataset.id ?? bestId;
        }
      }
      if (bestId) setActiveId((cur) => (cur === bestId ? cur : bestId));
    };

    pick();
    window.addEventListener('scroll', pick, { passive: true });
    window.addEventListener('resize', pick);
    const io = new IntersectionObserver(pick, { root: null, threshold: [0, 0.25, 0.5, 0.75, 1] });
    rows.forEach((r) => io.observe(r));
    return () => {
      window.removeEventListener('scroll', pick);
      window.removeEventListener('resize', pick);
      io.disconnect();
    };
  }, [filtered]);

  useLayoutEffect(() => {
    ScrollTrigger.refresh();
  }, [year, tier]);

  const yearTabs: { id: YearFilter; label: string; count: number }[] = [
    { id: 'all', label: 'All years', count: FLAT.length },
    { id: '2026', label: '2026', count: FLAT.filter((x) => x.year === '2026').length },
    { id: '2025', label: '2025', count: FLAT.filter((x) => x.year === '2025').length },
    { id: 'additional', label: 'Additional', count: FLAT.filter((x) => x.year === 'additional').length },
  ];

  const tierTabs: { id: TierFilter; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: counts.all },
    { id: 'win', label: 'Wins', count: counts.win },
    { id: 'runner', label: 'Runners', count: counts.runner },
    { id: 'finalist', label: 'Finalists', count: counts.finalist },
  ];

  const showArchive = year === 'all' || year === 'additional';

  return (
    <Section id="achievements">
      <div ref={root} className={styles.root}>
        <SectionHeader id="achievements" layout="split" kicker={achievementsSummary} />

        <div className={styles.prizeWrap}>
          <div ref={prize} className={styles.prize}>
            <span className={styles.amount} aria-label={prizeMoney.amount}>
              {prizeMoney.amount}
            </span>
          </div>
          <Reveal className={styles.prizeLabel}>
            <span className={styles.prizeDot} aria-hidden="true" />
            <span className="t-mono">{prizeMoney.label}</span>
          </Reveal>
        </div>

        <div className={styles.controls} role="toolbar" aria-label="Filter achievements">
          <div className={styles.years} role="tablist" aria-label="Year">
            {yearTabs.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={year === t.id}
                className={styles.yearTab}
                data-on={year === t.id || undefined}
                onClick={() => {
                  setYear(t.id);
                  setTier('all');
                }}
              >
                <span>{t.label}</span>
                <span className={styles.tabCount}>{String(t.count).padStart(2, '0')}</span>
              </button>
            ))}
          </div>

          <div className={styles.stats} role="group" aria-label="Result tier">
            {tierTabs.map((t) => (
              <button
                key={t.id}
                type="button"
                className={styles.stat}
                data-tier={t.id}
                data-on={tier === t.id || undefined}
                onClick={() => setTier(t.id)}
                aria-pressed={tier === t.id}
              >
                <span className={styles.statValue}>{String(t.count).padStart(2, '0')}</span>
                <span className={styles.statLabel}>{t.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div ref={boardRef} className={styles.board}>
          <div className={styles.progressRail} aria-hidden="true">
            <div ref={progressFill} className={styles.progressFill} />
          </div>

          <div className={styles.listCol}>
            <p className={styles.resultMeta}>
              <span className="t-mono">Showing</span>
              <strong>{String(filtered.length).padStart(2, '0')}</strong>
              <span className="t-mono">of {String(FLAT.length).padStart(2, '0')}</span>
            </p>

            <div ref={listRef} className={styles.list} role="list">
              {filtered.map((item, i) => {
                const a = item.achievement;
                const t = tierOf(a.position);
                const isActive = active?.id === item.id;
                const isOpen = expanded === item.id;
                return (
                  <article
                    key={item.id}
                    role="listitem"
                    data-ach-row
                    data-id={item.id}
                    className={styles.row}
                    data-active={isActive || undefined}
                    data-open={isOpen || undefined}
                    data-tier={t}
                    onMouseEnter={() => {
                      hoverLock.current = true;
                      setActiveId(item.id);
                    }}
                    onMouseLeave={() => {
                      hoverLock.current = false;
                    }}
                    onFocusCapture={() => setActiveId(item.id)}
                  >
                    <button
                      type="button"
                      className={styles.rowHit}
                      aria-expanded={isOpen}
                      onClick={() => setExpanded((cur) => (cur === item.id ? null : item.id))}
                    >
                      <span className={styles.rowIndex}>{String(i + 1).padStart(2, '0')}</span>
                      <span className={styles.rowMain}>
                        <span className={styles.rowTop}>
                          <span className={styles.rowYear}>{item.yearLabel}</span>
                          <span className={styles.level}>{a.level}</span>
                        </span>
                        <span className={styles.event}>{a.event}</span>
                        <span className={styles.recognition}>{a.recognition}</span>
                      </span>
                      <span className={styles.rowStatus}>
                        <span className={styles.position} data-tier={t}>
                          {a.position}
                        </span>
                      </span>
                      <span className={styles.rowChevron} aria-hidden="true" data-open={isOpen || undefined} />
                    </button>

                    <div className={styles.drawer} data-open={isOpen || undefined}>
                      <div className={styles.drawerInner}>
                        <dl className={styles.details}>
                          <div>
                            <dt className="t-mono">Organizer</dt>
                            <dd>{a.organizer}</dd>
                          </div>
                          {a.project && (
                            <div>
                              <dt className="t-mono">{a.projectLabel ?? 'Project'}</dt>
                              <dd>{a.project}</dd>
                            </div>
                          )}
                          <div>
                            <dt className="t-mono">Ref</dt>
                            <dd>{a.num}</dd>
                          </div>
                        </dl>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>

          <aside className={styles.stage} aria-label="Active achievement certificate">
            <div className={styles.stageSticky}>
              <div className={styles.stageHead}>
                <span className={`${styles.stageKicker} t-mono`}>Certificate</span>
                <span className={styles.dial}>
                  <span className={styles.dialNum}>{String(activeIndex + 1).padStart(2, '0')}</span>
                  <span className={styles.dialSep}>/</span>
                  <span className="t-mono">{String(Math.max(filtered.length, 1)).padStart(2, '0')}</span>
                </span>
              </div>

              {active ? (
                <div key={active.id} className={styles.stageBody}>
                  <p className={styles.stageYear}>{active.yearLabel}</p>
                  <div className={styles.stageMeta}>
                    <span className={styles.stageNum}>{active.achievement.num}</span>
                    <span className={styles.position} data-tier={tierOf(active.achievement.position)}>
                      {active.achievement.position}
                    </span>
                  </div>
                  <h3 className={styles.stageEvent}>{active.achievement.event}</h3>
                  <p className={styles.stageRec}>{active.achievement.recognition}</p>
                  {active.achievement.project && (
                    <p className={styles.stageProject}>
                      <span className="t-mono">{active.achievement.projectLabel ?? 'Project'}</span>
                      {active.achievement.project}
                    </p>
                  )}

                  {active.cert && active.viewerIndex >= 0 ? (
                    <button
                      type="button"
                      className={styles.stageCert}
                      onClick={() => setViewer(active.viewerIndex)}
                      aria-label={`View certificate: ${active.cert.title}`}
                    >
                      <span className={styles.stageFrame}>
                        <img
                          src={active.cert.image.thumb}
                          alt=""
                          width={active.cert.image.w}
                          height={active.cert.image.h}
                          loading="lazy"
                          decoding="async"
                        />
                      </span>
                      <span className={styles.stageCertCta}>
                        Open certificate <ArrowUpRight size={14} aria-hidden="true" />
                      </span>
                    </button>
                  ) : (
                    <div className={styles.stageEmpty}>
                      <Trophy size={18} strokeWidth={1.5} aria-hidden="true" />
                      <span className="t-mono">No certificate file attached</span>
                    </div>
                  )}
                </div>
              ) : (
                <p className={styles.stageEmpty}>No achievements match these filters.</p>
              )}
            </div>
          </aside>
        </div>

        {showArchive && (
          <div className={styles.archive}>
            <Reveal className={styles.subHead}>
              <div className={styles.subHeadMain}>
                <h4 className={styles.subTitle}>Certificate archive</h4>
                <p className={styles.subText}>
                  Additional event certificates from the Hackathon, Ideathon, Project Exhibition and Conference collection.
                </p>
              </div>
              <p className={styles.archiveCount}>
                <strong>{String(achievementArchive.length).padStart(2, '0')}</strong>
                <span className="t-mono">records</span>
              </p>
            </Reveal>

            <div className={styles.archiveBoard}>
              <ol className={styles.archiveList} aria-label="Archive certificates">
                {achievementArchive.map((c, i) => (
                  <li key={c.image.id}>
                    <button
                      type="button"
                      className={styles.archiveRow}
                      data-active={archiveActive === i || undefined}
                      onMouseEnter={() => setArchiveActive(i)}
                      onFocus={() => setArchiveActive(i)}
                      onClick={() => {
                        setArchiveActive(i);
                        setViewer(CERT_NUMS.length + i);
                      }}
                      aria-label={`${String(i + 1).padStart(2, '0')} ${c.title}. View certificate`}
                    >
                      <span className={styles.archiveNum}>{String(i + 1).padStart(2, '0')}</span>
                      <span className={styles.archiveMain}>
                        <span className={styles.archiveTitle}>{c.title}</span>
                        {c.caption && <span className={styles.archiveCap}>{c.caption}</span>}
                      </span>
                      <span className={styles.archiveArrow} aria-hidden="true">
                        <ArrowUpRight size={16} />
                      </span>
                    </button>
                  </li>
                ))}
              </ol>

              <aside className={styles.archiveStage} aria-hidden="true">
                <div className={styles.archiveSticky}>
                  <div className={styles.archiveStageHead}>
                    <span className="t-mono">Preview</span>
                    <span className={styles.dial}>
                      <span className={styles.dialNum}>{String(archiveActive + 1).padStart(2, '0')}</span>
                      <span className={styles.dialSep}>/</span>
                      <span className="t-mono">{String(achievementArchive.length).padStart(2, '0')}</span>
                    </span>
                  </div>
                  <button
                    type="button"
                    tabIndex={-1}
                    className={styles.archivePreview}
                    onClick={() => setViewer(CERT_NUMS.length + archiveActive)}
                  >
                    <span className={styles.archivePreviewFrame}>
                      {achievementArchive.map((c, i) => (
                        <img
                          key={c.image.id}
                          src={c.image.thumb}
                          alt=""
                          width={c.image.w}
                          height={c.image.h}
                          loading="lazy"
                          decoding="async"
                          className={styles.archivePreviewImg}
                          data-on={archiveActive === i || undefined}
                        />
                      ))}
                    </span>
                    <span className={styles.archivePreviewMeta}>
                      <span className={styles.archivePreviewTitle}>{achievementArchive[archiveActive]?.title}</span>
                      <span className={styles.archivePreviewCap}>{achievementArchive[archiveActive]?.caption}</span>
                      <span className={styles.stageCertCta}>
                        Open certificate <ArrowUpRight size={14} aria-hidden="true" />
                      </span>
                    </span>
                  </button>
                </div>
              </aside>
            </div>
          </div>
        )}
      </div>

      <ImageViewer
        items={viewerItems}
        index={viewer}
        onClose={() => setViewer(null)}
        onIndex={setViewer}
        label="Achievement certificates"
      />
    </Section>
  );
}
