import { useState } from 'react';
import { updateBrew } from '../lib/actions';
import type { Brew } from '../lib/types';
import { Button, ClockField, Sheet } from './ui';

export function TimeSheet({ brew, onClose }: { brew: Brew; onClose: () => void }) {
  const [sec, setSec] = useState<number | null>(Math.floor(brew.totalMs / 1000));
  return (
    <Sheet title="Fix the time" onClose={onClose}>
      {(close) => (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (sec === null) return;
            updateBrew(brew.id, { totalMs: sec * 1000 });
            close();
          }}
        >
          <ClockField label="Drawdown finished at" step={1} value={sec} onChange={setSec} min={30} max={86_399} />
          <Button type="submit" disabled={sec === null} className="mt-5">
            Save time
          </Button>
        </form>
      )}
    </Sheet>
  );
}
