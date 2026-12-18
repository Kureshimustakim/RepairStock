import { useState } from 'react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Field } from '@/shared/components';
import { post } from '@/shared/api/client';
import { useSave } from '@/shared/api/queries';
import { replaceToken } from '@/shared/lib/security';

export function PasswordCard() {
    const [f, setF] = useState({ current_password: '', new_password: '' });
    // Other phones and computers are logged out; this one keeps going with the new token.
    const save = useSave(async () => {
        const res = await post('/auth/change-password', f);
        if (res?.access_token) replaceToken(res.access_token);
        return res;
    }, { success: 'Password changed', onDone: () => setF({ current_password: '', new_password: '' }) });
    return (
        <div>
            <div className="grid sm:grid-cols-2 gap-3">
                <Field label="Current password"><Input type="password" value={f.current_password} onChange={(e) => setF({ ...f, current_password: e.target.value })} className="h-10" autoComplete="current-password" /></Field>
                <Field label="New password" hint="At least 8 characters with upper and lower case, a number and a symbol."><Input type="password" value={f.new_password} onChange={(e) => setF({ ...f, new_password: e.target.value })} className="h-10" autoComplete="new-password" /></Field>
            </div>
            <Button loading={save.isPending} className="w-full mt-3" variant="outline" disabled={!f.current_password || !f.new_password || save.isPending} onClick={() => save.mutate()}>Change password</Button>
        </div>
    );
}
