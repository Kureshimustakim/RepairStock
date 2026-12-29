import { Card, Loading } from '@/shared/components/layout';
import { cn } from '@/shared/lib/utils';

/* What stands in for a list or a page while its data is on the way: the same cards
 * and rows in the same places, with grey lines in them, so nothing moves when the
 * data is here. */

const times = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const WIDTH = ['w-1/2', 'w-2/5', 'w-3/5'];

export const Line = ({ className }) => <span className={cn('skeleton block h-3.5', className)} />;

/** A name on the left and an amount on the right, line by line. */
export const LineRows = ({ rows, className }) => times(rows, (i) => (
    <div key={i} className={cn('pulse flex items-center justify-between', className)}><Line className={WIDTH[i % 3]} /><Line className="w-16" /></div>
));

/** Equal boxes side by side. */
export const LineBoxes = ({ boxes, className }) => (
    <div className="pulse grid grid-flow-col auto-cols-fr gap-2">{times(boxes, (i) => <span key={i} className={cn('skeleton block rounded-xl', className)} />)}</div>
);

/** The rows of a list: two lines and an amount, and the round initials when it has them.
 * box: the look around the rows ('' when they stand in a card or a pop-up already). */
export const ListLines = ({ rows = 9, initials = false, box = 'bg-card border border-border rounded-2xl', rowClass }) => (
    <div className={cn('divide-y divide-border', box)}>
        {times(rows, (i) => (
            <div key={i} className={cn('h-[61px] lg:h-[65px] px-4 flex items-center', rowClass)}>
                <div className="pulse flex-1 flex items-center gap-3">
                    {initials && <span className="skeleton w-9 h-9 lg:w-10 lg:h-10 rounded-full flex-shrink-0" />}
                    <span className="flex-1"><Line className={WIDTH[i % 3]} /><Line className="h-3 w-1/3 mt-2.5" /></span>
                    <Line className="w-14" />
                </div>
            </div>
        ))}
    </div>
);
export const ListLoading = (props) => <Loading><ListLines {...props} /></Loading>;

/** A table: its head, and lines in its columns, the last `right` of them on the right.
 * bare: it stands in a card already. twoHeads: a head of two rows. twoLines: in every cell. */
export const TableLines = ({ cols, right = 2, rows = 10, bare = false, twoHeads = false, twoLines = false }) => (
    <div className={cn('divide-y divide-border', !bare && 'bg-card border border-border rounded-2xl overflow-hidden')}>
        <div className={cn('bg-muted', twoHeads ? 'h-20' : 'h-10')} />
        {times(rows, (row) => (
            <div key={row} className={cn('flex items-center', twoLines ? 'h-[57px]' : 'h-11', bare ? 'px-5' : 'px-4')}>
                <div className="pulse flex-1 grid gap-6" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
                    {times(cols, (col) => {
                        const side = col >= cols - right && 'ml-auto';
                        return <span key={col}><Line className={cn(side ? 'w-1/2' : WIDTH[(row + col) % 3], side)} />{twoLines && <Line className={cn('h-3 mt-2.5 w-2/3', side)} />}</span>;
                    })}
                </div>
            </div>
        ))}
    </div>
);
export const TableLoading = (props) => <Loading><TableLines {...props} /></Loading>;

/** A page of cards. cards: how high each is, and how many lines it has (or what else is in it).
 * hero: the height of the midnight card above them. tiles: small cards in one row below it. */
export function CardsLoading({ hero, tiles, cards, className }) {
    return (
        <Loading>
            <div className={cn('space-y-3 lg:space-y-4', className)}>
                {hero && <Card hero className={hero}><Line className="w-24 mt-1" /><Line className="h-7 w-40 mt-3.5" /></Card>}
                {tiles && (
                    <div className="grid grid-flow-col auto-cols-fr gap-3">
                        {times(tiles, (i) => <Card key={i} className="h-[73px]"><div className="pulse -mt-1"><Line className="w-1/2" /><Line className="h-3 w-1/3 mt-2.5" /></div></Card>)}
                    </div>
                )}
                {cards.map(([height, content], i) => (
                    <Card key={i} className={height}>
                        {typeof content === 'number' ? <><Line className="w-28 mt-1 mb-4" /><LineRows rows={content} className="h-8" /></> : content}
                    </Card>
                ))}
            </div>
        </Loading>
    );
}
