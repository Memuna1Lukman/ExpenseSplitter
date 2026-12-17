import api, { setCsrfToken } from "./api";

export const signup = async (username, email, password) => {
  const response = await api.post("/users/", { username, email, password });
  return response.data;
};

export const login = async (email, password) => {
  const response = await api.post("/auth/login", { username: email, password });
  setCsrfToken(response.data.csrf_token)
  return response.data;
};

export const getMe = async () => {
  const response = await api.get("/users/me");
  return response.data;
};

export const getCsrf = async () => {
  const response = await api.get('/auth/csrf')
  setCsrfToken(response.data.csrf_token)
  return response.data.csrf_token
}

export const logout = async () => {
  try {
    await api.post("/auth/logout");
  } catch (err) {
    console.warn("Logout error:", err);
  }
};

export const requestPasswordReset = async (email) => (await api.post('/auth/forgot-password', { email })).data
export const resetPassword = async (token, newPassword) => (await api.post('/auth/reset-password', { token, new_password: newPassword })).data
export const requestOtp = async (email) => (await api.post('/auth/send-otp', { email })).data
export const verifyOtp = async (email, otp) => (await api.post('/auth/verify-otp', { email, otp })).data
