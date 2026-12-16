import { PageHeader } from '../components/layout/PageHeader.tsx';
import { Card, EmptyState } from '../components/ui/index.ts';

/** Temporary page body until the feature lands (Phase 6 employee, Phase 7 HR). */
export function Placeholder({ title, description }: { title: string; description: string }) {
  return (
    <>
      <PageHeader title={title} description={description} />
      <Card>
        <EmptyState title="Not built yet" description="This screen arrives in the next phase." />
      </Card>
    </>
  );
}
