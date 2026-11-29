import api from './api';

export const assetService = {
  async getAll(params = {}) {
    const res = await api.get('/assets', { params });
    return res.data;
  },

  async getById(id) {
    const res = await api.get(`/assets/${id}`);
    return res.data;
  },

  async create(payload) {
    const res = await api.post('/assets', payload);
    return res.data;
  },

  async update(id, payload) {
    const res = await api.put(`/assets/${id}`, payload);
    return res.data;
  },

  async delete(id) {
    const res = await api.delete(`/assets/${id}`);
    return res.data;
  },

  async lookupByCode(code) {
    const res = await api.get(`/assets/lookup/${encodeURIComponent(code)}`);
    return res.data;
  },

  async recordQrScan(id, source = 'Manual QR scan') {
    const res = await api.post(`/assets/${encodeURIComponent(id)}/qr-scan`, { source });
    return res.data;
  },

  async regenerateQr(id) {
    const res = await api.post(`/assets/${encodeURIComponent(id)}/qr-regenerate`);
    return res.data;
  },
};

export default assetService;
