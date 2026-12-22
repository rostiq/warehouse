interface EmptyStateProps {
  children: string;
}

export function EmptyState({ children }: EmptyStateProps) {
  return (
    <div
      role="status"
      className="rounded-lg border border-dashed py-8 text-center text-xs text-muted-foreground"
    >
      {children}
    </div>
  );
}
