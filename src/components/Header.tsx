import { Moon, Sun, Volume2, VolumeX } from 'lucide-react';
import { setSettings } from '../lib/actions';
import { useNow } from '../lib/hooks';
import { unlockAudio } from '../lib/sound';
import { useStore } from '../lib/store';
import { Logo } from './Stripes';
import { RoundButton } from './ui';

export function SoundButton() {
  const sound = useStore((s) => s.settings.sound);
  return (
    <RoundButton
      icon={sound ? Volume2 : VolumeX}
      label="Chimes"
      pressed={sound}
      onClick={() => {
        unlockAudio();
        setSettings({ sound: !sound });
      }}
    />
  );
}

export function Header() {
  const theme = useStore((s) => s.settings.theme);
  const now = useNow(60_000);
  const date = new Date(now).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  return (
    <header className="flex h-16 items-center gap-2">
      <Logo className="mr-1 h-[15px] w-6 shrink-0" />
      <p className="min-w-0 flex-1 truncate text-[15px] text-muted">{date}</p>
      <SoundButton />
      <RoundButton
        icon={theme === 'dark' ? Sun : Moon}
        label={theme === 'dark' ? 'Use light theme' : 'Use dark theme'}
        onClick={() => setSettings({ theme: theme === 'dark' ? 'light' : 'dark' })}
      />
    </header>
  );
}
