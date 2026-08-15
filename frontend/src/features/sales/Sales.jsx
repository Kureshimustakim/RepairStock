import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { axiosInstance } from '../../App';
import { Button } from '../../components/ui/button';
import { Plus, ListFilter, ArrowLeft } from 'lucide-react';
import SalesList from './components/SalesList';
import NewSale from './components/NewSale';
import SaleViewDialog from './components/SaleViewDialog';

export default function Sales() {
    const [view, setView] = useState('list'); // 'list' or 'pos'
    const [selectedSale, setSelectedSale] = useState(null);

    const { data: sales = [], isLoading: salesLoading, refetch } = useQuery({
        queryKey: ['sales'],
        queryFn: async () => (await axiosInstance.get('/sales')).data
    });

    const handleSaleComplete = () => {
        refetch();
        setView('list');
    };

    return (
        <div className="space-y-6 h-full flex flex-col">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shrink-0">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-foreground">Sales & POS</h1>
                    <p className="text-muted-foreground">Manage transactions and point of sale</p>
                </div>

                {view === 'list' ? (
                    <Button onClick={() => setView('pos')} className="gap-2 shadow-lg hover:shadow-xl transition-all">
                        <Plus className="w-4 h-4" /> New Sale
                    </Button>
                ) : (
                    <Button variant="outline" onClick={() => setView('list')} className="gap-2">
                        <ArrowLeft className="w-4 h-4" /> Back to History
                    </Button>
                )}
            </div>

            <div className="flex-1 min-h-0">
                {view === 'list' ? (
                    <SalesList
                        sales={sales}
                        loading={salesLoading}
                        onViewSale={(sale) => setSelectedSale(sale)}
                    />
                ) : (
                    <NewSale
                        onComplete={handleSaleComplete}
                        onCancel={() => setView('list')}
                    />
                )}
            </div>

            <SaleViewDialog
                open={!!selectedSale}
                onOpenChange={(open) => { if (!open) setSelectedSale(null); }}
                sale={selectedSale}
            />
        </div>
    );
}
