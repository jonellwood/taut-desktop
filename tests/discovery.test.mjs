import {test} from 'node:test';import assert from 'node:assert/strict';
import {searchLoadedChats,withinSearchDates,searchPerson} from '../src/lib/discovery.ts';
test('loaded search includes attachment names and excludes deleted, hidden and pending content',()=>{
 const chat={id:'c',name:'Alex',messages:[{id:'m',text:'Budget',createdDateTime:'2026-11-05'},{id:'f',text:'See file',attachments:[{name:'report.pdf'}]},{id:'d',text:'Secret',deleted:true}]};
 assert.equal(searchLoadedChats([chat],'budget')[0].messageId,'m');assert.equal(searchLoadedChats([chat],'report.pdf')[0].messageId,'f');assert.equal(searchLoadedChats([chat],'secret').length,0);
 assert.equal(searchLoadedChats([{...chat,hidden:true}],'budget').length,0);assert.equal(searchLoadedChats([{...chat,id:'pending:1'}],'budget').length,0);assert.equal(searchLoadedChats([chat],'Alex')[0].chatId,'c');assert.deepEqual(searchLoadedChats([chat],''),[]);
});

test('search dates are inclusive local days and unknown dates cannot satisfy an active range',()=>{
 assert.equal(withinSearchDates('2026-11-12T12:00:00','2026-11-12','2026-11-12'),true);
 assert.equal(withinSearchDates('2026-11-13T00:00:00','2026-11-12','2026-11-12'),false);
 assert.equal(withinSearchDates(undefined,'2026-11-12',''),false);
 assert.equal(withinSearchDates(undefined,'',''),true);
 assert.equal(searchPerson('Alex <alex@example.test>','ALEX@'),true);
 assert.equal(searchPerson('Alex','Blair'),false);
});

test('person matching accepts email-style name separators without matching unrelated people',()=>{
 assert.equal(searchPerson('Jerri Christmas','Jerri.Christmas'),true);
 assert.equal(searchPerson('Jerri Christmas <jerri.christmas@example.test>','jerri christmas'),true);
 assert.equal(searchPerson('Taylor James','Jerri.Christmas'),false);
 assert.equal(searchPerson('Taylor James','***'),false);
});

test('chat person scope matches names and usernames and keeps both sides of a shared conversation',async()=>{
 const {chatMatchesPerson}=await import('../src/lib/discovery.ts');
 const chat={id:'h',name:'Project chat',messages:[{id:'sent',sender:'me',text:'Server Message Block'}]};
 const members=[{displayName:'Hannah Milligan',email:'hannah.milligan@example.test'}];
 assert.equal(chatMatchesPerson(chat,'hannah.milligan',members),true);
 assert.equal(chatMatchesPerson(chat,'Hannah Milligan',members),true);
 assert.equal(chatMatchesPerson(chat,'someone.else',members),false);
 assert.equal(searchLoadedChats([chat].filter(c=>chatMatchesPerson(c,'Hannah Milligan',members)),'Server Message Block')[0].messageId,'sent');
 assert.equal(chatMatchesPerson(chat,'Milligan Alex',[{displayName:'Hannah Milligan'},{displayName:'Alex Example'}]),false);
});

test('recent searches validate stored data, retain filters, deduplicate and cap at ten',async()=>{
 const {readRecentSearches,rememberSearch}=await import('../src/lib/discovery.ts');
 const entry={query:'Server Message Block',view:'chats',person:'Hannah Milligan',from:'2026-11-01',to:'2026-11-06'};
 assert.deepEqual(readRecentSearches(JSON.stringify([entry,null,{...entry,view:'bad'},{...entry,from:'2027-01-01'}])),[entry]);
 assert.deepEqual(readRecentSearches('broken'),[]);
 let rows=[];for(let i=0;i<12;i++)rows=rememberSearch(rows,{...entry,query:'Search '+i});
 assert.equal(rows.length,10);assert.equal(rows[0].query,'Search 11');
 rows=rememberSearch(rows,{...entry,query:'search 5'});assert.equal(rows.length,10);assert.equal(rows[0].query,'search 5');assert.equal(rows.filter(row=>row.query.toLowerCase()==='search 5').length,1);
 assert.equal(rememberSearch([entry],{...entry,person:'Alex'}).length,2);
});

test('filter-only searches require a filter, normalize a lone wildcard and survive recent-history storage',async()=>{
 const {canSearch,searchPhrase,readRecentSearches}=await import('../src/lib/discovery.ts');
 assert.equal(canSearch('*','','',''),false);assert.equal(canSearch('','Jerri','',''),true);assert.equal(canSearch('*','','2026-11-24',''),true);assert.equal(searchPhrase(' * '),'');assert.equal(searchPhrase('file*'),'file*');
 const entry={query:'',view:'mail',person:'Jerri',from:'2026-11-24',to:'2026-12-01'};assert.deepEqual(readRecentSearches(JSON.stringify([entry])),[entry]);
 assert.equal(searchLoadedChats([{id:'c',name:'Chat',messages:[{id:'m',text:'Any message'}]}],'',100,true).length,1);
});
