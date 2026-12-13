const COLORS = {
  AVAILABLE: 'bg-moss/15 text-moss',
  FULLY_ALLOCATED: 'bg-plum/20 text-plum',
  EXPIRED: 'bg-olive/10 text-olive/70',
  REMOVED: 'bg-coral/20 text-terracotta/90',
  PENDING: 'bg-mustard/30 text-olive',
  APPROVED: 'bg-moss/15 text-moss',
  REJECTED: 'bg-coral/20 text-terracotta/90',
  CANCELLED: 'bg-olive/10 text-olive/70',
  SCHEDULED: 'bg-mustard/30 text-olive',
  READY: 'bg-plum/20 text-plum',
  COLLECTED: 'bg-moss/15 text-moss',
  VERIFIED: 'bg-moss/15 text-moss',
  UNVERIFIED: 'bg-mustard/30 text-olive',
  OPEN: 'bg-mustard/30 text-olive',
  REVIEWED: 'bg-olive/10 text-olive/70',
  DONE: 'bg-moss/15 text-moss',
  DISMISSED: 'bg-olive/10 text-olive/70',
};

export default function StatusBadge({ status }) {
  if (!status) return null;
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${COLORS[status] || 'bg-olive/10 text-olive'}`}>
      {status.replace('_', ' ')}
    </span>
  );
}
