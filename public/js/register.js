'use strict';
const form=document.getElementById('regForm');
form.addEventListener('submit',async e=>{
  e.preventDefault();
  const button=form.querySelector('button');button.disabled=true;
  const value=id=>document.getElementById(id).value;
  try { await api('/users/register','POST',{firstname:value('FirstName'),lastname:value('LastName'),username:value('Username'),email:value('Email'),password:value('Password')});location.assign('/login');}
  catch(e){showMessage(document.getElementById('info'),e.message,true);button.disabled=false;}
});
