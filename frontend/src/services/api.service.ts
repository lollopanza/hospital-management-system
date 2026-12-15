import axios, { AxiosInstance, AxiosError, InternalAxiosRequestConfig } from 'axios';

/**
 * API Service - Axios instance with interceptors
 * - Auto-injects JWT token from localStorage
 * - Handles 401 responses → logout redirect
 * - Logs requests and responses
 */

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:3000';

// Create axios instance
const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json'
  },
  withCredentials: true,
  timeout: 10000
});

/**
 * Request interceptor - inject JWT token
 */
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = localStorage.getItem('accessToken');

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    // Log request
    console.log(`[API Request] ${config.method?.toUpperCase()} ${config.url}`);

    return config;
  },
  (error: AxiosError) => {
    console.error('[API Request Error]', error);
    return Promise.reject(error);
  }
);

/**
 * Response interceptor - handle errors and logging
 */
apiClient.interceptors.response.use(
  (response) => {
    // Log successful response
    console.log(`[API Response] ${response.status} ${response.config.url}`);
    return response;
  },
  (error: AxiosError) => {
    if (error.response?.status === 401) {
      // Token expired or invalid - logout user
      console.warn('[API] Unauthorized (401) - logging out');
      localStorage.removeItem('accessToken');
      localStorage.removeItem('user');

      // Redirect to login page
      window.location.href = '/login';
    }

    // Log error response
    console.error(
      `[API Error] ${error.response?.status} ${error.config?.url}`,
      error.response?.data
    );

    return Promise.reject(error);
  }
);

export default apiClient;
