// The owner dashboard (GET /api/owner/dashboard/?side=all|male|female) and staff clock-in.
import api from './api';

export const ownerService = {
  dashboard: async (side = 'all') => (await api.get('/owner/dashboard/', { params: { side } })).data,
};

export const clockService = {
  status: async () => (await api.get('/staff/clock/')).data,
  clock: async (action, where = {}) => (await api.post('/staff/clock/', { action, ...where })).data,
  location: async () => (await api.get('/staff/clock/location/')).data,
  setLocation: async (body) => (await api.put('/staff/clock/location/', body)).data,
};
