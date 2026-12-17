import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "https://expensesplitter-npkq.onrender.com",
  withCredentials: true,
});

// automatically attach the JWT token to every request, if we have one
api.interceptors.request.use((config) => {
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
