import React from 'react';
import { Box } from '@/components/ui/box';

interface ResponsiveContainerProps {
  readonly children: React.ReactNode;
  readonly className?: string;
}

export function ResponsiveContainer({
  children,
  className = '',
}: ResponsiveContainerProps) {
  return (
    <Box className={`w-full max-w-5xl self-center ${className}`}>
      {children}
    </Box>
  );
}
