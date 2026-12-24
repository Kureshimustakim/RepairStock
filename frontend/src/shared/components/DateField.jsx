import { useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/lib/utils';

// Dates are plain 'YYYY-MM-DD' text in the shop's local time (never UTC).
const pad = (n) => String(n).padStart(2, '0');
const iso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
const parts = (s) => { const [y, m, d] = s.split('-').map(Number); return [y, m - 1, d]; };
const todayIso = () => { const t = new Date(); return iso(t.getFullYear(), t.getMonth(), t.getDate()); };
const addDays = (s, n) => { const [y, m, d] = parts(s); const t = new Date(y, m, d + n); return iso(t.getFullYear(), t.getMonth(), t.getDate()); };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const SHORT = MONTHS.map((m) => m.slice(0, 3));
const WEEK = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

/** "08 Dec 2026", or "08 Dec" when it is this year. */
function niceDate(s) {
    if (!s) return '';
    const [y, m, d] = parts(s);
    return `${pad(d)} ${SHORT[m]}${y === new Date().getFullYear() ? '' : ` ${y}`}`;
}

/** "08 Dec", or "01 Dec – 08 Dec" for a range ('' when no dates). */
export function rangeText(from, to) {
    if (!from && !to) return '';
    return from === to ? niceDate(from) : `${niceDate(from) || '…'} – ${niceDate(to) || '…'}`;
}

/** Month grid. `isSelected(day)` / `inRange(day)` decide the colours. */
function Calendar({ month, setMonth, onPick, isSelected, inRange = () => false, max }) {
    const [y, m] = month;
    const first = (new Date(y, m, 1).getDay() + 6) % 7; // Monday first
    const days = new Date(y, m + 1, 0).getDate();
    const today = todayIso();
    const cells = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => iso(y, m, i + 1))];
    const move = (n) => { const t = new Date(y, m + n, 1); setMonth([t.getFullYear(), t.getMonth()]); };
    return (
        <div>
            <div className="flex items-center justify-between mb-2">
                <button type="button" aria-label="Previous month" onClick={() => move(-1)} className="pressable w-10 h-10 rounded-full hover:bg-muted flex items-center justify-center"><ChevronLeft size={20} /></button>
                <p className="font-semibold">{MONTHS[m]} {y}</p>
                <button type="button" aria-label="Next month" onClick={() => move(1)} disabled={max && iso(y, m + 1, 1) > max}
                    className="pressable w-10 h-10 rounded-full hover:bg-muted flex items-center justify-center disabled:opacity-30"><ChevronRight size={20} /></button>
            </div>
            <div className="grid grid-cols-7 text-center text-[11px] font-medium text-muted-foreground mb-1">
                {WEEK.map((w) => <span key={w} className="py-1">{w}</span>)}
            </div>
            <div className="grid grid-cols-7 gap-y-1">
                {cells.map((day, i) => {
                    if (!day) return <span key={`e${i}`} />;
                    const off = max && day > max;
                    const sel = isSelected(day);
                    const mid = !sel && inRange(day);
                    return (
                        <button key={day} type="button" disabled={off} onClick={() => onPick(day)}
                            className={cn('h-10 text-sm tabular-nums transition-colors disabled:opacity-25',
                                mid ? 'bg-secondary text-foreground' : 'rounded-full',
                                sel ? 'bg-primary text-primary-foreground font-semibold rounded-full' : !mid && 'hover:bg-muted',
                                !sel && day === today && (mid ? 'font-semibold' : 'ring-1 ring-inset ring-primary font-semibold'))}>
                            {parts(day)[2]}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

/** pill: the round filter look (date range); otherwise the same box as a text input (forms). */
function Trigger({ text, placeholder, onOpen, onClear, className, pill = false }) {
    return (
        <div className={cn('relative', className)}>
            <button type="button" onClick={onOpen}
                className={cn('w-full h-11 lg:h-10 pl-10 pr-11 text-left border bg-card text-[15px] lg:text-sm truncate hover:bg-muted/60',
                    pill ? 'rounded-full border-border' : 'rounded-xl border-input')}>
                {text || <span className="text-placeholder">{placeholder}</span>}
            </button>
            <CalendarDays size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-2 pointer-events-none" aria-hidden="true" />
            {text && onClear && (
                <button type="button" aria-label="Clear date" onClick={onClear} className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full hover:bg-muted flex items-center justify-center text-ink-2">
                    <X size={15} aria-hidden="true" />
                </button>
            )}
        </div>
    );
}

const Quick = ({ children, onClick }) => (
    <button type="button" onClick={onClick} className="pressable px-3.5 h-9 lg:h-8 rounded-full border border-border bg-card text-[13px] font-medium text-ink-2 whitespace-nowrap hover:bg-muted hover:text-foreground">{children}</button>
);

/** One date, picked on a calendar sheet. */
export function DateField({ value, onChange, title = 'Choose date', placeholder = 'Choose date', max, clearable = false, className }) {
    const [open, setOpen] = useState(false);
    const [month, setMonth] = useState(() => parts(value || todayIso()).slice(0, 2));
    const pick = (day) => { onChange(day); setOpen(false); };
    const openSheet = () => { setMonth(parts(value || todayIso()).slice(0, 2)); setOpen(true); };
    return (
        <>
            <Trigger text={niceDate(value)} placeholder={placeholder} onOpen={openSheet} onClear={clearable ? () => onChange('') : null} className={className} />
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="sm:max-w-sm">
                    <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
                    <div className="flex gap-1.5">
                        <Quick onClick={() => pick(todayIso())}>Today</Quick>
                        <Quick onClick={() => pick(addDays(todayIso(), -1))}>Yesterday</Quick>
                    </div>
                    <Calendar month={month} setMonth={setMonth} onPick={pick} isSelected={(d) => d === value} max={max} />
                </DialogContent>
            </Dialog>
        </>
    );
}

/** From - to dates on one calendar: first tap = from, second tap = to.
 * `icon`: show a round calendar button (light cobalt when dates are set)
 * instead of the full-width box; the caller shows the dates elsewhere. */
export function DateRangeField({ from, to, onChange, title = 'Choose dates', placeholder = 'All dates', icon = false, className }) {
    const [open, setOpen] = useState(false);
    const [draft, setDraft] = useState({ from: '', to: '' });
    const [month, setMonth] = useState(() => parts(todayIso()).slice(0, 2));
    const today = todayIso();
    const [ty, tm] = parts(today);
    const text = rangeText(from, to);
    const openSheet = () => { setDraft({ from, to }); setMonth(parts(from || today).slice(0, 2)); setOpen(true); };
    const apply = (f, t) => { onChange(f, t); setOpen(false); };
    const pick = (day) => {
        if (!draft.from || draft.to) setDraft({ from: day, to: '' });
        else if (day < draft.from) setDraft({ from: day, to: draft.from });
        else setDraft({ from: draft.from, to: day });
    };
    const lastMonthEnd = addDays(iso(ty, tm, 1), -1); // the day before the 1st of this month
    return (
        <>
            {icon ? (
                <button type="button" onClick={openSheet} aria-label={text ? `${title}: ${text}` : title} title={title}
                    className={cn('pressable h-11 w-11 lg:h-10 lg:w-10 flex-shrink-0 rounded-full border flex items-center justify-center',
                        text ? 'bg-primary-soft border-primary/40 text-primary' : 'bg-card border-border text-ink-2 hover:bg-muted', className)}>
                    <CalendarDays size={19} aria-hidden="true" />
                </button>
            ) : (
                <Trigger pill text={text} placeholder={placeholder} onOpen={openSheet} onClear={() => onChange('', '')} className={className} />
            )}
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="sm:max-w-sm">
                    <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
                    <div className="flex gap-1.5 overflow-x-auto pb-1">
                        <Quick onClick={() => apply(today, today)}>Today</Quick>
                        <Quick onClick={() => { const y = addDays(today, -1); apply(y, y); }}>Yesterday</Quick>
                        <Quick onClick={() => apply(iso(ty, tm, 1), today)}>This month</Quick>
                        <Quick onClick={() => apply(iso(...parts(lastMonthEnd).slice(0, 2), 1), lastMonthEnd)}>Last month</Quick>
                    </div>
                    <Calendar month={month} setMonth={setMonth} onPick={pick}
                        isSelected={(d) => d === draft.from || d === draft.to}
                        inRange={(d) => draft.from && draft.to && d > draft.from && d < draft.to} />
                    <p className="text-[13px] text-muted-foreground text-center">
                        {!draft.from ? 'Tap the first day' : !draft.to ? 'Now tap the last day (or Apply for one day)' : `${niceDate(draft.from)} – ${niceDate(draft.to)}`}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                        <Button variant="outline" onClick={() => apply('', '')}>All dates</Button>
                        <Button disabled={!draft.from} onClick={() => apply(draft.from, draft.to || draft.from)}>Apply</Button>
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}
