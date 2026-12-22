interface LoadingStateProps {
  children: string;
  compact?: boolean;
}

export function LoadingState({ children, compact = false }: LoadingStateProps) {
  return (
    <p
      role="status"
      className={
        compact
          ? 'py-4 text-center text-xs text-muted-foreground'
          : 'py-8 text-center text-xs text-muted-foreground'
      }
    >
      {children}
    </p>
  );
}
