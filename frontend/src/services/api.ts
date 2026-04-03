const API_BASE = '/api';

export const api = {
  get: async (path: string, params?: { page?: number; limit?: number; fields?: string }) => {
    const query = new URLSearchParams();
    if (params?.page) query.append('page', params.page.toString());
    if (params?.limit) query.append('limit', params.limit.toString());
    if (params?.fields) query.append('fields', params.fields);
    
    const queryString = query.toString();
    const url = `${API_BASE}/${path}${queryString ? `?${queryString}` : ''}`;
    
    const res = await fetch(url, { credentials: 'include' });
    if (!res.ok) throw new Error(`Failed to fetch ${path}`);
    return res.json();
  },
  post: async (path: string, data: any) => {
    const res = await fetch(`${API_BASE}/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      credentials: 'include',
    });
    const result = await res.json();
    if (!res.ok) {
      throw new Error(result.message || `Failed to post to ${path}`);
    }
    return result.data;
  },
  put: async (path: string, id: string, data: any) => {
    const res = await fetch(`${API_BASE}/${path}/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      credentials: 'include',
    });
    const result = await res.json();
    if (!res.ok) {
      throw new Error(result.message || `Failed to put to ${path}`);
    }
    return result.data;
  },
  delete: async (path: string, id: string) => {
    const res = await fetch(`${API_BASE}/${path}/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      credentials: 'include',
    });
    const result = await res.json();
    if (!res.ok) {
      throw new Error(result.message || `Failed to delete from ${path}`);
    }
    return result;
  },
  seed: async (seedData: any) => {
    const res = await fetch(`${API_BASE}/seed`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(seedData),
      credentials: 'include',
    });
    if (!res.ok) throw new Error('Failed to seed database');
    return res.json();
  },
  upload: async (file: File) => {
    const formData = new FormData();
    formData.append('image', file);
    const res = await fetch(`${API_BASE}/upload`, {
      method: 'POST',
      body: formData,
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ message: 'Failed to upload image' }));
      throw new Error(err.message || 'Failed to upload image');
    }
    return res.json();
  }
};
