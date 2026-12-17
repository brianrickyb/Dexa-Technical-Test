import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { PageHeader } from '../../components/layout/PageHeader.tsx';
import {
  Badge,
  Button,
  Card,
  DataTable,
  EmptyState,
  Input,
  Modal,
  SearchIcon,
  Select,
  useToast,
  type Column,
} from '../../components/ui/index.ts';
import { useAuth } from '../../features/auth/auth-context.ts';
import {
  useDeleteEmployee,
  useDepartments,
  useEmployees,
  useSetEmployeeStatus,
} from '../../features/employees/api.ts';
import { getErrorMessage } from '../../lib/api.ts';
import { cx } from '../../lib/cx.ts';
import { formatJakartaDateTime } from '../../lib/time.ts';
import { ROLE_LABELS, type Employee } from '../../lib/types.ts';

const PAGE_SIZE = 10;
const SEARCH_DEBOUNCE_MS = 300;

type PendingAction = { kind: 'deactivate' | 'delete'; employee: Employee };

const linkButton =
  'inline-flex h-8 items-center rounded-md px-2.5 text-[13px] font-medium whitespace-nowrap transition-colors duration-[var(--dur-fast)] active:translate-y-px';

export function EmployeesPage() {
  const { session } = useAuth();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const search = params.get('search') ?? '';
  const department = params.get('department') ?? '';
  const status =
    params.get('status') === 'active' || params.get('status') === 'inactive'
      ? params.get('status')!
      : '';
  const page = Math.max(1, Math.floor(Number(params.get('page'))) || 1);

  const [searchInput, setSearchInput] = useState(search);
  // Follow the URL when it changes from outside the box (back button, Clear filters).
  const [syncedSearch, setSyncedSearch] = useState(search);
  if (search !== syncedSearch) {
    setSyncedSearch(search);
    setSearchInput(search);
  }
  const [pending, setPending] = useState<PendingAction | null>(null);

  /** Filters replace the history entry and reset paging; paging pushes. */
  const setFilter = (changes: Record<string, string>, nextPage = 1) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    if (nextPage > 1) next.set('page', String(nextPage));
    else next.delete('page');
    setParams(next, { replace: nextPage === 1 });
  };

  // Debounce typing into the URL so each keystroke doesn't fire a request.
  useEffect(() => {
    const value = searchInput.trim();
    if (value === search) return;
    const timer = window.setTimeout(() => {
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          if (value) next.set('search', value);
          else next.delete('search');
          next.delete('page');
          return next;
        },
        { replace: true },
      );
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [searchInput, search, setParams]);

  const employees = useEmployees({
    page,
    limit: PAGE_SIZE,
    search: search || undefined,
    department: department || undefined,
    isActive: status === 'active' ? 'true' : status === 'inactive' ? 'false' : undefined,
  });
  const departments = useDepartments();
  const setStatus = useSetEmployeeStatus();
  const remove = useDeleteEmployee();

  const isSelf = (employee: Employee) => employee.id === session?.user.employeeId;
  const filtered = Boolean(search || department || status);

  const activate = (employee: Employee) =>
    setStatus.mutate(
      { id: employee.id, isActive: true },
      {
        onSuccess: () => toast.success(`${employee.fullName} can sign in again.`),
        onError: (error) => toast.error(getErrorMessage(error)),
      },
    );

  const confirmPending = () => {
    if (!pending) return;
    const { kind, employee } = pending;
    const done = {
      onSuccess: () => {
        setPending(null);
        toast.success(
          kind === 'delete'
            ? `${employee.fullName} was removed.`
            : `${employee.fullName} is deactivated and can't sign in.`,
        );
      },
      onError: (error: unknown) => toast.error(getErrorMessage(error)),
    };
    if (kind === 'delete') remove.mutate(employee.id, done);
    else setStatus.mutate({ id: employee.id, isActive: false }, done);
  };

  const columns: Column<Employee>[] = [
    {
      key: 'name',
      header: 'Employee',
      cell: (e) => (
        // Table cells grow to their content, so phones cap the width for truncate to work
        <div className="max-w-[calc(100vw-12rem)] min-w-0 sm:max-w-none">
          <p className="truncate font-medium text-ink">
            {e.fullName}
            {isSelf(e) && <span className="ml-1.5 text-xs font-normal text-muted">(you)</span>}
          </p>
          <p className="truncate text-[13px] text-muted">{e.email}</p>
          <p className="mt-1 sm:hidden">
            <Badge tone={e.isActive ? 'success' : 'neutral'} dot>
              {e.isActive ? 'Active' : 'Inactive'}
            </Badge>
          </p>
        </div>
      ),
    },
    {
      key: 'code',
      header: 'Code',
      className: 'hidden sm:table-cell',
      cell: (e) => (
        <span className="font-mono text-[13px] whitespace-nowrap text-ink">{e.employeeCode}</span>
      ),
    },
    {
      key: 'job',
      header: 'Department',
      className: 'hidden md:table-cell',
      cell: (e) => (
        <div className="min-w-0">
          <p className="truncate text-ink">{e.department}</p>
          <p className="truncate text-[13px] text-muted">{e.position}</p>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      className: 'hidden lg:table-cell',
      cell: (e) =>
        e.role ? (
          <Badge tone={e.role === 'HR_ADMIN' ? 'info' : 'neutral'}>{ROLE_LABELS[e.role]}</Badge>
        ) : (
          <span className="text-muted">No login</span>
        ),
    },
    {
      key: 'status',
      header: 'Status',
      className: 'hidden sm:table-cell',
      cell: (e) => (
        <Badge tone={e.isActive ? 'success' : 'neutral'} dot>
          {e.isActive ? 'Active' : 'Inactive'}
        </Badge>
      ),
    },
    {
      key: 'login',
      header: 'Last sign-in',
      className: 'hidden xl:table-cell',
      cell: (e) => (
        <span className="text-[13px] whitespace-nowrap text-muted">
          {e.lastLoginAt ? formatJakartaDateTime(e.lastLoginAt) : 'Never'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      cell: (e) => {
        const self = isSelf(e);
        const busy = setStatus.isPending && setStatus.variables?.id === e.id;
        return (
          // Below lg the actions stack so the row fits without sideways scrolling
          <div className="flex flex-col items-end gap-0.5 lg:flex-row lg:justify-end lg:gap-1">
            <Link
              to={`/hr/employees/${e.id}/edit`}
              className={cx(linkButton, 'text-ink-2 hover:bg-paper-2 hover:text-ink')}
              aria-label={`Edit ${e.fullName}`}
            >
              Edit
            </Link>
            {e.isActive ? (
              <Button
                size="sm"
                variant="ghost"
                disabled={self}
                title={self ? "You can't deactivate your own account." : undefined}
                aria-label={`Deactivate ${e.fullName}`}
                onClick={() => setPending({ kind: 'deactivate', employee: e })}
              >
                Deactivate
              </Button>
            ) : (
              <Button
                size="sm"
                variant="ghost"
                loading={busy}
                aria-label={`Activate ${e.fullName}`}
                onClick={() => activate(e)}
              >
                Activate
              </Button>
            )}
            <Button
              size="sm"
              variant="danger-ghost"
              disabled={self}
              title={self ? "You can't delete your own account." : undefined}
              aria-label={`Delete ${e.fullName}`}
              onClick={() => setPending({ kind: 'delete', employee: e })}
            >
              Delete
            </Button>
          </div>
        );
      },
    },
  ];

  const pendingBusy = pending?.kind === 'delete' ? remove.isPending : setStatus.isPending;

  return (
    <>
      <PageHeader
        title="Employees"
        description={
          employees.data
            ? `${employees.data.meta.totalItems} ${employees.data.meta.totalItems === 1 ? 'employee' : 'employees'}${filtered ? ' match these filters' : ''}`
            : 'Employee master data and sign-in access.'
        }
        actions={
          <Link
            to="/hr/employees/new"
            className={cx(
              linkButton,
              'h-10 bg-accent px-4 text-sm text-accent-ink hover:bg-accent-hover',
            )}
          >
            Add employee
          </Link>
        }
      />

      <Card>
        <div className="grid gap-3 border-b border-rule px-4 py-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)] sm:px-5">
          <Input
            label="Search"
            type="search"
            placeholder="Name, email or code"
            leading={<SearchIcon />}
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
          />
          <Select
            label="Department"
            placeholder="All departments"
            value={department}
            onChange={(event) => setFilter({ department: event.target.value })}
            options={(departments.data ?? []).map((d) => ({ value: d, label: d }))}
          />
          <Select
            label="Status"
            placeholder="Any status"
            value={status}
            onChange={(event) => setFilter({ status: event.target.value })}
            options={[
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' },
            ]}
          />
        </div>

        <DataTable
          caption="Employees"
          columns={columns}
          rows={employees.data?.items}
          getRowId={(e) => e.id}
          isLoading={employees.isPending}
          isFetching={employees.isFetching && !employees.isPending}
          error={employees.isError ? getErrorMessage(employees.error) : null}
          onRetry={() => void employees.refetch()}
          empty={
            filtered ? (
              <EmptyState
                title="No employees match"
                description="Try another name or clear the filters."
                action={
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setSearchInput('');
                      setFilter({ search: '', department: '', status: '' });
                    }}
                  >
                    Clear filters
                  </Button>
                }
              />
            ) : (
              <EmptyState
                title="No employees yet"
                description="Add the first employee to get started."
              />
            )
          }
          pagination={
            employees.data && {
              meta: employees.data.meta,
              onPageChange: (next) => setFilter({}, next),
            }
          }
        />
      </Card>

      <Modal
        open={Boolean(pending)}
        onClose={() => setPending(null)}
        dismissible={!pendingBusy}
        size="sm"
        title={
          pending?.kind === 'delete'
            ? `Delete ${pending.employee.fullName}?`
            : `Deactivate ${pending?.employee.fullName}?`
        }
        description={
          pending?.kind === 'delete'
            ? 'They lose access and leave the employee list. Their attendance history stays for reporting, and their email stays reserved.'
            : "They won't be able to sign in until you activate them again. Their records stay as they are."
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => setPending(null)} disabled={pendingBusy}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={pendingBusy}
              loadingText={pending?.kind === 'delete' ? 'Deleting…' : 'Deactivating…'}
              onClick={confirmPending}
            >
              {pending?.kind === 'delete' ? 'Delete employee' : 'Deactivate'}
            </Button>
          </>
        }
      />
    </>
  );
}
