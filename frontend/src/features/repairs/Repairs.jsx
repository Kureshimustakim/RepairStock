import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { axiosInstance } from '../../App';
import { Button } from '../../components/ui/button';
import { Plus, Search, RefreshCw, LayoutGrid } from 'lucide-react';
import { Input } from '../../components/ui/input';
import RepairDialog from './components/RepairDialog';
import RepairKanban from './components/RepairKanban';
import RepairReceipt from './components/RepairReceipt';
import RepairDetailDrawer from './components/RepairDetailDrawer';

export default function Repairs() {
    const location = useLocation();
    const navigate = useNavigate();
    const [searchQuery, setSearchQuery] = useState('');
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingJob, setEditingJob] = useState(null);
    const [receiptJobId, setReceiptJobId] = useState(null);
    const [selectedJobForDetail, setSelectedJobForDetail] = useState(null);
    // Read synchronously (not in an effect) so it's already correct on
    // RepairKanban's first mount — RepairKanban seeds its active tab from
    // this via a useState initializer, which only runs once, so setting it
    // a tick later via an effect would arrive too late to have any effect.
    const [initialStatus] = useState(() => (location.state?.autoOpen ? location.state.status || null : null));

    // Lets Dashboard's Repair Status card jump straight to a status tab
    useEffect(() => {
        if (location.state?.autoOpen) {
            navigate(location.pathname, { replace: true, state: {} });
        }
    }, [location.state]);

    const { data: jobs = [], isLoading, refetch } = useQuery({
        queryKey: ['repair-jobs'],
        queryFn: async () => (await axiosInstance.get('/repair-jobs')).data
    });

    const filteredJobs = jobs.filter(job =>
        (job.customer_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (job.device_model || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (job.job_id || '').toLowerCase().includes(searchQuery.toLowerCase())
    );

    const handleEdit = (job) => {
        setEditingJob(job);
        setDialogOpen(true);
    };

    const handleCreate = () => {
        setEditingJob(null);
        setDialogOpen(true);
    };

    return (
        <div className="space-y-6 animate-in fade-in-50 md:h-[calc(100vh-100px)] flex flex-col">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 flex-shrink-0">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-gray-900">Repair Jobs</h1>
                    <p className="text-muted-foreground">Track repair status and tickets</p>
                </div>
                <div className="flex gap-2">
                    <Button variant="outline" onClick={() => refetch()}><RefreshCw className="w-4 h-4" /></Button>
                    <Button onClick={handleCreate} className="gap-2 shadow-lg btn-premium">
                        <Plus className="w-4 h-4" /> New Ticket
                    </Button>
                </div>
            </div>

            <div className="flex items-center gap-4 flex-shrink-0">
                <div className="relative flex-1 max-w-sm">
                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        placeholder="Search tickets..."
                        className="pl-9 bg-card"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                </div>
                <div className="flex bg-muted p-1 rounded-lg">
                    <Button variant="white" size="sm" className="h-8">
                        <LayoutGrid className="w-4 h-4 mr-2" /> Board
                    </Button>
                </div>
            </div>

            <div className="flex-1 min-h-0">
                <RepairKanban jobs={filteredJobs} onViewDetail={(job) => setSelectedJobForDetail(job)} onEdit={handleEdit} initialStatus={initialStatus} />
            </div>

            <RepairDialog
                open={dialogOpen}
                onOpenChange={setDialogOpen}
                jobToEdit={editingJob}
            />

            <RepairReceipt
                open={!!receiptJobId}
                onOpenChange={(open) => { if (!open) setReceiptJobId(null); }}
                jobId={receiptJobId}
            />

            <RepairDetailDrawer
                job={selectedJobForDetail}
                open={!!selectedJobForDetail}
                onOpenChange={(open) => { if (!open) setSelectedJobForDetail(null); }}
                onEdit={(job) => { setSelectedJobForDetail(null); handleEdit(job); }}
                onPrintReceipt={(job) => { setSelectedJobForDetail(null); setReceiptJobId(job.job_id); }}
            />
        </div>
    );
}
