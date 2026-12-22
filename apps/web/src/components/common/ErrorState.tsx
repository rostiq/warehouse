interface ErrorStateProps {
  children: string;
}

export function ErrorState({ children }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
    >
      {children}
    </div>
  );
}
