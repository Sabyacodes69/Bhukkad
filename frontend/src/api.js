const API = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'
export async function api(path, options = {}) {
  const token = localStorage.getItem('cafe_pos_token')
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData
  const res = await fetch(`${API}${path}`, { ...options, headers: {
    ...(!isFormData ? {'Content-Type':'application/json'} : {}), ...(token ? {Authorization:`Bearer ${token}`} : {}), ...(options.headers||{})
  }})
  const data = await res.json().catch(()=>({}))
  if(!res.ok) throw new Error(data.detail || 'Request failed')
  return data
}
export {API}
