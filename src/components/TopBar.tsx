import type { ReactNode } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { setSettings } from '../lib/actions';
import { unlockAudio } from '../lib/sound';
import { useStore } from '../lib/store';
import { RoundButton } from './ui';

/** A screen's name and, at most, one action. */
export function TopBar({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <header className="flex h-[72px] items-center justify-between">
      <h1 className="display text-[35px]">{title}</h1>
      {action}
    </header>
  );
}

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
