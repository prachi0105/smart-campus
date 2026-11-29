import api from './api';

export const placementService = {
  async list(params = {}) {
    const res = await api.get('/placements', { params });
    return res.data;
  },

  async getEligible() {
    const res = await api.get('/placements/eligible');
    return res.data;
  },

  async getMyApplications() {
    const res = await api.get('/placements/my-applications');
    return res.data;
  },

  async getAnalytics() {
    const res = await api.get('/placements/analytics');
    return res.data;
  },

  async create(payload) {
    const res = await api.post('/placements', payload);
    return res.data;
  },

  async update(id, payload) {
    const res = await api.put(`/placements/${id}`, payload);
    return res.data;
  },

  async updateStatus(id, payload) {
    const res = await api.patch(`/placements/${id}/status`, payload);
    return res.data;
  },

  async apply(id, payload = {}) {
    const res = await api.post(`/placements/${id}/apply`, payload);
    return res.data;
  },

  async uploadDocument(appId, file, docName = 'Document') {
    const formData = new FormData();
    formData.append('document', file);
    formData.append('docName', docName);
    const res = await api.post(`/placements/applications/${appId}/documents`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },

  async getTracking(id) {
    const res = await api.get(`/placements/${id}/registration-stats`);
    return res.data;
  },

  async verifyApplication(appId, payload) {
    const res = await api.patch(`/placements/applications/${appId}/verify`, payload);
    return res.data;
  },

  async remindPending(id) {
    const res = await api.post(`/placements/${id}/remind-pending`);
    return res.data;
  },

  getExportUrl(id) {
    return `/api/placements/${id}/export`;
  },
};

export default placementService;
