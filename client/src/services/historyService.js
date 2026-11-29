import api from './api';

export const historyService = {
  async getAll(params = {}) {
    const res = await api.get('/history', { params });
    return res.data;
  },
};

export default historyService;
