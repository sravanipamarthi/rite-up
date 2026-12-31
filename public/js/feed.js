'use strict';
let me,page=1,search='',editId,loading=false;
const byId=id=>document.getElementById(id);
const list=byId('seePosts'),status=byId('feedStatus'),modal=byId('editModal');
function text(tag,value,cls){const node=document.createElement(tag);node.textContent=value;if(cls)node.className=cls;return node;}
function button(label,action){const b=text('button',label,'text-button');b.type='button';b.addEventListener('click',action);return b;}
function render(post){
  const article=document.createElement('article');article.className='story';
  const meta=document.createElement('div');meta.className='story-meta';
  meta.append(text('div',(post.Username||'?').slice(0,2).toUpperCase(),'avatar'));
  const author=document.createElement('div');author.append(text('strong',[post.FirstName,post.LastName].filter(Boolean).join(' ')||post.Username),text('span','@'+post.Username,'muted'));
  meta.append(author);
  const date=new Date(post.CreatedAt);if(!Number.isNaN(date.valueOf()))meta.append(text('time',date.toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}),'story-date'));
  article.append(meta,text('p',post.Content,'story-content'));
  if(post.UserId===me.UserId){
    const actions=document.createElement('div');actions.className='story-actions';
    actions.append(button('Edit',()=>{editId=post.PostId;byId('editedContent').value=post.Content;showMessage(byId('editStatus'),'');modal.showModal();}),button('Delete',async()=>{if(!confirm('Delete this story?'))return;try{await api('/posts/delete','DELETE',{PostId:post.PostId});await refresh();}catch(e){showMessage(status,e.message,true);}}));
    article.append(actions);
  }
  list.append(article);
}
async function load(){
  if(loading)return;loading=true;byId('loadMore').disabled=true;showMessage(status,'Loading stories…');
  try{
    const data=await api('/posts/getAllPosts?page='+page+'&q='+encodeURIComponent(search));
    data.posts.forEach(render);byId('loadMore').hidden=!data.hasMore;showMessage(status,list.childElementCount?'':search?'No stories match your search.':'No stories yet. Be the first to write one.');
    page++;
  }catch(e){if(e.status===401)location.assign('/login');else showMessage(status,e.message,true);}
  finally{loading=false;byId('loadMore').disabled=false;}
}
async function refresh(){if(loading)return;page=1;list.replaceChildren();await load();}
byId('Content').addEventListener('input',()=>byId('count').textContent=byId('Content').value.length.toLocaleString()+' / 4,000');
byId('postForm').addEventListener('submit',async e=>{
  e.preventDefault();const b=e.currentTarget.querySelector('button');b.disabled=true;
  try{await api('/posts/addPost','POST',{content:byId('Content').value});byId('Content').value='';byId('count').textContent='0 / 4,000';showMessage(byId('postStatus'),'Your story is published.');search='';byId('search').value='';await refresh();}
  catch(e){showMessage(byId('postStatus'),e.message,true);}finally{b.disabled=false;}
});
byId('searchForm').addEventListener('submit',async e=>{e.preventDefault();if(loading)return;search=byId('search').value.trim();await refresh();});
byId('loadMore').addEventListener('click',load);
byId('cancelEdit').addEventListener('click',()=>modal.close());
byId('editForm').addEventListener('submit',async e=>{
  e.preventDefault();const b=e.currentTarget.querySelector('[type="submit"]');b.disabled=true;
  try{await api('/posts/edit','PUT',{PostId:editId,Content:byId('editedContent').value});modal.close();await refresh();}
  catch(e){showMessage(byId('editStatus'),e.message,true);}finally{b.disabled=false;}
});
byId('logout').addEventListener('click',async()=>{try{await api('/users/logout','POST',{});location.assign('/login');}catch(e){showMessage(status,e.message,true);}});
(async()=>{try{me=await api('/users/me');byId('name').textContent='Hi, '+me.FirstName;await refresh();}catch(e){if(e.status===401)location.assign('/login');else showMessage(status,e.message,true);}})();
