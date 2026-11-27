'use server';
import { cloudApi, CloudApiError } from '../dashboard/cloud-api';
import type { Period, Entry, Report } from './model';

type Result<T> = { ok: true; value: T } | { ok: false; message: string };
async function request<T>(path: string, data?: unknown): Promise<Result<T>> {
  try {
    const value = await cloudApi<T>(
      '/homeschool' + path,
      data === undefined ? {} : { method: 'POST', body: JSON.stringify(data) }
    );
    return { ok: true, value };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof CloudApiError
          ? error.message
          : 'Could not reach your family’s records. Please try again.',
    };
  }
}
export async function savePeriod(value: Period) {
  return request<Period>('/period', value);
}
export async function saveEntry(value: Entry) {
  return request<Entry>('/entry', value);
}
export async function removeEntry(value: Pick<Entry, 'id' | 'student_id' | 'revision'>) {
  return request<{ removed: boolean }>('/entry/delete', value);
}
export async function loadReport(child: string, from: string, to: string) {
  return request<Report>('/report?' + new URLSearchParams({ student_id: child, from, to }));
}
