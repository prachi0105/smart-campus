import api from './api';

export const displayScreenService = {
  async getAll(params = {}) {
    const res = await api.get('/display-screens', { params });
    return res.data;
  },

  async getById(id) {
    const res = await api.get(`/display-screens/${id}`);
    return res.data;
  },

  async create(payload) {
    const res = await api.post('/display-screens', payload);
    return res.data;
  },

  async update(id, payload) {
    const res = await api.put(`/display-screens/${id}`, payload);
    return res.data;
  },

  async updatePlaylist(id, playlist) {
    const res = await api.put(`/display-screens/${id}/playlist`, { playlist });
    return res.data;
  },

  async delete(id) {
    const res = await api.delete(`/display-screens/${id}`);
    return res.data;
  },
};

export default displayScreenService;
