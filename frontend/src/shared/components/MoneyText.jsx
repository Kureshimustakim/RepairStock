import { cn } from '@/shared/lib/utils';
import { rupee } from '@/shared/lib/format';

export function Money({ value, className, colored }) {
    const color = colored ? (value > 0 ? 'text-red-700' : value < 0 ? 'text-green-700' : '') : '';
    return <span className={cn('tabular-nums font-semibold', color, className)}>{rupee(value)}</span>;
}
