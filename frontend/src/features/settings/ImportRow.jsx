import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, CircleAlert, CircleCheck, Download, Upload } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { importedText, useImport, wasRefused } from '@/features/settings/api';
import { downloadCsv } from '@/shared/native/files';
import { getErrorMessage } from '@/shared/lib/errors';
import { rupee } from '@/shared/lib/format';

const clock = (ms) => new Date(ms).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });

/** One kind of file: its sample, Import, and below them what came of the last import.
 * The result stays until the next import, a short message is too easily missed. */
export function ImportRow({ kind, label }) {
    const input = useRef(null);
    const job = useImport(kind);
    const choose = (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (file) job.mutate(file);
    };
    return (
        <div className="py-3 border-b border-border last:border-0">
            <div className="flex items-center justify-between gap-2">
                <span className="text-[15px] font-medium">{label}</span>
                <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => downloadCsv(`/data/sample/${kind}`, `${kind}-sample.csv`)}><Download aria-hidden="true" /> Sample</Button>
                    <Button size="sm" loading={job.isPending} loadingText="Saving…" onClick={() => input.current?.click()}><Upload aria-hidden="true" /> Import</Button>
                    <input ref={input} type="file" accept=".csv,text/csv" aria-label={`${label} file`} className="hidden" onChange={choose} />
                </div>
            </div>
            <div role="status">{!job.isIdle && <Result job={job} kind={kind} label={label} />}</div>
        </div>
    );
}

function Result({ job, kind, label }) {
    const { data, error, variables: file, submittedAt } = job;
    const from = <p className="break-words">{file?.name} · {clock(submittedAt)}</p>;

    if (job.isPending) {
        return <Box title="Checking and saving your file…"><p>Please keep this page open.</p></Box>;
    }
    if (error) {
        return wasRefused(error)
            ? <Box bad title="Nothing was saved"><p>{getErrorMessage(error, 'The file could not be read.')}</p>{from}</Box>
            : <Box bad title="Not sure if it was saved">
                <p>The server did not answer. Look in {label} before you import this file again. What is there already is never added twice.</p>
                {from}
                <See kind={kind} label={label} />
            </Box>;
    }
    if (data.errors.length) {
        const more = (data.error_count || 0) - data.errors.length;
        return (
            <Box bad title="Nothing was saved">
                <p>Correct these rows and import the file again:</p>
                <ul className="text-destructive space-y-0.5">{data.errors.map((e, i) => <li key={i} className="break-words">{e}</li>)}</ul>
                {more > 0 && <p>and {more} more</p>}
                {from}
            </Box>
        );
    }
    return (
        <Box title={importedText(kind, data.saved)} good>
            {data.pieces !== undefined && <p>{data.pieces.toLocaleString('en-IN')} {data.pieces === 1 ? 'piece' : 'pieces'} · {rupee(data.value)} at cost</p>}
            {from}
            <See kind={kind} label={label} />
        </Box>
    );
}

function Box({ title, good, bad, children }) {
    const Icon = good ? CircleCheck : CircleAlert;
    return (
        <div className="mt-2.5 flex gap-2.5 rounded-xl border border-border bg-muted/50 px-3.5 py-3">
            {(good || bad) && <Icon size={20} aria-hidden="true" className={good ? 'flex-shrink-0 text-success' : 'flex-shrink-0 text-destructive'} />}
            <div className="min-w-0 space-y-0.5 text-[13px] leading-snug text-muted-foreground">
                <p className="text-sm font-semibold text-foreground">{title}</p>
                {children}
            </div>
        </div>
    );
}

const See = ({ kind, label }) => (
    <Link to={`/${kind}`} className="inline-flex items-center gap-0.5 pt-1.5 text-sm font-semibold text-brand-ink hover:underline">
        See {label.toLowerCase()} <ChevronRight size={16} aria-hidden="true" />
    </Link>
);
