import api from './api';

export const notificationService = {
  async getAll(params = {}) {
    const res = await api.get('/notifications/me', { params });
    return res.data;
  },

  async getUnreadCount() {
    const res = await api.get('/notifications/unread-count');
    return res.data;
  },

  async getRecipientStats(id) {
    const res = await api.get(`/notifications/${id}/recipients`);
    return res.data;
  },

  async uploadAttachment(file) {
    const formData = new FormData();
    formData.append('attachment', file);
    const res = await api.post('/notifications/attachment', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },

  async create(payload) {
    const res = await api.post('/notifications', payload);
    return res.data;
  },

  async markRead(id) {
    const res = await api.patch(`/notifications/${id}/read`);
    return res.data;
  },

  async markAllRead() {
    const res = await api.patch('/notifications/read-all');
    return res.data;
  },

  async delete(id) {
    const res = await api.delete(`/notifications/${id}`);
    return res.data;
  },

  async clearAll() {
    const res = await api.delete('/notifications/clear-all');
    return res.data;
  },
};

export default notificationService;
