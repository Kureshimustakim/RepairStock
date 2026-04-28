import { CheckCircle2, Circle, Clock } from 'lucide-react';

const steps = [
  { id: 'Pending', label: 'Received', icon: Circle },
  { id: 'In Progress', label: 'Diagnosing', icon: Clock },
  { id: 'Repairing', label: 'Repairing', icon: Clock },
  { id: 'Quality Check', label: 'Quality Check', icon: Clock },
  { id: 'Ready for Pickup', label: 'Ready', icon: CheckCircle2 },
  { id: 'Completed', label: 'Completed', icon: CheckCircle2 },
];

const statusOrder = {
  'Pending': 0,
  'In Progress': 1,
  'Repairing': 2,
  'Quality Check': 3,
  'Ready for Pickup': 4,
  'Completed': 5,
};

export default function ProgressStepper({ currentStatus }) {
  const currentIndex = statusOrder[currentStatus] || 0;

  return (
    <div className="w-full py-8">
      <div className="relative">
        {/* Progress Line */}
        <div className="absolute top-6 left-0 right-0 h-1 bg-slate-700/30 rounded-full">
          <div
            className="h-full bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 rounded-full transition-all duration-500 ease-out"
            style={{ width: `${(currentIndex / (steps.length - 1)) * 100}%` }}
          />
        </div>

        {/* Steps */}
        <div className="relative flex justify-between">
          {steps.map((step, index) => {
            const isActive = index <= currentIndex;
            const isCurrent = index === currentIndex;
            const Icon = step.icon;

            return (
              <div key={step.id} className="flex flex-col items-center flex-1">
                <div
                  className={`
                    relative z-10 w-12 h-12 rounded-full flex items-center justify-center
                    transition-all duration-300
                    ${
                      isCurrent
                        ? 'bg-gradient-to-br from-indigo-500 to-purple-500 scale-110 shadow-lg shadow-indigo-500/50 animate-pulse-glow'
                        : isActive
                        ? 'bg-gradient-to-br from-indigo-600 to-purple-600 shadow-md shadow-indigo-500/30'
                        : 'bg-slate-700 border-2 border-slate-600'
                    }
                  `}
                >
                  <Icon
                    className={`
                      w-6 h-6 transition-colors duration-300
                      ${isActive ? 'text-white' : 'text-slate-400'}
                    `}
                  />
                  {isCurrent && (
                    <div className="absolute inset-0 rounded-full bg-indigo-500 animate-ping opacity-20" />
                  )}
                </div>
                <div className="mt-3 text-center">
                  <p
                    className={`
                      text-xs font-semibold transition-colors duration-300
                      ${isActive ? 'text-indigo-400' : 'text-slate-500'}
                    `}
                  >
                    {step.label}
                  </p>
                  {isCurrent && (
                    <p className="text-xs text-slate-400 mt-1">Current</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
