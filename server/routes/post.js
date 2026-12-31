const express = require('express');
const defaultPost = require('../models/post');
const { requireUser, error } = require('../lib/security');
module.exports = function createPostRouter(Post = defaultPost) {
  const router = express.Router();
  router.use(requireUser);
  router.get('/getAllPosts',async(req,res,next)=>{
    try {
      const page=Number(req.query.page || 1);
      const search=typeof req.query.q === 'string' ? req.query.q.trim().slice(0,100) : '';
      if(!Number.isInteger(page)||page<1||page>1000) throw error(400,'Invalid page.');
      const rows=await Post.getAllPosts(page,search);
      res.json({posts:rows.slice(0,20),hasMore:rows.length>20});
    } catch(e){next(e);}
  });
  router.get('/photo/:id',async(req,res,next)=>{
    try {
      const data = await Post.getPhoto(req.params.id);
      res.set('Cache-Control','private, no-store');
      res.type('jpeg').send(data);
    } catch(e){next(e);}
  });
  router.post('/addPost',async(req,res,next)=>{
    try { res.status(201).json(await Post.addPost(req.userId,req.body.content,req.body.image,req.body.imageAlt)); }catch(e){next(e);}
  });
  router.put('/edit',async(req,res,next)=>{
    try { await Post.editPost(req.userId,req.body.PostId,req.body.Content,req.body.image,req.body.imageAlt); res.json({ok:true}); }catch(e){next(e);}
  });
  router.delete('/delete',async(req,res,next)=>{
    try { await Post.deletePost(req.userId,req.body.PostId); res.json({ok:true}); }catch(e){next(e);}
  });
  return router;
};
