import {db,sqlite} from './test-d1.mjs'
import {strict as assert} from 'node:assert'
import {handle} from '../online/service.mjs'
let checks=0,cookie
async function test(label,actor,action,body,status=200,extra={}){
  const req=new Request('https://test.invalid/cloud/'+action,{
    method:body?'POST':'GET',headers:{Origin:'https://test.invalid','X-Rona':'3.1','Content-Type':'application/json',Cookie:cookie||'',...extra},
    body:body?JSON.stringify(body):undefined
  })
  const response=await handle(req,{db,identity:actor?{userId:actor,email:actor+'@example.invalid'}:null,owner:'owner@example.invalid'})
  const data=await response.json()
  assert.equal(response.status,status,label+' '+(data.message||''))
  assert.match(response.headers.get('cache-control'),/no-store/)
  if(response.headers.has('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0]
  console.log('PASS',++checks,label)
  return data
}
const guest=await test('Guest access without registration',null,'session')
assert.equal(guest.member,null)
await test('No anonymous account creation',null,'register',{},401)
await test('Owner panel protected','other','staff',null,403)
await test('Origin check','owner','control',{collecting:true},403,{Origin:'https://another.invalid'})
await test('Header check','owner','control',{collecting:true},403,{'X-Rona':''})
await test('Invalid method','owner','control',null,405)
await test('Explicit opt-in','a','register',{name:'Test'},422)
const registration={name:'Demo',consent:true}
const {member:{id:owner}}=await test('Profile activation','a','register',registration)
await test('No duplicates','a','register',registration,409)
await test('Rename profile','a','account',{owner,revision:0,name:'New'})
await test('No empty restore','a','sync',null,404)
const snapshot={format:1,salt:btoa('a'.repeat(16)),iv:btoa('b'.repeat(12)),data:btoa('c'.repeat(3050016))}
const upload={owner,revision:0,snapshot}
await test('Oversize rejected','a','sync',{...upload,snapshot:{...snapshot,data:'a'.repeat(4100010)}},413)
await test('Bad IV rejected','a','sync',{...upload,snapshot:{...snapshot,iv:'aaa'}},422)
await test('Wrong owner rejected','b','sync',upload,403)
await test('Store maximum encrypted envelope','a','sync',upload)
await test('Stale revision cannot overwrite','a','sync',{...upload,snapshot:{...snapshot,data:btoa('x'.repeat(30))}},409)
assert.deepEqual((await test('Chunk reassembly and conflict rollback','a','sync')).snapshot,snapshot)
await test('Account isolation','b','sync',null,404)
await test('Clear server copy','a','clear',{owner,revision:1})
await test('No residual data','a','sync',null,404)
await test('New upload after clearing','a','sync',{...upload,revision:2})
await test('Stale delete blocked','a','delete',{owner,revision:2},409)
await test('Delete and cascade','a','delete',{owner,revision:3})
assert.equal(sqlite.prepare('SELECT count(*) n FROM snapshot_parts').get().n,0)
cookie='__Host-ronaVote='+crypto.randomUUID()
const response={consent:true,tasks:[true,false,true,true,true],answers:[5,1,5,1,5,1,5,1,5,1],language:'id'}
await test('Closed survey',null,'evaluation',response,403)
await test('Open survey','owner','control',{collecting:true})
await test('No consent rejected',null,'evaluation',{...response,consent:false},422)
await test('Malformed tasks',null,'evaluation',{...response,tasks:[1,1,1,0,1]},422)
await test('SUS range enforced',null,'evaluation',{...response,answers:Array(10).fill(6)},422)
assert.deepEqual(await test('Correct SUS and task scoring',null,'evaluation',response),{score:100,accepted:4})
await test('Duplicate blocked',null,'evaluation',response,409)
await test('Issue forbidden to participants','b','invite',{},403)
const {code}=await test('Invitation creation','owner','invite',{})
await test('Unauthenticated claim blocked',null,'claim',{code,consent:true},401)
await test('Invitation accepted','a','claim',{code,consent:true})
await test('Code cannot be reused','b','claim',{code,consent:true},409)
assert.equal((await test('Review queue','a','review')).items.length,50)
const row={position:5,decision:'insufficient',context:'Sample context',reference:'No evidence'}
await test('No access without assignment','b','submit',row,403)
await test('Reject unknown pair','a','submit',{...row,position:51},422)
await test('No custom decisions','a','submit',{...row,decision:'allow'},422)
await test('Save review','a','submit',row)
await test('Revise without duplication','a','submit',{...row,context:'Edited context'})
const staff=await test('Owner overview','owner','staff')
assert.equal(staff.reviews.length,1)
assert.equal(staff.feedback.length,1)
assert(!('response_id' in staff.feedback[0]))
await test('Revoke invitation','owner','revoke',{id:staff.assignments[0].id})
await test('Disabled assignment','a','submit',row,403)
const next=await test('New independent invitation','owner','invite',{})
sqlite.exec("UPDATE assignments SET expires='2000-01-01'")
await test('Expired invitation','b','claim',{code:next.code,consent:true},409)
await test('Pause survey','owner','control',{collecting:false})
console.log(checks,'scenarios passed with synthetic data only.')
sqlite.close()
