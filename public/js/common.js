'use strict';
async function api(url, method = 'GET', body) {
  const options = { method, credentials:'same-origin', headers: { Accept:'application/json' } };
  if (method !== 'GET') { options.headers['Content-Type']='application/json'; options.body=JSON.stringify(body || {}); }
  const response = await fetch(url,options);
  let data;
  try { data=await response.json(); } catch { throw new Error('The service returned an unexpected response.'); }
  if (!response.ok) throw Object.assign(new Error(data.message||'Please try again.'),{status:response.status});
  return data;
}
function showMessage(element,message,error=false) { element.textContent=message; element.classList.toggle('error',error); }
