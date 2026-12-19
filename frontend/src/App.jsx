import React,{useEffect,useState} from 'react'
import {Routes,Route,Navigate,Link,useNavigate,useParams} from 'react-router-dom'
import {api,API} from './api'

function Login(){
 const [id,setId]=useState(localStorage.getItem('cafe_pos_remember_id')||''),[pw,setPw]=useState(''),[showPw,setShowPw]=useState(false),[remember,setRemember]=useState(!!localStorage.getItem('cafe_pos_remember_id')),[err,setErr]=useState(''),[loginStatus,setLoginStatus]=useState('')
 const nav=useNavigate()
 async function submit(e){e.preventDefault();if(loginStatus)return;setErr('');setLoginStatus('checking');try{const t=await api('/api/v1/auth/login',{method:'POST',body:JSON.stringify({login_id:id,password:pw})});localStorage.setItem('cafe_pos_token',t.access_token);if(remember)localStorage.setItem('cafe_pos_remember_id',id);else localStorage.removeItem('cafe_pos_remember_id');setLoginStatus('welcome');window.setTimeout(()=>nav('/app'),1700)}catch(x){setLoginStatus('');setErr(x.message)}}
 return <div className="login-wrap"><div className={`login-art-stage${loginStatus?' login-'+loginStatus:''}`}><img className="login-art" src="/login-art.png" alt="Bhukkad POS login"/><svg className="plate-steam" viewBox="0 0 120 90" aria-hidden="true"><defs><linearGradient id="plateSteamFade" x1="0" y1="1" x2="0" y2="0"><stop offset="0%" stopColor="#fff7e6" stopOpacity=".12"/><stop offset="38%" stopColor="#fff7e6" stopOpacity=".9"/><stop offset="72%" stopColor="#fff7e6" stopOpacity=".55"/><stop offset="100%" stopColor="#fff7e6" stopOpacity="0"/></linearGradient></defs><path className="steam-wisp steam-wisp-one" d="M30 84 C18 75 41 68 30 59 C21 51 39 44 31 35 C25 27 35 19 30 9"/><path className="steam-wisp steam-wisp-two" d="M60 85 C49 77 70 69 59 60 C51 52 68 43 59 34 C53 26 64 17 61 7"/><path className="steam-wisp steam-wisp-three" d="M89 84 C78 76 99 67 88 58 C80 50 96 42 87 32 C82 24 93 17 90 9"/></svg><form className="panel login" onSubmit={submit} aria-busy={!!loginStatus}><label className="sr-only">Admin email or Restaurant ID</label><input className="login-id" required value={id} onChange={e=>setId(e.target.value)} placeholder="Email / Restaurant ID" aria-label="Admin email or Restaurant ID"/><label className="sr-only">Password</label><div className="password-field"><input required type={showPw?'text':'password'} value={pw} onChange={e=>setPw(e.target.value)} placeholder="Password" aria-label="Password"/><button type="button" className="password-toggle" aria-label={showPw?'Hide password':'Show password'} aria-pressed={showPw} onClick={()=>setShowPw(v=>!v)}>{showPw?'Hide':'Show'}</button></div><button type="button" className="remember-control" aria-label="Remember me" aria-pressed={remember} onClick={()=>setRemember(v=>!v)}></button><button type="button" className="forgot-control" aria-label="Forgot password" onClick={()=>nav('/login?reset=1')}></button>{err&&<div className="login-error">{err}</div>}<button type="submit" className="primary" aria-label="Sign in" disabled={!!loginStatus}>Sign in</button></form></div></div>
}
function Brand(){return <div className="brand"><img className="brand-logo" src="/logo.png" alt="Bhukkad POS logo"/></div>}
function Guard({children}){return localStorage.getItem('cafe_pos_token')?<>{children}</>:<Navigate to="/login"/>}
function PasswordModal({onClose}){
 const [currentPassword,setCurrentPassword]=useState(''),[newPassword,setNewPassword]=useState(''),[confirmPassword,setConfirmPassword]=useState('')
 const [showPasswords,setShowPasswords]=useState(false),[error,setError]=useState(''),[success,setSuccess]=useState('')
 async function submit(e){e.preventDefault();setError('');setSuccess('')
  if(newPassword!==confirmPassword){setError('New passwords do not match');return}
  if(newPassword===currentPassword){setError('New password must be different from the current password');return}
  try{await api('/api/v1/auth/password',{method:'PATCH',body:JSON.stringify({current_password:currentPassword,new_password:newPassword})});setSuccess('Password updated successfully');setCurrentPassword('');setNewPassword('');setConfirmPassword('')}catch(x){setError(x.message)}
 }
 return <div className="modal-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}><form className="panel password-modal" onSubmit={submit}><div className="row-between"><h2>Change password</h2><button type="button" className="modal-close" aria-label="Close" onClick={onClose}>×</button></div><label>Current password</label><div className="password-field"><input required type={showPasswords?'text':'password'} value={currentPassword} onChange={e=>setCurrentPassword(e.target.value)} autoComplete="current-password"/></div><label>New password</label><div className="password-field"><input required minLength={8} type={showPasswords?'text':'password'} value={newPassword} onChange={e=>setNewPassword(e.target.value)} autoComplete="new-password"/></div><label>Confirm new password</label><div className="password-field"><input required minLength={8} type={showPasswords?'text':'password'} value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} autoComplete="new-password"/><button type="button" className="password-toggle" aria-label={showPasswords?'Hide passwords':'Show passwords'} aria-pressed={showPasswords} onClick={()=>setShowPasswords(v=>!v)}>{showPasswords?'Hide':'Show'}</button></div>{error&&<div className="error">{error}</div>}<small className={success?'success-text':'muted'}>{success||'Use at least 8 characters.'}</small><button className="primary password-submit">Update password</button></form></div>
}
function Shell(){
 const [me,setMe]=useState(null),[err,setErr]=useState(''),[passwordModal,setPasswordModal]=useState(false)
 const nav=useNavigate()
 useEffect(()=>{api('/api/v1/auth/me').then(setMe).catch(e=>{setErr(e.message);localStorage.removeItem('cafe_pos_token')})},[])
 function logout(){localStorage.removeItem('cafe_pos_token');nav('/login')}
 if(err)return <div className="page"><div className="error">{err}</div></div>
 if(!me)return <div className="page">Loading workspace…</div>
 return <><div className="layout"><aside className="sidebar"><Brand/><nav><Link to="/app">Overview</Link>{me.role==='super_admin'?<Link to="/app">Restaurants</Link>:<><Link to="/app/menu">Menu</Link><Link to="/app/orders">Orders</Link><Link to="/app/qr">QR Code</Link><Link to="/app/reports">Reports</Link></>}</nav><div className="sidebar-actions"><button className="outline" onClick={()=>setPasswordModal(true)}>Reset password</button><button className="outline logout" onClick={logout}>Sign out</button></div></aside><main className="main"><header className="top"><div><span className="eyebrow">{me.role==='super_admin'?'PLATFORM ADMIN':'RESTAURANT WORKSPACE'}</span><h1>Hello, {me.name}</h1></div><div className="user-chip">{me.role==='super_admin'?'Super Admin':me.restaurant_id}</div></header>{me.role==='super_admin'?<Admin/>:<OwnerHome me={me}/>}</main></div>{passwordModal&&<PasswordModal onClose={()=>setPasswordModal(false)}/>}</>
}
function Admin(){
 const [rows,setRows]=useState([]),[form,setForm]=useState({name:'',owner_name:'',owner_email:'',phone:''}),[created,setCreated]=useState(null),[err,setErr]=useState('')
 async function load(){try{setRows(await api('/api/v1/admin/restaurants'))}catch(e){setErr(e.message)}}
 useEffect(()=>{load()},[])
 async function create(e){e.preventDefault();setErr('');setCreated(null);try{const r=await api('/api/v1/admin/restaurants',{method:'POST',body:JSON.stringify(form)});setCreated(r);setForm({name:'',owner_name:'',owner_email:'',phone:''});load()}catch(x){setErr(x.message)}}
 async function toggle(r){await api(`/api/v1/admin/restaurants/${r.restaurant_id}/status`,{method:'PATCH',body:JSON.stringify({is_active:!r.is_active})});load()}
 return <><div className="stats"><Stat label="Total restaurants" value={rows.length}/><Stat label="Active accounts" value={rows.filter(x=>x.is_active).length}/></div><section className="panel"><h2>Create restaurant</h2><p className="muted">Generate a separate owner account and QR ordering workspace.</p><form className="grid-form" onSubmit={create}>{[['name','Restaurant name'],['owner_name','Owner name'],['owner_email','Owner email'],['phone','Mobile number']].map(([k,l])=><div key={k}><label>{l}</label><input required type={k==='owner_email'?'email':'text'} value={form[k]} onChange={e=>setForm({...form,[k]:e.target.value})}/></div>)}<button className="primary span">Create restaurant</button></form>{err&&<div className="error">{err}</div>}{created&&<div className="success"><b>Restaurant created. Save these credentials now.</b><p>Restaurant ID: <strong>{created.restaurant_id}</strong></p><p>Owner email: {created.owner_email}</p><p>Temporary password: <strong>{created.temporary_password}</strong></p><p>QR ordering URL: <a href={created.public_order_url}>{created.public_order_url}</a></p><small>Password is displayed only once.</small></div>}</section><section className="panel"><h2>Restaurants</h2>{!rows.length?<p className="muted">No restaurants created yet.</p>:<div className="table-scroll"><table><thead><tr><th>Restaurant ID</th><th>Restaurant</th><th>Owner</th><th>Status</th><th>Action</th></tr></thead><tbody>{rows.map(r=><tr key={r.restaurant_id}><td>{r.restaurant_id}</td><td>{r.name}</td><td>{r.owner_name}<small>{r.owner_email}</small></td><td><span className={r.is_active?'pill':'pill off'}>{r.is_active?'Active':'Inactive'}</span></td><td><button className="small-btn" onClick={()=>toggle(r)}>{r.is_active?'Deactivate':'Activate'}</button></td></tr>)}</tbody></table></div>}</section></>
}
function Stat({label,value}){return <div className="panel stat"><small>{label}</small><strong>{value}</strong></div>}
function OwnerHome({me}){
 const [period,setPeriod]=useState('today'),[dash,setDash]=useState(null),[dashError,setDashError]=useState('')
 const periods=[['today','Today'],['weekly','Weekly'],['monthly','Monthly'],['six_months','Past 6 months'],['one_year','1 Year']]
 const periodLabel=periods.find(([value])=>value===period)?.[1]||'Today'
 useEffect(()=>{
  let active=true
  setDash(null);setDashError('')
  api(`/api/v1/owner/dashboard?period=${period}`).then(data=>{if(active)setDash(data)}).catch(e=>{if(active)setDashError(e.message)})
  return ()=>{active=false}
 },[period])
 return <>
  <section className="dashboard-summary-header">
   <div><h2>Performance summary</h2><p className="muted">Order and paid revenue totals for the selected period.</p></div>
   <div className="dashboard-filter"><label htmlFor="dashboard-period">Date range</label><select id="dashboard-period" value={period} onChange={e=>setPeriod(e.target.value)}>{periods.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></div>
  </section>
  {dashError&&<div className="error">{dashError}</div>}
  <div className="stats"><Stat label={`${periodLabel} orders`} value={dash?.orders_count??'—'}/><Stat label="Current pending orders" value={dash?.pending_orders??'—'}/><Stat label={`Paid revenue · ${periodLabel}`} value={dash?`₹${dash.revenue.toFixed(2)}`:'—'}/></div>
  <section className="panel"><h2>{dash?.restaurant_name||'Restaurant workspace'}</h2><p className="muted">Restaurant ID: {me.restaurant_id}. Manage your menu, customer orders and QR code.</p><div className="quick-links"><Link className="primary link-btn" to="/app/menu">Manage menu</Link><Link className="outline link-btn" to="/app/orders">View orders</Link><Link className="outline link-btn" to="/app/qr">Get QR code</Link></div></section>
  <OrderTypeSettings/>
 </>
}
function OrderTypeSettings(){
 const [settings,setSettings]=useState(null),[error,setError]=useState(''),[message,setMessage]=useState(''),[saving,setSaving]=useState(false)
 useEffect(()=>{api('/api/v1/owner/settings/order-types').then(setSettings).catch(e=>setError(e.message))},[])
 const enabledCount=settings?Object.values(settings).filter(Boolean).length:0
 function change(key,value){
  setSettings(current=>({...current,[key]:value}))
  setError('')
  setMessage('')
 }
 async function save(e){
  e.preventDefault();setError('');setMessage('');setSaving(true)
  try{setSettings(await api('/api/v1/owner/settings/order-types',{method:'PUT',body:JSON.stringify(settings)}));setMessage('Customer order options updated.')}
  catch(e){setError(e.message)}
  finally{setSaving(false)}
 }
 if(!settings)return <section className="panel"><h2>Customer order options</h2>{error?<div className="error">{error}</div>:<p className="muted">Loading order options…</p>}</section>
 const options=[
  ['takeaway_enabled','Takeaway','Customers can order for pickup.'],
  ['dine_in_enabled','Dine-In','Customers can place an order for dining in.'],
  ['delivery_enabled','Delivery','Customers can place an order for delivery.']
 ]
 return <section className="panel"><h2>Customer order options</h2><p className="muted">Choose which order types customers can select. Enabled options appear on your public ordering page.</p><form className="order-settings" onSubmit={save}>{options.map(([key,title,description])=><label className="order-setting" key={key}><input type="checkbox" checked={settings[key]} disabled={settings[key]&&enabledCount===1} onChange={e=>change(key,e.target.checked)}/><span><strong>{title}</strong><small>{description}</small></span></label>)}{error&&<div className="error">{error}</div>}{message&&<div className="success">{message}</div>}<button className="primary" disabled={saving}>{saving?'Saving…':'Save customer options'}</button></form></section>
}
function MenuPage(){
 const [items,setItems]=useState([]),[cats,setCats]=useState([]),[err,setErr]=useState('')
 const [cat,setCat]=useState(''),[form,setForm]=useState({name:'',description:'',price:'',category_id:'',image_url:''})
 const [editingId,setEditingId]=useState(null),[uploading,setUploading]=useState(false)
 async function load(){try{setItems(await api('/api/v1/owner/menu'));setCats(await api('/api/v1/owner/categories'))}catch(e){setErr(e.message)}}
 useEffect(()=>{load()},[])
 async function addCat(){if(!cat.trim())return;try{await api('/api/v1/owner/categories',{method:'POST',body:JSON.stringify({name:cat})});setCat('');load()}catch(e){setErr(e.message)}}
 async function saveItem(e){e.preventDefault();setErr('');const payload={...form,price:Number(form.price),category_id:form.category_id?Number(form.category_id):null};try{await api(editingId?`/api/v1/owner/menu/${editingId}`:'/api/v1/owner/menu',{method:editingId?'PATCH':'POST',body:JSON.stringify(payload)});setForm({name:'',description:'',price:'',category_id:'',image_url:''});setEditingId(null);await load()}catch(e){setErr(e.message)}}
 async function uploadImage(e){const file=e.target.files?.[0];e.target.value='';if(!file)return;setErr('');setUploading(true);const body=new FormData();body.append('file',file);try{const result=await api('/api/v1/owner/menu/images',{method:'POST',body});setForm(current=>({...current,image_url:result.image_url}))}catch(e){setErr(e.message)}finally{setUploading(false)}}
 function edit(m){setEditingId(m.id);setForm({name:m.name,description:m.description||'',price:String(m.price),category_id:m.category_id?String(m.category_id):'',image_url:m.image_url||''});window.scrollTo({top:0,behavior:'smooth'})}
 function cancelEdit(){setEditingId(null);setForm({name:'',description:'',price:'',category_id:'',image_url:''})}
 async function toggle(m){try{await api(`/api/v1/owner/menu/${m.id}`,{method:'PATCH',body:JSON.stringify({is_available:!m.is_available})});await load()}catch(e){setErr(e.message)}}
 async function remove(m){if(confirm(`Delete ${m.name}?`)){try{await api(`/api/v1/owner/menu/${m.id}`,{method:'DELETE'});await load()}catch(e){setErr(e.message)}}}
 return <><div className="page-heading"><div><h2>Menu management</h2><p className="muted">Upload images, set prices and control item availability.</p></div></div><section className="panel"><h3>Categories</h3><div className="inline-form"><input placeholder="New category name" value={cat} onChange={e=>setCat(e.target.value)}/><button className="primary" onClick={addCat}>Add category</button></div><div className="chips">{cats.map(c=><span className="chip" key={c.id}>{c.name}</span>)}</div></section><section className="panel"><h3>{editingId?'Edit menu item':'Add menu item'}</h3><form className="grid-form" onSubmit={saveItem}><div><label>Item name</label><input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></div><div><label>Price (₹)</label><input required type="number" min="0.01" step="0.01" value={form.price} onChange={e=>setForm({...form,price:e.target.value})}/></div><div><label>Category</label><select value={form.category_id} onChange={e=>setForm({...form,category_id:e.target.value})}><option value="">Uncategorized</option>{cats.map(c=><option value={c.id} key={c.id}>{c.name}</option>)}</select></div><div><label>Image URL (optional)</label><input value={form.image_url} onChange={e=>setForm({...form,image_url:e.target.value})}/></div><div className="span"><label htmlFor="menu-image-upload">Upload food image (JPEG, PNG, WebP; up to 8 MB)</label><input id="menu-image-upload" className="file-input" type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading} onChange={uploadImage}/>{uploading&&<small>Uploading image…</small>}{form.image_url&&<div className="image-preview"><img src={form.image_url} alt="Menu item preview"/><button type="button" className="small-btn" onClick={()=>setForm({...form,image_url:''})}>Remove image</button></div>}</div><div className="span"><label>Description</label><textarea value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></div><button className="primary span" disabled={uploading}>{editingId?'Save changes':'Save menu item'}</button>{editingId&&<button type="button" className="outline span" onClick={cancelEdit}>Cancel editing</button>}</form></section><section className="panel"><h3>Current menu ({items.length})</h3>{!items.length?<p className="muted">Your menu is empty. Add your first item above.</p>:<div className="table-scroll"><table><thead><tr><th>Item</th><th>Price</th><th>Availability</th><th>Actions</th></tr></thead><tbody>{items.map(m=><tr key={m.id}><td>{m.image_url&&<img className="menu-item-thumb" src={m.image_url} alt=""/>}<b>{m.name}</b><small>{m.description}</small></td><td>₹{m.price.toFixed(2)}</td><td>{m.is_available?'Available':'Unavailable'}</td><td><button className="small-btn" onClick={()=>edit(m)}>Edit</button> <button className="small-btn" onClick={()=>toggle(m)}>{m.is_available?'Disable':'Enable'}</button> <button className="small-btn danger" onClick={()=>remove(m)}>Delete</button></td></tr>)}</tbody></table></div>}</section>{err&&<div className="error">{err}</div>}</>
}
function QRPage(){
 const [data,setData]=useState(null),[err,setErr]=useState('')
 useEffect(()=>{api('/api/v1/owner/qr').then(setData).catch(e=>setErr(e.message))},[])
 return <section className="panel"><h2>Restaurant QR code</h2><p className="muted">Customers scan this QR code to open your menu. No customer login is required.</p>{err&&<div className="error">{err}</div>}{data&&<div className="qr-box"><img src={data.qr_data_url}/><b>{data.restaurant_id}</b><a href={data.qr_data_url} download={`${data.restaurant_id}-qr.png`} className="primary link-btn">Download QR PNG</a><a href={data.url}>{data.url}</a></div>}</section>
}
function OrdersPage(){
 const [orders,setOrders]=useState([]),[err,setErr]=useState(''),[statusFilter,setStatusFilter]=useState('')
 const statuses=[['new','New'],['accepted','Accepted'],['preparing','Preparing'],['ready','Ready for pickup'],['completed','Completed'],['cancelled','Cancelled']]
 const statusLabel=Object.fromEntries(statuses)
 async function load(){try{setOrders(await api(`/api/v1/owner/orders${statusFilter?`?status=${statusFilter}`:''}`));setErr('')}catch(e){setErr(e.message)}}
 useEffect(()=>{load();const t=setInterval(load,10000);return()=>clearInterval(t)},[statusFilter])
 async function update(o,status){try{await api(`/api/v1/owner/orders/${o.id}/status`,{method:'PATCH',body:JSON.stringify({status})});await load()}catch(e){setErr(e.message)}}
 async function paid(o){try{await api(`/api/v1/owner/orders/${o.id}/payment`,{method:'PATCH',body:JSON.stringify({payment_status:'paid'})});await load()}catch(e){setErr(e.message)}}
 return <section className="panel"><div className="row-between"><div><h2>Customer orders</h2><p className="muted">Refreshes automatically every 10 seconds.</p></div><button className="small-btn" onClick={load}>Refresh</button></div><div className="order-filter"><label htmlFor="order-status-filter">Filter orders</label><select id="order-status-filter" value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}><option value="">All statuses</option>{statuses.map(([value,label])=><option value={value} key={value}>{label}</option>)}</select></div>{err&&<div className="error">{err}</div>}{!orders.length?<p className="muted">{statusFilter?`No ${statusLabel[statusFilter]?.toLowerCase()} orders right now.`:'No orders yet. New customer orders will appear here.'}</p>:orders.map(o=><article className="order-card" key={o.id}><div className="row-between"><b>{o.order_code}</b><span className="pill">{statusLabel[o.status]||o.status}</span></div><p>{o.customer_name} · {o.customer_phone} · {(o.order_type||'takeaway').replace('_',' ').replace(/\b\w/g,x=>x.toUpperCase())}</p><ul>{o.items.map((i,n)=><li key={n}>{i.quantity} × {i.name} — ₹{i.line_total.toFixed(2)}</li>)}</ul><p><b>Total: ₹{o.total.toFixed(2)}</b> · {o.payment_method} · Payment: {o.payment_status}</p>{o.notes&&<p className="muted">Note: {o.notes}</p>}<div className="actions">{[['accepted','Accept'],['preparing','Preparing'],['ready','Ready for pickup'],['completed','Complete'],['cancelled','Cancel']].map(([s,l])=><button key={s} className="small-btn" onClick={()=>update(o,s)}>{l}</button>)}{o.payment_status!=='paid'&&<button className="small-btn pay" onClick={()=>paid(o)}>Mark paid</button>}</div></article>)}</section>
}
function ReportsPage(){
 const [data,setData]=useState(null)
 useEffect(()=>{api('/api/v1/owner/reports/summary').then(setData)},[])
 return <><h2>Sales reports</h2><div className="stats"><Stat label="All orders" value={data?.total_orders??'—'}/><Stat label="Total order value" value={data?`₹${data.total_sales.toFixed(2)}`:'—'}/><Stat label="Paid sales" value={data?`₹${data.paid_sales.toFixed(2)}`:'—'}/></div></>
}
function PublicOrder(){
 const {slug}=useParams(),[menu,setMenu]=useState(null),[cart,setCart]=useState({}),[name,setName]=useState(''),[phone,setPhone]=useState(''),[notes,setNotes]=useState(''),[payment,setPayment]=useState('cash'),[orderType,setOrderType]=useState('takeaway'),[search,setSearch]=useState(''),[result,setResult]=useState(null),[err,setErr]=useState('')
 useEffect(()=>{api(`/api/v1/public/restaurants/${slug}/menu`).then(setMenu).catch(e=>setErr(e.message))},[slug])
 useEffect(()=>{if(menu?.order_types?.length&&!menu.order_types.includes(orderType))setOrderType(menu.order_types[0])},[menu,orderType])
 const add=(id)=>setCart(c=>({...c,[id]:(c[id]||0)+1}))
 const change=(id,n)=>setCart(c=>{const x={...c};if(n<=0)delete x[id];else x[id]=n;return x})
 const lines=menu?.items.filter(i=>cart[i.id]).map(i=>({...i,qty:cart[i.id]}))||[]
 const query=search.trim().toLowerCase()
 const visibleItems=menu?.items.filter(i=>!query||`${i.name} ${i.description||''}`.toLowerCase().includes(query))||[]
 const total=lines.reduce((s,i)=>s+i.price*i.qty,0)
 async function place(e){e.preventDefault();setErr('');try{const r=await api(`/api/v1/public/restaurants/${slug}/orders`,{method:'POST',body:JSON.stringify({customer_name:name,customer_phone:phone,notes,order_type:orderType,payment_method:orderType==='takeaway'?payment:'cash',items:lines.map(i=>({menu_item_id:i.id,quantity:i.qty}))})});setResult(r);setCart({})}catch(x){setErr(x.message)}}
 const orderTypeLabels={takeaway:'Takeaway',dine_in:'Dine-In',delivery:'Delivery'}
 const enabledOrderTypes=menu?.order_types||['takeaway','dine_in','delivery']
 if(result)return <div className="public-wrap"><Brand/><section className="panel success-panel"><div className="success-icon">✓</div><h1>Order placed!</h1><p>Your order has been sent to {menu?.restaurant.name}.</p><h2>{result.order_code}</h2><div className="order-confirmation-details">
  <div><span>Order type</span><strong>{orderTypeLabels[result.order_type||orderType]}</strong></div>
  <div><span>Customer</span><strong>{result.customer_name}</strong></div>
  <div><span>Mobile number</span><strong>{result.customer_phone}</strong></div>
  {result.notes&&<div><span>Instructions</span><strong>{result.notes}</strong></div>}
  <div><span>Payment</span><strong>{result.order_type==='delivery'?'Cash on delivery':result.order_type==='dine_in'?'Cash at restaurant':result.payment_method==='cash'?'Cash at pickup':'UPI at pickup'}</strong></div>
 </div>
 <div className="order-confirmation-items"><h3>Order details</h3>{(result.items||lines).map((item,index)=><div className="order-confirmation-item" key={item.name||item.id||index}><div><b>{item.name}</b><small>{item.quantity||item.qty} × ₹{(item.unit_price??item.price).toFixed(2)}</small></div><strong>₹{(item.line_total??((item.unit_price??item.price)*(item.quantity||item.qty))).toFixed(2)}</strong></div>)}</div>
 <div className="order-confirmation-total"><b>Total</b><b>₹{result.total.toFixed(2)}</b></div>
 <Link className="primary link-btn" to={`/track/${result.order_code}?token=${encodeURIComponent(result.tracking_token)}`}>Track your order</Link><small className="muted">Keep this tracking link private.</small></section></div>
 const jumpTo=(id)=>document.getElementById(id)?.scrollIntoView({behavior:'smooth',block:'start'})
 const focusSearch=()=>{jumpTo('customer-menu');document.getElementById('customer-search')?.focus()}
 const features=[
  {title:'Browse Menu',description:'Explore food categories, prices and images.',action:()=>jumpTo('customer-menu')},
  {title:'Search Food',description:'Search dishes by name or description.',action:focusSearch},
  {title:'My Cart',description:`${lines.length} item${lines.length===1?'':'s'} · ₹${total.toFixed(2)}`,action:()=>jumpTo('customer-cart')},
  {title:'My Orders',description:'Customer accounts and saved order history are not configured yet.'},
  {title:'Track My Order',description:'Place an order, then use its private link for live status updates.',action:()=>jumpTo('customer-cart'),actionLabel:'After checkout'},
  {title:'Favourites',description:'Saving favourite dishes is not available yet.'},
  {title:'Offers & Coupons',description:'Promotional discounts are not configured yet.'},
  {title:'My Profile',description:'Guest checkout is available; customer profiles are not configured yet.'},
  {title:'Order History & Bills',description:'Saved history and downloadable invoices are not available yet.'}
 ]
 return <div className="public-wrap customer-wrap">
  <Brand/>
  {err&&<div className="error">{err}</div>}
  {menu&&<>
   <section className="customer-dashboard">
    <div className="customer-welcome">
     <span className="eyebrow">CUSTOMER EXPERIENCE</span>
     <h1>Welcome to Bhukkad!</h1>
     <p>Discover delicious food and order your favourites at {menu.restaurant.name}.</p>
    </div>
    <section className="order-type-panel">
     <h2>Choose your order type</h2>
     <div className="order-type-options">
      {['takeaway','dine_in','delivery'].filter(type=>enabledOrderTypes.includes(type)).map(type=><button type="button" key={type} className={`order-type-option${orderType===type?' selected':''}`} aria-pressed={orderType===type} onClick={()=>setOrderType(type)}>{orderTypeLabels[type]}<span>Available</span></button>)}
     </div>
    </section>
    <section className="customer-feature-section">
     <h2>Customer dashboard</h2>
     <div className="customer-feature-grid">
      {features.map(feature=><button type="button" key={feature.title} className={`customer-feature${feature.action?'':' unavailable'}`} disabled={!feature.action} onClick={feature.action}>
       <strong>{feature.title}</strong><span>{feature.description}</span><small>{feature.action?(feature.actionLabel||'Open'):'Unavailable'}</small>
      </button>)}
     </div>
    </section>
    <p className="customer-capabilities">This restaurant accepts {enabledOrderTypes.map(type=>orderTypeLabels[type]).join(', ')} orders. Guest checkout, item quantities and order tracking are supported. Add delivery address or table details in the instructions when needed. Cash/UPI at pickup is available for takeaway; other payment arrangements are confirmed with the restaurant.</p>
   </section>
   <header className="public-head"><span className="eyebrow">ORDER ONLINE · {orderTypeLabels[orderType].toUpperCase()}</span><h1>{menu.restaurant.name}</h1><p className="muted">Browse the menu and place your {orderTypeLabels[orderType].toLowerCase()} order.</p></header>
   <div className="menu-tools">
    <label htmlFor="customer-search">Search food</label>
    <input id="customer-search" type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search dishes by name or description"/>
   </div>
   <div className="public-grid">
    <section className="menu-list" id="customer-menu">
     {menu.categories.map(c=>{const categoryItems=visibleItems.filter(i=>i.category_id===c.id);return categoryItems.length?<div key={c.id}><h2>{c.name}</h2>{categoryItems.map(i=><MenuCard key={i.id} item={i} add={add}/>)}</div>:null})}
     {visibleItems.filter(i=>!i.category_id).length>0&&<div><h2>Other items</h2>{visibleItems.filter(i=>!i.category_id).map(i=><MenuCard key={i.id} item={i} add={add}/>)}</div>}
     {!visibleItems.length&&<p className="muted">{query?'No dishes match your search.':'No menu items are available yet.'}</p>}
    </section>
    <aside className="panel cart" id="customer-cart">
     <h2>My cart</h2>
     {!lines.length?<p className="muted">Your cart is empty.</p>:lines.map(i=><div className="cart-line" key={i.id}><div><b>{i.name}</b><small>₹{i.price.toFixed(2)} each</small></div><div className="qty"><button aria-label={`Remove one ${i.name}`} onClick={()=>change(i.id,i.qty-1)}>-</button>{i.qty}<button aria-label={`Add one ${i.name}`} onClick={()=>change(i.id,i.qty+1)}>+</button></div></div>)}
     <div className="total"><b>Total</b><b>₹{total.toFixed(2)}</b></div>
     {lines.length>0&&<form onSubmit={place}>
      <label>Your name</label><input required value={name} onChange={e=>setName(e.target.value)}/>
      <label>Mobile number with country code</label><input required value={phone} onChange={e=>setPhone(e.target.value)} placeholder="e.g. 919876543210"/>
      <label>{orderType==='delivery'?'Delivery address and instructions':orderType==='dine_in'?'Table number and instructions':'Special cooking instructions (optional)'}</label>
      <textarea required={orderType!=='takeaway'} value={notes} onChange={e=>setNotes(e.target.value)} placeholder={orderType==='delivery'?'Enter your full delivery address':orderType==='dine_in'?'Enter your table number':'Optional instructions for the kitchen'}/>
      {orderType==='takeaway'?<><label>Payment at pickup</label><select value={payment} onChange={e=>setPayment(e.target.value)}><option value="cash">Cash</option><option value="upi_at_pickup">UPI</option></select></>:<p className="muted">Payment details will be confirmed with the restaurant. Online payment is not available here.</p>}
      {err&&<div className="error">{err}</div>}
      <button className="primary">Place {orderTypeLabels[orderType].toLowerCase()} order</button>
     </form>}
    </aside>
   </div>
  </>}
 </div>
}
function MenuCard({item,add}){return <article className="menu-card">{item.image_url&&<img src={item.image_url} alt={item.name}/>}<div className="menu-info"><b>{item.name}</b><p className="muted">{item.description}</p><strong>₹{item.price.toFixed(2)}</strong></div><button className="small-btn add" onClick={()=>add(item.id)}>Add</button></article>}
function Track(){
 const {code}=useParams(),params=new URLSearchParams(location.search),token=params.get('token'),[data,setData]=useState(null),[err,setErr]=useState('')
 useEffect(()=>{api(`/api/v1/public/orders/${code}?token=${encodeURIComponent(token||'')}`).then(setData).catch(e=>setErr(e.message))},[code,token])
 return <div className="public-wrap"><Brand/><section className="panel">{err&&<div className="error">{err}</div>}{data&&<><span className="eyebrow">ORDER TRACKING</span><h1>{data.restaurant_name}</h1><h2>{data.order_code}</h2><div className="track-status">{data.status.toUpperCase()}</div><ul>{data.items.map((i,n)=><li key={n}>{i.quantity} × {i.name}</li>)}</ul><h3>Total ₹{data.total.toFixed(2)}</h3><p className="muted">Payment: {data.payment_method} · {data.payment_status}</p></>}</section></div>
}
export default function App(){return <Routes><Route path="/" element={<Navigate to="/login"/>}/><Route path="/login" element={<Login/>}/><Route path="/app" element={<Guard><Shell/></Guard>}/><Route path="/app/menu" element={<Guard><ShellPage page={<MenuPage/>}/></Guard>}/><Route path="/app/orders" element={<Guard><ShellPage page={<OrdersPage/>}/></Guard>}/><Route path="/app/qr" element={<Guard><ShellPage page={<QRPage/>}/></Guard>}/><Route path="/app/reports" element={<Guard><ShellPage page={<ReportsPage/>}/></Guard>}/><Route path="/order/:slug" element={<PublicOrder/>}/><Route path="/track/:code" element={<Track/>}/><Route path="*" element={<Navigate to="/login"/>}/></Routes>}
function ShellPage({page}){const [me,setMe]=useState(null),[passwordModal,setPasswordModal]=useState(false);const nav=useNavigate();useEffect(()=>{api('/api/v1/auth/me').then(setMe).catch(()=>{localStorage.removeItem('cafe_pos_token');nav('/login')})},[]);if(!me)return <div className="page">Loading…</div>;return <><div className="layout"><aside className="sidebar"><Brand/><nav><Link to="/app">Overview</Link><Link to="/app/menu">Menu</Link><Link to="/app/orders">Orders</Link><Link to="/app/qr">QR Code</Link><Link to="/app/reports">Reports</Link></nav><div className="sidebar-actions"><button className="outline" onClick={()=>setPasswordModal(true)}>Reset password</button><button className="outline logout" onClick={()=>{localStorage.removeItem('cafe_pos_token');nav('/login')}}>Sign out</button></div></aside><main className="main"><header className="top"><div><span className="eyebrow">RESTAURANT WORKSPACE</span><h1>{me.name}</h1></div><div className="user-chip">{me.restaurant_id}</div></header>{page}</main></div>{passwordModal&&<PasswordModal onClose={()=>setPasswordModal(false)}/>}</>}
