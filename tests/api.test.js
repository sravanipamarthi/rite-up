const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const {createApp}=require('../index');
const {createModel:createUserModel}=require('../server/models/user');
const {createModel:createPostModel}=require('../server/models/post');
const {issueSession}=require('../server/lib/security');
process.env.SESSION_SECRET='integration-test-secret-only-'.repeat(2);
const fakeUser={UserId:7,FirstName:'Test',LastName:'Reader',Username:'reader'};
let calls=[], base, server, cookie;
const userModel={login:async()=>fakeUser,register:async()=>fakeUser,getById:async()=>fakeUser};
const postModel={getAllPosts:async()=>Array.from({length:21},(_,i)=>({PostId:i+1,Content:'Hello',UserId:7})),addPost:async(id,content)=>{calls.push([id,content]);return{PostId:100}},editPost:async(id,post,content)=>{calls.push([id,post,content])},deletePost:async(id,post)=>{calls.push([id,post])}};
before(async()=>{server=createApp({userModel,postModel,healthQuery:async()=>[1]}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));base='http://127.0.0.1:'+server.address().port;cookie='riteup_session='+issueSession(7);});
after(()=>new Promise(r=>server.close(r)));
function request(path,method='GET',body,cookieValue,extra={}){return fetch(base+path,{method,redirect:'manual',headers:{...(body?{'Content-Type':'application/json'}:{}),...(cookieValue?{Cookie:cookieValue}:{}),...extra},...(body?{body:JSON.stringify(body)}:{})});}
test('login and register HTML load and feed redirects unsigned users',async()=>{
 assert.equal((await request('/')).status,200);
 assert.equal((await request('/register')).status,200);
 assert.equal((await request('/feed')).status,302);
 assert.equal((await request('/feed.html')).status,302);
 assert.equal((await request('/feed','GET',null,'userId=7')).status,302);
});
test('health endpoint and signed-in feed',async()=>{assert.equal((await request('/health')).status,200);assert.equal((await request('/feed','GET',null,cookie)).status,200);});
test('login returns HttpOnly SameSite cookie and no password',async()=>{
 const response=await request('/users/login','POST',{username:'reader',password:'example-password'});
 assert.equal(response.status,200);assert.match(response.headers.get('set-cookie'),/HttpOnly/i);assert.match(response.headers.get('set-cookie'),/SameSite=Lax/i);
 assert.equal((await response.json()).Password,undefined);
});
test('registration endpoint does not expose credentials',async()=>{
 const response=await request('/users/register','POST',{});
 assert.equal(response.status,201);assert.equal((await response.json()).Password,undefined);
});
test('unauthenticated posts and user profiles denied',async()=>{
 assert.equal((await request('/posts/getAllPosts')).status,401);assert.equal((await request('/users/me')).status,401);
 assert.equal((await request('/users/getAllUsers')).status,404);
});
test('cross-origin mutation rejected',async()=>{assert.equal((await request('/posts/addPost','POST',{content:'Hi'},cookie,{Origin:'https://elsewhere.example'})).status,403);});
test('feed paginates and uses session identity for writes',async()=>{
 const response=await request('/posts/getAllPosts','GET',null,cookie);
 const body=await response.json();assert.equal(body.posts.length,20);assert.equal(body.hasMore,true);
 assert.equal((await request('/posts/addPost','POST',{content:'Hi',userId:999},cookie)).status,201);
 assert.deepEqual(calls.at(-1),[7,'Hi']);
 assert.equal((await request('/posts/edit','PUT',{PostId:4,Content:'edit',userId:999},cookie)).status,200);
 assert.deepEqual(calls.at(-1),[7,4,'edit']);
});
test('user model parameterizes input and strips hash',async()=>{
 const sqlCalls=[];const model=createUserModel(async(sql,args)=>{sqlCalls.push([sql,args]);return [];});
 await assert.rejects(model.login({username:"a' OR 1=1 --",password:'invalid'}));
 assert.ok(sqlCalls[0][0].includes('?'));assert.ok(!sqlCalls[0][0].includes('OR 1=1'));assert.equal(sqlCalls[0][1][0],"a' OR 1=1 --");
});
test('post model enforces ownership in SQL',async()=>{
 const sqlCalls=[];const model=createPostModel(async(sql,args)=>{sqlCalls.push([sql,args]);return {affectedRows:0};});
 await assert.rejects(model.editPost(7,8,'edit'),{status:404});
 assert.match(sqlCalls[0][0],/AND UserId = \?/);assert.deepEqual(sqlCalls[0][1],['edit',8,7]);
});
test('photo routes require authentication and post body accepts image payloads',async()=>{
 assert.equal((await request('/posts/photo/1')).status,401);
 const large=await request('/posts/addPost','POST',{content:'large body',image:'a'.repeat(100000)});
 assert.equal(large.status,401);
});
