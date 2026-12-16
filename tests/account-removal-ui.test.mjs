import assert from 'node:assert/strict';
import test from 'node:test';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {createServer} from 'vite';

test('family controls and account confirmations follow the signed-in role and current membership', async()=>{
  const server=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom',logLevel:'error'});
  try {
    const {default:Confirmation}=await server.ssrLoadModule('/src/AccountRemoval.jsx');
    const {Family}=await server.ssrLoadModule('/src/Tools.jsx');
    const head={id:'head',user_id:'account1',role:'master',name:'Head'};
    const member={id:'member',user_id:'account2',role:'member',name:'Member A'};
    const pending={id:'pending',user_id:null,role:'member',name:'Pending'};
    const members=[head,member,pending];
    const list=master=>renderToStaticMarkup(createElement(Family,{family:{id:'1',name:'Test'},members,rows:[],master,live:true}));
    assert.match(list(true),/aria-label="Remove Member A from the family"/);
    assert.doesNotMatch(list(true),/aria-label="Remove Head from the family"/);
    assert.doesNotMatch(list(false),/Remove member/);
    const confirm=options=>renderToStaticMarkup(createElement(Confirmation,{members,me:member,...options}));
    assert.match(confirm({}),/disabled="">Delete my account/);
    assert.match(confirm({member}),/disabled="">Delete member account/);
    assert.match(confirm({member:pending}),/disabled="">Remove profile/);
    const transfer=confirm({me:head});
    assert.match(transfer,/<select required=""/);
    assert.match(transfer,/<option value="member"/);
    assert.doesNotMatch(transfer,/<option value="pending"/);
    const close=confirm({me:head,members:[head,pending]});
    assert.match(close,/<strong>DELETE FAMILY<\/strong>/);
    assert.match(close,/disabled="">Delete family and my account/);
  } finally {
    await server.close();
  }
});
