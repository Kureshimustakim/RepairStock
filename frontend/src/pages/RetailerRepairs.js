import { useState } from 'react';
import { axiosInstance } from '../App';
import { getErrorMessage } from '../utils/errors';
import { Card } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { toast } from 'sonner';
import { Search, Wrench, Phone, Calendar, IndianRupee, CheckCircle, Info } from 'lucide-react';
import ProgressStepper from '../components/ProgressStepper';

export default function RetailerRepairs() {
  const [jobId, setJobId] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [jobData, setJobData] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!jobId || !phoneNumber) {
      toast.error('Please enter both Job ID and Phone Number');
      return;
    }
    setLoading(true);
    try {
      const res = await axiosInstance.get('/public/repair-tracking', {
        params: { job_id: jobId, phone_number: phoneNumber },
      });
      setJobData(res.data);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Repair job not found'));
      setJobData(null);
    } finally {
      setLoading(false);
    }
  };

  const mapStatusToStepper = (status) => {
    if (status === 'Ready for Pickup') return 'Ready for Pickup';
    if (status === 'Completed') return 'Completed';
    if (status === 'In Progress') return 'Repairing';
    return status;
  };

  return (
    <div className="space-y-6 animate-fadeIn max-w-3xl">
      <div>
        <h1 className="text-3xl font-bold text-neutral-900 mb-1">Repair Service</h1>
        <p className="text-neutral-500 text-sm">Track the status of a repair job using the Job ID and phone number</p>
      </div>

      {/* Info banner */}
      <div className="flex items-start gap-3 p-4 bg-indigo-50 border border-indigo-200 rounded-xl text-sm text-indigo-700">
        <Info className="w-5 h-5 flex-shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold mb-0.5">Submit a New Repair</p>
          <p className="text-indigo-600">To register a new repair job, please visit the shop or call us at <span className="font-semibold">+91 98765 43210</span>. Our staff will create the job and provide you with a Job ID.</p>
        </div>
      </div>

      {/* Track form */}
      <Card className="p-6">
        <h2 className="text-base font-semibold text-neutral-700 mb-4">Track Existing Repair</h2>
        <form onSubmit={handleSearch} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="job_id" className="text-sm font-semibold text-neutral-700">Job ID</Label>
            <Input
              id="job_id"
              value={jobId}
              onChange={(e) => setJobId(e.target.value.toUpperCase())}
              placeholder="e.g., REP-2025-001"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="phone_number" className="text-sm font-semibold text-neutral-700">Phone Number</Label>
            <Input
              id="phone_number"
              type="tel"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              placeholder="Phone number registered with the repair"
              required
            />
          </div>
          <Button type="submit" disabled={loading} className="w-full bg-indigo-600 hover:bg-indigo-700 text-white">
            {loading ? (
              <span className="flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                Searching…
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <Search className="w-4 h-4" />
                Track Repair
              </span>
            )}
          </Button>
        </form>
      </Card>

      {/* Result */}
      {jobData && (
        <Card className="p-6">
          <div className="space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-100">
              <div>
                <h2 className="text-xl font-bold text-neutral-900">{jobData.job_id}</h2>
                <p className="text-neutral-500 text-sm mt-0.5">{jobData.device_model}</p>
              </div>
              <span className={`px-3 py-1 text-xs font-semibold rounded-full border ${jobData.status === 'Completed' ? 'bg-green-100 text-green-700 border-green-200' :
                  jobData.status === 'Ready for Pickup' ? 'bg-blue-100 text-blue-700 border-blue-200' :
                    jobData.status === 'In Progress' ? 'bg-yellow-100 text-yellow-700 border-yellow-200' :
                      'bg-neutral-100 text-neutral-600 border-neutral-200'
                }`}>
                {jobData.status}
              </span>
            </div>

            <ProgressStepper currentStatus={mapStatusToStepper(jobData.status)} />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex items-start gap-3 p-4 rounded-xl bg-neutral-50 border border-neutral-200">
                <Wrench className="w-5 h-5 text-indigo-500 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-neutral-400 uppercase tracking-wide mb-1">Problem</p>
                  <p className="text-sm font-medium text-neutral-900">{jobData.problem}</p>
                </div>
              </div>
              <div className="flex items-start gap-3 p-4 rounded-xl bg-neutral-50 border border-neutral-200">
                <IndianRupee className="w-5 h-5 text-indigo-500 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-neutral-400 uppercase tracking-wide mb-1">Cost Estimate</p>
                  <p className="text-sm font-bold text-neutral-900">₹{(jobData.cost_estimate ?? 0).toFixed(2)}</p>
                  {jobData.actual_cost != null && (
                    <p className="text-xs text-neutral-500 mt-0.5">Actual: ₹{jobData.actual_cost.toFixed(2)}</p>
                  )}
                </div>
              </div>
              <div className="flex items-start gap-3 p-4 rounded-xl bg-neutral-50 border border-neutral-200">
                <Calendar className="w-5 h-5 text-indigo-500 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-neutral-400 uppercase tracking-wide mb-1">Last Updated</p>
                  <p className="text-sm font-medium text-neutral-900">{new Date(jobData.updated_at).toLocaleString()}</p>
                </div>
              </div>
            </div>

            {(jobData.status === 'Ready for Pickup' || jobData.status === 'Completed') && (
              <div className="flex items-center gap-3 p-4 bg-green-50 border border-green-200 rounded-xl text-green-700">
                <CheckCircle className="w-5 h-5 flex-shrink-0" />
                <p className="text-sm font-semibold">
                  {jobData.status === 'Ready for Pickup'
                    ? 'Device is ready for pickup!'
                    : 'Repair completed successfully!'}
                </p>
              </div>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
