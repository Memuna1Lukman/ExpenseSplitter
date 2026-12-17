import axios from "axios";

const api = axios.create({
  // Production must provide VITE_API_BASE_URL explicitly. Local development keeps
  // a safe localhost default instead of silently calling an unrelated deployment.
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://localhost:8000",
  withCredentials: true,
});

export function getApiErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error?.response) return 'Could not reach the server. Check your connection and API URL.'
  const detail = error.response.data?.detail
  if (Array.isArray(detail)) {
    return detail.map((item) => {
      const location = item.loc?.filter((part) => part !== 'body') || []
      const field = location[location.length - 1]
      const label = field ? `${String(field).replaceAll('_', ' ')}: ` : ''
      return `${label}${item.msg || 'Invalid value'}`
    }).join(' ')
  }
  if (typeof detail === 'string') return detail
  return error.response.data?.message || fallback
}

let csrfToken = '';
export const setCsrfToken = (token) => { csrfToken = token || '' };

// automatically attach the JWT token to every request, if we have one
api.interceptors.request.use((config) => {
  if (csrfToken && ['post', 'put', 'patch', 'delete'].includes(config.method?.toLowerCase())) {
    config.headers['X-CSRF-Token'] = csrfToken
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) window.dispatchEvent(new Event('auth:expired'))
    return Promise.reject(error)
  },
)

export default api;
