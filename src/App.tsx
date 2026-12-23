import { useEffect, useState } from 'react';
import { Bean, History as HistoryIcon, SlidersHorizontal, Timer as TimerIcon, X, type LucideIcon } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { clearSamples, dismissDemo } from './lib/actions';
import { plural } from './lib/format';
import { useSaveFailed, useStore } from './lib/store';
import { hideToast, showToast } from './lib/toast';
import { BrewSheet } from './components/BrewSheet';
import { Header } from './components/Header';
import { cx, ToastHost } from './components/ui';
import { ActiveBrew } from './views/ActiveBrew';
import { Beans } from './views/Beans';
import { BrewHome } from './views/BrewHome';
import { History } from './views/History';
import { Review } from './views/Review';
import { Setup } from './views/Setup';

type Tab = 'brew' | 'beans' | 'history' | 'setup';

const TABS: { id: Tab; label: string; icon: LucideIcon }[] = [
  { id: 'brew', label: 'Brew', icon: TimerIcon },
  { id: 'beans', label: 'Beans', icon: Bean },
  { id: 'history', label: 'History', icon: HistoryIcon },
  { id: 'setup', label: 'Setup', icon: SlidersHorizontal },
];

function Nav({ tab, onChange }: { tab: Tab; onChange: (t: Tab) => void }) {
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 rounded-t-[28px] bg-card shadow-lift">
      <div className="mx-auto flex max-w-[520px] px-3 pt-2.5">
        {TABS.map(({ id, label, icon: Icon }) => {
          const on = id === tab;
          return (
            <button key={id} type="button" aria-current={on ? 'page' : undefined} onClick={() => onChange(id)} className="flex flex-1 flex-col items-center gap-1">
              <span className={cx('grid h-10 w-[68px] place-items-center rounded-full transition-colors duration-200', on ? 'bg-solid text-on-solid' : 'text-muted')}>
                <Icon size={23} aria-hidden />
              </span>
              <span className={cx('text-[13px]', on ? 'font-medium' : 'text-muted')}>{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

function DemoBanner({ count }: { count: number }) {
  return (
    <section className="rise mb-1 flex items-center gap-1 rounded-card bg-card py-2.5 pl-[18px] pr-2">
      <p className="min-w-0 flex-1 text-[15px]">
        {plural(count, 'sample brew')} included. <span className="text-muted">Clear when you’re ready to log.</span>
      </p>
      <button type="button" onClick={clearSamples} className="min-h-11 rounded-full bg-field px-4 text-[15px] font-medium">
        Clear
      </button>
      <button type="button" aria-label="Keep samples and hide this" onClick={dismissDemo} className="grid size-11 place-items-center text-muted">
        <X size={18} aria-hidden />
      </button>
    </section>
  );
}

/** Offers an update, but never while a brew is running. */
function useUpdates(idle: boolean) {
  const {
    needRefresh: [ready],
    updateServiceWorker,
  } = useRegisterSW();
  useEffect(() => {
    if (!ready || !idle) return;
    showToast('New version ready', { label: 'Reload', run: () => void updateServiceWorker(true) }, Infinity);
    return hideToast;
  }, [ready, idle, updateServiceWorker]);
}

export function App() {
  const timer = useStore((s) => s.timer);
  const brews = useStore((s) => s.brews);
  const theme = useStore((s) => s.settings.theme);
  const demoDismissed = useStore((s) => s.demoDismissed);
  const saveFailed = useSaveFailed();
  const [tab, setTab] = useState<Tab>('brew');
  const [openBrewId, setOpenBrewId] = useState<string | null>(null);

  useUpdates(timer.phase === 'idle');

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    // Light mode keeps a dark status bar, because iOS always draws white status text over the app.
    document.querySelector('meta[name="theme-color"]')!.setAttribute('content', theme === 'dark' ? '#0d0e0f' : '#1f1f1f');
  }, [theme]);

  useEffect(() => {
    void navigator.storage?.persist?.().catch(() => {});
  }, []);

  const go = (t: Tab) => {
    setTab(t);
    window.scrollTo(0, 0);
  };

  const reviewing = timer.phase === 'review' ? brews.find((b) => b.id === timer.brewId) : undefined;
  const openBrew = brews.find((b) => b.id === openBrewId);
  const latest = brews.find((b) => !b.sample);
  const samples = brews.filter((b) => b.sample).length;
  const showDemo = !demoDismissed && samples > 0 && (tab === 'beans' || tab === 'history');
  const homeDock = tab === 'brew' && timer.phase === 'idle';

  // Braces matter: newer browsers return a promise from scrollTo, which React would take for a cleanup.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [timer.phase]);

  const statusStrip = (
    <div aria-hidden className={cx('fixed inset-x-0 top-0 z-30 h-[env(safe-area-inset-top)]', theme === 'dark' ? 'bg-page' : 'bg-[#1f1f1f]')} />
  );

  if (timer.phase === 'active') {
    return (
      <>
        {statusStrip}
        <ActiveBrew timer={timer} />
      </>
    );
  }

  return (
    <>
      {statusStrip}
      <div className="pt-safe mx-auto max-w-[520px] px-4" style={{ paddingBottom: `calc(max(12px, env(safe-area-inset-bottom)) + ${homeDock ? 180 : 100}px)` }}>
        <Header />
        {saveFailed && (
          <p role="alert" className="mb-2.5 rounded-card bg-card px-[18px] py-3.5 text-[15px] text-warn">
            This browser isn’t saving data. Turn off Private Browsing or free up storage, or this brew won’t be kept.
          </p>
        )}
        <main>
          {showDemo && <DemoBanner count={samples} />}
          {tab === 'brew' && (reviewing ? <Review key={reviewing.id} brew={reviewing} /> : <BrewHome onOpenBeans={() => go('beans')} onOpenBrew={setOpenBrewId} />)}
          {tab === 'beans' && <Beans />}
          {tab === 'history' && <History onOpenBrew={setOpenBrewId} />}
          {tab === 'setup' && <Setup />}
        </main>
      </div>
      <ToastHost raised={homeDock} />
      <Nav tab={tab} onChange={go} />
      {openBrew && <BrewSheet key={openBrew.id} brew={openBrew} isLatest={openBrew.id === latest?.id} onClose={() => setOpenBrewId(null)} />}
    </>
  );
}
