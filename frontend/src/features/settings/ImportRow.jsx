import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Download, Upload } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { axiosInstance } from '@/shared/api/client';
import { downloadCsv } from '@/shared/native/files';
import { getErrorMessage } from '@/shared/lib/errors';

export function ImportRow({ kind, label }) {
    const input = useRef(null);
    const [busy, setBusy] = useState(false);
    const [errors, setErrors] = useState([]);
    const upload = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        setBusy(true);
        setErrors([]);
        try {
            const form = new FormData();
            form.append('file', file);
            const res = (await axiosInstance.post(`/data/import/${kind}`, form)).data;
            if (res.errors.length) {
                setErrors(res.errors);
                toast.error('Nothing was saved. Please fix the rows below.');
            } else {
                toast.success(`${res.saved} ${label.toLowerCase()} imported`);
            }
        } catch (err) {
            toast.error(getErrorMessage(err, 'Import failed'));
        } finally {
            setBusy(false);
        }
    };
    return (
        <div className="py-3 border-b border-border last:border-0">
            <div className="flex items-center justify-between gap-2">
                <span className="font-medium">{label}</span>
                <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => downloadCsv(`/data/sample/${kind}`, `${kind}-sample.csv`)}><Download className="w-4 h-4 mr-1" /> Sample</Button>
                    <Button size="sm" disabled={busy} onClick={() => input.current?.click()}><Upload className="w-4 h-4 mr-1" /> {busy ? 'Checking...' : 'Import'}</Button>
                    <input ref={input} type="file" accept=".csv,text/csv" className="hidden" onChange={upload} />
                </div>
            </div>
            {errors.length > 0 && (
                <ul className="mt-2 text-xs text-red-700 space-y-0.5 list-disc pl-4">{errors.map((e) => <li key={e}>{e}</li>)}</ul>
            )}
        </div>
    );
}
