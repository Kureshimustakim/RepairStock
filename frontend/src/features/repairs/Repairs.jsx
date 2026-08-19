import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { axiosInstance } from '../../App';
import { Button } from '../../components/ui/button';
import { Plus } from 'lucide-react';
import RepairDialog from './components/RepairDialog';
import RepairsList from './components/RepairsList';

export default function Repairs() {
    const location = useLocation();
    const navigate = useNavigate();
    const [dialogOpen, setDialogOpen] = useState(false);
    // Read synchronously (not in an effect) so it's already correct on
    // RepairsList's first mount -- it seeds its filter-pill state from this
    // via a useState initializer, which only runs once, so setting it a tick
    // later via an effect would arrive too late to have any effect.
    const [initialStatusFilter] = useState(() => (location.state?.autoOpen ? location.state.status || 'All' : 'All'));

    // Lets Dashboard's Repair Status card jump straight to a status filter
    useEffect(() => {
        if (location.state?.autoOpen) {
            navigate(location.pathname, { replace: true, state: {} });
        }
    }, [location.state]);

    const { data: jobs = [], isLoading } = useQuery({
        queryKey: ['repair-jobs'],
        queryFn: async () => (await axiosInstance.get('/repair-jobs')).data
    });

    return (
        <div className="space-y-6 animate-in fade-in-50">
            <div className="flex justify-between items-center gap-4">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-gray-900">Repair Jobs</h1>
                    <p className="text-muted-foreground">Track repair status and tickets</p>
                </div>
                <Button onClick={() => setDialogOpen(true)} className="gap-2 shadow-lg btn-premium">
                    <Plus className="w-4 h-4" /> New Ticket
                </Button>
            </div>

            {isLoading ? (
                <div className="text-center py-20 text-muted-foreground">Loading...</div>
            ) : (
                <RepairsList jobs={jobs} initialStatusFilter={initialStatusFilter} />
            )}

            <RepairDialog
                open={dialogOpen}
                onOpenChange={setDialogOpen}
                jobToEdit={null}
            />
        </div>
    );
}
