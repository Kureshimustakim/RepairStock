import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent } from '../../../components/ui/card';
import { Input } from '../../../components/ui/input';
import { Badge } from '../../../components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '../../../components/ui/tabs';
import StatusPill from './StatusPill';
import { Search, Smartphone, Phone } from 'lucide-react';
import { buildBackendAssetUrl } from '../../../App';
import { ACTIVE_STATUSES } from '../utils/repairStatus';
import { getDeviceBrandStyle } from '../utils/deviceBrand';

const fmt = (val) => `₹${(val || 0).toLocaleString('en-IN')}`;

function RepairRow({ job }) {
    const navigate = useNavigate();
    const brandStyle = getDeviceBrandStyle(job.device_brand);

    return (
        <Card
            className={`cursor-pointer hover:shadow-md transition-all border-l-4 ${job.is_urgent ? 'border-l-red-500' : 'border-l-transparent'}`}
            onClick={() => navigate(`/staff/repairs/${job.job_id}`)}
        >
            <CardContent className="p-3 flex items-center gap-3">
                {job.image_url ? (
                    <img
                        src={buildBackendAssetUrl(job.image_url)}
                        alt={job.device_model}
                        className="w-11 h-11 rounded-lg object-cover shrink-0"
                    />
                ) : (
                    <div className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 ${brandStyle.className}`}>
                        <Smartphone className="w-5 h-5" />
                    </div>
                )}
                <div className="flex-1 min-w-0 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm truncate flex items-center gap-1.5">
                            {job.customer_name}
                            {job.is_urgent && <Badge variant="destructive" className="text-[10px] px-1.5 py-0">Urgent</Badge>}
                        </span>
                        <span className="font-bold text-sm shrink-0">{fmt(job.actual_cost || job.cost_estimate)}</span>
                    </div>
                    <p className="text-xs text-muted-foreground truncate">
                        {[job.device_brand, job.device_model].filter(Boolean).join(' ')} · {job.problem}
                    </p>
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono text-muted-foreground">{job.job_id}</span>
                        <StatusPill job={job} />
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}

export default function RepairsList({ jobs, initialStatusFilter }) {
    const [searchQuery, setSearchQuery] = useState('');
    const [activeFilter, setActiveFilter] = useState(initialStatusFilter || 'All');

    const filteredJobs = useMemo(() => {
        const query = searchQuery.toLowerCase();
        let list = jobs.filter((j) =>
            (j.customer_name || '').toLowerCase().includes(query) ||
            (j.customer_phone || '').includes(query) ||
            (j.job_id || '').toLowerCase().includes(query)
        );
        if (activeFilter !== 'All') {
            list = list.filter((j) => j.status === activeFilter);
        }
        return [...list].sort((a, b) => (b.is_urgent ? 1 : 0) - (a.is_urgent ? 1 : 0));
    }, [jobs, searchQuery, activeFilter]);

    return (
        <div className="space-y-4">
            <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                    placeholder="Search customer, phone or job ID..."
                    className="pl-9 bg-card"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                />
            </div>

            <Tabs value={activeFilter} onValueChange={setActiveFilter}>
                <TabsList className="w-full flex-wrap justify-start gap-1 bg-card border border-border shadow-premium p-1 rounded-xl h-auto">
                    <TabsTrigger value="All" className="rounded-lg font-semibold">All ({jobs.length})</TabsTrigger>
                    {ACTIVE_STATUSES.map((s) => {
                        const count = jobs.filter((j) => j.status === s.id).length;
                        if (count === 0 && activeFilter !== s.id) return null;
                        return (
                            <TabsTrigger key={s.id} value={s.id} className="rounded-lg font-semibold whitespace-nowrap">
                                {s.label} ({count})
                            </TabsTrigger>
                        );
                    })}
                </TabsList>
            </Tabs>

            <div className="space-y-2">
                {filteredJobs.map((job) => (
                    <RepairRow key={job.job_id} job={job} />
                ))}
                {filteredJobs.length === 0 && (
                    <div className="h-32 flex flex-col items-center justify-center gap-2 border-2 border-dashed rounded-xl text-muted-foreground text-sm">
                        <Phone className="w-6 h-6 opacity-40" />
                        No repair jobs found
                    </div>
                )}
            </div>
        </div>
    );
}
