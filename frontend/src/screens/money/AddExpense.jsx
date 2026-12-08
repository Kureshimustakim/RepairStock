import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { AmountInput, Card, Field, ModeToggle, PageHeader } from '../../components/common';
import { cn } from '../../lib/utils';
import { post } from '../../lib/api';
import { rupee, toPaise, todayISO } from '../../lib/format';
import { useMeta, useSave } from '../../lib/queries';
import { confirmBalance } from '../../lib/money';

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
                <div className="space-y-4">
                    <Field label="Category">
                        <div className="grid grid-cols-2 gap-2">
                            {meta?.expense_categories?.map((c) => (
                                <button key={c} type="button" onClick={() => setCategory(c)}
                                    className={cn('h-10 rounded-xl border text-sm font-semibold', category === c ? 'bg-primary text-primary-foreground border-primary' : 'border-border hover:bg-muted')}>{c}</button>
                            ))}
                        </div>
                    </Field>
                    <Field label="Amount"><AmountInput value={amount} onChange={setAmount} /></Field>
                    <ModeToggle value={mode} onChange={setMode} />
                    <Field label={category === 'School fee' ? 'Note (whose fee, which month)' : 'Note (optional)'}>
                        <Input value={note} onChange={(e) => setNote(e.target.value)} className="h-11" />
                    </Field>
                    <Field label="Date"><Input type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} className="h-11" /></Field>
                    <Button className="w-full h-12 text-base" disabled={!category || !(paise > 0) || save.isPending} onClick={async () => { if (await confirmBalance(mode, paise)) save.mutate(); }}>
                        Save {paise > 0 ? rupee(paise) : ''}
                    </Button>
                </div>
            </Card>
        </div>
    );
}
