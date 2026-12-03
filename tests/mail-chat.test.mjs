import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emailChatText,parseEmailChat,restoreMailChat,mailChatKey} from '../src/lib/mail-chat.ts';
import {submitMessage} from '../src/lib/pending.ts';
test('email context is portable plain text without mailbox links',()=>{
 const text=emailChatText({id:'e',subject:'Subject',body:{contentType:'text',content:'Hello'},webLink:'https://outlook.office.com/mail/id/e'});
 assert.match(text,/Subject/);assert.match(text,/Hello/);assert.doesNotMatch(text,/Original email:/);assert.equal(parseEmailChat('Reply\n\n'+text)?.reply,'Reply');assert.equal(parseEmailChat(text)?.email.text,'Hello');assert.doesNotMatch(text,/<p>/);
 assert.doesNotMatch(emailChatText({id:'e',webLink:'javascript:alert(1)'}),/javascript/);
});
test('local connections are account scoped and malformed records are ignored',()=>{
 assert.notEqual(mailChatKey('a'),mailChatKey('b'));
 assert.deepEqual(restoreMailChat('{'),[]);
 const row={emailId:'e',chatId:'c',messageId:'m',recipient:'Person',sentAt:new Date().toISOString()};
 assert.deepEqual(restoreMailChat(JSON.stringify([row,{...row,chatId:'pending:x'},{}])),[row]);
});
test('connection callback requires a confirmed send, including after partial creation',async()=>{
 const sent=[];const callback=(...args)=>sent.push(args);
 await assert.rejects(submitMessage(async cmd=>cmd==='graph_create_chat'?{id:'c'}:{},'pending:x','x','me','Context',()=>{},undefined,undefined,false,callback));
 assert.deepEqual(sent,[]);
 await submitMessage(async()=>({id:'exact'}),'c',undefined,'me','Context',()=>{},undefined,undefined,false,callback);
 assert.deepEqual(sent,[['c','exact']]);
});

test('malformed snapshots stay ordinary text',()=>{assert.equal(parseEmailChat('[TAUT shared email]\nspoof'),null);assert.equal(parseEmailChat('ordinary'),null);assert.equal(parseEmailChat('x'.repeat(70000)),null);});

test('empty email body remains a readable snapshot',()=>{assert.equal(parseEmailChat(emailChatText({id:'e'}))?.email.text,'');});

 test('shared email survives Teams line ending and paragraph normalization',()=>{
 const text='Reply\n\n'+emailChatText({id:'e',subject:'Test',body:{contentType:'text',content:'Original body'}});
 assert.equal(parseEmailChat(text.replaceAll('\n','\r\n'))?.email.text,'Original body');
 assert.equal(parseEmailChat(text.replace('\nFrom:', '\n\nFrom:').replace('\nDate:', '\n\nDate:'))?.email.subject,'Test');
 });

test('shared email accepts paragraph gaps after marker and single body separator',()=>{
 const text=emailChatText({id:'e',subject:'Test',body:{contentType:'text',content:'Original body'}});
 assert.equal(parseEmailChat(text.replace('[TAUT shared email]\n','[TAUT shared email]\n\n').replace('\n\nOriginal body','\nOriginal body'))?.email.text,'Original body');
});
