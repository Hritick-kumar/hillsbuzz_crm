import React from 'react';
import { Inbox } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed bg-card/50 py-12 px-4 text-center">
    <div className="rounded-full bg-muted p-3 mb-3">
      <Inbox className="h-6 w-6 text-muted-foreground" />
    </div>
    <h3 className="text-sm font-semibold">{title}</h3>
    {description && <p className="text-xs text-muted-foreground mt-1 max-w-sm">{description}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);
