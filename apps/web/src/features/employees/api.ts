import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api.ts';
import type { Employee, Paginated, Role } from '../../lib/types.ts';

export interface EmployeeListParams {
  page: number;
  limit: number;
  search?: string;
  department?: string;
  isActive?: 'true' | 'false';
}

export interface EmployeeInput {
  employeeCode?: string;
  fullName: string;
  email: string;
  phone: string | null;
  department: string;
  position: string;
  joinDate: string;
  role: Role;
  password?: string;
}

export const employeeKeys = {
  all: ['employees'] as const,
  list: (params: EmployeeListParams) => [...employeeKeys.all, 'list', params] as const,
  options: () => [...employeeKeys.all, 'options'] as const,
  departments: () => [...employeeKeys.all, 'departments'] as const,
  detail: (id: string) => [...employeeKeys.all, 'detail', id] as const,
};

function compact<T extends object>(params: T): Record<string, string | number> {
  return Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== ''),
  );
}

export function useEmployees(params: EmployeeListParams) {
  return useQuery({
    queryKey: employeeKeys.list(params),
    queryFn: async () =>
      (await api.get<Paginated<Employee>>('/employees', { params: compact(params) })).data,
    placeholderData: keepPreviousData,
  });
}

/**
 * Every employee for filter dropdowns, A–Z. The API caps a page at 100, which
 * covers this app's scale; a larger company would want a searchable picker.
 */
export function useEmployeeOptions() {
  return useQuery({
    queryKey: employeeKeys.options(),
    queryFn: async () => {
      const { data } = await api.get<Paginated<Employee>>('/employees', {
        params: { page: 1, limit: 100 },
      });
      return [...data.items].sort((a, b) => a.fullName.localeCompare(b.fullName));
    },
    staleTime: 5 * 60_000,
  });
}

export function useDepartments() {
  return useQuery({
    queryKey: employeeKeys.departments(),
    queryFn: async () => (await api.get<string[]>('/employees/departments')).data,
    staleTime: 5 * 60_000,
  });
}

export function useEmployee(id: string | undefined) {
  return useQuery({
    queryKey: employeeKeys.detail(id ?? ''),
    queryFn: async () => (await api.get<Employee>(`/employees/${id}`)).data,
    enabled: Boolean(id),
  });
}

/** Employee changes also rename people in attendance rows, so refresh both. */
function useInvalidateEmployees() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: employeeKeys.all }),
      queryClient.invalidateQueries({ queryKey: ['attendance'] }),
    ]);
}

export function useCreateEmployee() {
  const invalidate = useInvalidateEmployees();
  return useMutation({
    mutationFn: async (input: EmployeeInput) =>
      (await api.post<Employee>('/employees', input)).data,
    onSuccess: invalidate,
  });
}

export function useUpdateEmployee(id: string) {
  const invalidate = useInvalidateEmployees();
  return useMutation({
    mutationFn: async (changes: Partial<EmployeeInput>) =>
      (await api.patch<Employee>(`/employees/${id}`, changes)).data,
    onSuccess: invalidate,
  });
}

export function useSetEmployeeStatus() {
  const invalidate = useInvalidateEmployees();
  return useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) =>
      (await api.patch<Employee>(`/employees/${id}/status`, { isActive })).data,
    onSuccess: invalidate,
  });
}

export function useDeleteEmployee() {
  const invalidate = useInvalidateEmployees();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/employees/${id}`);
    },
    onSuccess: invalidate,
  });
}
