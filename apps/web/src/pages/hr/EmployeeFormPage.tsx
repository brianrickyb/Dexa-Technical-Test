import { zodResolver } from '@hookform/resolvers/zod';
import { useId, useState, type ReactNode } from 'react';
import { useForm, type FieldErrors } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router';
import { PageHeader } from '../../components/layout/PageHeader.tsx';
import {
  AlertIcon,
  Badge,
  Button,
  Card,
  ErrorState,
  Input,
  LoadingState,
  Select,
  useToast,
} from '../../components/ui/index.ts';
import { useAuth } from '../../features/auth/auth-context.ts';
import {
  useCreateEmployee,
  useDepartments,
  useEmployee,
  useUpdateEmployee,
  type EmployeeInput,
} from '../../features/employees/api.ts';
import {
  conflictField,
  createEmployeeSchema,
  emptyEmployeeForm,
  updateEmployeeSchema,
  type EmployeeFormValues,
} from '../../features/employees/employee-schema.ts';
import { getErrorMessage, getErrorStatus } from '../../lib/api.ts';
import { formatJakartaDateTime, toJakartaIsoDate } from '../../lib/time.ts';
import type { Employee } from '../../lib/types.ts';

const backLink =
  'inline-flex h-10 items-center rounded-md px-4 text-sm font-medium text-ink-2 hover:bg-paper-2 hover:text-ink active:bg-paper-3';

/** /hr/employees/new and /hr/employees/:id/edit */
export function EmployeeFormPage() {
  const { id } = useParams();
  const employee = useEmployee(id);

  if (!id) {
    return (
      <>
        <PageHeader
          title="Add employee"
          description="Creates the employee record and their sign-in."
        />
        <EmployeeForm />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title={employee.data ? `Edit ${employee.data.fullName}` : 'Edit employee'}
        description={employee.data && <EmployeeMeta employee={employee.data} />}
      />
      {employee.isPending ? (
        <Card>
          <LoadingState label="Loading employee…" />
        </Card>
      ) : employee.isError ? (
        <Card>
          <ErrorState
            title={
              getErrorStatus(employee.error) === 404
                ? 'Employee not found'
                : "Couldn't load this employee"
            }
            message={
              getErrorStatus(employee.error) === 404
                ? 'They may have been deleted. Go back to the list to find someone else.'
                : getErrorMessage(employee.error)
            }
            onRetry={
              getErrorStatus(employee.error) === 404 ? undefined : () => void employee.refetch()
            }
          />
        </Card>
      ) : (
        // Remount when the record changes so the form starts from fresh values.
        <EmployeeForm key={employee.data.updatedAt} employee={employee.data} />
      )}
    </>
  );
}

function EmployeeMeta({ employee }: { employee: Employee }) {
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span className="font-mono text-[13px] text-ink">{employee.employeeCode}</span>
      <Badge tone={employee.isActive ? 'success' : 'neutral'} dot>
        {employee.isActive ? 'Active' : 'Inactive'}
      </Badge>
      <span>
        Last sign-in: {employee.lastLoginAt ? formatJakartaDateTime(employee.lastLoginAt) : 'never'}
      </span>
    </span>
  );
}

function toFormValues(employee: Employee): EmployeeFormValues {
  return {
    employeeCode: employee.employeeCode,
    fullName: employee.fullName,
    email: employee.email,
    phone: employee.phone ?? '',
    department: employee.department,
    position: employee.position,
    joinDate: employee.joinDate,
    role: employee.role ?? 'EMPLOYEE',
    password: '',
  };
}

const EDITABLE_FIELDS = [
  'fullName',
  'email',
  'phone',
  'department',
  'position',
  'joinDate',
  'role',
  'password',
] as const;

function EmployeeForm({ employee }: { employee?: Employee }) {
  const isEdit = Boolean(employee);
  const { session } = useAuth();
  const isSelf = employee?.id === session?.user.employeeId;
  const navigate = useNavigate();
  const toast = useToast();
  const departments = useDepartments();
  const departmentListId = useId();
  const create = useCreateEmployee();
  const update = useUpdateEmployee(employee?.id ?? '');
  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, dirtyFields, isDirty },
  } = useForm<EmployeeFormValues>({
    resolver: zodResolver(isEdit ? updateEmployeeSchema : createEmployeeSchema),
    defaultValues: employee ? toFormValues(employee) : emptyEmployeeForm,
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const input: EmployeeInput = {
      fullName: values.fullName.trim(),
      email: values.email.trim().toLowerCase(),
      phone: values.phone.trim() || null,
      department: values.department.trim(),
      position: values.position.trim(),
      joinDate: values.joinDate,
      role: values.role,
    };
    try {
      if (employee) {
        // Send only what changed: a PATCH with untouched fields would still
        // re-sync the login account and could trip the "own role" rule.
        const changes: Partial<EmployeeInput> = {};
        for (const field of EDITABLE_FIELDS) {
          if (!dirtyFields[field]) continue;
          if (field === 'password') {
            if (values.password) changes.password = values.password;
          } else {
            Object.assign(changes, { [field]: input[field] });
          }
        }
        if (Object.keys(changes).length === 0) {
          navigate('/hr/employees');
          return;
        }
        const saved = await update.mutateAsync(changes);
        toast.success(`Saved changes to ${saved.fullName}.`);
      } else {
        const saved = await create.mutateAsync({
          ...input,
          employeeCode: values.employeeCode.trim().toUpperCase() || undefined,
          password: values.password,
        });
        toast.success(`Added ${saved.fullName} as ${saved.employeeCode}.`);
      }
      navigate('/hr/employees');
    } catch (error) {
      const message = getErrorMessage(error);
      const field = getErrorStatus(error) === 409 ? conflictField(message) : null;
      if (field) setError(field, { message }, { shouldFocus: true });
      else setFormError(message);
    }
  });

  const busy = isSubmitting;

  return (
    <Card className="max-w-3xl">
      <form onSubmit={onSubmit} noValidate>
        <FormSection title="Person">
          <Input
            label="Full name"
            required
            autoComplete="off"
            error={errors.fullName?.message}
            {...register('fullName')}
            containerClassName="sm:col-span-2"
          />
          <Input
            label="Work email"
            type="email"
            required
            autoComplete="off"
            hint={
              isEdit ? 'Changing it also changes their sign-in email.' : 'They sign in with this.'
            }
            error={errors.email?.message}
            {...register('email')}
          />
          <Input
            label="Phone"
            type="tel"
            autoComplete="off"
            placeholder="+62 812 3456 7890"
            hint="Optional"
            error={errors.phone?.message}
            {...register('phone')}
          />
        </FormSection>

        <FormSection title="Job">
          {isEdit ? (
            <Input
              label="Employee code"
              readOnly
              hint="Codes don't change."
              {...register('employeeCode')}
            />
          ) : (
            <Input
              label="Employee code"
              placeholder="EMP-0007"
              hint="Leave blank to generate the next one."
              error={errors.employeeCode?.message}
              className="uppercase placeholder:normal-case"
              {...register('employeeCode')}
            />
          )}
          <Input
            label="Join date"
            type="date"
            required
            max={toJakartaIsoDate()}
            error={errors.joinDate?.message}
            {...register('joinDate')}
          />
          <Input
            label="Department"
            required
            list={departmentListId}
            hint="Pick an existing one or type a new one."
            error={errors.department?.message}
            {...register('department')}
          />
          <datalist id={departmentListId}>
            {departments.data?.map((d) => (
              <option key={d} value={d} />
            ))}
          </datalist>
          <Input
            label="Position"
            required
            error={errors.position?.message}
            {...register('position')}
          />
        </FormSection>

        <FormSection title="Sign-in">
          {isSelf ? (
            // Not registered: the role keeps its loaded value and is never sent.
            <Input
              label="Role"
              readOnly
              value={employee?.role === 'HR_ADMIN' ? 'HR admin' : 'Employee'}
              hint="You can't change your own role."
            />
          ) : (
            <Select
              label="Role"
              hint="HR admins manage employees and see all attendance."
              options={[
                { value: 'EMPLOYEE', label: 'Employee' },
                { value: 'HR_ADMIN', label: 'HR admin' },
              ]}
              {...register('role')}
            />
          )}
          <Input
            label={isEdit ? 'New password' : 'Password'}
            type={showPassword ? 'text' : 'password'}
            required={!isEdit}
            autoComplete="new-password"
            hint={
              isEdit
                ? 'Leave blank to keep the current password.'
                : '8–72 characters, at least one letter and one number.'
            }
            error={errors.password?.message}
            trailing={
              <button
                type="button"
                onClick={() => setShowPassword((shown) => !shown)}
                aria-pressed={showPassword}
                className="h-8 rounded-sm px-2 text-xs font-medium text-muted hover:bg-paper-2 hover:text-ink"
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            }
            {...register('password')}
          />
        </FormSection>

        <div className="flex flex-col-reverse gap-3 border-t border-rule bg-paper px-5 py-4 sm:flex-row sm:items-center sm:justify-end">
          {formError && (
            <p role="alert" className="flex items-start gap-2 text-sm text-danger sm:mr-auto">
              <AlertIcon className="mt-0.5 shrink-0" />
              {formError}
            </p>
          )}
          <FirstErrorHint errors={errors} />
          <Link to="/hr/employees" className={backLink}>
            Cancel
          </Link>
          <Button type="submit" loading={busy} loadingText="Saving…" disabled={isEdit && !isDirty}>
            {isEdit ? 'Save changes' : 'Add employee'}
          </Button>
        </div>
      </form>
    </Card>
  );
}

function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="border-b border-rule px-5 py-5 last-of-type:border-b-0">
      <legend className="sr-only">{title}</legend>
      <h2 aria-hidden="true" className="mb-4 text-base font-semibold">
        {title}
      </h2>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

/** Screen-reader summary after a failed submit, since errors can be off-screen. */
function FirstErrorHint({ errors }: { errors: FieldErrors<EmployeeFormValues> }) {
  const count = Object.keys(errors).length;
  if (count === 0) return null;
  return (
    <p role="alert" className="sr-only">
      {count === 1 ? 'One field needs attention.' : `${count} fields need attention.`}
    </p>
  );
}
