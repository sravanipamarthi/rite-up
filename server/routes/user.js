const express = require('express');
const defaultUser = require('../models/user');
const { issueSession, cookieOptions, requireUser, COOKIE, SESSION_TTL, getSecret } = require('../lib/security');
module.exports = function createUserRouter(User = defaultUser) {
  const router = express.Router();
  router.post('/login', async (req,res,next) => {
    try {
      getSecret();
      const user = await User.login(req.body);
      res.cookie(COOKIE,issueSession(user.UserId),{...cookieOptions(),maxAge:SESSION_TTL*1000}).json(user);
    } catch(e){next(e);}
  });
  router.post('/register', async (req,res,next) => {
    try { getSecret(); const user = await User.register(req.body); res.status(201).json(user); } catch(e){next(e);}
  });
  router.get('/me',requireUser,async(req,res,next)=>{
    try { const user = await User.getById(req.userId); if(!user) return res.status(401).json({message:'Please sign in.'}); res.json(user); } catch(e){next(e);}
  });
  router.post('/logout',(req,res)=>res.clearCookie(COOKIE,cookieOptions()).json({ok:true}));
  return router;
};
