import api from "./api";

export const getExpenses = async (params = {}) => {
  const response = await api.get("/expenses/", { params });
  return response.data;
};

export const createExpense = async (expenseData) => {
  const response = await api.post("/expenses/", expenseData);
  return response.data;
};
export const updateExpense = async (id, payload) => (await api.patch(`/expenses/${id}`, payload)).data;
export const deleteExpense = async (id) => api.delete(`/expenses/${id}`);
export const uploadReceipt = async (id, file) => { const data = new FormData(); data.append('file', file); return (await api.post(`/expenses/${id}/receipt`, data)).data };

export const getGroups = async () => {
  const response = await api.get("/groups/");
  return response.data;
};

export const createGroup = async (groupData) => {
  const response = await api.post("/groups/", groupData);
  return response.data;
};
export const updateGroup = async (id, payload) => (await api.patch(`/groups/${id}`, payload)).data;
export const deleteGroup = async (id) => api.delete(`/groups/${id}`);
export const leaveGroup = async (id) => api.post(`/groups/${id}/leave`);

export const getGroupMembers = async (groupId) => {
  const response = await api.get(`/groups/${groupId}/members`);
  return response.data;
};

export const addGroupMember = async (groupId, userId) => {
  const response = await api.post(`/groups/${groupId}/members`, {
    group_id: groupId,
    user_id: userId,
  });
  return response.data;
};

export const createGroupInvite = async (groupId, email) => {
  const response = await api.post(`/groups/${groupId}/invites`, { email });
  return response.data;
};

export const acceptGroupInvite = async (token) => {
  const response = await api.post('/invites/accept', { token });
  return response.data;
};
export const getGroupInvites = async (groupId) => (await api.get(`/groups/${groupId}/invites`)).data;
export const getMyInvites = async () => (await api.get('/invites/mine')).data;
export const revokeInvite = async (groupId, inviteId) => api.delete(`/groups/${groupId}/invites/${inviteId}`);

export const getUsers = async () => {
  const response = await api.get("/users/");
  return response.data;
};

export const getBalances = async () => (await api.get('/groups/balances/all')).data;
export const recordManualSettlement = async (payload) => (await api.post('/payments/manual', {
  ...payload,
  idempotency_key: payload.idempotency_key || crypto.randomUUID(),
})).data;
export const getGroupBalances = async (groupId) => (await api.get(`/groups/${groupId}/balances`)).data;
export const getSettlements = async (params = {}) => (await api.get('/payments/', { params })).data;
export const cancelSettlement = async (id) => api.delete(`/payments/${id}`);
export const getFriends = async (status) => (await api.get('/friends/', { params: status ? { status_filter: status } : {} })).data;
export const requestFriend = async (email) => (await api.post('/friends/', { email })).data;
export const acceptFriend = async (id) => (await api.post(`/friends/${id}/accept`)).data;
export const declineFriend = async (id) => (await api.post(`/friends/${id}/decline`)).data;
export const removeFriend = async (id) => api.delete(`/friends/${id}`);
