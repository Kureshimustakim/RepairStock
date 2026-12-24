import { useEffect, useRef, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { cn } from '@/shared/lib/utils';
import { registerConfirm } from '@/shared/lib/confirm';

/** The one "Are you sure?" dialog for the whole app (see lib/confirm.js). */
export default function ConfirmDialog() {
    const [opts, setOpts] = useState(null);
    const resolver = useRef(null);

    useEffect(() => registerConfirm((options) => new Promise((resolve) => {
        resolver.current?.(false);
        resolver.current = resolve;
        setOpts(options);
    })), []);

    const finish = (answer) => {
        resolver.current?.(answer);
        resolver.current = null;
        setOpts(null);
    };

    const danger = opts?.danger ?? true;
    return (
        <Dialog open={!!opts} onOpenChange={(o) => { if (!o) finish(false); }}>
            <DialogContent className="sm:max-w-sm">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        {danger && <AlertTriangle className="w-5 h-5 text-destructive flex-shrink-0" aria-hidden="true" />}
                        {opts?.title}
                    </DialogTitle>
                    {opts?.message && <DialogDescription className="whitespace-pre-line text-left">{opts.message}</DialogDescription>}
                </DialogHeader>
                <div className="grid grid-cols-2 gap-2 pt-2">
                    <Button variant="outline" onClick={() => finish(false)}>{opts?.cancelText || 'Go back'}</Button>
                    <Button className={cn(danger && 'bg-destructive hover:bg-destructive/90 text-destructive-foreground')} onClick={() => finish(true)}>
                        {opts?.confirmText || 'Yes'}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
