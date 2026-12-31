require('dotenv').config();
const express = require('express');
const path = require('node:path');
const cookieParser = require('cookie-parser');
const createUserRouter = require('./server/routes/user');
const createPostRouter = require('./server/routes/post');
const db = require('./server/models/db_connect');
const { sessionMiddleware } = require('./server/lib/security');
function createApp({ userModel, postModel, healthQuery = db.query } = {}) {
  const app = express();
  app.disable('x-powered-by');
  const pages = path.join(__dirname,'public');
  app.use((req,res,next)=>{
    res.set({'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'same-origin','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"});
    if (['POST','PUT','PATCH','DELETE'].includes(req.method)) {
      if (req.get('Sec-Fetch-Site') === 'cross-site' || (req.get('Origin') && req.get('Origin') !== (process.env.APP_ORIGIN || ((process.env.VERCEL || req.secure ? 'https://' : 'http://') + req.get('host'))))) return res.status(403).json({message:'Cross-origin request blocked.'});
      if (!req.is('application/json')) return res.status(415).json({message:'JSON required.'});
    }
    next();
  });
  app.use(cookieParser());
  app.use(sessionMiddleware);
  const normalBody = express.json({limit:'32kb'});
  const photoBody = express.json({limit:'768kb'});
  app.use((req,res,next)=>{
    if ((req.method==='POST' && req.path==='/posts/addPost') || (req.method==='PUT' && req.path==='/posts/edit')) {
      if (!req.userId) return res.status(401).json({message:'Please sign in first.'});
      return photoBody(req,res,next);
    }
    return normalBody(req,res,next);
  });
  app.use('/css',express.static(path.join(pages,'css')));
  app.use('/js',express.static(path.join(pages,'js')));
  app.use('/images',express.static(path.join(pages,'images')));
  app.use(['/users','/posts'],(req,res,next)=>{res.set('Cache-Control','no-store');next();});
  app.use('/users',createUserRouter(userModel));
  app.use('/posts',createPostRouter(postModel));
  app.get('/health',async(req,res)=>{
    res.set('Cache-Control','no-store');
    try { await healthQuery('SELECT 1'); res.json({status:'ok'}); }
    catch (err) { console.error('Database connection:', err.code || err.name, err.errno || ''); res.status(503).json({status:'database unavailable'}); }
  });
  app.get(['/','/login','/login.html'],(req,res)=>req.userId?res.redirect('/feed'):res.sendFile(path.join(pages,'login.html')));
  app.get(['/register','/register.html'],(req,res)=>req.userId?res.redirect('/feed'):res.sendFile(path.join(pages,'register.html')));
  app.get(['/feed','/feed.html'],(req,res)=>{res.set('Cache-Control','no-store'); return req.userId?res.sendFile(path.join(pages,'feed.html')):res.redirect('/login');});
  app.use((req,res)=>res.status(404).sendFile(path.join(pages,'home.html')));
  app.use((err,req,res,next)=>{
    const status=Number.isInteger(err.status)&&err.status>=400&&err.status<500?err.status:500;
    if(status===500) console.error('Request failed:',err.code||err.name);
    res.status(status).json({message:status===500?'Service unavailable. Please try again.':err.type==='entity.parse.failed'?'Invalid JSON request.':err.message});
  });
  return app;
}
const app = createApp();
module.exports = app;
module.exports.createApp = createApp;
if (require.main === module) app.listen(process.env.PORT || 3000,()=>console.log('Rite-Up server ready'));
