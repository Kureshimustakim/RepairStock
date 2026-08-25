import { useState } from 'react';
import { Check, ChevronsUpDown } from 'lucide-react';
import { Button } from './ui/button';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from './ui/command';
import { cn } from '../lib/utils';

// Searchable product picker -- a plain <Select> forces scrolling through
// every product with no way to type, and doesn't show Quality, which
// matters once the same device/part has multiple quality variants.
export default function ProductCombobox({ products, value, onChange, placeholder = 'Select product…' }) {
    const [open, setOpen] = useState(false);
    const selected = products.find((p) => p.id === value);

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <Button
                    type="button"
                    variant="outline"
                    role="combobox"
                    aria-expanded={open}
                    className="w-full justify-between font-normal"
                >
                    <span className="truncate text-left">
                        {selected ? `${selected.name}${selected.quality ? ` (${selected.quality})` : ''}` : placeholder}
                    </span>
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[320px] max-w-[90vw] p-0">
                <Command>
                    <CommandInput placeholder="Search products…" />
                    <CommandList>
                        <CommandEmpty>No product found.</CommandEmpty>
                        <CommandGroup>
                            {products.map((p) => (
                                <CommandItem
                                    key={p.id}
                                    value={`${p.name} ${p.quality || ''} ${p.sku || ''}`}
                                    onSelect={() => {
                                        onChange(p.id);
                                        setOpen(false);
                                    }}
                                >
                                    <Check className={cn('mr-2 h-4 w-4 shrink-0', value === p.id ? 'opacity-100' : 'opacity-0')} />
                                    <div className="min-w-0">
                                        <p className="truncate">{p.name}{p.quality ? ` (${p.quality})` : ''}</p>
                                        <p className="text-xs text-muted-foreground truncate">₹{p.retail_price} · {p.current_stock} in stock</p>
                                    </div>
                                </CommandItem>
                            ))}
                        </CommandGroup>
                    </CommandList>
                </Command>
            </PopoverContent>
        </Popover>
    );
}
