import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { AmountInput, Card, DateField, Field, ModeToggle, PageHeader, SaveBar } from '@/shared/components';
import { cn } from '@/shared/lib/utils';
import { post } from '@/shared/api/client';
import { rupee, toPaise, todayISO } from '@/shared/lib/format';
import { useMeta, useSave } from '@/shared/api/queries';
import { confirmBalance } from '@/shared/lib/money';

export default function AddExpense() {
    const navigate = useNavigate();
    const { data: meta } = useMeta();
    const [category, setCategory] = useState('');
    const [amount, setAmount] = useState('');
    const [mode, setMode] = useState('cash');
    const [note, setNote] = useState('');
    const [date, setDate] = useState(todayISO());
    const save = useSave(() => post('/payments/expense', { category, amount: toPaise(amount), mode, note, date }), {
        success: 'Expense saved', onDone: () => navigate('/money', { replace: true }),
    });
    const paise = toPaise(amount);

    return (
        <div className="max-w-md">
            <PageHeader title="Add expense" back />
            <Card>
                <div className="space-y-3 lg:space-y-4">
                    <Field label="Category">
                        <div className="flex flex-wrap gap-1.5">
                            {meta?.expense_categories?.map((c) => (
                                <button key={c} type="button" onClick={() => setCategory(c)}
                                    className={cn('h-8 px-3 rounded-full border text-[13px] font-medium', category === c ? 'bg-primary text-primary-foreground border-primary' : 'bg-white border-border text-foreground hover:bg-muted')}>{c}</button>
                            ))}
                        </div>
                    </Field>
                    <Field label="Amount"><AmountInput value={amount} onChange={setAmount} /></Field>
                    <ModeToggle value={mode} onChange={setMode} />
                    <Field label={category === 'School fee' ? 'Note (whose fee, which month)' : 'Note (optional)'}>
                        <Input value={note} onChange={(e) => setNote(e.target.value)} className="h-10" />
                    </Field>
                    <Field label="Date"><DateField value={date} onChange={setDate} max={todayISO()} title="Expense date" /></Field>
                    <SaveBar>
                        <Button loading={save.isPending} className="w-full h-11 text-[15px]" disabled={!category || !(paise > 0) || save.isPending} onClick={async () => { if (await confirmBalance(mode, paise)) save.mutate(); }}>
                            Save {paise > 0 ? rupee(paise) : ''}
                        </Button>
                    </SaveBar>
                </div>
            </Card>
        </div>
    );
}
