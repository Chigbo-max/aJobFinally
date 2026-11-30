import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import type { Dashboard } from '../../shared/types';
import { API_BASE_URL } from './apiConfig';

export const api = createApi({
  reducerPath: 'api',
  tagTypes: ['Dashboard'],
  baseQuery: fetchBaseQuery({
    baseUrl: API_BASE_URL,
    prepareHeaders: (headers) => {
      const token = sessionStorage.getItem('adminToken');
      if (token) headers.set('authorization', `Bearer ${token}`);
      return headers;
    },
  }),
  endpoints: (builder) => ({
    getDashboard: builder.query<Dashboard, void>({ query: () => '/dashboard', providesTags: ['Dashboard'] }),
  }),
});

export const { useGetDashboardQuery } = api;
