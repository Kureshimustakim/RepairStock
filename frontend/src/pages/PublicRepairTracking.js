import { useState } from 'react';
import { axiosInstance } from '../App';
import { Card } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { toast } from 'sonner';
import { Search, Wrench, Phone, Calendar, IndianRupee, CheckCircle } from 'lucide-react';
import ProgressStepper from '../components/ProgressStepper';

export default function PublicRepairTracking() {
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
      toast.error(error.response?.data?.detail || 'Repair job not found');
      setJobData(null);
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'Completed':
        return 'bg-green-100 text-green-700 border-green-200';
      case 'Ready for Pickup':
        return 'bg-blue-100 text-blue-700 border-blue-200';
      case 'In Progress':
        return 'bg-yellow-100 text-yellow-700 border-yellow-200';
      case 'Pending':
        return 'bg-gray-100 text-gray-700 border-gray-200';
      case 'Cancelled':
        return 'bg-red-100 text-red-700 border-red-200';
      default:
        return 'bg-gray-100 text-gray-700 border-gray-200';
    }
  };

  // Map status to progress stepper status
  const mapStatusToStepper = (status) => {
    if (status === 'Ready for Pickup') return 'Ready for Pickup';
    if (status === 'Completed') return 'Completed';
    if (status === 'In Progress') return 'Repairing';
    return status;
  };

  return (
    <div className="min-h-screen bg-neutral-50 py-12 px-4">
      <div className="max-w-4xl mx-auto space-y-8 animate-fadeIn">
        <div className="text-center">
          <h1 className="text-5xl font-bold text-gradient-primary mb-3">
            Track Your Repair
          </h1>
          <p className="text-neutral-500 text-lg font-medium">
            Enter your Job ID and phone number to see real-time repair progress
          </p>
        </div>

        <Card className="card-premium p-8 premium-surface hover-lift">
          <form onSubmit={handleSearch} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="job_id" className="text-gray-700 font-bold">Job ID *</Label>
              <Input
                id="job_id"
                value={jobId}
                onChange={(e) => setJobId(e.target.value.toUpperCase())}
                placeholder="e.g., REP-2025-001"
                required
                className="input-premium h-12"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone_number" className="text-gray-700 font-bold">Phone Number *</Label>
              <Input
                id="phone_number"
                type="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="Enter the phone number used for repair"
                required
                className="input-premium h-12"
              />
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="btn-premium w-full h-12 text-base font-semibold"
            >
              {loading ? (
                <span className="flex items-center space-x-2">
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>Searching...</span>
                </span>
              ) : (
                <span className="flex items-center space-x-2">
                  <Search className="w-5 h-5" />
                  <span>Track Repair</span>
                </span>
              )}
            </Button>
          </form>
        </Card>

        {jobData && (
          <Card className="card-premium p-8 premium-surface hover-lift">
            <div className="space-y-8">
              <div className="flex items-center justify-between pb-6 border-b border-gray-200">
                <div>
                  <h2 className="text-3xl font-bold text-gray-900">{jobData.job_id}</h2>
                  <p className="text-gray-500 mt-2 text-lg">{jobData.device_model}</p>
                </div>
                <span className={`px-4 py-2 text-sm font-semibold rounded-full border ${
                  jobData.status === 'Completed' ? 'bg-green-500/20 text-green-400 border-green-500/30' :
                  jobData.status === 'Ready for Pickup' ? 'bg-blue-500/20 text-blue-400 border-blue-500/30' :
                  jobData.status === 'In Progress' ? 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30' :
                  'bg-slate-700/50 text-slate-300 border-slate-600'
                }`}>
                  {jobData.status}
                </span>
              </div>

              {/* Visual Progress Stepper */}
              <div className="py-6">
                <ProgressStepper currentStatus={mapStatusToStepper(jobData.status)} />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-6 border-t border-gray-200">
                <div className="flex items-start gap-3 p-4 rounded-xl bg-gray-50 border border-gray-200">
                  <Wrench className="w-6 h-6 text-indigo-500 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Problem</p>
                    <p className="text-gray-900 font-medium">{jobData.problem}</p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-4 rounded-xl bg-gray-50 border border-gray-200">
                  <IndianRupee className="w-6 h-6 text-indigo-500 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Cost Estimate</p>
                    <p className="text-gray-900 font-bold text-lg">₹{jobData.cost_estimate.toFixed(2)}</p>
                    {jobData.actual_cost && (
                      <p className="text-gray-500 text-sm mt-1">Actual: ₹{jobData.actual_cost.toFixed(2)}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-start gap-3 p-4 rounded-xl bg-gray-50 border border-gray-200">
                  <Calendar className="w-6 h-6 text-indigo-500 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Last Updated</p>
                    <p className="text-gray-900 font-medium">
                      {new Date(jobData.updated_at).toLocaleString()}
                    </p>
                  </div>
                </div>
              </div>

              {jobData.status === 'Ready for Pickup' && (
                <div className="p-6 bg-gradient-to-r from-blue-500/20 to-indigo-500/20 border border-blue-500/30 rounded-2xl backdrop-blur-sm">
                  <div className="flex items-center gap-3 text-blue-300">
                    <CheckCircle className="w-6 h-6" />
                    <p className="font-bold text-lg">Your device is ready for pickup!</p>
                  </div>
                  <p className="text-blue-200 text-sm mt-2 ml-9">
                    Please visit our store to collect your device. We look forward to seeing you!
                  </p>
                </div>
              )}

              {jobData.status === 'Completed' && (
                <div className="p-6 bg-gradient-to-r from-green-500/20 to-emerald-500/20 border border-green-500/30 rounded-2xl backdrop-blur-sm">
                  <div className="flex items-center gap-3 text-green-300">
                    <CheckCircle className="w-6 h-6" />
                    <p className="font-bold text-lg">Repair completed successfully!</p>
                  </div>
                  <p className="text-green-200 text-sm mt-2 ml-9">
                    Your device has been repaired and passed our quality check. Ready for pickup!
                  </p>
                </div>
              )}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
