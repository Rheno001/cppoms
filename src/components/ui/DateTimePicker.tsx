import React from 'react';
import { cn } from '../../lib/utils';

interface DateTimePickerProps extends React.InputHTMLAttributes<HTMLInputElement> {
  mode?: 'date' | 'datetime-local';
}

export function DateTimePicker({
  mode = 'datetime-local',
  className,
  ...props
}: DateTimePickerProps) {
  return (
    <input
      type={mode}
      className={cn(
        'w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/20',
        className
      )}
      {...props}
    />
  );
}
