import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api.ts';
import type { AttendanceRecord, Paginated, TodayAttendance } from '../../lib/types.ts';

export interface AttendanceListParams {
  from?: string;
  to?: string;
  page: number;
  limit: number;
}

export const attendanceKeys = {
  all: ['attendance'] as const,
  myToday: () => [...attendanceKeys.all, 'me', 'today'] as const,
  myList: (params: AttendanceListParams) => [...attendanceKeys.all, 'me', 'list', params] as const,
  photo: (url: string) => [...attendanceKeys.all, 'photo', url] as const,
};

/** Drops empty filters so the query string stays clean. */
function compact(params: AttendanceListParams): Record<string, string | number> {
  return Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== ''),
  );
}

export function useTodayAttendance() {
  return useQuery({
    queryKey: attendanceKeys.myToday(),
    queryFn: async () => (await api.get<TodayAttendance>('/attendance/me/today')).data,
    // A tab left open overnight should notice the new day when it regains focus.
    refetchOnWindowFocus: true,
  });
}

export function useMyAttendance(params: AttendanceListParams, enabled = true) {
  return useQuery({
    queryKey: attendanceKeys.myList(params),
    queryFn: async () =>
      (await api.get<Paginated<AttendanceRecord>>('/attendance/me', { params: compact(params) }))
        .data,
    enabled,
    placeholderData: keepPreviousData,
  });
}

export interface ClockInInput {
  photo: File;
  notes?: string;
  onProgress?: (percent: number) => void;
}

export function useClockIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ photo, notes, onProgress }: ClockInInput) => {
      const form = new FormData();
      form.append('photo', photo);
      if (notes?.trim()) form.append('notes', notes.trim());
      const { data } = await api.post<AttendanceRecord>('/attendance', form, {
        onUploadProgress: (event) => {
          if (event.total) onProgress?.(Math.round((event.loaded / event.total) * 100));
        },
      });
      return data;
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: attendanceKeys.all }),
  });
}

/**
 * Photos are private, so a plain <img src> can't load them: fetch the bytes
 * with the bearer token and cache the Blob. Photos never change once stored.
 */
export function usePhotoBlob(photoUrl: string | undefined) {
  return useQuery({
    queryKey: attendanceKeys.photo(photoUrl ?? ''),
    queryFn: async ({ signal }) =>
      (await api.get<Blob>(photoUrl!.replace(/^\/api/, ''), { responseType: 'blob', signal })).data,
    enabled: Boolean(photoUrl),
    staleTime: Infinity,
    gcTime: 10 * 60_000,
  });
}

export interface AllAttendanceParams extends AttendanceListParams {
  employeeId?: string;
}

/** HR view: every employee's clock-ins, each with an `employee` summary. */
export function useAllAttendance(params: AllAttendanceParams, enabled = true) {
  return useQuery({
    queryKey: [...attendanceKeys.all, 'all', params] as const,
    queryFn: async () =>
      (await api.get<Paginated<AttendanceRecord>>('/attendance', { params: compact(params) })).data,
    enabled,
    placeholderData: keepPreviousData,
  });
}
