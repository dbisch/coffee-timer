import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Check, Minus, Plus, X, type LucideIcon } from 'lucide-react';
import { fmtClock, fmtNum, parseClock } from '../lib/format';
import { hideToast, useToast } from '../lib/toast';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cx('rounded-card bg-card p-[18px]', className)}>{children}</section>;
}

export function CardHead({ title, sub, action }: { title: string; sub?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex min-h-6 items-baseline gap-2.5">
      <h2 className="title shrink-0 text-xl">{title}</h2>
      {sub && <p className="min-w-0 truncate text-[15px] text-muted">{sub}</p>}
      {action && <div className="-my-3 ml-auto shrink-0 self-center">{action}</div>}
    </div>
  );
}

export function TextButton({ onClick, children, danger }: { onClick: () => void; children: ReactNode; danger?: boolean }) {
  return (
    <button type="button" onClick={onClick} className={cx('-mx-2 min-h-11 px-2 text-[15px] font-medium', danger && 'text-warn')}>
      {children}
    </button>
  );
}

export function Button({
  children,
  onClick,
  icon: Icon,
  tone = 'solid',
  disabled,
  className,
  type = 'button',
}: {
  children: ReactNode;
  onClick?: () => void;
  icon?: LucideIcon;
  tone?: 'solid' | 'field' | 'invert';
  disabled?: boolean;
  className?: string;
  type?: 'button' | 'submit';
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={cx(
        'title flex min-h-14 w-full items-center justify-center gap-2.5 rounded-full px-5 text-[17px]',
        tone === 'solid' && 'bg-solid text-on-solid',
        tone === 'field' && 'bg-field text-ink',
        tone === 'invert' && 'bg-on-solid text-solid',
        className,
      )}
    >
      {Icon && <Icon size={20} strokeWidth={2.2} aria-hidden />}
      {children}
    </button>
  );
}

export function RoundButton({
  icon: Icon,
  label,
  onClick,
  size = 44,
  tone = 'card',
  pressed,
  disabled,
}: {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  size?: number;
  tone?: 'card' | 'field';
  pressed?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      style={{ width: size, height: size }}
      className={cx('grid shrink-0 place-items-center rounded-full', tone === 'card' ? 'bg-card' : 'bg-field')}
    >
      <Icon size={size > 60 ? 26 : size > 50 ? 22 : 20} strokeWidth={2} aria-hidden />
    </button>
  );
}

/** Equal-width options with a pill that slides to the selected one. */
export function Segments<T extends string | number>({
  label,
  options,
  value,
  onSelect,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T | null;
  onSelect: (v: T) => void;
}) {
  const index = options.findIndex((o) => o.value === value);
  return (
    <div role="group" aria-label={label} className="relative flex rounded-[20px] bg-field p-1">
      <span
        aria-hidden
        className={cx('absolute inset-y-1 left-1 rounded-2xl bg-solid transition-[transform,opacity] duration-300 ease-spring', index < 0 && 'opacity-0')}
        style={{ width: `calc((100% - 8px) / ${options.length})`, transform: `translateX(${Math.max(0, index) * 100}%)` }}
      />
      {options.map((o, i) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={i === index}
          onClick={() => onSelect(o.value)}
          className={cx('relative min-h-12 flex-1 basis-0 px-1 text-[15px] font-medium', i === index ? 'text-on-solid' : 'text-ink')}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Switch({ label, hint, on, onChange }: { label: string; hint?: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex min-h-14 w-full items-center gap-4 py-2 text-left">
      <span className="min-w-0 flex-1">
        <span className="block">{label}</span>
        {hint && <span className="block text-sm text-muted">{hint}</span>}
      </span>
      <span aria-hidden className={cx('relative h-8 w-[52px] shrink-0 rounded-full transition-colors duration-200', on ? 'bg-s3' : 'bg-track')}>
        <span className={cx('absolute left-1 top-1 size-6 rounded-full bg-white shadow transition-transform duration-300 ease-spring', on && 'translate-x-5')} />
      </span>
    </button>
  );
}

export function CheckCircle({ on }: { on: boolean }) {
  return (
    <span aria-hidden className={cx('grid size-[26px] shrink-0 place-items-center rounded-full transition-colors', on ? 'bg-solid text-on-solid' : 'border-2 border-soft')}>
      {on && <Check size={15} strokeWidth={3} />}
    </span>
  );
}

function FieldShell({ id, label, hint, error, children }: { id: string; label: string; hint?: string; error: string | null; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[15px] text-muted">
        {label}
      </label>
      {children}
      {(error || hint) && (
        <p id={`${id}-note`} role={error ? 'alert' : undefined} className={cx('mt-1.5 text-sm', error ? 'text-warn' : 'text-muted')}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}

const inputClass = 'h-14 w-full min-w-0 rounded-[18px] bg-field px-4 outline-offset-0';

export function TextField({
  label,
  value,
  onChange,
  error = null,
  hint,
  ...rest
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string | null;
  hint?: string;
  type?: 'text' | 'date';
  maxLength?: number;
  max?: string;
  placeholder?: string;
  inputMode?: 'decimal' | 'text';
}) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} error={error} hint={hint}>
      <input
        id={id}
        autoComplete="off"
        className={inputClass}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={!!error}
        aria-describedby={error || hint ? `${id}-note` : undefined}
        {...rest}
      />
    </FieldShell>
  );
}

/**
 * Stepper with a typed field in the middle. Reports null while the text isn't valid,
 * so the parent can keep Save disabled instead of silently fixing the number.
 */
function StepField({
  label,
  hint,
  value,
  onChange,
  step,
  min,
  max,
  show,
  parse,
  describe,
  unit,
}: {
  label: string;
  hint?: string;
  value: number | null;
  onChange: (v: number | null) => void;
  step: number;
  min: number;
  max: number;
  show: (n: number) => string;
  parse: (s: string) => number | null;
  describe: string;
  unit?: string;
}) {
  const id = useId();
  const [draft, setDraft] = useState(value === null ? '' : show(value));
  const lastValid = useRef(value ?? min);

  const check = (text: string): { n: number | null; error: string | null } => {
    const n = parse(text);
    if (n === null) return { n: null, error: `Enter ${describe}` };
    if (n < min || n > max) return { n: null, error: `Keep it between ${show(min)} and ${show(max)}${unit ? ` ${unit}` : ''}` };
    return { n, error: null };
  };
  // Follow changes made elsewhere, but never rewrite what's being typed.
  const shown = value !== null && check(draft).n !== value ? show(value) : draft;
  const { error } = check(shown);
  if (value !== null) lastValid.current = value;

  const nudge = (dir: number) => {
    const n = Math.min(max, Math.max(min, Math.round((lastValid.current + dir * step) * 100) / 100));
    setDraft(show(n));
    onChange(n);
  };

  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      <div className="flex h-14 items-center rounded-[18px] bg-field">
        <button type="button" aria-label={`Lower ${label}`} onClick={() => nudge(-1)} className="grid size-14 shrink-0 place-items-center">
          <Minus size={20} aria-hidden />
        </button>
        <div className="flex h-full min-w-0 flex-1 items-center justify-center gap-1">
          <input
            id={id}
            inputMode="decimal"
            autoComplete="off"
            value={shown}
            onChange={(e) => {
              setDraft(e.target.value);
              onChange(check(e.target.value).n);
            }}
            onFocus={(e) => e.target.select()}
            aria-invalid={!!error}
            aria-describedby={error || hint ? `${id}-note` : undefined}
            style={{ width: `${Math.max(2, shown.length) + 1}ch` }}
            className="title h-full max-w-full rounded-lg bg-transparent text-center text-xl outline-offset-[-6px]"
          />
          {unit && <span className="-ml-1 text-[15px] text-muted">{unit}</span>}
        </div>
        <button type="button" aria-label={`Raise ${label}`} onClick={() => nudge(1)} className="grid size-14 shrink-0 place-items-center">
          <Plus size={20} aria-hidden />
        </button>
      </div>
    </FieldShell>
  );
}

const parseNumber = (s: string): number | null => {
  const t = s.trim().replace(',', '.');
  return /^\d+(\.\d)?$/.test(t) ? Number(t) : null;
};

type StepProps = { label: string; hint?: string; value: number | null; onChange: (v: number | null) => void; min: number; max: number };

export function NumberField({ step = 1, unit, ...p }: StepProps & { step?: number; unit?: string }) {
  return <StepField {...p} unit={unit} step={step} show={fmtNum} parse={parseNumber} describe="a number, with one decimal at most" />;
}

export function ClockField({ step = 5, ...p }: StepProps & { step?: number }) {
  return <StepField {...p} step={step} show={fmtClock} parse={parseClock} describe="a time like 4:05" />;
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: (close: () => void) => ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [closing, setClosing] = useState(false);

  // A layout effect, so the dialog is on screen before its contents measure or scroll themselves.
  useLayoutEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
    // iOS lays the keyboard over fixed elements, so lift the sheet by the covered height.
    const vv = window.visualViewport;
    const lift = () => vv && d.style.setProperty('--keyboard', `${Math.max(0, window.innerHeight - vv.height - vv.offsetTop)}px`);
    vv?.addEventListener('resize', lift);
    vv?.addEventListener('scroll', lift);
    return () => {
      vv?.removeEventListener('resize', lift);
      vv?.removeEventListener('scroll', lift);
    };
  }, []);

  useEffect(() => {
    if (!closing) return;
    const id = setTimeout(onClose, 200);
    return () => clearTimeout(id);
  }, [closing, onClose]);

  const close = () => setClosing(true);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={cx('sheet', closing && 'closing')}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => e.target === ref.current && close()}
    >
      <div className="px-[18px] pb-[max(18px,env(safe-area-inset-bottom))]">
        <div className="sticky top-0 z-10 -mx-[18px] flex items-center justify-between bg-card px-[18px] pb-3 pt-4">
          <h2 className="display text-[26px]">{title}</h2>
          <RoundButton icon={X} label="Close" onClick={close} tone="field" />
        </div>
        {children(close)}
      </div>
    </dialog>
  );
}

export function ToastHost({ bottom }: { bottom: string }) {
  const toast = useToast();
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 z-40 mx-auto max-w-[520px] px-4"
      style={{ bottom }}
    >
      {toast && (
        <div key={toast.id} className="rise pointer-events-auto flex min-h-14 items-center gap-3 rounded-[20px] bg-solid pl-5 pr-2 text-on-solid shadow-xl">
          <span className="min-w-0 flex-1 py-3 text-[15px] font-medium">{toast.text}</span>
          {toast.action ? (
            <button
              type="button"
              className="min-h-11 rounded-2xl bg-solid-field px-4 text-[15px] font-semibold"
              onClick={() => {
                toast.action!.run();
                hideToast();
              }}
            >
              {toast.action.label}
            </button>
          ) : (
            <button type="button" aria-label="Dismiss" className="grid size-11 place-items-center" onClick={hideToast}>
              <X size={18} aria-hidden />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
