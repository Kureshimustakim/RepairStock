import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { AmountInput, Card, Chip, DateField, Field, ModeToggle, PageHeader, SaveBar } from '@/shared/components';
import { rupee, toPaise, todayISO } from '@/shared/lib/format';
import { useMeta } from '@/shared/api/queries';
import { useAddExpense } from '@/features/money/api';
import { confirmBalance } from '@/shared/lib/money';

export default function AddExpense() {
    const navigate = useNavigate();
    const { data: meta } = useMeta();
    const [category, setCategory] = useState('');
    const [amount, setAmount] = useState('');
    const [mode, setMode] = useState('cash');
    const [note, setNote] = useState('');
    const [date, setDate] = useState(todayISO());
    const save = useAddExpense(() => navigate('/money', { replace: true }));
    const paise = toPaise(amount);

    return (
        <div className="max-w-md">
            <PageHeader title="Add expense" back />
            <Card>
                <div className="space-y-3 lg:space-y-4">
                    <Field label="Category">
                        <div className="flex flex-wrap gap-1.5">
                            {meta?.expense_categories?.map((c) => (
                                <Chip key={c} active={category === c} onClick={() => setCategory(c)}>{c}</Chip>
                            ))}
                        </div>
                    </Field>
                    <Field label="Amount"><AmountInput value={amount} onChange={setAmount} /></Field>
                    <ModeToggle value={mode} onChange={setMode} />
                    <Field label={category === 'School fee' ? 'Note (whose fee, which month)' : 'Note (optional)'}>
                        <Input value={note} onChange={(e) => setNote(e.target.value)} />
                    </Field>
                    <Field label="Date"><DateField value={date} onChange={setDate} max={todayISO()} title="Expense date" /></Field>
                    <SaveBar>
                        <Button loading={save.isPending} className="w-full h-11 text-[15px]" disabled={!category || !(paise > 0) || save.isPending} onClick={async () => { if (await confirmBalance(mode, paise)) save.mutate({ category, amount: paise, mode, note, date }); }}>
                            Save {paise > 0 ? rupee(paise) : ''}
                        </Button>
                        {/* A turned-off Save says what is missing */}
                        {!save.isPending && (!category || !(paise > 0)) && (
                            <p className="text-[13px] text-muted-foreground text-center mt-2">{!category ? 'Choose a category to save.' : 'Enter the amount to save.'}</p>
                        )}
                    </SaveBar>
                </div>
            </Card>
        </div>
    );
}
