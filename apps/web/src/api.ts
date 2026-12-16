import type { FeeInfo, HomeFeed, Receipt } from '@fridgedoor/shared';

export interface DemoUser {
  id: string;
  name: string;
  roles: string[];
}

async function call<T>(path: string, userId?: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { ...(userId ? { 'X-Demo-User': userId } : {}), ...init.headers },
  });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return (res.status === 204 ? undefined : await res.json()) as T;
}

export const api = {
  demoUsers: () => call<DemoUser[]>('/api/demo/users'),
  home: (userId: string) => call<HomeFeed>('/api/home', userId),
  setDone: (userId: string, postId: string, done: boolean) =>
    call<void>(`/api/posts/${postId}/done`, userId, { method: done ? 'PUT' : 'DELETE' }),
  setSkipped: (userId: string, fee: FeeInfo, skipped: boolean) =>
    call<void>(`/api/fees/${fee.feeId}/students/${fee.studentId}/skip`, userId, { method: skipped ? 'PUT' : 'DELETE' }),
  pay: (userId: string, fee: FeeInfo, options: Record<string, string>) =>
    call<Receipt>(`/api/fees/${fee.feeId}/students/${fee.studentId}/pay`, userId, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ options }),
    }),
  markSeen: (userId: string, postIds: string[]) =>
    call<void>('/api/posts/seen', userId, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ postIds }),
    }),
};
