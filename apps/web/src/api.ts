import type { HomeFeed } from '@fridgedoor/shared';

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
};
