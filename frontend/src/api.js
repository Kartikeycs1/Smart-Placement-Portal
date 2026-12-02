const API_URL = import.meta.env.VITE_API_URL;
export async function api(path, { method = 'GET', body, form } = {}) {
  const headers = {};
  const token = localStorage.getItem('token');
  if (token) headers.Authorization = 'Bearer ' + token;
  let payload;
  if (form) payload = form;
  else if (body) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  const res = await fetch('${API_URL}/api/${path}',{ method, headers, body: payload });
  if (res.status === 401 && token) { localStorage.removeItem('token'); localStorage.removeItem('user'); window.location.href = '/login'; }
  const isJson = (res.headers.get('content-type') || '').includes('json');
  const data = isJson ? await res.json() : await res.blob();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}
export const getUser = () => {
  try {
    const user = localStorage.getItem('user');

    if (!user || user === 'undefined') {
      return null;
    }

    return JSON.parse(user);
  } catch (error) {
    localStorage.removeItem('user');
    return null;
  }
};
