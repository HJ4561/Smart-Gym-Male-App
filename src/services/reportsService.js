// src/services/reportsService.js
import api from './api';

export const reportsService = {
  async templates() {
    const { data } = await api.get('/reports/templates/');
    return data;
  },

  async history(params = {}) {
    const { data } = await api.get('/reports/history/', { params });
    return data;
  },

  /** payload: { template_key, start: 'YYYY-MM-DD', end: 'YYYY-MM-DD' } */
  async generate(payload) {
    const { data } = await api.post('/reports/generate/', payload);
    return data;
  },

  /** Downloads the report's CSV and opens the share sheet (save to Files, email, Drive…). */
  async download(report) {
    const { downloadAndShare } = await import('../lib/files');
    await downloadAndShare(`/reports/history/${report.report_id}/download/`, `${report.name.replace(/[\/:*?"<>|]/g, '-')}.csv`, 'text/csv');
  },

  async deleteReport(reportId) {
    await api.delete(`/reports/history/${reportId}/delete/`);
  },
};
