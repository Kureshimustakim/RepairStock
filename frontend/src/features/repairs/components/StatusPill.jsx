import { getStatusPillProps } from '../utils/repairStatus';

export default function StatusPill({ job, className = '' }) {
    const { label, color, bg, border } = getStatusPillProps(job);
    return (
        <span className={`inline-flex items-center text-xs font-semibold px-2.5 py-1 rounded-full border ${color} ${bg} ${border} ${className}`}>
            {label}
        </span>
    );
}
