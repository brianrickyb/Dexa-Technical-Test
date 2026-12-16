import { useState, type ReactNode } from 'react';
import {
  Badge,
  Button,
  Card,
  CameraIcon,
  DataTable,
  DateRangeFilter,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  Modal,
  PhotoCapture,
  SearchIcon,
  Select,
  Textarea,
  useToast,
  type Column,
  type DateRange,
} from '../../components/ui/index.ts';

/**
 * Dev-only page (/dev/ui) that renders every component in its states.
 * Not part of the production bundle.
 */
interface Row {
  id: string;
  code: string;
  name: string;
  department: string;
  active: boolean;
}

const ROWS: Row[] = [
  { id: '1', code: 'EMP-0002', name: 'Budi Santoso', department: 'Engineering', active: true },
  { id: '2', code: 'EMP-0003', name: 'Dewi Lestari', department: 'Finance', active: true },
  { id: '3', code: 'EMP-0004', name: 'Andi Pratama', department: 'Operations', active: false },
];

const COLUMNS: Column<Row>[] = [
  { key: 'code', header: 'Code', cell: (r) => <span className="font-mono text-xs">{r.code}</span> },
  {
    key: 'name',
    header: 'Name',
    cell: (r) => <span className="font-medium text-ink">{r.name}</span>,
  },
  {
    key: 'dept',
    header: 'Department',
    cell: (r) => r.department,
    className: 'hidden md:table-cell',
  },
  {
    key: 'status',
    header: 'Status',
    cell: (r) => (
      <Badge tone={r.active ? 'success' : 'neutral'} dot>
        {r.active ? 'Active' : 'Inactive'}
      </Badge>
    ),
  },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-rule py-8">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export default function UiGallery() {
  const toast = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [range, setRange] = useState<DateRange>({ from: '', to: '' });
  const [photo, setPhoto] = useState<File | null>(null);
  const [page, setPage] = useState(3);

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-semibold">Component gallery</h1>
      <p className="mt-1 text-sm text-muted">
        Every UI component and its states. Development only.
      </p>

      <Section title="Button">
        <div className="flex flex-wrap items-center gap-3">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Deactivate</Button>
          <Button disabled>Disabled</Button>
          <Button loading loadingText="Saving…">
            Save
          </Button>
          <Button size="sm" variant="secondary" icon={<CameraIcon />}>
            Small
          </Button>
          <Button size="lg">Large</Button>
        </div>
      </Section>

      <Section title="Fields">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Full name" placeholder="Budi Santoso" hint="As written on the ID card." />
          <Input label="Email" defaultValue="budi@" error="Enter a valid email address." />
          <Input label="Search" leading={<SearchIcon />} placeholder="Name, code or email" />
          <Input label="Employee code" defaultValue="EMP-0002" readOnly />
          <Input label="Disabled" defaultValue="Can't edit" disabled />
          <Select
            label="Department"
            placeholder="All departments"
            options={[
              { value: 'eng', label: 'Engineering' },
              { value: 'fin', label: 'Finance' },
            ]}
          />
          <Select
            label="Role"
            error="Pick a role."
            placeholder="Choose…"
            options={[{ value: 'EMPLOYEE', label: 'Employee' }]}
          />
          <Textarea label="Notes" hint="Optional, up to 500 characters." />
        </div>
      </Section>

      <Section title="Badge">
        <div className="flex flex-wrap gap-2">
          <Badge>Neutral</Badge>
          <Badge tone="accent">HR admin</Badge>
          <Badge tone="success" dot>
            Active
          </Badge>
          <Badge tone="warning" dot>
            Late
          </Badge>
          <Badge tone="danger" dot>
            Inactive
          </Badge>
        </div>
      </Section>

      <Section title="DataTable">
        <div className="grid gap-6">
          <Card>
            <DataTable
              caption="Employees"
              columns={COLUMNS}
              rows={ROWS}
              getRowId={(r) => r.id}
              pagination={{
                meta: { page, limit: 3, totalItems: 31, totalPages: 11 },
                onPageChange: setPage,
              }}
            />
          </Card>
          <Card>
            <DataTable
              caption="Loading"
              columns={COLUMNS}
              rows={undefined}
              getRowId={(r) => r.id}
              isLoading
              skeletonRows={3}
            />
          </Card>
          <Card>
            <DataTable
              caption="Empty"
              columns={COLUMNS}
              rows={[]}
              getRowId={(r) => r.id}
              empty={
                <EmptyState
                  title="No employees match"
                  description="Try a different name or clear the filters."
                />
              }
            />
          </Card>
          <Card>
            <DataTable
              caption="Error"
              columns={COLUMNS}
              rows={undefined}
              getRowId={(r) => r.id}
              error="Can't reach the server. Check your connection and try again."
              onRetry={() => toast.info('Retrying…')}
            />
          </Card>
        </div>
      </Section>

      <Section title="State panels">
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <LoadingState />
          </Card>
          <Card>
            <EmptyState title="No clock-ins yet" description="Your history appears here." />
          </Card>
          <Card>
            <ErrorState message="The server took too long to answer." onRetry={() => undefined} />
          </Card>
        </div>
      </Section>

      <Section title="DateRangeFilter">
        <DateRangeFilter value={range} onChange={setRange} />
        <p className="mt-3 font-mono text-xs text-muted">{JSON.stringify(range)}</p>
      </Section>

      <Section title="PhotoCapture">
        <div className="max-w-md">
          <PhotoCapture value={photo} onChange={setPhoto} />
          <p className="mt-3 font-mono text-xs text-muted">
            {photo
              ? `${photo.name} · ${(photo.size / 1024).toFixed(0)} KB · ${photo.type}`
              : 'no photo'}
          </p>
        </div>
      </Section>

      <Section title="Modal and Toast">
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => setModalOpen(true)}>
            Open modal
          </Button>
          <Button variant="secondary" onClick={() => toast.success('Employee saved.')}>
            Success toast
          </Button>
          <Button
            variant="secondary"
            onClick={() => toast.error("Couldn't save. The email is already in use.")}
          >
            Error toast
          </Button>
          <Button variant="secondary" onClick={() => toast.info('Your session has ended.')}>
            Info toast
          </Button>
        </div>
        <Modal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title="Deactivate Budi Santoso?"
          description="They won't be able to sign in until you activate them again."
          size="sm"
          footer={
            <>
              <Button variant="ghost" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button variant="danger" onClick={() => setModalOpen(false)}>
                Deactivate
              </Button>
            </>
          }
        />
      </Section>
    </main>
  );
}
