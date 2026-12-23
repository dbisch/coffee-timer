import { useRef, useState } from 'react';
import { Download, Share, Upload, X } from 'lucide-react';
import { replaceData, setSettings } from '../lib/actions';
import { exportBackup } from '../lib/backup';
import { fmtClock, plural } from '../lib/format';
import { windowFor } from '../lib/recipe';
import { chime, unlockAudio } from '../lib/sound';
import { parseBackup } from '../lib/storage';
import { useStore } from '../lib/store';
import { showToast } from '../lib/toast';
import type { AppData } from '../lib/types';
import { TopBar } from '../components/TopBar';
import { Button, Card, CardHead, ClockField, NumberField, RoundButton, Sheet, Switch, TextButton } from '../components/ui';

const isInstalled = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent);

function WindowSheet({ onClose }: { onClose: () => void }) {
  const settings = useStore((s) => s.settings);
  const [min, setMin] = useState<number | null>(settings.windowMin);
  const [max, setMax] = useState<number | null>(settings.windowMax);
  const [perGram, setPerGram] = useState<number | null>(settings.secondsPerGram);
  const error = min !== null && max !== null && max < min + 10 ? 'Latest has to be at least 10 seconds after earliest' : null;
  const valid = min !== null && max !== null && perGram !== null && !error;
  return (
    <Sheet title="Target window" onClose={onClose}>
      {(close) => (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (min === null || max === null || perGram === null || error) return;
            setSettings({ windowMin: min, windowMax: max, secondsPerGram: perGram });
            close();
          }}
        >
          <div className="grid grid-cols-2 gap-2.5">
            <ClockField label="Earliest" value={min} onChange={setMin} min={30} max={1190} />
            <ClockField label="Latest" value={max} onChange={setMax} min={40} max={1200} />
          </div>
          <div className="mt-4">
            <NumberField label="Extra seconds per gram over 20 g" value={perGram} onChange={setPerGram} min={0} max={20} step={0.5} hint="Bigger doses drain slower. 3 is a starting estimate." />
          </div>
          <p role={error ? 'alert' : undefined} className="min-h-6 py-3 text-[15px] text-warn">
            {error}
          </p>
          <Button type="submit" disabled={!valid}>
            Save window
          </Button>
        </form>
      )}
    </Sheet>
  );
}

function ImportSheet({ data, onClose }: { data: AppData; onClose: () => void }) {
  const brews = useStore((s) => s.brews.length);
  const bags = useStore((s) => s.bags.length);
  return (
    <Sheet title="Replace everything?" onClose={onClose}>
      {(close) => (
        <>
          <p className="mb-5 text-muted">
            The backup has {plural(data.brews.length, 'brew')} and {plural(data.bags.length, 'bag')}. It replaces the {plural(brews, 'brew')} and {plural(bags, 'bag')} on this device.
          </p>
          <Button
            onClick={() => {
              replaceData(data);
              showToast('Backup restored');
              close();
            }}
          >
            Replace with backup
          </Button>
          <Button tone="field" className="mt-2.5" onClick={close}>
            Cancel
          </Button>
        </>
      )}
    </Sheet>
  );
}

export function Setup({ onClose }: { onClose: () => void }) {
  const settings = useStore((s) => s.settings);
  const file = useRef<HTMLInputElement>(null);
  const [editingWindow, setEditingWindow] = useState(false);
  const [incoming, setIncoming] = useState<AppData | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const big = windowFor(30, settings);

  return (
    <div className="grid gap-2.5">
      <TopBar title="Setup" action={<RoundButton icon={X} label="Close setup" onClick={onClose} />} />
      {!isInstalled() && (
        <Card className="rise">
          <CardHead title="Add to Home Screen" />
          <p className="mt-2 text-muted">
            {isIos() ? (
              <>
                In Safari, tap Share <Share size={16} className="-mt-1 inline" aria-label="" /> then Add to Home Screen. Do this before logging brews: the installed app keeps its own data, separate from Safari.
              </>
            ) : (
              'Open this page in Safari on your iPhone, tap Share, then Add to Home Screen. The installed app works offline and keeps its own data.'
            )}
          </p>
        </Card>
      )}

      <Card className="rise">
        <CardHead title="Target window" sub="Drained by" action={<TextButton onClick={() => setEditingWindow(true)}>Edit</TextButton>} />
        <p className="display mt-4 text-[35px]">
          {fmtClock(settings.windowMin)} to {fmtClock(settings.windowMax)}
        </p>
        <p className="mt-1.5 text-muted">
          For 20 g. A 30 g brew gets {fmtClock(big.min)} to {fmtClock(big.max)}.
        </p>
      </Card>

      <Card className="rise py-2">
        <Switch
          label="Chimes at each pour"
          hint="Silent mode on iPhone mutes them"
          on={settings.sound}
          onChange={(sound) => {
            unlockAudio();
            setSettings({ sound });
            if (sound) setTimeout(() => chime(0), 80);
          }}
        />
        <div className="border-t border-line" />
        <Switch label="Dark theme" on={settings.theme === 'dark'} onChange={(dark) => setSettings({ theme: dark ? 'dark' : 'light' })} />
      </Card>

      <Card className="rise">
        <CardHead title="Backup" sub="Everything stays on this device" />
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <Button tone="field" icon={Upload} onClick={() => void exportBackup().then((saved) => saved && showToast('Backup exported'))}>
            Export
          </Button>
          <Button tone="field" icon={Download} onClick={() => file.current!.click()}>
            Import
          </Button>
        </div>
        <input
          ref={file}
          type="file"
          accept=".json,application/json"
          aria-label="Backup file"
          className="hidden"
          onChange={async (e) => {
            const picked = e.target.files?.[0];
            e.target.value = '';
            if (!picked) return;
            setImportError(null);
            try {
              setIncoming(parseBackup(await picked.text()));
            } catch (err) {
              setImportError(err instanceof Error ? err.message : 'That file couldn’t be read');
            }
          }}
        />
        {importError && (
          <p role="alert" className="mt-3 text-[15px] text-warn">
            {importError}. Nothing was changed.
          </p>
        )}
      </Card>

      {editingWindow && <WindowSheet onClose={() => setEditingWindow(false)} />}
      {incoming && <ImportSheet data={incoming} onClose={() => setIncoming(null)} />}
    </div>
  );
}
