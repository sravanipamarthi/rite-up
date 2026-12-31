const test=require('node:test');
const assert=require('node:assert/strict');
const {hashPassword,verifyPassword,issueSession,readSession,validateRegistration,validateContent}=require('../server/lib/security');
const secret='test-secret-'.repeat(4);
test('passwords are salted, hashed, and verified',async()=>{
 const first=await hashPassword('example-password-123');
 const second=await hashPassword('example-password-123');
 assert.notEqual(first,second);assert.ok(!first.includes('example-password-123'));
 assert.equal(await verifyPassword('example-password-123',first),true);
 assert.equal(await verifyPassword('wrong-password',first),false);
 assert.equal(await verifyPassword('plaintext','plaintext'),false);
});
test('signed sessions reject modification and expiration',()=>{
 const now=1700000000000;const token=issueSession(42,secret,now);
 assert.equal(readSession(token,secret,now),42);
 assert.equal(readSession(token+'x',secret,now),null);
 assert.equal(readSession(token,secret+'x',now),null);
 assert.equal(readSession(token,secret,now+6*3600000),null);
 assert.equal(readSession('42',secret,now),null);
});
test('registration validation rejects weak password and malformed username',()=>{
 const input={firstname:'A',lastname:'B',username:'reader_1',email:'reader@example.com',password:'long-example-password'};
 assert.equal(validateRegistration(input).username,'reader_1');
 assert.throws(()=>validateRegistration({...input,password:'short'}));
 assert.throws(()=>validateRegistration({...input,username:'bad name'}));
 assert.throws(()=>validateContent(' '));
 assert.throws(()=>validateContent('x'.repeat(4001)));
});
