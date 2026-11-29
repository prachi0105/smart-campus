import api from './api';

export const departmentService = {
  async getAll(params = {}) {
    const res = await api.get('/departments', { params });
    return res.data;
  },

  async getById(id) {
    const res = await api.get(`/departments/${id}`);
    return res.data;
  },

  async create(payload) {
    const res = await api.post('/departments', payload);
    return res.data;
  },

  async update(id, payload) {
    const res = await api.put(`/departments/${id}`, payload);
    return res.data;
  },

  async delete(id) {
    const res = await api.delete(`/departments/${id}`);
    return res.data;
  },
};

export default departmentService;
