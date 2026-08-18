import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../../components/ui/card';
import { Wrench } from 'lucide-react';
import { axiosInstance } from '../../../App';
import { STATUS_COLUMNS } from '../../repairs/components/RepairKanban';

export default function RepairStatusCard({ className }) {
    const navigate = useNavigate();

    const { data: jobs = [], isLoading } = useQuery({
        queryKey: ['repair-jobs'],
        queryFn: async () => (await axiosInstance.get('/repair-jobs')).data
    });

    const counts = STATUS_COLUMNS.reduce((acc, col) => {
        acc[col.id] = jobs.filter((job) => job.status === col.id).length;
        return acc;
    }, {});

    const goToStatus = (status) => {
        navigate('/staff/repairs', { state: { autoOpen: true, status } });
    };

    return (
        <Card className={className}>
            <CardHeader className="p-4 pb-2">
                <CardTitle className="flex items-center gap-2">
                    <Wrench className="h-5 w-5 text-cyan-500" />
                    Repair Status
                </CardTitle>
                <CardDescription>Live counts by ticket status — tap to view.</CardDescription>
            </CardHeader>
            <CardContent className="p-4 pt-2">
                {isLoading ? (
                    <p className="text-sm text-muted-foreground">Loading repair jobs...</p>
                ) : (
                    <div className="grid grid-cols-5 gap-2">
                        {STATUS_COLUMNS.map((col) => (
                            <button
                                key={col.id}
                                onClick={() => goToStatus(col.id)}
                                className={`flex flex-col items-center gap-1 p-2 rounded-lg border ${col.border} ${col.bg} hover:opacity-80 transition-opacity`}
                            >
                                <col.icon className={`w-4 h-4 ${col.color}`} />
                                <span className={`text-lg font-bold ${col.color}`}>{counts[col.id] || 0}</span>
                                <span className="text-[10px] text-muted-foreground text-center leading-tight">{col.label}</span>
                            </button>
                        ))}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
