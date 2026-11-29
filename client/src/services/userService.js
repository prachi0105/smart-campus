import api from './api';

export const userService = {
  async getAll(params = {}) {
    const res = await api.get('/users', { params });
    return res.data;
  },

  async getById(id) {
    const res = await api.get(`/users/${id}`);
    return res.data;
  },

  async create(payload) {
    const res = await api.post('/users', payload);
    return res.data;
  },

  async update(id, payload) {
    const res = await api.put(`/users/${id}`, payload);
    return res.data;
  },

  async delete(id) {
    const res = await api.delete(`/users/${id}`);
    return res.data;
  },
};

export default userService;
