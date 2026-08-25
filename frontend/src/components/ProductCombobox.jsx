import { useState } from 'react';
import { Check, ChevronsUpDown, Plus } from 'lucide-react';
import { Button } from './ui/button';
import { Popover, PopoverTrigger, PopoverContent } from './ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from './ui/command';
import { cn } from '../lib/utils';
import ProductDialog from '../features/products/components/ProductDialog';

// Searchable product picker -- a plain <Select> forces scrolling through
// every product with no way to type, and doesn't show Quality, which
// matters once the same device/part has multiple quality variants.
export default function ProductCombobox({ products, value, onChange, placeholder = 'Select product…' }) {
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState('');
    const [addDialogOpen, setAddDialogOpen] = useState(false);
    const selected = products.find((p) => p.id === value);

    return (
        <Popover open={open} onOpenChange={(next) => { setOpen(next); if (!next) setSearch(''); }}>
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
                    <CommandInput placeholder="Search products…" value={search} onValueChange={setSearch} />
                    <CommandList>
                        <CommandEmpty>
                            <div className="flex flex-col items-center gap-2 py-2">
                                <span>No product found.</span>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="gap-1.5"
                                    onClick={() => { setOpen(false); setAddDialogOpen(true); }}
                                >
                                    <Plus className="h-3.5 w-3.5" /> Add New Product
                                </Button>
                            </div>
                        </CommandEmpty>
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

            <ProductDialog
                open={addDialogOpen}
                onOpenChange={setAddDialogOpen}
                initialName={search}
                onCreated={(created) => {
                    // Passes the freshly created product along too -- the
                    // parent's `products` list won't reflect it until its
                    // next render, so a lookup by id alone would momentarily
                    // miss it (e.g. for auto-filling a price field).
                    onChange(created.id, created);
                    setSearch('');
                }}
            />
        </Popover>
    );
}
