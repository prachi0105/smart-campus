import api from './api';

export const noticeService = {
  async getAll(params = {}) {
    const res = await api.get('/notices', { params });
    return res.data;
  },

  async getById(id) {
    const res = await api.get(`/notices/${id}`);
    return res.data;
  },

  async create(payload) {
    const res = await api.post('/notices', payload);
    return res.data;
  },

  async update(id, payload) {
    const res = await api.put(`/notices/${id}`, payload);
    return res.data;
  },

  async delete(id) {
    const res = await api.delete(`/notices/${id}`);
    return res.data;
  },
};

export default noticeService;
