import { Award, CheckCircle2, Star, Sparkles } from 'lucide-react';

const qualityConfig = {
  Original: {
    label: 'Original',
    icon: Award,
    gradient: 'from-amber-500 to-orange-600',
    bg: 'bg-amber-100',
    border: 'border-amber-300',
    text: 'text-amber-700',
  },
  OEM: {
    label: 'OEM Certified',
    icon: CheckCircle2,
    gradient: 'from-blue-500 to-indigo-600',
    bg: 'bg-blue-100',
    border: 'border-blue-300',
    text: 'text-blue-700',
  },
  AAA: {
    label: 'AAA Grade',
    icon: Star,
    gradient: 'from-purple-500 to-pink-600',
    bg: 'bg-purple-100',
    border: 'border-purple-300',
    text: 'text-purple-700',
  },
  Aftermarket: {
    label: 'Aftermarket',
    icon: Sparkles,
    gradient: 'from-green-500 to-emerald-600',
    bg: 'bg-green-100',
    border: 'border-green-300',
    text: 'text-green-700',
  },
  Refurbished: {
    label: 'Refurbished',
    icon: CheckCircle2,
    gradient: 'from-slate-500 to-gray-600',
    bg: 'bg-gray-100',
    border: 'border-gray-300',
    text: 'text-gray-700',
  },
};

export default function QualityBadge({ quality, size = 'md' }) {
  if (!quality || !qualityConfig[quality]) return null;

  const config = qualityConfig[quality];
  const Icon = config.icon;

  const sizeClasses = {
    sm: 'px-2 py-1 text-xs',
    md: 'px-3 py-1.5 text-sm',
    lg: 'px-4 py-2 text-base',
  };

  return (
    <div
      className={`
        inline-flex items-center gap-1.5 rounded-full font-semibold
        ${config.bg} ${config.border} border
        ${sizeClasses[size]}
        backdrop-blur-sm
      `}
    >
      <Icon className={`w-4 h-4 ${config.text}`} />
      <span className={config.text}>{config.label}</span>
    </div>
  );
}
