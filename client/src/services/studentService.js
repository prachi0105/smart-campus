import api from './api';

export const studentService = {
  async getMe() {
    const res = await api.get('/students/me');
    return res.data;
  },

  async updateMe(payload) {
    const res = await api.put('/students/me', payload);
    return res.data;
  },

  async updatePreferences(payload) {
    const res = await api.patch('/students/me/preferences', payload);
    return res.data;
  },

  async uploadProfilePicture(file) {
    const formData = new FormData();
    formData.append('avatar', file);
    const res = await api.post('/students/me/profile-picture', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },

  async list(params = {}) {
    const res = await api.get('/students', { params });
    return res.data;
  },

  async getById(id) {
    const res = await api.get(`/students/${id}`);
    return res.data;
  },

  async updateAcademics(id, payload) {
    const res = await api.put(`/students/${id}/academics`, payload);
    return res.data;
  },

  async addSkill(payload) {
    const res = await api.post('/students/me/skills', payload);
    return res.data;
  },

  async removeSkill(skillId) {
    const res = await api.delete(`/students/me/skills/${skillId}`);
    return res.data;
  },

  async addProject(payload) {
    const res = await api.post('/students/me/projects', payload);
    return res.data;
  },

  async updateProject(projectId, payload) {
    const res = await api.put(`/students/me/projects/${projectId}`, payload);
    return res.data;
  },

  async deleteProject(projectId) {
    const res = await api.delete(`/students/me/projects/${projectId}`);
    return res.data;
  },

  async addExperience(payload) {
    const res = await api.post('/students/me/experiences', payload);
    return res.data;
  },

  async deleteExperience(expId) {
    const res = await api.delete(`/students/me/experiences/${expId}`);
    return res.data;
  },

  async addCertification(payload) {
    const res = await api.post('/students/me/certifications', payload);
    return res.data;
  },

  async deleteCertification(certId) {
    const res = await api.delete(`/students/me/certifications/${certId}`);
    return res.data;
  },

  async addAchievement(payload) {
    const res = await api.post('/students/me/achievements', payload);
    return res.data;
  },

  async deleteAchievement(achId) {
    const res = await api.delete(`/students/me/achievements/${achId}`);
    return res.data;
  },

  async uploadResume(file, resumeVersion = 'v1.0') {
    const formData = new FormData();
    formData.append('resume', file);
    formData.append('resumeVersion', resumeVersion);
    const res = await api.post('/students/me/resume', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },
};

export default studentService;
