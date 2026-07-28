export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-6 py-4">
      <div>
        <h1 className="text-lg font-bold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export function ModulePlaceholder({ title }: { title: string }) {
  return (
    <div className="flex flex-col">
      <PageHeader title={title} subtitle="Module rebuild in progress" />
      <div className="p-6">
        <div className="rounded-xl border border-dashed border-border bg-card/40 p-10 text-center text-sm text-muted-foreground">
          <p className="font-medium text-foreground">{title}</p>
          <p className="mt-1">This module is being rebuilt with full parity to the original app.</p>
        </div>
      </div>
    </div>
  );
}
