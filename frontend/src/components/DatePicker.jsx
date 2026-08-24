import { useState } from 'react';
import { format, parseISO } from 'date-fns';
import { CalendarIcon, X } from 'lucide-react';
import { Button } from './ui/button';
import { Calendar } from './ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { cn } from '../lib/utils';

export default function DatePicker({ id, value, onChange, placeholder = 'Pick a date', ...rest }) {
    const [open, setOpen] = useState(false);
    const selectedDate = value ? parseISO(value) : undefined;

    return (
        <div className="relative">
            <Popover open={open} onOpenChange={setOpen}>
                <PopoverTrigger asChild>
                    <Button
                        id={id}
                        type="button"
                        variant="outline"
                        className={cn(
                            "w-full h-11 justify-start text-left font-normal",
                            value && "pr-9",
                            !value && "text-muted-foreground"
                        )}
                        {...rest}
                    >
                        <CalendarIcon className="mr-2 h-4 w-4 shrink-0" />
                        <span className="flex-1 truncate">{selectedDate ? format(selectedDate, 'dd MMM yyyy') : placeholder}</span>
                    </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                        mode="single"
                        selected={selectedDate}
                        onSelect={(date) => {
                            onChange(date ? format(date, 'yyyy-MM-dd') : '');
                            setOpen(false);
                        }}
                        initialFocus
                    />
                </PopoverContent>
            </Popover>
            {value && (
                <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); onChange(''); }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground opacity-60 hover:opacity-100"
                    aria-label="Clear date"
                >
                    <X className="h-4 w-4" />
                </button>
            )}
        </div>
    );
}
