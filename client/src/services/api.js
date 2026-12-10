import axios from 'axios';

const API_BASE_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

export function getGoogleAuthUrl(redirectPath = '/dashboard') {
  const params = new URLSearchParams({
    redirect: redirectPath,
    origin: window.location.origin,
  });
  return `${API_BASE_URL}/auth/google?${params.toString()}`;
}

export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (error?.response?.data?.message) {
    const details = error.response.data.details;
    if (Array.isArray(details) && details.length > 0) {
      return `${error.response.data.message}: ${details.map((d) => d.message).join(', ')}`;
    }
    return error.response.data.message;
  }
  if (error?.message) return error.message;
  return fallback;
}
