import { createApi } from '@reduxjs/toolkit/query/react';
import axiosInstance, { AUTH_CONTEXT_USER } from '../../../SERVICES/axiosInstance';

const axiosBaseQuery = () => async (arg) => {
  const { url, method = 'GET', body, params } = typeof arg === 'string' ? { url: arg } : (arg || {});
  try {
    const result = await axiosInstance({
      url,
      method,
      data: body,
      params,
      authContext: AUTH_CONTEXT_USER,
    });
    return { data: result.data };
  } catch (axiosError) {
    return {
      error: {
        status: axiosError.response?.status,
        data: axiosError.response?.data || axiosError.message,
      },
    };
  }
};

export const notificationsApi = createApi({
  reducerPath: 'notificationsApi',
  baseQuery: axiosBaseQuery(),
  tagTypes: ['NotificationCount', 'Notifications'],
  endpoints: (builder) => ({
    getUnreadNotificationCount: builder.query({
      query: () => '/notifications/unread-count',
      transformResponse: (response) => {
        if (!response?.success) throw new Error(response?.message || 'Failed to load count');
        return Number(response.data?.count) || 0;
      },
      providesTags: ['NotificationCount']
    }),
    getNotifications: builder.query({
      query: ({ page = 1, limit = 20 } = {}) => ({
        url: '/notifications',
        params: { page, limit }
      }),
      transformResponse: (response) => {
        if (!response?.success) throw new Error(response?.message || 'Failed to load notifications');
        return response.data;
      },
      providesTags: ['Notifications']
    }),
    markNotificationRead: builder.mutation({
      query: (id) => ({
        url: `/notifications/${id}/read`,
        method: 'PATCH'
      }),
      invalidatesTags: ['NotificationCount', 'Notifications']
    }),
    markAllNotificationsRead: builder.mutation({
      query: () => ({
        url: '/notifications/read-all',
        method: 'PATCH'
      }),
      invalidatesTags: ['NotificationCount', 'Notifications']
    })
  })
});

export const {
  useGetUnreadNotificationCountQuery,
  useLazyGetNotificationsQuery,
  useMarkNotificationReadMutation,
  useMarkAllNotificationsReadMutation
} = notificationsApi;
