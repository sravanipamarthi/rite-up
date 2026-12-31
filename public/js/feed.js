'use strict';
let me,page=1,search='',editId,loading=false;
const byId=id=>document.getElementById(id);
const list=byId('seePosts'),status=byId('feedStatus'),modal=byId('editModal');
async function preparePhoto(file) {
  if (file.size > 15 * 1024 * 1024) throw new Error('Choose a photo smaller than 15 MB.');
  if (!['image/jpeg','image/png','image/webp'].includes(file.type)) throw new Error('Choose a JPEG, PNG or WebP image.');
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  try {
    const scale = Math.min(1,1280/Math.max(bitmap.width,bitmap.height));
    canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    const ctx=canvas.getContext('2d');ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
    for (const quality of [.85,.72,.58,.42]) {
      const url=canvas.toDataURL('image/jpeg',quality);
      if (url.startsWith('data:image/jpeg;base64,') && url.length <= 690000) return url;
    }
    throw new Error('This photo is too large after compression. Choose a smaller image.');
  } finally { bitmap.close(); }
}
function photoPicker(prefix) {
  const file=byId(prefix+'File'),choose=byId(prefix+'Choose'),preview=byId(prefix+'Preview'),img=byId(prefix+'Image'),alt=byId(prefix+'Alt'),message=byId(prefix+'Status'),remove=byId(prefix+'Remove');
  let value, busy=false, version=0;
  function reset(post) {
    version++;busy=false;choose.disabled=false;file.value='';value=undefined;alt.value=post?.ImageAlt || '';
    preview.hidden=!post?.HasImage;
    if(post?.HasImage)img.src='/posts/photo/'+encodeURIComponent(post.PostId);else img.removeAttribute('src');
    alt.disabled=!!post?.HasImage;
    choose.textContent=post?.HasImage?'＋ Replace photo':'＋ Add photo';
    showMessage(message,'');
  }
  choose.addEventListener('click',()=>file.click());
  file.addEventListener('change',async()=>{
    if(!file.files.length)return;
    const current=++version;busy=true;choose.disabled=true;showMessage(message,'Preparing photo…');
    try {
      const url=await preparePhoto(file.files[0]);
      if(current!==version)return;
      value=url.split(',')[1];img.src=url;preview.hidden=false;choose.textContent='＋ Replace photo';alt.disabled=false;alt.value='';showMessage(message,'');
    } catch(e) {
      if(current===version)showMessage(message,e.message || 'Could not open this photo.',true);
    } finally {if(current===version){busy=false;choose.disabled=false;file.value='';}}
  });
  remove.addEventListener('click',()=>{reset();value=null;});
  return {reset, payload(){if(busy)throw new Error('Please wait while the photo is prepared.');return value===undefined?{}:{image:value,imageAlt:alt.value};}};
}
const storyPhoto=photoPicker('storyPhoto'),editPhoto=photoPicker('editPhoto');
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
  if(post.HasImage){
    const img=document.createElement('img');
    img.className='story-image';img.loading='lazy';img.decoding='async';
    img.alt=post.ImageAlt || 'Photo shared by '+post.Username;
    img.src='/posts/photo/'+encodeURIComponent(post.PostId);
    img.addEventListener('error',()=>img.replaceWith(text('p','Photo unavailable.','muted')));
    article.append(img);
  }
  if(post.UserId===me.UserId){
    const actions=document.createElement('div');actions.className='story-actions';
    actions.append(button('Edit',()=>{editId=post.PostId;byId('editedContent').value=post.Content;editPhoto.reset(post);showMessage(byId('editStatus'),'');modal.showModal();}),button('Delete',async()=>{if(!confirm('Delete this story?'))return;try{await api('/posts/delete','DELETE',{PostId:post.PostId});await refresh();}catch(e){showMessage(status,e.message,true);}}));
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
  e.preventDefault();const b=e.currentTarget.querySelector('[type="submit"]');b.disabled=true;
  try{await api('/posts/addPost','POST',{content:byId('Content').value,...storyPhoto.payload()});storyPhoto.reset();byId('Content').value='';byId('count').textContent='0 / 4,000';showMessage(byId('postStatus'),'Your story is published.');search='';byId('search').value='';await refresh();}
  catch(e){showMessage(byId('postStatus'),e.message,true);}finally{b.disabled=false;}
});
byId('searchForm').addEventListener('submit',async e=>{e.preventDefault();if(loading)return;search=byId('search').value.trim();await refresh();});
byId('loadMore').addEventListener('click',load);
byId('cancelEdit').addEventListener('click',()=>modal.close());
modal.addEventListener('close',()=>editPhoto.reset());
byId('editForm').addEventListener('submit',async e=>{
  e.preventDefault();const b=e.currentTarget.querySelector('[type="submit"]');b.disabled=true;
  try{await api('/posts/edit','PUT',{PostId:editId,Content:byId('editedContent').value,...editPhoto.payload()});modal.close();await refresh();}
  catch(e){showMessage(byId('editStatus'),e.message,true);}finally{b.disabled=false;}
});
byId('logout').addEventListener('click',async()=>{try{await api('/users/logout','POST',{});location.assign('/login');}catch(e){showMessage(status,e.message,true);}});
(async()=>{try{me=await api('/users/me');byId('name').textContent='Hi, '+me.FirstName;await refresh();}catch(e){if(e.status===401)location.assign('/login');else showMessage(status,e.message,true);}})();
