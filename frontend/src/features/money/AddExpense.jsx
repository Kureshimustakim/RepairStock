import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { AmountInput, Card, Chip, DateField, Field, Hint, LoadError, Loading, ModeToggle, PageHeader, SaveBar } from '@/shared/components';
import { rupee, toPaise, todayISO } from '@/shared/lib/format';
import { useMeta } from '@/shared/api/queries';
import { useAddExpense } from '@/features/money/api';
import { confirmBalance } from '@/shared/lib/money';

// As long as the real ones, so the form does not move when those are here
const PLACES = ['EMI', 'Electricity', 'Transport', 'Shop items', 'Tea and food', 'School fee', 'Others'];

export default function AddExpense() {
    const navigate = useNavigate();
    const { data: meta, isError, refetch } = useMeta();
    const [category, setCategory] = useState('');
    const [amount, setAmount] = useState('');
    const [mode, setMode] = useState('cash');
    const [note, setNote] = useState('');
    const [date, setDate] = useState(todayISO());
    const save = useAddExpense(() => navigate('/money', { replace: true }));
    const paise = toPaise(amount);

    return (
        <div className="max-w-lg mx-auto">
            <PageHeader title="Add expense" back />
            <Card>
                <div className="space-y-3 lg:space-y-4">
                    <Field label="Category">
                        {meta ? (
                            <div className="flex flex-wrap gap-1.5">
                                {meta.expense_categories.map((c) => (
                                    <Chip key={c} active={category === c} onClick={() => setCategory(c)}>{c}</Chip>
                                ))}
                            </div>
                        ) : isError ? <LoadError onRetry={refetch} text="Couldn't load the categories." /> : (
                            <Loading><div className="flex flex-wrap gap-1.5" aria-hidden="true">{PLACES.map((c) => <span key={c} className="skeleton h-8 px-3.5 border border-transparent rounded-full text-[13px] font-medium text-transparent whitespace-nowrap">{c}</span>)}</div></Loading>
                        )}
                    </Field>
                    <Field label="Amount"><AmountInput value={amount} onChange={setAmount} /></Field>
                    <ModeToggle value={mode} onChange={setMode} />
                    <Field label={category === 'School fee' ? 'Note (whose fee, which month)' : 'Note (optional)'}>
                        <Input value={note} onChange={(e) => setNote(e.target.value)} />
                    </Field>
                    <Field label="Date"><DateField value={date} onChange={setDate} max={todayISO()} title="Expense date" /></Field>
                    <SaveBar>
                        {/* A turned-off Save says what is missing */}
                        <Hint>{!save.isPending && (!category ? 'Choose a category to save.' : !(paise > 0) && 'Enter the amount to save.')}</Hint>
                        <Button loading={save.isPending} className="w-full h-11 text-[15px]" disabled={!category || !(paise > 0) || save.isPending} onClick={async () => { if (await confirmBalance(mode, paise)) save.mutate({ category, amount: paise, mode, note, date }); }}>
                            Save {paise > 0 ? rupee(paise) : ''}
                        </Button>
                    </SaveBar>
                </div>
            </Card>
        </div>
    );
}
