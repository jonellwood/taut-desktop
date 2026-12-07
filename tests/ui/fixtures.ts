import {readFileSync} from 'node:fs';
export const releaseVersion:string=JSON.parse(readFileSync(new URL('../../package.json',import.meta.url),'utf8')).version;
import {formatDraft} from '../../src/lib/compose-format';
import { test as base, expect, type Page } from '@playwright/test';

export const me = { id: '11111111-1111-1111-1111-111111111111', displayName: 'Test User' };
export const alex = { id: '22222222-2222-2222-2222-222222222222', displayName: 'Alex Example', mail: 'alex@example.com' };
export const blair = { id: '33333333-3333-3333-3333-333333333333', displayName: 'Blair Example', mail: 'blair@example.com' };
export const casey = { id: '44444444-4444-4444-4444-444444444444', displayName: 'Casey Example', mail: 'casey@example.com' };
export const image = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aF9sAAAAASUVORK5CYII=';
export type TestMember={id:string;userId:string;displayName:string;email?:string;roles?:string[]};
export type TestChat={id:string;chatType:string;topic?:string;lastUpdatedDateTime?:string;lastMessagePreview?:import('../../src/lib/chat-summary').ChatPreview;viewpoint?:{isHidden?:boolean;lastMessageReadDateTime?:string};members:TestMember[]};
export function chat(id: string, person: typeof alex):TestChat {
  return { id, chatType: 'oneOnOne', members: [{id:'member-me', userId: me.id, displayName: me.displayName,roles:['owner'] }, {id:`member-${person.id}`, userId: person.id, displayName: person.displayName, email: person.mail,roles:['owner'] }] };
}
export type MockMessage = {
  id: string; messageType: string; createdDateTime: string; deletedDateTime?:string|null;
  from?: { user: { id: string; displayName?:string } }; body: { content: string; contentType: string };
  eventDetail?:import('../../src/lib/activity').EventDetail;
  reactions?:import('../../src/lib/reactions').ApiReaction[];
  attachments?: { id: string; name?: string; contentType: string; contentUrl?: string; content?:string }[];
};
export function message(id: string, content: string, sender = alex.id): MockMessage {
  return { id, messageType: 'message', createdDateTime: '2026-01-01T12:00:00Z', from: { user: { id: sender } }, body: { content, contentType: 'html' } };
}

type Call = { command: string; args: Record<string, any> };
export class MockGraph {
  pdfBase64="";pdfError="";pdfGate?:Promise<void>;
  calls: Call[] = [];
  chatNext?:string;
  chatPages:Record<string,{value:TestChat[];'@odata.nextLink'?:string}>={};
  chatPageGate?:Promise<void>;
  chatPageError='';
  messageNext:Record<string,string>={};
  historyPages:Record<string,{value:MockMessage[];'@odata.nextLink'?:string}>={};
  unexpected: string[] = [];
  chats = [chat('chat-alex', alex), chat('chat-blair', blair)];
  messages: Record<string, MockMessage[]> = { 'chat-alex': [message('hello', 'Hello from Alex')] };
  // Write commands fail closed unless a test deliberately enables its fake writes.
  allowWrites = false;
  collaboration={readPresence:false,writePresence:false,teamRead:true,teamWrite:true,channelWrite:true};
  presenceRows=[{id:alex.id,availability:'Available',activity:'Available'},{id:me.id,availability:'Busy',activity:'InAMeeting'}];
  presenceStatus='confirmed';
  memberRoster={rows:[{id:'owner',userId:me.id,displayName:me.displayName,roles:['owner']},{id:'alex-member',userId:alex.id,displayName:alex.displayName,roles:[]}],kind:'standard',canManage:true,reason:'Changes affect the entire team and its standard channels.'};
  memberStatus='confirmed';
  awayConfig={enabled:false,message:'',groups:false,channels:false,mail:false,start:0,end:null as number|null,period:''};

  quoteStatus='sent';
  quoteGate?:Promise<void>;
  teamsPermissions:{teams:boolean;channels:boolean;messages:boolean;send?:boolean;members?:boolean}={teams:true,channels:true,messages:true,send:true,members:true};
  channelSendStatus="sent";
  channelSendGate?:Promise<void>;
  teamError='';
  teamErrors:Record<string,string>={};
  teamGate?:Promise<void>;
  teamReplyGate?:Promise<void>;
  teamMemberGate?:Promise<void>;
  teamPages:Record<string,{value:any[];next:string|null}>={};
  channelSearchPages:Record<string,any>={};channelSearchError='';channelOpenError='';channelSearchGate?:Promise<void>;channelSearchGateText='';
  teamData:Record<string,any[]>={members:[{id:'member-alex',userId:alex.id,displayName:alex.displayName,roles:['owner']},{id:'member-me',userId:me.id,displayName:me.displayName,roles:[]}],joined:[{id:'team-dev',displayName:'IT Development',description:'A shared space for building better things.'}],associated:[{id:'team-dev',displayName:'IT Development'}],channels:[{id:'general',displayName:'General',membershipType:'standard',hostTeamId:'team-dev'}],shared:[],posts:[{id:'post-1',subject:'Welcome to the channel',createdDateTime:'2026-11-03T12:00:00Z',from:{user:{displayName:'Alex Example'}},body:{contentType:'html',content:'<p>Today’s project updates.</p><p>Keep the conversation focused.</p>'}}],replies:[{id:'reply-1',createdDateTime:'2026-11-03T12:01:00Z',from:{user:{displayName:'Blair Example'}},body:{contentType:'text',content:'Ready for the next step.'}}]};
  meetingResult:any=null;
  meetingManageResult:any=null;
  meetingManageError='';
  meetingManageGate?:Promise<void>;
  meetingRooms:any[]=[{emailAddress:'room@example.test',displayName:'River room',building:'Main',capacity:8}];
  calendarResponseResult={status:'accepted',error:''};
  calendarGroups:any[]=[];calendarGroupError='';calendarPersonError='';
  calendarSources:any[]=[];calendarSourcesError='';calendarSourceRows:Record<string,any[]>={};calendarSourceErrors:Record<string,string>={};calendarSourceNext:Record<string,string|null>={};
  calendarPermitted=true;
  fileRows:any[]=[{id:'folder-one',name:'Documents',folder:true,shortcut:false,size:0,owner:'You',modified:'2026-11-24T12:00:00Z'},{id:'file-one',name:'Project notes.pdf',folder:false,shortcut:false,size:1024,owner:'You',parentId:'folder-one',location:'/drive/root:/Documents',modified:'2026-11-24T12:00:00Z'}];
  filesShareReviewError='';filesShareSendGate:Promise<void>|null=null;filesShareSendResult:any={status:'sent'};
  filesDeleteResults:any[]|null=null;filesDeleteGate:Promise<void>|null=null;
  filesFolderResult:any={status:'created'};filesFolderGate:Promise<void>|null=null;
  filesUploadResult:any={status:'complete',item:{id:'uploaded',name:'Uploaded.txt'}};filesUploadGate:Promise<void>|null=null;filesUploadError='';filesUploadStatus='unknown';filesUploadResults:any[]=[];
  filesError='';filesNext:string|null=null;fileNextRows:any[]=[];filesDownloadResult=true;filesActionError='';
  calendarError='';
  meetingOnlineSupported=true;meetingOnlineError="";meetingOnlineGate?:Promise<void>;
  calendarEventError='';
  calendarInvitations:Record<string,any>={};
  calendarEventResults:any[]=[];
  calendarEventGate?:Promise<void>;
  calendarEvents:any[]=[{id:'event-1',subject:'Project planning',start:{dateTime:'2026-11-12T15:00:00',timeZone:'UTC'},end:{dateTime:'2026-11-12T16:00:00',timeZone:'UTC'},responseStatus:{response:'accepted'},organizer:{emailAddress:{name:'Alex Example',address:'alex@example.test'}},bodyPreview:'Review the plan.',attendees:[]}];
  mailPermitted=true;
  mailBodyGate?:Promise<void>;mailMoveError='';mailError='';mailGate?:Promise<void>;
  mailCanSend=true;
  mailSendResult={status:'accepted',error:''};
  mailUnreadCount?:number;
  mailUnreadError='';
  mailUnreadGate?:Promise<void>;
  mailMessages:any[]=[{id:'mail-1',conversationId:'conversation-1',subject:'Project document',from:{emailAddress:{name:'Alex Example',address:'alex@example.test'}},toRecipients:[{emailAddress:{name:'Test User',address:'me@example.test'}}],receivedDateTime:'2026-11-05T14:00:00Z',bodyPreview:'Here is the project document.',isRead:false,hasAttachments:true,webLink:'https://outlook.office.com/mail/id/mail-1',body:{contentType:'text',content:'Here is the project document.\n\nLet me know what you think.'}}];
  mailPages:Record<string,{value:any[];next:string|null}>={};
  mailFilesByMessage:Record<string,any[]>={};
  mailFiles:any[]=[{id:'file-1',name:'project.txt',contentType:'text/plain',size:5}];
  mailFile={contentType:'text/plain',base64:'aGVsbG8='};
  mailExternalError='';
  mailSaveResult=true;
  reminderSettings:{enabled:boolean;error:string|null;compact?:boolean}={enabled:false,error:null};
  reminderActionError='';
  reminderCards:any[]=[];reminderActions:any[]=[];
  reminderError='';pendingReminderEvent:string|null=null;
  notificationSettings={enabled:false,showNames:false,error:null as string|null};
  notificationConfigError='';
  notificationTestError='';
  notificationTests=0;
  pendingNotificationChat:string|null=null;
  restoredSession = false;
  sessionSaved = true;
  persistenceNotice: string|null = null;
  restoreGate?: Promise<void>;
  signOutError = '';
  profileError = '';
  peopleError = '';
  peopleGate?: Promise<void>;
  profileId = me.id;
  messagesError = '';
  chatsError = '';
  parentError='';
  parentGate?:Promise<void>;
  parentMessages:Record<string,MockMessage>={};
  readError = '';
  reactionError = '';
  reactionGate?: Promise<void>;
  reactionStatusError = '';
  readConfirmed = true;
  createError = '';
  sendError = '';
  attachmentPermission = false;
  groupPermission = false;
  chatWritePermission = false;
  unreadError="";
  unreadGate?:Promise<void>;
  unreadLag=false;
  changeError = '';
  visibilityError = '';
  statusError = '';
  originals = new Map<string, MockMessage>();
  groupCreateError = '';
  memberError = '';
  membershipIncomplete = false;
  prepareError = '';
  prepared = new Map<string, {id:string; name:string; chatId:string}>();
  uploadCount = 0;
  sendGate?: Promise<void>;
  imageGate?: Promise<void>;
  messagesGate?: Promise<void>;
  createId = 'chat-casey';
  get writes() { return this.calls.filter(c => ['files_share_send','files_delete_items','files_create_folder','files_upload','calendar_manage','calendar_create','calendar_response','mail_set_read','mail_move_deleted','mail_send_new','graph_set_presence','collaboration_member_change','away_configure','graph_send_channel','graph_reply_with_quote','graph_create_chat', 'graph_send_message', 'graph_prepare_attachment', 'graph_send_attachments','graph_create_group_chat','graph_add_group_member','graph_remove_group_member','graph_change_message','graph_set_chat_visibility','graph_mark_chat_read','graph_mark_chat_unread','graph_change_reaction'].includes(c.command)); }
  async invoke(command: string, args: Call['args'] = {}) {
    this.calls.push({ command, args });
    switch (command) {
      case 'mail_write_permission': return true;
      case 'mail_move_deleted': {if(this.mailMoveError)throw Error(this.mailMoveError);this.mailMessages=this.mailMessages.filter(m=>m.id!==args.messageId);return {id:'moved-'+args.messageId};}
      case 'mail_set_read': {const m=this.mailMessages.find(m=>m.id===args.messageId);if(!m)throw Error('Missing mail');m.isRead=args.isRead;return {id:m.id,isRead:m.isRead};}
      case 'mail_send_permission': return this.mailCanSend;
      case 'mail_send_new': return this.mailSendResult;
      case 'calendar_manage_read':{const event=this.calendarEvents.find(e=>e.id===args.eventId);if(!event)throw Error('Meeting unavailable');return event;}
      case 'calendar_manage':{await this.meetingManageGate;if(this.meetingManageError)throw Error(this.meetingManageError);if(this.meetingManageResult)return this.meetingManageResult;const event=this.calendarEvents.find(e=>e.id===args.eventId);if(!event||event.changeKey!==args.version)return {status:'notSent',error:'This meeting changed. Reopen it.'};if(args.action==='cancel'){this.calendarEvents=this.calendarEvents.filter(e=>e.id!==args.eventId);return {status:'accepted'};}const c=args.changes??{};if(c.subject!==undefined)event.subject=c.subject;if(c.start){event.start={dateTime:c.start,timeZone:'UTC'};event.end={dateTime:c.end,timeZone:'UTC'};}if(c.description!==undefined)event.body={contentType:'text',content:c.description};if(c.descriptionNote)event.body={...event.body,content:event.body.content+'\n'+c.descriptionNote};if(c.people)event.attendees=[...c.people.map((p:any)=>({type:p.kind,emailAddress:{address:p.address}})),...event.attendees.filter((a:any)=>a.type==='resource')];if(c.changeRoom){event.attendees=event.attendees.filter((a:any)=>a.type!=='resource');if(c.room)event.attendees.push({type:'resource',emailAddress:{address:c.room.emailAddress,name:c.room.displayName},status:{response:'none'}});event.location={displayName:c.room?.displayName??''};}event.changeKey='updated-'+event.changeKey;return {status:'updated',event};}
      case 'calendar_online_support':await this.meetingOnlineGate;if(this.meetingOnlineError)throw Error(this.meetingOnlineError);return this.meetingOnlineSupported;
      case 'calendar_rooms':return {value:this.meetingRooms,next:null};
      case 'calendar_availability':return args.addresses.map((scheduleId:string)=>({scheduleId,availabilityView:'0000'}));
      case 'calendar_create':{if(this.meetingResult)return this.meetingResult;const event={...this.calendarEvents[0],id:'created-meeting',subject:args.draft.subject,isOrganizer:true,type:args.draft.recurrence?'seriesMaster':undefined,recurrence:args.draft.recurrence?{pattern:{type:args.draft.recurrence.frequency,interval:args.draft.recurrence.interval,daysOfWeek:args.draft.recurrence.daysOfWeek},range:{type:args.draft.recurrence.ending==='count'?'numbered':'endDate',numberOfOccurrences:args.draft.recurrence.count,endDate:args.draft.recurrence.endDate}}:null,isOnlineMeeting:args.draft.online===true,onlineMeetingProvider:args.draft.online?'teamsForBusiness':'unknown',onlineMeeting:args.draft.online?{joinUrl:'https://teams.microsoft.com/l/meetup-join/test-meeting/0?context=test'}:undefined,start:{dateTime:args.draft.start,timeZone:'UTC'},end:{dateTime:args.draft.end,timeZone:'UTC'},location:args.draft.room?{displayName:args.draft.room.displayName}:undefined,attendees:[...args.draft.attendees.map((address:string)=>({type:'required',emailAddress:{address}})),...(args.draft.room?[{type:'resource',emailAddress:{address:args.draft.room.emailAddress},status:{response:'none'}}]:[])]};this.calendarEvents.unshift(event);return {status:'created',event};}
      case 'calendar_response_permission':return true;
      case 'calendar_event':{await this.calendarEventGate;if(this.calendarEventError)throw Error(this.calendarEventError);if(this.calendarEventResults.length)return this.calendarEventResults.shift();const meta=this.calendarInvitations[args.messageId]??{};return {...meta,event:this.calendarEvents.find(e=>e.id===(args.eventId??meta.eventId))??this.calendarEvents[0]};}
      case 'calendar_response':return this.calendarResponseResult;
      case 'calendar_permission':return this.calendarPermitted;
      case 'files_share_review': if(this.filesShareReviewError)throw Error(this.filesShareReviewError);return {planId:'mock-share-plan',files:args.input.items.map((item:any)=>({...item,newAccess:['Alex Rivera']})),recipients:[{name:'Alex Rivera',email:'alex@example.test'}],channel:args.input.channel,subject:args.input.subject,message:args.input.message};
      case 'files_share_send': await this.filesShareSendGate;return this.filesShareSendResult;
      case 'files_delete_items': await this.filesDeleteGate;return {results:this.filesDeleteResults??args.items.map((item:any)=>({id:item.id,status:'deleted'}))};
      case 'files_create_folder': await this.filesFolderGate;return this.filesFolderResult;
      case 'files_upload_progress': return {status:this.filesUploadStatus,uploaded:1,total:3};
      case 'files_upload': {this.filesUploadStatus='uploading';await this.filesUploadGate;if(this.filesUploadError){this.filesUploadStatus='unconfirmed';throw Error(this.filesUploadError);}const result=this.filesUploadResults.shift()??this.filesUploadResult;this.filesUploadStatus=result.status==='complete'?'complete':'unconfirmed';return result;}
      case 'files_page': if(this.filesError)throw Error(this.filesError);return {value:args.query.next?this.fileNextRows:this.fileRows,next:args.query.next?null:this.filesNext,driveName:'My OneDrive'};
      case 'files_open': if(this.filesActionError)throw Error(this.filesActionError);return null;
      case 'file_pdf': await this.pdfGate;if(this.pdfError)throw Error(this.pdfError);return args.save?{saved:true}:{name:'Project notes.pdf',base64:this.pdfBase64};
      case 'files_download': if(this.filesActionError)throw Error(this.filesActionError);return this.filesDownloadResult;
      case 'calendar_group_sources':if(this.calendarGroupError)throw Error(this.calendarGroupError);return {value:this.calendarGroups};
      case 'calendar_person_source':if(this.calendarPersonError)throw Error(this.calendarPersonError);return {id:'person:'+args.userId,name:'Alex Example',kind:'person',isSharedWithMe:true,owner:{name:'Alex Example',address:'alex@example.com'}};
      case 'calendar_sources':if(this.calendarSourcesError)throw Error(this.calendarSourcesError);return {value:this.calendarSources,next:null};
      case 'calendar_source_page':if(this.calendarSourceErrors[args.calendarId])throw Error(this.calendarSourceErrors[args.calendarId]);return {value:this.calendarSourceRows[args.calendarId]??[],next:args.next?null:this.calendarSourceNext[args.calendarId]??null};
      case 'calendar_page':if(this.calendarError)throw Error(this.calendarError);return {value:this.calendarEvents,next:null};
      case 'mail_permission':return this.mailPermitted;
      case 'mail_unread':{const count=this.mailUnreadCount??this.mailMessages.filter(m=>m.isRead===false&&(!m.parentFolderId||m.parentFolderId==='inbox')).length;await this.mailUnreadGate;if(!this.mailPermitted)throw Error('Mail consent required');if(this.mailUnreadError)throw Error(this.mailUnreadError);return {count};}
      case 'mail_page':{
        await this.mailGate;if(this.mailError)throw Error(this.mailError);
        const q=args.query;
        if(!this.mailPermitted)throw Error('Mail.Read consent is required');
        if(q.next&&this.mailPages[q.next])return this.mailPages[q.next];
        if(q.collection==='message')await this.mailBodyGate;
        if(q.collection==='message')return this.mailMessages.find(m=>m.id===q.messageId);
        if(q.collection==='attachmentSearch')return {value:this.mailMessages.filter(m=>(this.mailFilesByMessage[m.id]??this.mailFiles).length>0),next:null};
        if(q.collection==='attachments')return {value:this.mailFilesByMessage[q.messageId]??this.mailFiles,next:null};
        if(q.collection==='conversation'&&this.mailPages.conversation)return this.mailPages.conversation;
        if(q.collection==='conversation')return {value:this.mailMessages.filter(m=>m.conversationId===q.conversationId),next:null};
        return this.mailPages.first??{value:q.search?this.mailMessages.filter(m=>(m.subject+' '+m.bodyPreview).toLowerCase().includes(q.search.toLowerCase())):this.mailMessages,next:null};
      }
      case 'mail_external_image':if(this.mailExternalError&&!(this.mailExternalError==='INTRANET_IMAGE_APPROVAL_REQUIRED'&&args.allowIntranet))throw Error(this.mailExternalError);return 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
      case 'mail_attachment':return this.mailFile;
      case 'mail_save_attachment':return this.mailSaveResult;
      case 'collaboration_permissions':return this.collaboration;
      case 'graph_presence':return {value:this.presenceRows.filter(p=>args.ids.includes(p.id))};
      case 'graph_set_presence':if(!this.allowWrites)break;return {status:this.presenceStatus,error:this.presenceStatus==='confirmed'?undefined:'Status change not confirmed.'};
      case 'collaboration_roster':return structuredClone(this.memberRoster);
      case 'collaboration_member_change':if(!this.allowWrites)break;return {status:this.memberStatus,error:'Membership change not confirmed.'};
      case 'away_settings':return {config:this.awayConfig,notice:'',sent:0,reserved:0};
      case 'away_watch_channel':return;
      case 'away_configure':if(!this.allowWrites)break;this.awayConfig={...args.config,period:'mock-period'};return {config:this.awayConfig,notice:'',sent:0,reserved:0};

      case 'graph_send_channel': {
        if(!this.allowWrites)break;
        await this.channelSendGate;
        if(this.channelSendStatus!=='sent')return {status:this.channelSendStatus,error:'Channel send failed. Draft saved.'};
        const t=args.target;
        const sent={id:'channel-sent-'+this.writes.length,replyToId:t.messageId,createdDateTime:'2026-11-04T15:00:00Z',from:{user:{id:me.id,displayName:'Test User'}},body:{contentType:t.formatted?'html':'text',content:t.formatted?formatDraft(t.text).html:t.text}};
        const collection=t.messageId?'replies':'posts';this.teamData[collection]=[...this.teamData[collection],sent];
        return {status:'sent',message:sent};
      }
      case 'channel_search_page': {if(args.text===this.channelSearchGateText)await this.channelSearchGate;if(this.channelSearchError)throw Error(this.channelSearchError);return this.channelSearchPages[args.text+':'+(args.offset??0)]??this.channelSearchPages[args.offset??0]??{value:[],next:null,checked:0,unavailable:0,limited:false};}
      case 'channel_search_open': {if(this.channelOpenError)throw Error(this.channelOpenError);return {team:this.teamData.joined[0],channel:this.teamData.channels[0],root:this.teamData.posts[0],reply:this.teamData.replies[0]};}
      case 'teams_permissions': return this.teamsPermissions;
      case 'graph_teams_page': {
        if(this.teamError||this.teamErrors[args.query.collection])throw Error(this.teamError||this.teamErrors[args.query.collection]);
        if(args.query.collection==='posts')await this.teamGate;
        if(args.query.collection==='replies')await this.teamReplyGate;
        if(args.query.collection==='members')await this.teamMemberGate;
        const q=args.query;
        return this.teamPages[q.next??`${q.collection}:${q.teamId??''}:${q.channelId??''}:${q.messageId??''}`]??{value:this.teamData[q.collection]??[],next:null};
      }
      case 'calendar_reminder_preview': this.reminderCards.push({key:'preview',preview:true,title:'Your next meeting',start:Date.now()+900000,allDay:false,room:'Sample meeting · No calendar event created',canJoin:true} as any);return null;
      case 'calendar_reminder_layout': return this.reminderSettings.compact??false;
      case 'calendar_reminder_compact': this.reminderSettings={...this.reminderSettings,compact:args.compact};return this.reminderSettings;
      case 'calendar_reminder_cards': return this.reminderCards;
      case 'calendar_reminder_card_action': if(this.reminderActionError)throw Error(this.reminderActionError);this.reminderActions.push(args);this.reminderCards=this.reminderCards.filter(c=>c.key!==args.key);return null;
      case 'calendar_reminder_corner': this.reminderSettings={...this.reminderSettings,corner:args.corner} as any;return this.reminderSettings;
      case 'calendar_reminder_settings': return this.reminderSettings;
      case 'calendar_reminder_configure': if(this.reminderError)throw Error(this.reminderError);this.reminderSettings={...this.reminderSettings,enabled:args.enabled,error:null};return this.reminderSettings;
      case 'calendar_reminder_take_open': {const id=this.pendingReminderEvent;this.pendingReminderEvent=null;return id;}
      case 'app_icon_accent': return null;
      case 'notification_settings': return this.notificationSettings;
      case 'notification_view': return null;
      case 'notification_configure':
        if(this.notificationConfigError)throw Error(this.notificationConfigError);
        this.notificationSettings={enabled:args.enabled,showNames:args.showNames,error:null};return this.notificationSettings;
      case 'notification_test':
        if(this.notificationTestError)throw Error(this.notificationTestError);
        return ++this.notificationTests;
      case 'notification_take_open': {const id=this.pendingNotificationChat;this.pendingNotificationChat=null;return id;}
      case 'restore_session': await this.restoreGate; return {restored:this.restoredSession,saved:this.restoredSession,notice:this.persistenceNotice};
      case 'auth_persistence_status': return {restored:true,saved:this.sessionSaved,notice:this.persistenceNotice};
      case 'sign_in': return null;
      case 'sign_out': this.restoredSession=false;if(this.signOutError)throw Error(this.signOutError);return null;
      case 'graph_reply_with_quote': {
        if(!this.allowWrites)break;
        await this.quoteGate;
        if(this.quoteStatus!=='sent')return {status:this.quoteStatus,error:'Reply delivery failed. Your draft is saved.'};
        const sent={...message('quoted-'+this.writes.length,args.formatted?formatDraft(args.text).html:args.text,me.id),attachments:[{id:args.messageId,contentType:'messageReference',content:JSON.stringify({messageId:args.messageId})}]};
        this.messages[args.chatId]=[...(this.messages[args.chatId]??[]),sent];
        return {status:'sent',message:sent};
      }
      case 'graph_chat_message': await this.parentGate;if(this.parentError)throw Error(this.parentError);return this.parentMessages[args.messageId]??this.messages[args.chatId]?.find(m=>m.id===args.messageId)??Promise.reject(Error('Quoted message unavailable'));
      case 'graph_profile': if(this.profileError)throw Error(this.profileError);return {...me,id:this.profileId,mail:"me@example.test",userPrincipalName:"me@example.test"};
      case 'attachment_permission': return this.attachmentPermission;
      case 'group_member_permission': return this.groupPermission;
      case 'chat_write_permission': return this.chatWritePermission;
      case 'graph_message_status':
        if(this.statusError)throw Error(this.statusError);
        return Boolean(this.messages[args.chatId]?.find(m=>m.id===args.messageId)?.deletedDateTime);
      case 'graph_chat_visibility':
        if(this.statusError)throw Error(this.statusError);
        return Boolean(this.chats.find(c=>c.id===args.chatId)?.viewpoint?.isHidden);
      case 'graph_change_message': {
        if(!this.allowWrites)break;
        if(this.changeError)throw Error(this.changeError);
        const rows=this.messages[args.chatId];
        const index=rows.findIndex(m=>m.id===args.messageId);
        const key=JSON.stringify([args.chatId,args.messageId]);
        if(args.restore){rows[index]={...(this.originals.get(key)??rows[index]),deletedDateTime:null};}
        else{this.originals.set(key,structuredClone(rows[index]));rows[index]={...rows[index],deletedDateTime:'2026-01-01T12:01:00Z',body:{content:'',contentType:'html'}};}
        return null;
      }
      case 'graph_set_chat_visibility':
        if(!this.allowWrites)break;
        if(this.visibilityError)throw Error(this.visibilityError);
        this.chats.find(c=>c.id===args.chatId)!.viewpoint={isHidden:args.hidden};
        return null;
      case 'graph_mark_chat_unread': {
        if(!this.allowWrites)break;
        await this.unreadGate;
        if(this.unreadError)throw Error(this.unreadError);
        const target=this.chats.find(c=>c.id===args.chatId)!;
        if(!this.unreadLag)target.viewpoint={...target.viewpoint,lastMessageReadDateTime:new Date(Date.parse(target.lastMessagePreview?.createdDateTime??'2026-01-01T12:00:00Z')-1).toISOString()};
        return null;
      }
      case 'graph_mark_chat_read': {
        if(!this.allowWrites)break;
        if(this.readError)throw Error(this.readError);
        const latest=[...(this.messages[args.chatId]??[])].sort((a,b)=>Date.parse(b.createdDateTime)-Date.parse(a.createdDateTime))[0];
        if(!this.readConfirmed||latest?.id!==args.messageId)return false;
        const target=this.chats.find(c=>c.id===args.chatId)!;
        target.viewpoint={...target.viewpoint,lastMessageReadDateTime:latest.createdDateTime};return true;
      }
      case 'graph_reaction_state': {
        if(this.reactionStatusError)throw Error(this.reactionStatusError);
        return (this.messages[args.chatId]?.find(m=>m.id===args.messageId)?.reactions??[]).filter(r=>r.user?.user?.id===me.id).map(r=>r.reactionType);
      }
      case 'graph_change_reaction': {
        if(!this.allowWrites)break;
        await this.reactionGate;
        if(this.reactionError)throw Error(this.reactionError);
        const target=this.messages[args.chatId]!.find(m=>m.id===args.messageId)!;
        const aliases:Record<string,string>={like:'👍',heart:'❤️',laugh:'😆',surprised:'😮',sad:'😢',angry:'😠'};
        const matches=(r:NonNullable<MockMessage['reactions']>[number])=>r.user?.user?.id===me.id&&(aliases[r.reactionType??'']??r.reactionType)===args.emoji;
        if(args.remove)target.reactions=(target.reactions??[]).filter(r=>!matches(r));
        else if(!(target.reactions??[]).some(matches))target.reactions=[...(target.reactions??[]),{reactionType:args.emoji,user:{user:{id:me.id,displayName:me.displayName}}}];
        return null;
      }
      case 'graph_chat_members': return {value:this.chats.find(c=>c.id===args.chatId)?.members??[],...(this.membershipIncomplete?{'@odata.nextLink':'https://graph.microsoft.com/next'}:{})};
      case 'graph_chats':
        if(args.next){if(this.chatPageGate)await this.chatPageGate;if(this.chatPageError)throw Error(this.chatPageError);return this.chatPages[args.next]??{value:[]};}
        if(this.chatsError)throw Error(this.chatsError);return { value: this.chats,'@odata.nextLink':this.chatNext };
      case 'people_page': await this.peopleGate;if(this.peopleError)throw Error(this.peopleError);return {value:[me,{...alex,jobTitle:'Engineer',department:'Technology',companyName:'Example',officeLocation:'Main office',businessPhones:['1234']},blair,casey],next:null};
      case 'people_profile': return {user:{...[me,alex,blair,casey].find(p=>p.id===args.id),jobTitle:'Engineer',department:'Technology',companyName:'Example',officeLocation:'Main office',businessPhones:['1234']},manager:args.id===alex.id?blair:null,notice:''};
      case 'graph_search_users': return { value: [me, alex, blair, casey].filter(u => `${u.displayName} ${'mail' in u ? u.mail : ''}`.toLowerCase().includes(args.query.toLowerCase())) };
      case 'graph_messages':
        await this.messagesGate;
        if(this.messagesError)throw Error(this.messagesError);
        if (args.chatId.startsWith('pending:')) this.unexpected.push('Read of a local pending chat');
        if(args.next){const result=this.historyPages[JSON.stringify([args.chatId,args.next])];if(!result)throw Error('History page unavailable');return result;}
        return { value: this.messages[args.chatId] ?? [],'@odata.nextLink':this.messageNext[args.chatId] };
      case 'graph_event_names': return args.people.flatMap((p:{id:string;tenantId?:string})=>{const user=[me,alex,blair,casey].find(u=>u.id===p.id);return user?[{...p,displayName:user.displayName}]:[];});
      case 'graph_hosted_image': await this.imageGate; return image;
      case 'plugin:opener|open_url': return null; // Record only; never launch a browser.
      case 'graph_create_group_chat':
        if (!this.allowWrites) break;
        if (this.groupCreateError) throw Error(this.groupCreateError);
        const people=[alex,blair,casey];
        this.chats.push({id:'chat-group',chatType:'group',topic:args.topic,members:[{id:'member-me',userId:me.id,displayName:me.displayName,roles:['owner']},...args.recipients.map((id:string)=>({id:`member-${id}`,userId:id,displayName:people.find(p=>p.id===id)!.displayName,roles:['owner']}))]});
        return {id:'chat-group'};
      case 'graph_add_group_member':
        if (!this.allowWrites) break;
        if (this.memberError) throw Error(this.memberError);
        const person=[alex,blair,casey].find(p=>p.id===args.recipient)!;
        this.chats.find(c=>c.id===args.chatId)!.members.push({id:`member-${person.id}`,userId:person.id,displayName:person.displayName,roles:['owner']});
        return null;
      case 'graph_remove_group_member':
        if (!this.allowWrites) break;
        if (this.memberError) throw Error(this.memberError);
        const group=this.chats.find(c=>c.id===args.chatId)!;
        group.members=group.members.filter(m=>m.id!==args.membershipId);
        return null;
      case 'graph_create_chat':
        if (!this.allowWrites) break;
        if (this.createError) throw Error(this.createError);
        this.chats = [...this.chats.filter(c => c.id !== this.createId), chat(this.createId, casey)];
        return { id: this.createId };
      case 'graph_prepare_attachment':
        if (!this.allowWrites) break;
        if (this.prepareError) throw Error(this.prepareError);
        if (!this.prepared.has(args.id)) { this.uploadCount++; this.prepared.set(args.id, {id:args.id,name:args.name,chatId:args.chatId}); }
        return null;
      case 'graph_send_attachments':
        if (!this.allowWrites) break;
        await this.sendGate;
        if (this.sendError) throw Error(this.sendError);
        const attached = message(`attached-${this.writes.length}`, args.formatted?formatDraft(args.text).html:args.text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replace(/\r\n?|\n/g,'<br>'), me.id);
        attached.attachments = args.ids.map((id:string) => ({ id, name:this.prepared.get(id)!.name, contentType:'reference', contentUrl:`https://example.sharepoint.com/${id}` }));
        this.messages[args.chatId] = [...(this.messages[args.chatId] ?? []), attached];
        return { id:attached.id };
      case 'graph_send_message':
        if (!this.allowWrites) break;
        await this.sendGate;
        if (this.sendError) throw Error(this.sendError);
        const sent = message(`sent-${this.writes.length}`, args.formatted?formatDraft(args.text).html:args.text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replace(/\r\n?|\n/g,'<br>'), me.id);
        this.messages[args.chatId] = [...(this.messages[args.chatId] ?? []), sent];
        return { id: sent.id };
    }
    this.unexpected.push(`Unexpected IPC command: ${command}`);
    throw Error(`Blocked unexpected mock command: ${command}`);
  }
}

export const test = base.extend<{ graph: MockGraph; showRelease:boolean }>({
  showRelease:[false,{option:true}],
  graph: async ({ page, context,showRelease }, use) => {
    const graph = new MockGraph();
    const external: string[] = [];
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    // No native runtime, OAuth session, Microsoft endpoint, or real external opener.
    await context.route('**/*', route => {
      if (new URL(route.request().url()).origin === 'http://127.0.0.1:1421') return route.continue();
      external.push(route.request().url());
      return route.abort('blockedbyclient');
    });
    await page.exposeFunction('__mockInvoke', (command: string, args: Call['args']) => graph.invoke(command, args));
    await page.addInitScript(({version,showRelease}) => {
      if(window.top!==window)return;
      if(!showRelease)localStorage.setItem('taut-whats-new-seen',version);
      Object.defineProperty(window, '__TAURI_INTERNALS__', {
        value: { invoke: (command: string, args: Record<string, unknown>) => (window as any).__mockInvoke(command, args) },
      });
    },{version:releaseVersion,showRelease});
    const now = new Date('2026-01-01T00:00:00Z');
    await page.clock.install({ time: now });
    // Pause ahead of installation time so a slow browser cannot advance past it.
    await page.clock.pauseAt(new Date(now.getTime()+60_000));
    await use(graph);
    expect(graph.unexpected, 'All IPC must use explicit mocks').toEqual([]);
    expect(external, 'Browser must never contact an external service').toEqual([]);
    expect(errors, 'No unhandled browser errors').toEqual([]);
  },
});
export { expect };
export async function signIn(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Sign out', exact: true })).toBeEnabled();
  await row(page,alex.displayName).click();
  await expect(page.locator('.conversation-header')).toContainText(alex.displayName);
}
export async function choosePerson(page: Page, name: string) {
  await page.getByRole('button', { name: 'New conversation', exact: true }).click();
  await page.getByLabel('Find a coworker').fill(name);
  await page.clock.runFor(350);
  await page.getByRole('option', { name: new RegExp(name) }).click();
}
export async function openDraft(page: Page, name = casey.displayName) {
  await choosePerson(page, name);
  await page.getByRole('button', { name: 'Open draft', exact: true }).click();
  await expect(page.locator('.conversation-header')).toContainText(name);
}
export function row(page: Page, name: string) {
  return page.getByRole('button', { name: new RegExp(name) }).filter({ has: page.locator('.chat-copy') });
}
export type { Page } from '@playwright/test';
