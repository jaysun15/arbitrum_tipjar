import { tierLabel, TIER_COLORS, TIER_ICONS } from '@/config/contract';

interface TierBadgeProps {
  tier: number;
  size?: 'sm' | 'md' | 'lg';
}

export function TierBadge({ tier, size = 'md' }: TierBadgeProps) {
  const label = tierLabel(tier);
  const colorClass = TIER_COLORS[label];
  const icon = TIER_ICONS[label];

  const sizeClass = size === 'sm' ? 'badge-sm' : size === 'lg' ? 'badge-lg' : '';

  if (tier === 0) {
    return (
      <span className={`badge badge-ghost ${sizeClass} opacity-50`}>
        {icon} None
      </span>
    );
  }

  return (
    <span className={`badge ${colorClass} ${sizeClass} font-semibold gap-1`}>
      {icon} {label}
    </span>
  );
}
