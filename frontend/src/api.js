export async function api(path, { method = 'GET', body, form } = {}) {
  const headers = {};
  const token = localStorage.getItem('token');
  if (token) headers.Authorization = 'Bearer ' + token;
  let payload;
  if (form) payload = form;
  else if (body) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  const res = await fetch((import.meta.env.VITE_API_URL || '').replace(/\/$/, '') + '/api' + path, { method, headers, body: payload });
  if (res.status === 401 && token) { localStorage.removeItem('token'); localStorage.removeItem('user'); window.location.href = '/login'; }
  const isJson = (res.headers.get('content-type') || '').includes('json');
  const data = isJson ? await res.json() : await res.blob();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

export const getUser = () => JSON.parse(localStorage.getItem('user') || 'null');
