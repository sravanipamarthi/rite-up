const {test}=require('node:test');
const assert=require('node:assert/strict');
const sharp=require('sharp');
const {decodePhoto}=require('../server/lib/photo');
const {createModel}=require('../server/models/post');
async function photo() {
  return (await sharp({create:{width:30,height:20,channels:3,background:'#769580'}}).jpeg().toBuffer()).toString('base64');
}
test('valid photo becomes a re-encoded JPEG with optional description',async()=>{
  const result=await decodePhoto(await photo(),' Green background ');
  assert.equal((await sharp(result.data).metadata()).format,'jpeg');
  assert.equal(result.alt,'Green background');
  assert.deepEqual(await decodePhoto(null),{data:null,alt:null});
});
test('invalid, oversized and malformed photos are rejected',async()=>{
  await assert.rejects(decodePhoto('a'.repeat(800000)),{status:400});
  await assert.rejects(decodePhoto(Buffer.from('<svg/>').toString('base64')),{status:400});
  await assert.rejects(decodePhoto(Buffer.from([255,216,1,2,3]).toString('base64')),{status:400});
  await assert.rejects(decodePhoto(await photo(),'x'.repeat(251)),{status:400});
});
test('photo insertion and replacement use parameters and owner check',async()=>{
  const calls=[];const model=createModel(async(sql,args)=>{calls.push([sql,args]);return {insertId:5,affectedRows:1};});
  await model.addPost(7,'Hello',await photo(),'Green');
  assert.match(calls[0][0],/ImageData, ImageAlt/);
  assert.equal(calls[0][1][1],7);assert.ok(Buffer.isBuffer(calls[0][1][2]));
  await model.editPost(7,5,'Updated',null);
  assert.match(calls[1][0],/AND UserId = \?/);assert.deepEqual(calls[1][1],['Updated',null,null,5,7]);
  await model.editPost(7,5,'Text only');
  assert.doesNotMatch(calls[2][0],/ImageData/);
});
test('feed pagination uses integer literals and bound search, not image bytes',async()=>{
  const calls=[];const model=createModel(async(sql,args)=>{calls.push([sql,args]);return []});
  await model.getAllPosts(2,"x' OR 1=1 --");
  assert.match(calls[0][0],/LIMIT 21 OFFSET 20$/);assert.equal(calls[0][1].length,3);
  assert.match(calls[0][0],/ImageData IS NOT NULL/);
  await assert.rejects(model.getAllPosts('1; DROP TABLE Post'),{status:400});
});
