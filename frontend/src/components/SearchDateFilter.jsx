import { useState } from 'react';
import { Search, Filter } from 'lucide-react';
import { Input } from './ui/input';
import { Button } from './ui/button';
import DatePicker from './DatePicker';

export default function SearchDateFilter({
    searchQuery, onSearchChange, searchPlaceholder = 'Search...',
    dateRange, onDateRangeChange,
}) {
    const [showDates, setShowDates] = useState(false);
    const hasActiveDateFilter = !!(dateRange.start_date || dateRange.end_date);

    return (
        <div className="space-y-3">
            <div className="flex gap-2">
                <div className="relative flex-1">
                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        placeholder={searchPlaceholder}
                        className="pl-9 bg-card"
                        value={searchQuery}
                        onChange={(e) => onSearchChange(e.target.value)}
                    />
                </div>
                <Button
                    type="button"
                    variant={hasActiveDateFilter ? 'default' : 'outline'}
                    size="icon"
                    className="relative shrink-0"
                    onClick={() => setShowDates((v) => !v)}
                    aria-label="Toggle date filter"
                    aria-expanded={showDates}
                >
                    <Filter className="w-4 h-4" />
                    {hasActiveDateFilter && !showDates && (
                        <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-red-500 border-2 border-background" />
                    )}
                </Button>
            </div>
            {showDates && (
                <div className="grid grid-cols-2 gap-3">
                    <DatePicker
                        placeholder="From date"
                        value={dateRange.start_date}
                        onChange={(val) => onDateRangeChange((prev) => ({ ...prev, start_date: val }))}
                    />
                    <DatePicker
                        placeholder="To date"
                        value={dateRange.end_date}
                        onChange={(val) => onDateRangeChange((prev) => ({ ...prev, end_date: val }))}
                    />
                </div>
            )}
        </div>
    );
}
