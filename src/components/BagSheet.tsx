import { useState } from 'react';
import { deleteBag, saveBag } from '../lib/actions';
import { ROASTS, usedGrams } from '../lib/bags';
import { fmtNum, isoDay, parseIsoDay } from '../lib/format';
import { LIMITS } from '../lib/recipe';
import type { Bag, Brew } from '../lib/types';
import { Button, NumberField, Segments, Sheet, TextButton, TextField } from './ui';

export function BagSheet({ bag, brews, onClose }: { bag: Bag | null; brews: readonly Brew[]; onClose: () => void }) {
  const [name, setName] = useState(bag?.name ?? '');
  const [roast, setRoast] = useState(bag?.roast ?? 'dark');
  const [roastDate, setRoastDate] = useState(bag?.roastDate ?? '');
  const [start, setStart] = useState<number | null>(bag?.startGrams ?? 340);
  const [left, setLeft] = useState<number | null>(null);
  const [leftEdited, setLeftEdited] = useState(false);
  const [tried, setTried] = useState(false);

  const used = bag ? usedGrams(bag.id, brews) : 0;
  const today = isoDay(Date.now());
  const nameError = tried && !name.trim() ? 'Give the bag a name' : null;
  const date = roastDate ? parseIsoDay(roastDate) : null;
  const dateError = roastDate && (date === null || roastDate > today) ? 'Pick a date that isn’t in the future' : null;
  // Until it's edited, "grams left" follows the starting weight and the log.
  const derivedLeft = start === null ? null : Math.max(0, start + (bag?.adjustGrams ?? 0) - used);
  const leftNow = leftEdited ? left : derivedLeft;
  const leftError = leftEdited && left !== null && start !== null && left > start ? 'That’s more than the bag started with' : null;
  const valid = start !== null && !dateError && (!bag || (leftNow !== null && !leftError));

  return (
    <Sheet title={bag ? 'Edit bag' : 'New bag'} onClose={onClose}>
      {(close) => (
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            setTried(true);
            if (!valid || !name.trim() || start === null) return;
            saveBag(
              {
                name: name.trim(),
                roast,
                roastDate: roastDate || null,
                startGrams: start,
                adjustGrams: leftEdited && left !== null ? left - (start - used) : (bag?.adjustGrams ?? 0),
                isGuess: false,
              },
              bag?.id ?? null,
            );
            close();
          }}
        >
          <TextField label="Beans" value={name} onChange={setName} error={nameError} maxLength={60} placeholder="Roaster and name" />
          <div>
            <p className="mb-1.5 text-[15px] text-muted">Roast</p>
            <Segments label="Roast" options={ROASTS} value={roast} onSelect={setRoast} />
          </div>
          <TextField label="Roast date" type="date" max={today} value={roastDate} onChange={setRoastDate} error={dateError} hint="Optional" />
          <NumberField label="Starting weight" unit="g" step={10} value={start} onChange={setStart} {...LIMITS.bagGrams} hint="12 oz is 340 g, 2 lb is 907 g" />
          {bag && (
            <>
              <NumberField
                label="Left now"
                unit="g"
                step={5}
                value={leftNow}
                onChange={(v) => {
                  setLeftEdited(true);
                  setLeft(v);
                }}
                min={0}
                max={LIMITS.bagGrams.max}
                hint={`${fmtNum(used)} g logged. Weigh the bag and correct this if it’s off.`}
              />
              {leftError && (
                <p role="alert" className="text-sm text-warn">
                  {leftError}
                </p>
              )}
            </>
          )}
          <Button type="submit" disabled={!valid}>
            {bag ? 'Save bag' : 'Add and use this bag'}
          </Button>
          {bag && (
            <div className="text-center">
              <TextButton
                danger
                onClick={() => {
                  deleteBag(bag.id);
                  close();
                }}
              >
                Delete bag
              </TextButton>
            </div>
          )}
        </form>
      )}
    </Sheet>
  );
}
