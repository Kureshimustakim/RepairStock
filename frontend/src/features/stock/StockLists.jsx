import { Fragment } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, Plus } from 'lucide-react';
import { Fold, StockLevel } from '@/shared/components';
import { rupee } from '@/shared/lib/format';
import { isLow, markName, modelName } from '@/shared/lib/parts';
import { cn } from '@/shared/lib/utils';

/* The two views of the stock. A model with several marks is one line that opens; a part
 * that is the only one of its model is one line that goes to its details. */

/** How many: a plain number, or "3 Low" / "0 Out" in words when it needs buying. */
const Count = ({ row }) => (isLow(row) ? <StockLevel count={row.count} /> : <span className="text-[15px] font-semibold tabular-nums">{row.count}</span>);

/** "Original 2, Mercury AAA 6": every mark of a closed model, the low ones in words. */
const Marks = ({ rows }) => rows.map((row, i) => (
    <Fragment key={row.id}>
        {i > 0 && ', '}{markName(row) || 'No mark'}{' '}
        <span className={cn('font-medium tabular-nums whitespace-nowrap', row.count === 0 ? 'text-destructive' : isLow(row) ? 'text-warning' : 'text-foreground')}>
            {row.count}{row.count === 0 ? ' Out' : isLow(row) ? ' Low' : ''}
        </span>
    </Fragment>
));

const Arrow = ({ open, className }) => (
    <ChevronDown size={16} aria-hidden="true" className={cn('text-muted-foreground flex-shrink-0 transition-transform duration-200', open && 'rotate-180', className)} />
);

const line = 'w-full flex items-center justify-between gap-3 px-4 text-left transition-colors hover:bg-muted active:bg-muted';
const marksGrid = 'w-full grid grid-cols-[minmax(0,1fr)_5.5rem_4rem] gap-2 items-center pl-4 pr-[2.375rem]';

/** props: groups (byModel), isOpen(key), onToggle(key), onPart(row), onAddMark(row), label(row) = its category. */
export function StockList({ groups, isOpen, onToggle, onPart, onAddMark, label }) {
    return (
        <div className="bg-card border border-border rounded-2xl divide-y divide-border overflow-hidden">
            {groups.map(({ key, rows, count }) => {
                const [first] = rows;
                const many = rows.length > 1;
                const open = many && isOpen(key);
                return (
                    <div key={key}>
                        <button onClick={() => (many ? onToggle(key) : onPart(first))} aria-expanded={many ? open : undefined} className={cn(line, 'min-h-14 py-2.5')}>
                            <span className="min-w-0">
                                {/* "Realme 9 · Display": what the part fits, then what it is */}
                                <span className="block text-[15px] font-semibold truncate">
                                    {modelName(first)}<span className="font-normal text-ink-2"> · {label(first)}</span>
                                </span>
                                <span className="block text-[13px] leading-5 text-muted-foreground">
                                    {many ? <Fold open={!open}><Marks rows={rows} /></Fold> : markName(first)}
                                </span>
                            </span>
                            <span className="flex items-center gap-1.5 flex-shrink-0">
                                {many ? <span className="text-[15px] font-semibold tabular-nums">{count}</span> : <Count row={first} />}
                                {many ? <Arrow open={open} /> : <span className="w-4" />}
                            </span>
                        </button>
                        {many && (
                            <Fold open={open} className="pb-1.5">
                                <div className={cn(marksGrid, 'h-6 text-xs text-muted-foreground')}>
                                    <span>Mark</span><span className="text-right">Avg cost</span><span className="text-right">Pieces</span>
                                </div>
                                {rows.map((row) => (
                                    <button key={row.id} onClick={() => onPart(row)} className={cn(marksGrid, 'min-h-11 text-left text-sm transition-colors hover:bg-muted active:bg-muted')}>
                                        <span className="font-medium truncate">{markName(row) || 'No mark'}</span>
                                        <span className="text-right tabular-nums text-ink-2">{rupee(row.avg_cost)}</span>
                                        <span className="flex justify-end"><Count row={row} /></span>
                                    </button>
                                ))}
                                <button onClick={() => onAddMark(first)} className="w-full h-11 px-4 flex items-center gap-1.5 text-left text-sm font-medium text-brand-ink transition-colors hover:bg-muted active:bg-muted">
                                    <Plus size={16} aria-hidden="true" /> Add mark
                                </button>
                            </Fold>
                        )}
                    </div>
                );
            })}
        </div>
    );
}

/** The same with cost and value, in columns. sort: { by, desc }, onSort(by). */
export function StockTable({ groups, isOpen, onToggle, onPart, onAddMark, label, sort, onSort }) {
    const all = groups.flatMap((g) => g.rows);
    const hasMarks = all.some(markName); // e.g. not when only Middle is shown
    const th = (by, text, className) => (
        <th scope="col" aria-sort={sort.by === by ? (sort.desc ? 'descending' : 'ascending') : undefined} className={className}>
            <button className={cn('inline-flex items-center gap-1 rounded hover:text-foreground', sort.by === by && 'text-foreground')} onClick={() => onSort(by)}>
                {text}{sort.by === by && (sort.desc ? <ArrowDown size={12} aria-hidden="true" /> : <ArrowUp size={12} aria-hidden="true" />)}
            </button>
        </th>
    );
    const rowLook = 'transition-colors hover:bg-muted active:bg-muted cursor-pointer';
    const numbers = (row) => (
        <>
            <td className="text-right tabular-nums">{rupee(row.avg_cost)}</td>
            <td className="text-right whitespace-nowrap"><Count row={row} /></td>
            <td className="text-right tabular-nums">{rupee(row.total_cost)}</td>
        </>
    );
    // Keyboard: Enter on the name does the same as a click on the row
    const name = (row, props, children) => (
        <button className="rounded text-left inline-flex items-center gap-1.5" {...props}>
            <span><span className="font-semibold">{modelName(row)}</span> <span className="text-muted-foreground">{label(row)}</span></span>{children}
        </button>
    );
    const stop = (fn) => (e) => { e.stopPropagation(); fn(); };

    return (
        <div className="bg-card border border-border rounded-2xl max-lg:overflow-x-auto lg:overflow-clip">
            <table className="data-table min-w-[600px]">
                <thead>
                    <tr>
                        {/* Fixed widths, so nothing moves sideways when a model opens */}
                        {th('company', 'Model', 'w-[30%]')}{hasMarks && <th scope="col">Mark</th>}<th scope="col" className="w-[13%] text-right">Avg cost</th>
                        {th('count', 'Pieces', 'w-[13%] text-right')}{th('value', 'Value', 'w-[14%] text-right')}
                    </tr>
                </thead>
                <tbody>
                    {groups.map(({ key, rows, count, value }) => {
                        const [first] = rows;
                        if (rows.length === 1) {
                            return (
                                <tr key={key} onClick={() => onPart(first)} className={rowLook}>
                                    <td className="whitespace-nowrap">{name(first, { onClick: stop(() => onPart(first)) })}</td>
                                    {hasMarks && <td className="whitespace-nowrap">{markName(first) || <span className="text-placeholder">-</span>}</td>}
                                    {numbers(first)}
                                </tr>
                            );
                        }
                        const open = isOpen(key);
                        return (
                            <Fragment key={key}>
                                <tr onClick={() => onToggle(key)} className={rowLook}>
                                    <td className="whitespace-nowrap">{name(first, { onClick: stop(() => onToggle(key)), 'aria-expanded': open }, <Arrow open={open} />)}</td>
                                    <td className="text-ink-2 py-1.5">{!open && <Marks rows={rows} />}</td>
                                    <td />
                                    <td className="text-right text-[15px] font-semibold tabular-nums">{count}</td>
                                    <td className="text-right tabular-nums">{rupee(value)}</td>
                                </tr>
                                {open && rows.map((row) => (
                                    <tr key={row.id} onClick={() => onPart(row)} className={cn(rowLook, 'fade-in')}>
                                        <td />
                                        <td className="whitespace-nowrap"><button className="rounded text-left" onClick={stop(() => onPart(row))}>{markName(row) || 'No mark'}</button></td>
                                        {numbers(row)}
                                    </tr>
                                ))}
                                {open && (
                                    <tr className="fade-in">
                                        <td />
                                        <td colSpan={4}>
                                            <button onClick={() => onAddMark(first)} className="-ml-2 px-2 h-8 rounded-lg inline-flex items-center gap-1.5 text-sm font-medium text-brand-ink hover:bg-muted active:bg-muted">
                                                <Plus size={16} aria-hidden="true" /> Add mark
                                            </button>
                                        </td>
                                    </tr>
                                )}
                            </Fragment>
                        );
                    })}
                </tbody>
                <tfoot>
                    <tr>
                        <td colSpan={hasMarks ? 3 : 2}>Total</td>
                        <td className="text-right tabular-nums">{all.reduce((s, r) => s + r.count, 0)}</td>
                        <td className="text-right tabular-nums">{rupee(all.reduce((s, r) => s + r.total_cost, 0))}</td>
                    </tr>
                </tfoot>
            </table>
        </div>
    );
}
