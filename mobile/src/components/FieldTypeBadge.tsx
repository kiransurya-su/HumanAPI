import React from 'react';
import {
  Braces,
  CalendarClock,
  Hash,
  ToggleLeft,
  Type,
} from 'lucide-react-native';
import { Badge, BadgeIcon, BadgeText } from '@/components/ui/badge';
import type { CollectionFieldDefinition, CollectionFieldType } from '@/types/api';

const TYPE_CONFIG: Record<
  CollectionFieldType,
  {
    icon: React.ComponentType<any>;
    badgeClass: string;
    textClass: string;
  }
> = {
  string: {
    icon: Type,
    badgeClass: 'bg-primary/15 border border-primary/40',
    textClass: 'text-primary',
  },
  number: {
    icon: Hash,
    badgeClass: 'bg-info/15 border border-info/40',
    textClass: 'text-info',
  },
  boolean: {
    icon: ToggleLeft,
    badgeClass: 'bg-success/15 border border-success/40',
    textClass: 'text-success',
  },
  date: {
    icon: CalendarClock,
    badgeClass: 'bg-warning/15 border border-warning/40',
    textClass: 'text-warning',
  },
  json: {
    icon: Braces,
    badgeClass: 'bg-accent border border-primary/40',
    textClass: 'text-accent-foreground',
  },
};

interface FieldTypeBadgeProps {
  readonly field: CollectionFieldDefinition;
}

export function FieldTypeBadge({ field }: FieldTypeBadgeProps) {
  const cfg = TYPE_CONFIG[field.type];

  return (
    <Badge
      variant="outline"
      className={`rounded-lg px-2.5 py-1 gap-1.5 ${cfg.badgeClass}`}
    >
      <BadgeIcon as={cfg.icon} className={cfg.textClass} />
      <BadgeText className="text-foreground normal-case font-mono">
        {field.key}
      </BadgeText>
      <BadgeText className={`normal-case font-mono ${cfg.textClass}`}>
        :{field.type}
        {field.required ? '*' : ''}
      </BadgeText>
    </Badge>
  );
}
