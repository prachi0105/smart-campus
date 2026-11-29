import api from './api';

export const maintenanceService = {
  async getAll(params = {}) {
    const res = await api.get('/maintenance', { params });
    return res.data;
  },

  async getById(id) {
    const res = await api.get(`/maintenance/${id}`);
    return res.data;
  },

  async create(payload) {
    const res = await api.post('/maintenance', payload);
    return res.data;
  },

  async update(id, payload) {
    const res = await api.put(`/maintenance/${id}`, payload);
    return res.data;
  },

  async complete(id, payload = {}) {
    const res = await api.post(`/maintenance/${id}/complete`, payload);
    return res.data;
  },

  async getPreventiveSchedules() {
    const res = await api.get('/maintenance/preventive');
    return res.data;
  },

  async logPreventiveCheck(id, notes = '') {
    const res = await api.post(`/maintenance/preventive/${encodeURIComponent(id)}/log-check`, { notes });
    return res.data;
  },
};

export default maintenanceService;
