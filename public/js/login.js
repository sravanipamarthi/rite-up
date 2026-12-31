'use strict';
const form=document.getElementById('loginForm');
form.addEventListener('submit',async e=>{
  e.preventDefault();
  const button=form.querySelector('button');
  button.disabled=true;
  try { await api('/users/login','POST',{username:document.getElementById('Username').value,password:document.getElementById('Password').value}); location.assign('/feed'); }
  catch(e){showMessage(document.getElementById('info'),e.message,true);button.disabled=false;}
});
