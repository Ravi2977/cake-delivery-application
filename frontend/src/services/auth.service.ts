import { api } from "@/lib/api-client";
import type { Address, AuthResult, User, UserNotification } from "@/types";

/** Customer account. */
export const authService = {
  register: async (body: { name: string; email: string; phone?: string; password: string }) => (await api.post<AuthResult>("/auth/register", body, { anonymous: true })).data,

  login: async (body: { email: string; password: string }) => (await api.post<AuthResult>("/auth/login", body, { anonymous: true })).data,

  me: async () => (await api.get<User>("/auth/me")).data,

  updateProfile: async (body: { name?: string; phone?: string; addresses?: Address[]; currentPassword?: string; password?: string }) => (await api.put<User>("/auth/me", body)).data,

  getNotifications: async () => {
    const { data, meta } = await api.get<UserNotification[]>("/notifications");
    return { items: data, unread: Number(meta?.unread ?? 0) };
  },

  markNotificationsRead: async () => (await api.post<{ message: string }>("/notifications/read")).data,
};
