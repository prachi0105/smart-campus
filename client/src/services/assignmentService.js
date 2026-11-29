import api from './api';

export const assignmentService = {
  async getAll(params = {}) {
    const res = await api.get('/assignments', { params });
    return res.data;
  },

  async getById(id) {
    const res = await api.get(`/assignments/${id}`);
    return res.data;
  },

  async create(payload) {
    const res = await api.post('/assignments', payload);
    return res.data;
  },

  async returnAsset(id, payload = {}) {
    const res = await api.post(`/assignments/${id}/return`, payload);
    return res.data;
  },

  async update(id, payload) {
    const res = await api.put(`/assignments/${id}`, payload);
    return res.data;
  },
};

export default assignmentService;
