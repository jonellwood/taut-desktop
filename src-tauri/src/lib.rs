mod pdf_file;
mod files_share;
mod files_delete;
mod files_folder;
mod files_upload;
mod files;
mod app_icon;
mod mailbox_transport;
mod meeting;
mod recurrence;
mod meeting_manage;
mod chat_history;
mod chat_list;
mod calendar;
mod calendar_sources;
mod people;
mod mail;
mod mail_images;
mod mail_send;
mod mail_read;
mod mail_delete;
mod away;
mod durable_file;
mod away_mail;
mod membership;
mod presence;
mod compose_format;
mod auth;
#[cfg(target_os="windows")]
mod windows_vault;
mod save_attachment;
mod teams;
mod channel_search;
mod channel_send;
mod chat_threads;
mod notifications;
mod reminders;
mod read_state;
mod reaction_ops;
mod attachments;
mod groups;
mod deletion;
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine as _};
use rand::{rngs::OsRng, RngCore};
use reqwest::blocking::Client;
use serde_json::Value;
use sha2::{Digest, Sha256};
use std::{io::{Read, Write}, net::TcpListener, sync::Mutex, thread, time::{Duration, Instant}};
use tauri::{State,Manager,Emitter};
use tauri_plugin_notification::NotificationExt;
use tauri_plugin_opener::OpenerExt;
use url::Url;

const TENANT: &str = "5c747a22-76d4-498e-9d9a-75523aff7ceb";
const CLIENT_ID: &str = "082aabde-4018-4e9e-8936-d2b74a34d9de";
const SCOPES: &str = "openid profile offline_access User.Read Chat.Read ChatMessage.Send Chat.Create User.ReadBasic.All User.Read.All Files.ReadWrite Files.Read.All ChatMember.ReadWrite Chat.ReadWrite Team.ReadBasic.All Channel.ReadBasic.All ChannelMessage.Read.All ChannelMessage.Send ChannelMember.Read.All Presence.Read.All Presence.ReadWrite TeamMember.Read.All TeamMember.ReadWriteNonOwnerRole.All ChannelMember.ReadWrite.All Mail.Read Mail.Send Mail.ReadWrite Calendars.Read Calendars.ReadWrite Calendars.Read.Shared Place.Read.All";

#[derive(Default)]
struct AuthState(std::sync::Arc<Mutex<auth::Session>>);

fn random_urlsafe() -> String {
    let mut bytes = [0u8; 32];
    OsRng.fill_bytes(&mut bytes);
    URL_SAFE_NO_PAD.encode(bytes)
}
fn http_client() -> Result<Client, String> {
    Client::builder().timeout(Duration::from_secs(20)).build().map_err(|_| "HTTP client unavailable".into())
}
fn exchange_token(form: &[(&str, &str)]) -> Result<Value, auth::ExchangeError> {
    let url = format!("https://login.microsoftonline.com/{TENANT}/oauth2/v2.0/token");
    let resp = http_client().map_err(|_|auth::ExchangeError::Unavailable)?.post(url).form(form).send().map_err(|_|auth::ExchangeError::Unavailable)?;
    let status=resp.status();
    let value:Value=resp.json().map_err(|_|auth::ExchangeError::InvalidResponse)?;
    if !status.is_success(){
        return Err(match value["error"].as_str(){
            Some("invalid_grant"|"interaction_required"|"login_required"|"consent_required"|"invalid_scope")=>auth::ExchangeError::Reauthenticate,
            _=>auth::ExchangeError::Unavailable,
        });
    }
    Ok(value)
}
fn refresh_form(refresh:&str)->[(&str,&str);3]{
    // Retain the original grant on refresh. New permissions require explicit interactive sign-in.
    [("client_id",CLIENT_ID),("grant_type","refresh_token"),("refresh_token",refresh)]
}
fn refresh_exchange(refresh:&str)->Result<Value,auth::ExchangeError>{
    exchange_token(&refresh_form(refresh))
}
#[cfg(test)]
fn store_token(state:&AuthState,value:Value)->Result<(),String>{
    state.0.lock().map_err(|_|"Authentication state unavailable")?.set_test_token(value)
}
fn get_access_token(state: &AuthState) -> Result<String, String> {
    // Serialize refresh, Keychain updates and logout to prevent stale saves after sign-out.
    state.0.lock().map_err(|_|"Authentication state unavailable")?.access(&mut auth::SecureVault,&mut refresh_exchange)
}
#[tauri::command]
async fn restore_session(state:State<'_,AuthState>)->Result<auth::Status,String>{
    let state=AuthState(state.0.clone());
    tauri::async_runtime::spawn_blocking(move ||state.0.lock().map_err(|_|"Authentication state unavailable")?.restore(&mut auth::SecureVault,&mut refresh_exchange)).await.map_err(|_|"Saved sign-in restoration stopped")?
}
#[tauri::command]
async fn auth_persistence_status(state:State<'_,AuthState>)->Result<auth::Status,String>{
    let state=AuthState(state.0.clone());
    tauri::async_runtime::spawn_blocking(move ||Ok(state.0.lock().map_err(|_|"Authentication state unavailable")?.status())).await.map_err(|_|"Sign-in status unavailable")?
}

#[tauri::command]
async fn sign_in(app:tauri::AppHandle,state: State<'_, AuthState>, notifications:State<'_,notifications::State>,away:State<'_,AwayState>) -> Result<(), String> {
    away.0.lock().map_err(|_|"Away state unavailable")?.suspend();
    notifications.0.lock().map_err(|_|"Notification state unavailable")?.tracker.reset();
    let epoch=state.0.lock().map_err(|_|"Authentication state unavailable")?.begin_login();
    let listener = TcpListener::bind("127.0.0.1:0").map_err(|_| "Could not open localhost sign-in listener")?;
    let port = listener.local_addr().map_err(|_| "Could not determine sign-in port")?.port();
    listener.set_nonblocking(true).map_err(|_| "Could not configure callback listener")?;
    let redirect = format!("http://localhost:{port}/");
    let verifier = random_urlsafe();
    let challenge = URL_SAFE_NO_PAD.encode(Sha256::digest(verifier.as_bytes()));
    let expected_state = random_urlsafe();
    let mut url = Url::parse(&format!("https://login.microsoftonline.com/{TENANT}/oauth2/v2.0/authorize")).map_err(|_| "Invalid authorization URL")?;
    url.query_pairs_mut()
        .append_pair("client_id", CLIENT_ID)
        .append_pair("response_type", "code")
        .append_pair("redirect_uri", &redirect)
        .append_pair("response_mode", "query")
        .append_pair("scope", SCOPES)
        .append_pair("state", &expected_state)
        .append_pair("code_challenge", &challenge)
        .append_pair("code_challenge_method", "S256");
    // Use the OS default browser on each desktop platform. OAuth stays in Rust.
    app.opener().open_url(url.as_str(),None::<&str>).map_err(|_|"Unable to launch system browser")?;
    let callback = tauri::async_runtime::spawn_blocking(move || -> Result<String, String> {
        let started = Instant::now();
        loop {
            if started.elapsed() > Duration::from_secs(180) { return Err("Sign-in timed out; please try again".into()); }
            match listener.accept() {
                Ok((mut socket, _)) => {
                    socket.set_read_timeout(Some(Duration::from_secs(5))).ok();
                    let mut buffer = [0u8; 8192];
                    let length = socket.read(&mut buffer).map_err(|_| "Invalid sign-in callback")?;
                    let line = String::from_utf8_lossy(&buffer[..length]);
                    let target = line.lines().next().and_then(|s|s.split_whitespace().nth(1)).ok_or("Invalid callback request")?;
                    let parsed = Url::parse(&format!("http://localhost:{port}{target}")).map_err(|_| "Invalid callback URL")?;
                    let params: std::collections::HashMap<String, String> = parsed.query_pairs().into_owned().collect();
                    let valid = parsed.path() == "/" && params.get("state").map(String::as_str) == Some(expected_state.as_str());
                    let code = if valid { params.get("code").cloned() } else { None };
                    let body = if code.is_some() {
                        include_str!("auth-complete.html")
                    } else {
                        "<html><body style='font:16px system-ui;background:#151b21;color:#efbb70;padding:40px'><h2>TAUT</h2><p>Authentication was not completed. Return to TAUT and try again.</p></body></html>"
                    };
                    let resp = format!("HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nCache-Control: no-store\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}", body.len(), body);
                    let _ = socket.write_all(resp.as_bytes());
                    return code.ok_or("Sign-in was cancelled or callback validation failed".into());
                }
                Err(err) if err.kind() == std::io::ErrorKind::WouldBlock => thread::sleep(Duration::from_millis(75)),
                Err(_) => return Err("Could not receive sign-in callback".into()),
            }
        }
    }).await.map_err(|_| "Sign-in task stopped unexpectedly")??;
    let result = tauri::async_runtime::spawn_blocking(move || exchange_token(&[
        ("client_id", CLIENT_ID), ("grant_type", "authorization_code"),
        ("code", &callback), ("redirect_uri", &redirect), ("code_verifier", &verifier), ("scope", SCOPES),
    ])).await.map_err(|_| "Token request failed")?.map_err(|e|e.message().to_owned())?;
    let state=AuthState(state.0.clone());
    tauri::async_runtime::spawn_blocking(move ||state.0.lock().map_err(|_|"Authentication state unavailable")?.accept_login(epoch,result,&mut auth::SecureVault)).await.map_err(|_|"Sign-in session storage stopped")?
}

// Blocking Graph HTTP must never run on the macOS UI thread.
async fn background_read<T:Send+'static>(work:impl FnOnce()->Result<T,String>+Send+'static)->Result<T,String>{
    tauri::async_runtime::spawn_blocking(work).await.map_err(|_|"Background read stopped. Try Refresh.".to_string())?
}
fn graph_read_builder(client:&Client,token:String,endpoint:&str,system_events:bool)->reqwest::blocking::RequestBuilder {
    let request=client.get(format!("https://graph.microsoft.com/v1.0{endpoint}")).bearer_auth(token);
    if system_events { request.header("Prefer","include-unknown-enum-members") } else { request }
}
fn graph_request(state: &AuthState, endpoint: &str) -> Result<Value, String> {
    graph_get(state,endpoint,false)
}
fn graph_get(state:&AuthState,endpoint:&str,system_events:bool)->Result<Value,String>{
    let response=graph_read_builder(&http_client()?,get_access_token(state)?,endpoint,system_events)
        .send().map_err(|_|"Microsoft Graph network error")?;
    if !response.status().is_success(){return Err(format!("Graph returned HTTP {}",response.status()));}
    response.json().map_err(|_|"Invalid Graph response".into())
}
#[derive(serde::Deserialize)]
#[serde(rename_all="camelCase")]
struct EventPerson { id:String, tenant_id:Option<String> }
fn event_names_with(people:&[EventPerson],mut lookup:impl FnMut(&str)->Result<Option<String>,String>)->Result<Value,String>{
    if people.len()>30 || people.iter().any(|p|p.id.len()!=36 || !p.id.chars().enumerate().all(|(i,c)|if [8,13,18,23].contains(&i){c=='-'}else{c.is_ascii_hexdigit()})) {return Err("Invalid participant name lookup".into());}
    let mut names=Vec::new();let mut visited=std::collections::HashSet::new();
    for person in people {
        // Never resolve a foreign tenant's object ID against this tenant's directory.
        if person.tenant_id.as_ref().map(|id|!id.eq_ignore_ascii_case(TENANT)).unwrap_or(false){continue;}
        let key=(person.id.to_lowercase(),person.tenant_id.clone().unwrap_or_default().to_lowercase());
        if !visited.insert(key){continue;}
        if let Some(name)=lookup(&person.id)? {
            names.push(serde_json::json!({"id":person.id,"tenantId":person.tenant_id,"displayName":name}));
        }
    }
    Ok(serde_json::json!(names))
}
#[tauri::command]
async fn graph_event_names(state:State<'_,AuthState>,people:Vec<EventPerson>)->Result<Value,String>{
    let state=AuthState(state.0.clone());
    tauri::async_runtime::spawn_blocking(move ||event_names_with(&people,|id|{
        let client=Client::builder().timeout(Duration::from_secs(20)).redirect(reqwest::redirect::Policy::none()).build().map_err(|_|"Name lookup client unavailable")?;
        let encoded:String=url::form_urlencoded::byte_serialize(id.as_bytes()).collect();
        let response=client.get(format!("https://graph.microsoft.com/v1.0/users/{encoded}?$select=id,displayName")).bearer_auth(get_access_token(&state)?).send().map_err(|_|"Participant name lookup unavailable")?;
        let status=response.status();
        if matches!(status.as_u16(),403|404|410){return Ok(None);}
        if !status.is_success(){return Err(format!("Participant name lookup returned HTTP {status}"));}
        let value:Value=response.json().map_err(|_|"Invalid participant name response")?;
        if !value["id"].as_str().map(|returned|returned.eq_ignore_ascii_case(id)).unwrap_or(false){return Ok(None);}
        Ok(value["displayName"].as_str().filter(|s|!s.trim().is_empty()).map(str::to_owned))
    })).await.map_err(|_|"Participant name lookup stopped")?
}
#[tauri::command]
async fn graph_profile(state: State<'_, AuthState>, notifications:State<'_,notifications::State>,away:State<'_,AwayState>) -> Result<Value, String> {
    let state=AuthState(state.0.clone());
    let notifications=notifications::State(notifications.0.clone());
    let away=away.inner().clone();
    background_read(move||{
    let generation=notifications.0.lock().map_err(|_|"Notification state unavailable")?.tracker.generation;
    let value=graph_request(&state,"/me?$select=id,displayName,userPrincipalName,mail")?;
    if let Some(id)=value["id"].as_str().filter(|s|presence::guid(s)){let mut manager=notifications.0.lock().map_err(|_|"Notification state unavailable")?;if manager.tracker.generation==generation{manager.tracker.account(id);away.0.lock().map_err(|_|"Away state unavailable")?.account(id);}}
    Ok(value)
    }).await
}
const CHAT_LIST_PATH:&str=chat_list::FIRST_PATH;
#[tauri::command]
async fn graph_chats(state: State<'_, AuthState>, notifications:State<'_,notifications::State>, app:tauri::AppHandle, next:Option<String>) -> Result<Value, String> {
    let path=chat_list::path(next.as_deref())?;
    let recent=next.is_none();
    let state=AuthState(state.0.clone());
    let notifications=notifications::State(notifications.0.clone());
    background_read(move||{
    let generation=notifications.0.lock().map_err(|_|"Notification state unavailable")?.tracker.generation;
    let value=graph_get(&state,&path,true)?;
    if let Some(link)=value["@odata.nextLink"].as_str(){chat_list::path(Some(link))?;}
    if recent {notify_snapshot(&app,&notifications,&value,generation);}Ok(value)
    }).await
}
#[tauri::command]
async fn graph_chat_members(state: State<'_, AuthState>, chat_id: String) -> Result<Value, String> {
    let state=AuthState(state.0.clone());
    background_read(move||{
    let id: String = url::form_urlencoded::byte_serialize(chat_id.as_bytes()).collect();
    graph_request(&state, &format!("/chats/{id}/members"))
    }).await
}

#[tauri::command]
async fn people_page(state:State<'_,AuthState>,next:Option<String>)->Result<Value,String>{let state=AuthState(state.0.clone());background_read(move||{let scopes=collaboration_scopes(&state)?;people::page(next.as_deref(),scope_has(&scopes,"User.Read.All"),&mut|m,p,b|graph_operation_request(&state,m,p,b))}).await}
#[tauri::command]
async fn people_profile(state:State<'_,AuthState>,id:String)->Result<Value,String>{let state=AuthState(state.0.clone());background_read(move||{let scopes=collaboration_scopes(&state)?;people::detail(&id,scope_has(&scopes,"User.Read.All"),&mut|m,p,b|graph_operation_request(&state,m,p,b))}).await}
// Directory lookup is tenant-scoped, delegated, and returns only basic profile fields.
#[tauri::command]
async fn graph_search_users(state: State<'_, AuthState>, query: String) -> Result<Value, String> {
    let state=AuthState(state.0.clone());
    background_read(move||{
    let query = query.trim();
    if query.chars().count() < 2 || query.chars().count() > 80 || query.chars().any(|c| c.is_control()) {
        return Err("Enter at least two characters to search coworkers".into());
    }
    let safe = query.replace("'", "''");
    let filter = format!("startswith(displayName,'{safe}') or startswith(userPrincipalName,'{safe}') or startswith(mail,'{safe}')");
    let mut url = Url::parse("https://graph.microsoft.com/v1.0/users").map_err(|_| "Invalid Graph URL")?;
    url.query_pairs_mut().append_pair("$select", "id,displayName,mail,userPrincipalName")
        .append_pair("$filter", &filter).append_pair("$top", "12");
    let response = http_client()?.get(url).bearer_auth(get_access_token(&state)?).send()
        .map_err(|_| "Unable to search Microsoft 365 users".to_string())?;
    if !response.status().is_success() { return Err(format!("Coworker search returned HTTP {}", response.status())); }
    response.json().map_err(|_| "Invalid coworker search response".into())
    }).await
}
#[tauri::command]
async fn graph_messages(state: State<'_, AuthState>, chat_id: String, next: Option<String>) -> Result<Value, String> {
    let state=AuthState(state.0.clone());
    background_read(move||{
    let path=chat_history::path(&chat_id,next.as_deref())?;
    let value=graph_get(&state,&path,true)?;
    if !value["value"].is_array(){return Err("Invalid chat history response".into());}
    if let Some(link)=value["@odata.nextLink"].as_str(){chat_history::path(&chat_id,Some(link))?;}
    Ok(value)
    }).await
}
#[tauri::command]
fn graph_send_message(state: State<'_, AuthState>, chat_id: String, text: String, formatted: Option<bool>) -> Result<Value, String> {
    if chat_id.is_empty() || chat_id.len() > 512 { return Err("Invalid chat identifier".into()); }
    let content = text.trim();

    let body = compose_format::body(content, formatted.unwrap_or(false), false)?;
    let encoded: String = url::form_urlencoded::byte_serialize(chat_id.as_bytes()).collect();
    let payload = serde_json::json!({"body": body});
    let token = get_access_token(&state)?;
    let response = http_client()?.post(format!("https://graph.microsoft.com/v1.0/chats/{encoded}/messages"))
        .bearer_auth(token).json(&payload).send()
        .map_err(|_| "Couldn't reach Microsoft Graph. Check the chat before retrying to avoid duplicates.".to_string())?;
    if response.status() != reqwest::StatusCode::CREATED {
        return Err(format!("Microsoft Graph returned HTTP {}. Message not confirmed; check Teams before retrying.", response.status()));
    }
    response.json().map_err(|_| "Graph accepted the message but its response was unreadable. Refresh the chat before retrying.".into())
}
fn attachment_permission_granted(state: &AuthState) -> Result<bool, String> {
    get_access_token(state)?;
    let guard=state.0.lock().map_err(|_| "Authentication state unavailable")?;
    Ok(guard.token.as_ref().map(|t| t.scopes.split_whitespace().any(|s| s.eq_ignore_ascii_case("Files.ReadWrite"))).unwrap_or(false))
}
#[tauri::command]
async fn attachment_permission(state: State<'_, AuthState>) -> Result<bool, String> {
    let state=AuthState(state.0.clone());
    tauri::async_runtime::spawn_blocking(move || attachment_permission_granted(&state)).await.map_err(|_| "Attachment permission check stopped unexpectedly")?
}
fn attachment_request(state: &AuthState, method: reqwest::Method, endpoint: &str, body: Option<Value>, bytes: Option<Vec<u8>>) -> Result<attachments::Reply, String> {
    // All destinations are generated in Rust. Never forward bearer tokens on redirects.
    let client=Client::builder().timeout(Duration::from_secs(60)).redirect(reqwest::redirect::Policy::none()).build().map_err(|_| "Attachment HTTP client unavailable")?;
    let request=client.request(method, format!("https://graph.microsoft.com/v1.0{endpoint}")).bearer_auth(get_access_token(state)?);
    let request=if let Some(body)=body { request.json(&body) } else { request };
    let request=if let Some(bytes)=bytes { request.header(reqwest::header::CONTENT_TYPE,"application/octet-stream").body(bytes) } else { request };
    let response=request.send().map_err(|_| "Attachment request was not confirmed. Files may already be uploaded or shared. Your draft is saved; check OneDrive and Teams before retrying.")?;
    let status=response.status().as_u16();
    let body=if (200..300).contains(&status) { response.json().map_err(|_| "Attachment response could not be read. Check OneDrive and Teams before retrying.")? } else { Value::Null };
    Ok(attachments::Reply { status, body })
}
#[tauri::command]
async fn graph_prepare_attachment(state: State<'_, AuthState>, uploads: State<'_, attachments::AttachmentState>, chat_id: String, id: String, name: String, data: String) -> Result<(), String> {
    let state=AuthState(state.0.clone());let uploads=uploads.0.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let permitted=attachment_permission_granted(&state)?;
        let mut store=uploads.lock().map_err(|_| "Attachment state unavailable")?;
        attachments::prepare(&mut store, permitted, &chat_id, &id, &name, &data, &mut |method,path,body,bytes| attachment_request(&state, method,path,body,bytes))
    }).await.map_err(|_| "Attachment preparation stopped unexpectedly. Check OneDrive before retrying")?
}
#[tauri::command]
async fn graph_send_attachments(state: State<'_, AuthState>, uploads: State<'_, attachments::AttachmentState>, chat_id: String, text: String, ids: Vec<String>, formatted: Option<bool>) -> Result<Value, String> {
    let state=AuthState(state.0.clone());let uploads=uploads.0.clone();
    tauri::async_runtime::spawn_blocking(move || {
        if !attachment_permission_granted(&state)? { return Err("Attachment permission is missing; sign in again after approval".into()); }
        let store=uploads.lock().map_err(|_| "Attachment state unavailable")?;
        attachments::send_formatted(&store, &chat_id, &text, &ids, formatted.unwrap_or(false), &mut |method,path,body,bytes| attachment_request(&state, method,path,body,bytes))
    }).await.map_err(|_| "Delivery was not confirmed. Check Teams before retrying")?
}
#[tauri::command]
async fn graph_chat_message(state:State<'_,AuthState>,chat_id:String,message_id:String)->Result<Value,String>{
    let state=AuthState(state.0.clone());tauri::async_runtime::spawn_blocking(move||chat_threads::quoted_parent(&chat_id,&message_id,&mut |method,path,body|graph_operation_request(&state,method,path,body))).await.map_err(|_|"Quoted message read stopped")?
}
#[tauri::command]
async fn graph_reply_with_quote(state:State<'_,AuthState>,chat_id:String,message_id:String,own_id:String,text:String,formatted:Option<bool>)->Result<Value,String>{
 let state=AuthState(state.0.clone());
 tauri::async_runtime::spawn_blocking(move||{
   get_access_token(&state)?;
   let permitted=state.0.lock().map_err(|_|"Authentication unavailable")?.token.as_ref().map(|t|t.scopes.split_whitespace().any(|s|s.eq_ignore_ascii_case("ChatMessage.Send"))).unwrap_or(false);
   chat_threads::send_formatted_quote(permitted,&chat_id,&message_id,&own_id,&text,formatted.unwrap_or(false),&mut |m,p,b|graph_operation_request(&state,m,p,b)).or_else(|error|Ok(serde_json::json!({"status":"rejected","error":error})))
 }).await.map_err(|_|"Reply delivery was not confirmed. Check Teams before retrying.")?
}
#[tauri::command]
async fn graph_send_channel(state:State<'_,AuthState>,target:channel_send::Target)->Result<Value,String>{
 let state=AuthState(state.0.clone());
 tauri::async_runtime::spawn_blocking(move||{
   let permitted=teams_permissions_now(&state)?.send;
   channel_send::send(permitted,target,&mut |m,p,b|graph_operation_request(&state,m,p,b)).or_else(|error|Ok(serde_json::json!({"status":"rejected","error":error})))
 }).await.map_err(|_|"Channel delivery was not confirmed. Check Teams before retrying.")?
}
#[derive(Clone)]
struct AwayState(std::sync::Arc<Mutex<away::Manager>>);
#[tauri::command]
async fn away_settings(state:State<'_,AuthState>,away:State<'_,AwayState>,own_id:String)->Result<away::Status,String>{let auth=AuthState(state.0.clone());let away=away.inner().clone();background_read(move||{if deletion::own_id(&mut|m,p,b|graph_operation_request(&auth,m,p,b))?!=own_id{return Err("Account changed".into());}let mut manager=away.0.lock().map_err(|_|"Away settings unavailable")?;manager.account(&own_id);Ok(manager.status())}).await}
#[tauri::command]
async fn away_configure(state:State<'_,AuthState>,away:State<'_,AwayState>,own_id:String,config:away::Config)->Result<away::Status,String>{let auth=AuthState(state.0.clone());let away=away.inner().clone();background_read(move||{if deletion::own_id(&mut|m,p,b|graph_operation_request(&auth,m,p,b))?!=own_id{return Err("Account changed".into());}let scopes=collaboration_scopes(&auth)?;if config.enabled&&(!scope_has(&scopes,"ChatMessage.Send")||(config.channels&&!scope_has(&scopes,"ChannelMessage.Send"))||(config.mail&&(!scope_has(&scopes,"Mail.Read")||!scope_has(&scopes,"Mail.Send")))){return Err("Away reply sending needs the corresponding consent and a fresh sign-in.".into());}let mut manager=away.0.lock().map_err(|_|"Away settings unavailable")?;manager.account(&own_id);manager.configure(config,notifications::now())}).await}
#[tauri::command]
fn away_watch_channel(away:State<'_,AwayState>,own_id:String,team_id:String,channel_id:String)->Result<(),String>{if team_id.is_empty()||team_id.len()>512||channel_id.is_empty()||channel_id.len()>512{return Err("Invalid channel".into());}let mut manager=away.0.lock().map_err(|_|"Away state unavailable")?;if manager.own.as_deref()!=Some(&own_id){return Err("Account changed".into());}let pair=(team_id,channel_id);if !manager.channels.contains(&pair)&&manager.channels.len()<20{manager.channels.push(pair);}Ok(())}
fn away_scan(auth:&AuthState,state:&AwayState)->Result<(),String>{if !state.0.lock().map_err(|_|"Away state unavailable")?.active(notifications::now()){return Ok(());}let scopes=collaboration_scopes(auth)?;away_scan_with(state,&scopes,&mut|m,p,b|away_graph_request(auth,m,p,b))}
fn away_graph_request(auth:&AuthState,method:reqwest::Method,path:&str,body:Option<Value>)->Result<groups::Reply,String>{
 if method==reqwest::Method::POST&&path.starts_with("/me/messages/")&&path.ends_with("/reply"){
  let mime=body.as_ref().and_then(Value::as_str).ok_or("Invalid away reply")?;
  let client=Client::builder().timeout(Duration::from_secs(30)).redirect(reqwest::redirect::Policy::none()).build().map_err(|_|"Mail HTTP client unavailable")?;
  let request=mail_away_payload(client.post(format!("https://graph.microsoft.com/v1.0{path}")).bearer_auth(get_access_token(auth)?),mime);
  let response=request.send().map_err(|_|"Mail away reply was not confirmed")?;
  return Ok(groups::Reply{status:response.status().as_u16(),body:Value::Null});
 }
 graph_operation_request(auth,method,path,body)
}
fn mail_away_payload(request:reqwest::blocking::RequestBuilder,mime:&str)->reqwest::blocking::RequestBuilder{request.header("Content-Type","text/plain").body(mime.to_owned())}
fn away_scan_with(state:&AwayState,scopes:&str,request:&mut deletion::Request<'_>)->Result<(),String>{
 let now=notifications::now();
 let (generation,own,config,after,channels)={let mut m=state.0.lock().map_err(|_|"Away state unavailable")?;if !m.active(now){return Ok(());}let after=m.last_scan.replace(now);let Some(after)=after.filter(|last|now-*last<90000)else{return Ok(());};(m.generation,m.own.clone().unwrap(),m.config.clone(),after.max(m.config.start),m.channels.clone())};
 let list=deletion::read(CHAT_LIST_PATH,request)?;let mut candidates:Vec<(String,Option<(String,String,String)>,Value)>=vec![];
 if let Some(rows)=list["value"].as_array(){for chat in rows{
 let kind=chat["chatType"].as_str().unwrap_or("");if kind!="oneOnOne"&&!(kind=="group"&&config.groups){continue;}if chat["viewpoint"]["isHidden"].as_bool()==Some(true){continue;}
 if !away::created(&chat["lastMessagePreview"]).is_some_and(|time|time>after&&time<=now+5000){continue;}
 let Some(id)=chat["id"].as_str().filter(|id|deletion::valid_chat(id).is_ok())else{continue;};let encoded=percent_encoding::utf8_percent_encode(id,percent_encoding::NON_ALPHANUMERIC).to_string();let path=format!("/chats/{encoded}/messages");
 let messages=deletion::read(&format!("{path}?$top=50&$orderby=createdDateTime%20desc"),request)?;
 for message in messages["value"].as_array().ok_or("Away monitor could not read chat messages")?{candidates.push((path.clone(),None,message.clone()));}
 }}
 if config.channels{for (team,channel) in channels{let encode=|s:&str|percent_encoding::utf8_percent_encode(s,percent_encoding::NON_ALPHANUMERIC).to_string();let path=format!("/teams/{}/channels/{}/messages",encode(&team),encode(&channel));let posts=deletion::read(&format!("{path}?$top=50&$expand=replies"),request)?;if let Some(rows)=posts["value"].as_array(){for post in rows{let Some(root)=post["id"].as_str().filter(|id|!id.is_empty()&&id.len()<=512)else{continue;};candidates.push((format!("{path}/{}/replies",encode(root)),Some((team.clone(),channel.clone(),root.to_owned())),post.clone()));if let Some(replies)=post["replies"].as_array(){for reply in replies{candidates.push((format!("{path}/{}/replies",encode(root)),Some((team.clone(),channel.clone(),root.to_owned())),reply.clone()));}}}}}}

 for (path,channel,message) in candidates{
 let Some(sender)=away::eligible(&message,&own,after,now)else{continue;};
 // Verify a live human's identity before replying; reject guests/bots/unknown identities.
 let user=deletion::read(&format!("/users/{sender}?$select=id,userPrincipalName"),request)?;if !presence::directory_coworker(&user,&sender){continue;}
 let mut manager=state.0.lock().map_err(|_|"Away state unavailable")?;
 if manager.generation!=generation||manager.own.as_deref()!=Some(&own)||!manager.active(notifications::now()){break;}
 if !(if channel.is_some(){scope_has(scopes,"ChannelMessage.Send")}else{scope_has(scopes,"ChatMessage.Send")}){continue;}
 if !manager.reserve(&sender,notifications::now())?{continue;}

 if deletion::own_id(request)?!=own{manager.finish(&sender,false);break;}
 let text=away::text(&config);
 let confirmed=if let Some((team_id,channel_id,root))=channel{channel_send::send(true,channel_send::Target{team_id,channel_id,message_id:Some(root),own_id:own.clone(),text,formatted:false},request).is_ok_and(|v|v["status"]=="sent")}else{let body=compose_format::body(&text,false,false)?;request(reqwest::Method::POST,&path,Some(serde_json::json!({"body":body}))).is_ok_and(|r|r.status==201&&r.body["id"].is_string())};
 manager.finish(&sender,confirmed);
 }
 if config.mail&&scope_has(scopes,"Mail.Read")&&scope_has(scopes,"Mail.Send"){
  for candidate in away_mail::candidates(&own,after,now,request)?{
   let mut manager=state.0.lock().map_err(|_|"Away state unavailable")?;
   if manager.generation!=generation||manager.own.as_deref()!=Some(&own)||!manager.active(notifications::now()){break;}
   if !manager.reserve(&candidate.sender,notifications::now())?{continue;}
   if deletion::own_id(request)?!=own{manager.finish(&candidate.sender,false);break;}
   let accepted=away_mail::reply(&candidate,&away::text(&config),request);
   manager.finish(&candidate.sender,accepted);
  }
 }
 Ok(())
}
fn setup_away(app:&mut tauri::App){let root=app.path().app_config_dir().ok();let state=AwayState(std::sync::Arc::new(Mutex::new(away::Manager::new(root))));app.manage(state.clone());let auth=AuthState(app.state::<AuthState>().0.clone());std::thread::spawn(move||loop{std::thread::sleep(Duration::from_secs(30));if let Err(_)=away_scan(&auth,&state){if let Ok(mut m)=state.0.lock(){m.notice="Away reply monitoring paused after an error. Automatic monitoring will resume; uncertain replies are never repeated.".into();m.last_scan=None;}}});}
fn collaboration_scopes(state:&AuthState)->Result<String,String>{get_access_token(state)?;Ok(state.0.lock().map_err(|_|"Authentication unavailable")?.token.as_ref().map(|t|t.scopes.clone()).unwrap_or_default())}
fn scope_has(scopes:&str,name:&str)->bool{scopes.split_whitespace().any(|s|s.eq_ignore_ascii_case(name))}
#[tauri::command]
async fn collaboration_permissions(state:State<'_,AuthState>)->Result<Value,String>{let state=AuthState(state.0.clone());background_read(move||{let s=collaboration_scopes(&state)?;Ok(serde_json::json!({"readPresence":scope_has(&s,"Presence.Read.All"),"writePresence":scope_has(&s,"Presence.ReadWrite"),"teamRead":scope_has(&s,"TeamMember.Read.All"),"teamWrite":scope_has(&s,"TeamMember.ReadWriteNonOwnerRole.All"),"channelWrite":scope_has(&s,"ChannelMember.ReadWrite.All")}))}).await}
#[tauri::command]
async fn graph_presence(state:State<'_,AuthState>,ids:Vec<String>)->Result<Value,String>{let state=AuthState(state.0.clone());background_read(move||{let s=collaboration_scopes(&state)?;presence::lookup(&ids,scope_has(&s,"Presence.Read.All"),&mut|m,p,b|graph_operation_request(&state,m,p,b))}).await}
#[tauri::command]
async fn graph_set_presence(state:State<'_,AuthState>,own_id:String,status:String,minutes:u32)->Result<Value,String>{let state=AuthState(state.0.clone());background_read(move||{let s=collaboration_scopes(&state)?;presence::set(&own_id,&status,minutes,scope_has(&s,"Presence.ReadWrite"),&mut|m,p,b|graph_operation_request(&state,m,p,b))}).await}
#[tauri::command]
async fn collaboration_roster(state:State<'_,AuthState>,target:membership::Target)->Result<membership::Roster,String>{let state=AuthState(state.0.clone());background_read(move||{let s=collaboration_scopes(&state)?;membership::roster(&target,scope_has(&s,"TeamMember.Read.All"),scope_has(&s,"TeamMember.ReadWriteNonOwnerRole.All"),scope_has(&s,"ChannelMember.ReadWrite.All"),&mut|m,p,b|graph_operation_request(&state,m,p,b))}).await}
#[tauri::command]
async fn collaboration_member_change(state:State<'_,AuthState>,target:membership::Target,action:String,user_id:String,member_id:String)->Result<Value,String>{let state=AuthState(state.0.clone());background_read(move||{let s=collaboration_scopes(&state)?;membership::change(&target,&action,&user_id,&member_id,scope_has(&s,"TeamMember.Read.All"),scope_has(&s,"TeamMember.ReadWriteNonOwnerRole.All"),scope_has(&s,"ChannelMember.ReadWrite.All"),&mut|m,p,b|graph_operation_request(&state,m,p,b))}).await}
fn teams_permissions_now(state:&AuthState)->Result<teams::Permissions,String>{
    get_access_token(state)?;
    let guard=state.0.lock().map_err(|_|"Authentication state unavailable")?;
    Ok(teams::Permissions::from_scopes(guard.token.as_ref().map(|t|t.scopes.as_str()).unwrap_or("")))
}
#[tauri::command]
async fn teams_permissions(state:State<'_,AuthState>)->Result<teams::Permissions,String>{
    let state=AuthState(state.0.clone());tauri::async_runtime::spawn_blocking(move||teams_permissions_now(&state)).await.map_err(|_|"Teams permission check stopped")?
}
#[tauri::command]
async fn graph_teams_page(state:State<'_,AuthState>,query:teams::Query)->Result<Value,String>{
    let state=AuthState(state.0.clone());tauri::async_runtime::spawn_blocking(move||{
        let permissions=teams_permissions_now(&state)?;
        teams::page(&query,&permissions,&mut |path|{
            let client=Client::builder().timeout(Duration::from_secs(30)).redirect(reqwest::redirect::Policy::none()).build().map_err(|_|"Teams HTTP client unavailable")?;
            let response=client.get(format!("https://graph.microsoft.com/v1.0{path}")).bearer_auth(get_access_token(&state)?).header("Prefer","include-unknown-enum-members").send().map_err(|_|"Teams network error")?;
            let status=response.status().as_u16();
            let value=if status==200{response.json().map_err(|_|"Invalid Teams response")?}else{Value::Null};Ok((status,value))
        })
    }).await.map_err(|_|"Teams read stopped")?
}
// Search POST is read-only; fixed Graph endpoint, native bearer and bounded response.
#[tauri::command]
async fn channel_search_page(state:State<'_,AuthState>,text:String,offset:u32)->Result<Value,String>{
 let state=AuthState(state.0.clone());background_read(move||{
  let permitted=teams_permissions_now(&state)?.messages;
  channel_search::search(&text,offset,permitted,&mut|body|{
   let client=Client::builder().timeout(Duration::from_secs(30)).redirect(reqwest::redirect::Policy::none()).build().map_err(|_|"Search client unavailable")?;
   let mut response=client.post("https://graph.microsoft.com/v1.0/search/query").bearer_auth(get_access_token(&state)?).json(body).send().map_err(|_|"Search network error")?;
   let status=response.status().as_u16();if status!=200{return Ok((status,Value::Null));}
   use std::io::Read;let mut bytes=Vec::new();std::io::Read::take(&mut response,2*1024*1024+1).read_to_end(&mut bytes).map_err(|_|"Search response unavailable")?;
   if bytes.len()>2*1024*1024{return Err("Search response exceeded limit".into());}
   Ok((status,serde_json::from_slice(&bytes).map_err(|_|"Invalid search response")?))
  })
 }).await
}
#[tauri::command]
async fn channel_search_open(state:State<'_,AuthState>,target:channel_search::Target)->Result<Value,String>{
 let state=AuthState(state.0.clone());background_read(move||channel_search::open(&target,teams_permissions_now(&state)?.messages,&mut|path|mail_request(&state,path))).await
}
// Mail access is opt-in and read-only. Even search uses GET and no mailbox write endpoints.
fn mail_request(state:&AuthState,path:&str)->Result<(u16,Value),String>{
 let client=Client::builder().timeout(Duration::from_secs(30)).redirect(reqwest::redirect::Policy::none()).build().map_err(|_|"Mail HTTP client unavailable")?;
 let token=get_access_token(state)?;
 let response=mailbox_transport::read(&client,&format!("https://graph.microsoft.com/v1.0{path}"),&token)?;
 let status=response.status().as_u16();if status!=200{return Ok((status,Value::Null));}
 let mut bytes=Vec::new();response.take(24*1024*1024+1).read_to_end(&mut bytes).map_err(|_|"Mail response could not be read")?;
 if bytes.len()>24*1024*1024{return Err("Mail response is too large. Open this item in Outlook.".into());}
 Ok((status,serde_json::from_slice(&bytes).map_err(|_|"Invalid mail response")?))
}
// Organizer mutations have their own transport: no read-retry helper is used.
fn meeting_manage_request(token:&str,method:&str,path:&str,body:Value,etag:Option<String>)->Result<(u16,Value),String>{
 let client=Client::builder().timeout(Duration::from_secs(30)).redirect(reqwest::redirect::Policy::none()).build().map_err(|_|"Calendar client unavailable")?;
 let mut request=match method{"GET"=>client.get(format!("https://graph.microsoft.com/v1.0{path}")),"PATCH"=>client.patch(format!("https://graph.microsoft.com/v1.0{path}")).json(&body),"POST"=>client.post(format!("https://graph.microsoft.com/v1.0{path}")).json(&body),_=>return Err("Unsupported meeting operation".into())};
 if let Some(etag)=etag{request=request.header("If-Match",etag);}
 let reply=request.bearer_auth(token).header("Prefer","outlook.timezone=\"UTC\"").send().map_err(|_|"Meeting request unconfirmed")?;let status=reply.status().as_u16();
 if !matches!(status,200|201){return Ok((status,Value::Null));}
 let mut bytes=vec![];reply.take(2*1024*1024+1).read_to_end(&mut bytes).map_err(|_|"Meeting response unavailable")?;if bytes.len()>2*1024*1024{return Err("Meeting response too large".into());}
 Ok((status,serde_json::from_slice(&bytes).map_err(|_|"Invalid meeting response")?))
}
#[tauri::command]
async fn calendar_manage_read(state:State<'_,AuthState>,event_id:String)->Result<Value,String>{let state=AuthState(state.0.clone());background_read(move||{
 if !scope_has(&collaboration_scopes(&state)?,"Calendars.ReadWrite"){return Err("Reconnect to manage meetings.".into());}let token=get_access_token(&state)?;
 meeting_manage::read(&event_id,&mut|m,p,b,e|meeting_manage_request(&token,m,p,b,e))
}).await}
#[tauri::command]
async fn calendar_manage(state:State<'_,AuthState>,own_id:String,event_id:String,version:String,action:String,changes:Option<meeting_manage::Changes>,comment:String)->Result<Value,String>{let state=AuthState(state.0.clone());background_read(move||{
 let permitted=scope_has(&collaboration_scopes(&state)?,"Calendars.ReadWrite");let token=get_access_token(&state)?;
 static ATTEMPTS:std::sync::OnceLock<Mutex<std::collections::HashSet<String>>>=std::sync::OnceLock::new();
 meeting_manage::change(&own_id,&event_id,&version,&action,changes.as_ref(),&comment,permitted,&mut|method,path,body,etag|{
  if method!="GET"{let key=serde_json::to_string(&(&own_id,&event_id,&version)).map_err(|_|"Invalid meeting attempt")?;let mut attempts=ATTEMPTS.get_or_init(Default::default).lock().map_err(|_|"Meeting state unavailable")?;if attempts.len()>=10000||!attempts.insert(key){return Err("A change was already attempted for this meeting version. Check Outlook.".into());}}
  meeting_manage_request(&token,method,path,body,etag)
 }).or_else(|error|Ok(serde_json::json!({"status":"notSent","error":error})))
}).await}
// Calendar composer commands use one account-bound token and never retry writes.
fn meeting_request_builder(client:&Client,token:&str,method:&str,path:&str,body:&Value)->reqwest::blocking::RequestBuilder{
 let request=if method=="POST"{client.post(format!("https://graph.microsoft.com/v1.0{path}")).json(body)}else{client.get(format!("https://graph.microsoft.com/v1.0{path}"))};
 // Recurrence is submitted in its named zone; normalize only response times for
 // the Calendar UI, which already expects UTC event instants.
 request.bearer_auth(token).header("Prefer","outlook.timezone=\"UTC\"")
}
fn meeting_request(token:&str,method:&str,path:&str,body:Value)->Result<(u16,Value),String>{
 let client=Client::builder().timeout(Duration::from_secs(30)).redirect(reqwest::redirect::Policy::none()).build().map_err(|_|"Calendar client unavailable")?;
 let req=meeting_request_builder(&client,token,method,path,&body);
 let reply=req.send().map_err(|_|"Calendar request unavailable")?;let status=reply.status().as_u16();if !matches!(status,200|201){return Ok((status,Value::Null));}
 let mut bytes=vec![];reply.take(2*1024*1024+1).read_to_end(&mut bytes).map_err(|_|"Calendar response unavailable")?;if bytes.len()>2*1024*1024{return Err("Calendar response too large".into());}Ok((status,serde_json::from_slice(&bytes).map_err(|_|"Invalid calendar response")?))
}
#[tauri::command]
async fn calendar_rooms(state:State<'_,AuthState>,next:Option<String>)->Result<Value,String>{let state=AuthState(state.0.clone());background_read(move||{if !scope_has(&collaboration_scopes(&state)?,"Place.Read.All"){return Err("Reconnect with Place.Read.All to browse rooms.".into());}let token=get_access_token(&state)?;meeting::rooms(next.as_deref(),&mut|path|meeting_request(&token,"GET",path,Value::Null))}).await}
#[tauri::command]
async fn calendar_availability(state:State<'_,AuthState>,addresses:Vec<String>,start:String,end:String)->Result<Value,String>{let state=AuthState(state.0.clone());background_read(move||{let scopes=collaboration_scopes(&state)?;if !scope_has(&scopes,"Calendars.Read")&&!scope_has(&scopes,"Calendars.ReadWrite"){return Err("Reconnect to check availability.".into());}let token=get_access_token(&state)?;meeting::schedule(&addresses,&start,&end,&mut|path,body|meeting_request(&token,"POST",path,body))}).await}
#[tauri::command]
async fn calendar_online_support(state:State<'_,AuthState>)->Result<bool,String>{let state=AuthState(state.0.clone());background_read(move||{
 let scopes=collaboration_scopes(&state)?;if !scope_has(&scopes,"Calendars.Read")&&!scope_has(&scopes,"Calendars.ReadWrite"){return Err("Reconnect to check Teams meeting support.".into());}
 let token=get_access_token(&state)?;meeting::online_support(&mut|path|meeting_request(&token,"GET",path,Value::Null))
}).await}
#[tauri::command]
async fn calendar_create(state:State<'_,AuthState>,own_id:String,draft:meeting::Draft)->Result<Value,String>{let state=AuthState(state.0.clone());background_read(move||{
 let permitted=scope_has(&collaboration_scopes(&state)?,"Calendars.ReadWrite");if !permitted{return Err("Reconnect to create meetings.".into());}meeting::payload(&draft)?;
 let token=get_access_token(&state)?;let(status,identity)=meeting_request(&token,"GET","/me?$select=id",Value::Null)?;if status!=200||identity["id"].as_str()!=Some(own_id.as_str()){return Err("Account changed. Reopen the meeting composer.".into());}
 static ATTEMPTS:std::sync::OnceLock<Mutex<std::collections::HashSet<String>>>=std::sync::OnceLock::new();
 meeting::create(&draft,permitted,&mut|method,path,body|{if method=="POST"{let key=format!("{own_id}:{}",draft.transaction_id);let mut attempts=ATTEMPTS.get_or_init(Default::default).lock().map_err(|_|"Meeting state unavailable")?;if attempts.len()>=10000||!attempts.insert(key){return Err("Meeting was already attempted. Check Outlook.".into());}}meeting_request(&token,method,path,body)})
}).await}
#[tauri::command]
async fn calendar_permission(state:State<'_,AuthState>)->Result<bool,String>{let state=AuthState(state.0.clone());background_read(move||Ok({let scopes=collaboration_scopes(&state)?;scope_has(&scopes,"Calendars.Read")||scope_has(&scopes,"Calendars.ReadWrite")})).await}
#[tauri::command]
async fn calendar_page(state:State<'_,AuthState>,start:String,end:String,next:Option<String>)->Result<Value,String>{let state=AuthState(state.0.clone());background_read(move||{
 let scopes=collaboration_scopes(&state)?;let permitted=scope_has(&scopes,"Calendars.Read")||scope_has(&scopes,"Calendars.ReadWrite");
 calendar::page(&start,&end,next.as_deref(),permitted,&mut|path|mail_request(&state,path))
}).await}
#[tauri::command]
async fn calendar_sources(state:State<'_,AuthState>,next:Option<String>)->Result<Value,String>{let state=AuthState(state.0.clone());background_read(move||{let scopes=collaboration_scopes(&state)?;calendar_sources::sources(next.as_deref(),scope_has(&scopes,"Calendars.Read")||scope_has(&scopes,"Calendars.ReadWrite"),&mut|p|mail_request(&state,p))}).await}
#[tauri::command]
async fn calendar_group_sources(state:State<'_,AuthState>)->Result<Value,String>{let state=AuthState(state.0.clone());background_read(move||{let scopes=collaboration_scopes(&state)?;calendar_sources::groups(scope_has(&scopes,"Team.ReadBasic.All"),&mut|p|mail_request(&state,p))}).await}
#[tauri::command]
async fn calendar_person_source(state:State<'_,AuthState>,user_id:String)->Result<Value,String>{let state=AuthState(state.0.clone());background_read(move||{let scopes=collaboration_scopes(&state)?;calendar_sources::person(&user_id,scope_has(&scopes,"Calendars.Read.Shared"),&mut|p|mail_request(&state,p))}).await}
#[tauri::command]
async fn calendar_source_page(state:State<'_,AuthState>,calendar_id:String,start:String,end:String,next:Option<String>)->Result<Value,String>{let state=AuthState(state.0.clone());background_read(move||{let scopes=collaboration_scopes(&state)?;calendar_sources::routed_page(&calendar_id,&start,&end,next.as_deref(),scope_has(&scopes,"Calendars.Read")||scope_has(&scopes,"Calendars.ReadWrite"),scope_has(&scopes,"Calendars.Read.Shared"),scope_has(&scopes,"Team.ReadBasic.All"),&mut|p|mail_request(&state,p))}).await}
#[tauri::command]
async fn calendar_response_permission(state:State<'_,AuthState>)->Result<bool,String>{let state=AuthState(state.0.clone());background_read(move||Ok(scope_has(&collaboration_scopes(&state)?,"Calendars.ReadWrite"))).await}
#[tauri::command]
async fn calendar_event(state:State<'_,AuthState>,event_id:Option<String>,message_id:Option<String>)->Result<Value,String>{let state=AuthState(state.0.clone());background_read(move||{
 let scopes=collaboration_scopes(&state)?;
 if !scope_has(&scopes,"Calendars.Read")&&!scope_has(&scopes,"Calendars.ReadWrite"){return Err("Reconnect to read calendar status.".into());}
 if let Some(id)=message_id{if !scope_has(&scopes,"Mail.Read"){return Err("Reconnect to read invitations.".into());}calendar::invitation(&id,&mut|path|mail_request(&state,path))}else{calendar::event(&event_id.ok_or("Select an event")?,&mut|path|mail_request(&state,path)).map(|event|serde_json::json!({"event":event}))}
}).await}
#[tauri::command]
async fn calendar_response(state:State<'_,AuthState>,own_id:String,event_id:String,version:String,action:String,comment:String,send_response:bool)->Result<Value,String>{let state=AuthState(state.0.clone());background_read(move||{
 let permitted=scope_has(&collaboration_scopes(&state)?,"Calendars.ReadWrite");
 // One token snapshot binds the preflight read and response to the same account.
 let token=get_access_token(&state)?;
 let client=Client::builder().timeout(Duration::from_secs(30)).redirect(reqwest::redirect::Policy::none()).build().map_err(|_|"Calendar client unavailable")?;
 let identity=client.get("https://graph.microsoft.com/v1.0/me?$select=id").bearer_auth(&token).send().map_err(|_|"Account could not be verified")?;
 if identity.status().as_u16()!=200{return Err("Account could not be verified".into());}
 let identity:Value=identity.json().map_err(|_|"Invalid account response")?;
 if identity["id"].as_str()!=Some(own_id.as_str()){return Err("Account changed. Reopen the event after reconnecting.".into());}
 static ATTEMPTS:std::sync::OnceLock<Mutex<std::collections::HashSet<String>>>=std::sync::OnceLock::new();
 calendar::respond(&event_id,&version,&action,&comment,send_response,permitted,&mut|method,path,body|{
  let req=if method=="POST"{
   let key=format!("{own_id}:{event_id}:{version}");
   let mut attempts=ATTEMPTS.get_or_init(Default::default).lock().map_err(|_|"Calendar response state unavailable")?;
   if attempts.len()>=10000||!attempts.insert(key){return Err("This response was already attempted. Check Outlook.".into());}
   client.post(format!("https://graph.microsoft.com/v1.0{path}")).json(&body)
  }else{client.get(format!("https://graph.microsoft.com/v1.0{path}"))};
  let reply=req.bearer_auth(&token).send().map_err(|_|"Calendar request unconfirmed")?;let status=reply.status().as_u16();
  if method=="POST"||status!=200{return Ok((status,Value::Null));}
  let mut bytes=Vec::new();reply.take(1024*1024+1).read_to_end(&mut bytes).map_err(|_|"Calendar response unavailable")?;
  if bytes.len()>1024*1024{return Err("Calendar response too large".into());}
  Ok((status,serde_json::from_slice(&bytes).map_err(|_|"Invalid calendar response")?))
 })
}).await}
#[tauri::command]
async fn mail_write_permission(state:State<'_,AuthState>)->Result<bool,String>{let state=AuthState(state.0.clone());background_read(move||Ok(scope_has(&collaboration_scopes(&state)?,"Mail.ReadWrite"))).await}
#[tauri::command]
async fn mail_set_read(state:State<'_,AuthState>,own_id:String,message_id:String,is_read:bool)->Result<Value,String>{let state=AuthState(state.0.clone());background_read(move||{
 let permitted=scope_has(&collaboration_scopes(&state)?,"Mail.ReadWrite");
 let token=get_access_token(&state)?;
 let client=Client::builder().timeout(Duration::from_secs(30)).redirect(reqwest::redirect::Policy::none()).build().map_err(|_|"Mail client unavailable")?;
 mail_read::change(&own_id,&message_id,is_read,permitted,&mut|method,path,body|{
  let request=if method=="PATCH"{client.patch(format!("https://graph.microsoft.com/v1.0{path}")).json(&body)}else{client.get(format!("https://graph.microsoft.com/v1.0{path}"))};
  let reply=request.bearer_auth(&token).send().map_err(|_|"Mail read state could not be checked")?;let status=reply.status().as_u16();
  if method=="PATCH"{return Ok((status,Value::Null));}
  if status!=200{return Ok((status,Value::Null));}let mut bytes=Vec::new();reply.take(65537).read_to_end(&mut bytes).map_err(|_|"Mail read state unavailable")?;if bytes.len()>65536{return Err("Mail response too large".into());}Ok((status,serde_json::from_slice(&bytes).map_err(|_|"Invalid mail response")?))
 })
}).await}
#[tauri::command]
async fn mail_move_deleted(state:State<'_,AuthState>,own_id:String,message_id:String)->Result<Value,String>{let state=AuthState(state.0.clone());background_read(move||{
 let permitted=scope_has(&collaboration_scopes(&state)?,"Mail.ReadWrite");let token=get_access_token(&state)?;
 let client=Client::builder().timeout(Duration::from_secs(30)).redirect(reqwest::redirect::Policy::none()).build().map_err(|_|"Mail client unavailable")?;
 mail_delete::move_deleted(&own_id,&message_id,permitted,&mut|method,path,body|{
 let request=if method=="POST"{client.post(format!("https://graph.microsoft.com/v1.0{path}")).json(&body)}else{client.get(format!("https://graph.microsoft.com/v1.0{path}"))};
 let reply=request.bearer_auth(&token).send().map_err(|_|"Mail move unconfirmed")?;let status=reply.status().as_u16();
 if status!=200&&status!=201{return Ok((status,Value::Null));}let mut bytes=Vec::new();reply.take(1024*1024+1).read_to_end(&mut bytes).map_err(|_|"Mail response unavailable")?;if bytes.len()>1024*1024{return Err("Mail response too large".into());}Ok((status,serde_json::from_slice(&bytes).map_err(|_|"Invalid mail response")?))
 })
}).await}
#[tauri::command]
async fn mail_send_permission(state:State<'_,AuthState>)->Result<bool,String>{let state=AuthState(state.0.clone());background_read(move||Ok(scope_has(&collaboration_scopes(&state)?,"Mail.Send"))).await}
#[tauri::command]
async fn mail_send_new(state:State<'_,AuthState>,own_id:String,draft:mail_send::Draft)->Result<Value,String>{
 let state=AuthState(state.0.clone());background_read(move||{
  mail_send::payload(&draft)?;
  // Bind identity verification and the send to one token snapshot, even if the
  // user signs out or switches accounts while this worker is running.
  let token=get_access_token(&state)?;
  let client=Client::builder().timeout(Duration::from_secs(30)).redirect(reqwest::redirect::Policy::none()).build().map_err(|_|"Mail client unavailable")?;
  let me=client.get("https://graph.microsoft.com/v1.0/me?$select=id").bearer_auth(&token).send().map_err(|_|"Account could not be checked")?;
  if !me.status().is_success(){return Err("Account could not be checked. Reconnect before sending.".into());}
  let identity:Value=me.json().map_err(|_|"Invalid account response")?;
  if identity["id"].as_str()!=Some(own_id.as_str()){return Err("Account changed. Reopen your draft after reconnecting.".into());}
  let permitted=scope_has(&collaboration_scopes(&state)?,"Mail.Send");
  if !permitted{return Err("Sending needs Mail.Send consent and a fresh sign-in.".into());}
  static ATTEMPTS:std::sync::OnceLock<Mutex<std::collections::HashSet<String>>>=std::sync::OnceLock::new();
  let key=format!("{own_id}:{}",draft.attempt_id);
  {let mut attempts=ATTEMPTS.get_or_init(Default::default).lock().map_err(|_|"Send state unavailable")?;if attempts.len()>10000{return Err("Restart TAUT before sending more mail.".into());}if !attempts.insert(key){return Ok(serde_json::json!({"status":"uncertain","error":"This send was already attempted. Check Sent in Outlook."}));}}
  mail_send::send(&draft,true,&mut|body|client.post(format!("https://graph.microsoft.com/v1.0{}",mail_send::route(&draft).expect("validated mail route"))).bearer_auth(&token).json(&body).send().map(|reply|reply.status().as_u16()).map_err(|_|"Mail send unconfirmed".into()))
 }).await
}
#[tauri::command]
async fn mail_unread(state:State<'_,AuthState>,own_id:String)->Result<Value,String>{let state=AuthState(state.0.clone());background_read(move||{
 let permitted=scope_has(&collaboration_scopes(&state)?,"Mail.Read");
 let token=get_access_token(&state)?;
 let client=Client::builder().timeout(Duration::from_secs(30)).redirect(reqwest::redirect::Policy::none()).build().map_err(|_|"Mail HTTP client unavailable")?;
 mail::unread(&own_id,permitted,&mut|path|{
  let reply=mailbox_transport::read(&client,&format!("https://graph.microsoft.com/v1.0{path}"),&token)?;
  let status=reply.status().as_u16();if status!=200{return Ok((status,Value::Null));}
  let mut bytes=Vec::new();reply.take(65537).read_to_end(&mut bytes).map_err(|_|"Inbox count unavailable")?;
  if bytes.len()>65536{return Err("Inbox count response is too large".into());}
  Ok((status,serde_json::from_slice(&bytes).map_err(|_|"Invalid Inbox count response")?))
 })
}).await}
#[tauri::command]
async fn files_share_review(state:State<'_,AuthState>,own_id:String,input:files_share::Input)->Result<Value,String>{let state=AuthState(state.0.clone());background_read(move||{let scopes=collaboration_scopes(&state)?;let can_send=scope_has(&scopes,if input.channel=="email"{"Mail.Send"}else{"ChatMessage.Send"})||input.channel=="chat"&&scope_has(&scopes,"Chat.ReadWrite");files_share::prepare(&own_id,input,scope_has(&scopes,"Files.ReadWrite"),can_send,&mut|m,p,b|graph_operation_request(&state,m,p,b))}).await}
#[tauri::command]
async fn files_share_send(state:State<'_,AuthState>,own_id:String,plan_id:String)->Result<Value,String>{let state=AuthState(state.0.clone());background_read(move||{let scopes=collaboration_scopes(&state)?;files_share::send(&own_id,&plan_id,scope_has(&scopes,"Files.ReadWrite"),scope_has(&scopes,"Mail.Send"),scope_has(&scopes,"ChatMessage.Send")||scope_has(&scopes,"Chat.ReadWrite"),&mut|m,p,b|graph_operation_request(&state,m,p,b))}).await}
#[tauri::command]
async fn files_delete_items(state:State<'_,AuthState>,own_id:String,items:Vec<files_delete::Item>)->Result<Value,String>{let state=AuthState(state.0.clone());background_read(move||files_delete::delete(&own_id,&items,scope_has(&collaboration_scopes(&state)?,"Files.ReadWrite"),&mut|method,path,tag|{
 let token=get_access_token(&state)?;let client=Client::builder().timeout(Duration::from_secs(30)).redirect(reqwest::redirect::Policy::none()).build().map_err(|_|"HTTP client unavailable")?;
 let mut request=client.request(method,format!("https://graph.microsoft.com/v1.0{path}")).bearer_auth(token);if let Some(tag)=tag{request=request.header("If-Match",tag);}
 let response=request.send().map_err(|_|"Operation unconfirmed")?;let status=response.status().as_u16();let body=if status==200{response.json::<Value>().map_err(|_|"Response unreadable")?}else{Value::Null};Ok((status,body))
})).await}
#[tauri::command]
async fn files_create_folder(state:State<'_,AuthState>,own_id:String,folder:Option<String>,name:String)->Result<Value,String>{let state=AuthState(state.0.clone());background_read(move||files_folder::create(&own_id,folder.as_deref(),&name,scope_has(&collaboration_scopes(&state)?,"Files.ReadWrite"),&mut|m,p,b|graph_operation_request(&state,m,p,b))).await}
#[tauri::command]
fn files_upload_progress(uploads:State<'_,std::sync::Arc<files_upload::State>>,own_id:String,attempt_id:String)->Result<Value,String>{uploads.progress(&attempt_id,&own_id)}
#[tauri::command]
async fn files_upload(state:State<'_,AuthState>,uploads:State<'_,std::sync::Arc<files_upload::State>>,own_id:String,attempt_id:String,folder:Option<String>,name:String,data:String,behavior:String)->Result<Value,String>{
 let state=AuthState(state.0.clone());let uploads=uploads.inner().clone();background_read(move||{
  use std::io::Read;
  let bytes=files_upload::input(&attempt_id,&name,&data,&behavior)?;
  if !scope_has(&collaboration_scopes(&state)?,"Files.ReadWrite"){return Err("Uploads need Files.ReadWrite consent and a fresh sign-in.".into());}
  let verify=||->Result<(),String>{if deletion::own_id(&mut|m,p,b|graph_operation_request(&state,m,p,b))?!=own_id{return Err("Account changed. Upload stopped.".into());}Ok(())};verify()?;
  let drive=files::drive(true,&mut|p|files_request(&state,p))?;let drive_id=drive["id"].as_str().ok_or("OneDrive identity unavailable")?;
  let parent_path=match folder.as_deref(){Some(id)=>format!("/drives/{}/items/{}",files::segment(drive_id)?,files::segment(id)?),None=>format!("/drives/{}/root",files::segment(drive_id)?)};
  let(status,parent)=files_request(&state,&parent_path)?;if status!=200||!parent["folder"].is_object()||parent["remoteItem"].is_object(){return Err("Choose a folder in your own OneDrive before uploading.".into());}
  let path=files_upload::session_path(drive_id,parent["id"].as_str().ok_or("Destination unavailable")?,&name)?;
  uploads.begin(&attempt_id,&own_id,bytes.len())?;
  let result=(||->Result<Value,String>{
   verify()?;let reply=graph_operation_request(&state,reqwest::Method::POST,&path,Some(serde_json::json!({"item":{"@microsoft.graph.conflictBehavior":behavior,"name":name}})))?;let status=reply.status;let session=reply.body;
   if status!=200{return Err(if status==409{"A file with this name already exists. Nothing was overwritten.".into()}else{format!("Upload session could not be created (HTTP {status}).")});}
   let url=session["uploadUrl"].as_str().ok_or("Upload session unavailable")?;files::download_url(url)?;
   let client=Client::builder().timeout(Duration::from_secs(120)).redirect(reqwest::redirect::Policy::none()).build().map_err(|_|"Upload client unavailable")?;
   files_upload::transfer(url,&bytes,&mut|url,range,chunk|{
    verify()?;let response=client.put(url).header(reqwest::header::CONTENT_RANGE,range).header(reqwest::header::CONTENT_TYPE,"application/octet-stream").body(chunk.to_vec()).send().map_err(|_|"Upload interrupted. Check OneDrive before retrying.")?;
    let status=response.status().as_u16();let mut body=vec![];response.take(65537).read_to_end(&mut body).map_err(|_|"Upload response unreadable")?;if body.len()>65536{return Err("Upload response too large".into());}
    let value=serde_json::from_slice(&body).unwrap_or(Value::Null);Ok((status,value))
   },&mut|uploaded|uploads.update(&attempt_id,uploaded,"uploading"))
  })();
  match result{Ok(item)=>{uploads.update(&attempt_id,bytes.len(),"complete");Ok(serde_json::json!({"status":"complete","item":item}))},Err(error)=>{let uploaded=uploads.progress(&attempt_id,&own_id).ok().and_then(|v|v["uploaded"].as_u64()).unwrap_or(0) as usize;uploads.update(&attempt_id,uploaded,"unconfirmed");Ok(serde_json::json!({"status":"unconfirmed","error":format!("{error} Check OneDrive before starting another upload. No retry was sent.")}))}}
 }).await
}

fn files_permitted(state:&AuthState)->Result<bool,String>{let scopes=collaboration_scopes(state)?;Ok(["Files.Read","Files.ReadWrite","Files.Read.All"].iter().any(|s|scope_has(&scopes,s)))}
fn files_request(state:&AuthState,path:&str)->Result<(u16,Value),String>{
 use std::io::Read;
 let client=Client::builder().timeout(Duration::from_secs(30)).redirect(reqwest::redirect::Policy::none()).build().map_err(|_|"OneDrive client unavailable")?;
 let response=client.get(format!("https://graph.microsoft.com/v1.0{path}")).bearer_auth(get_access_token(state)?).send().map_err(|_|"OneDrive network error. Try again.")?;let status=response.status().as_u16();if status!=200{return Ok((status,Value::Null));}
 let mut bytes=vec![];response.take(2097153).read_to_end(&mut bytes).map_err(|_|"OneDrive response unreadable")?;if bytes.len()>2097152{return Err("OneDrive response is too large".into());}Ok((status,serde_json::from_slice(&bytes).map_err(|_|"Invalid OneDrive response")?))
}
#[tauri::command]
async fn files_page(state:State<'_,AuthState>,query:files::Query)->Result<Value,String>{let state=AuthState(state.0.clone());background_read(move||files::page(&query,files_permitted(&state)?,&mut|p|files_request(&state,p))).await}
#[tauri::command]
async fn files_open(app:tauri::AppHandle,state:State<'_,AuthState>,own_id:String,item_id:String)->Result<(),String>{let state=AuthState(state.0.clone());background_read(move||{let item=files::item(&item_id,files_permitted(&state)?,&mut|p|files_request(&state,p))?;let url=files::web_url(item["webUrl"].as_str().unwrap_or("")).ok_or("No supported OneDrive browser link is available")?;if deletion::own_id(&mut|m,p,b|graph_operation_request(&state,m,p,b))?!=own_id{return Err("Account changed. Reopen Files.".into());}app.opener().open_url(url,None::<&str>).map_err(|_|"OneDrive could not be opened".into())}).await}
#[tauri::command]
async fn file_pdf(state:State<'_,AuthState>,own_id:String,item_id:Option<String>,chat_id:Option<String>,message_id:Option<String>,reference:Option<String>,save:bool)->Result<Value,String>{let state=AuthState(state.0.clone());background_read(move||{
 use std::io::Read;
 let check=||->Result<(),String>{if deletion::own_id(&mut|m,p,b|graph_operation_request(&state,m,p,b))?!=own_id{return Err("Account changed. Reopen the PDF.".into());}Ok(())};check()?;
 if !files_permitted(&state)?{return Err("PDF access requires your existing OneDrive permission. Sign in again.".into());}
 let item=match (item_id,chat_id,message_id,reference){
  (Some(id),None,None,None)=>files::item(&id,true,&mut|p|files_request(&state,p))?,
  (None,Some(chat),Some(message),Some(reference))=>{
   if !scope_has(&collaboration_scopes(&state)?,"Files.Read.All"){return Err("Chat PDF previews need shared-file read permission. Sign out of TAUT and sign in again to approve access.".into());}
   pdf_file::chat_item(&chat,&message,&reference,&mut|p|files_request(&state,p))?
  },_=>return Err("Invalid PDF source".into())};
 pdf_file::validate(&item)?;
 let mut url=files::download_url(item["@microsoft.graph.downloadUrl"].as_str().ok_or("PDF download unavailable. Refresh and try again.")?)?;
 let client=Client::builder().timeout(Duration::from_secs(60)).redirect(reqwest::redirect::Policy::none()).build().map_err(|_|"PDF client unavailable")?;
 let mut data=None;for _ in 0..5{let response=client.get(url.clone()).send().map_err(|_|"PDF download failed")?;
 if response.status().is_redirection(){let location=response.headers().get(reqwest::header::LOCATION).and_then(|v|v.to_str().ok()).ok_or("Invalid PDF redirect")?;url=files::download_url(url.join(location).map_err(|_|"Invalid PDF redirect")?.as_str())?;continue;}
 if response.status().as_u16()!=200{return Err("PDF download unavailable. Open in browser or retry.".into());}
 if response.content_length().is_some_and(|n|n>pdf_file::LIMIT){return Err("PDF exceeds the 10 MB preview limit".into());}
 let mut bytes=vec![];response.take(pdf_file::LIMIT+1).read_to_end(&mut bytes).map_err(|_|"PDF download interrupted")?;
 if bytes.len() as u64>pdf_file::LIMIT||!bytes.iter().take(1024).copied().collect::<Vec<_>>().windows(5).any(|s|s==b"%PDF-"){return Err("The downloaded file is not a supported PDF".into());}data=Some(bytes);break;}
 let bytes=data.ok_or("Too many PDF redirects")?;check()?;let name=save_attachment::suggested_name(item["name"].as_str().unwrap_or("document.pdf"));
 if save{
 #[cfg(target_os="macos")]
 let destination={let script="on run argv\ntry\nset destination to choose file name with prompt \"Save PDF\" default name (item 1 of argv)\nreturn POSIX path of destination\non error number -128\nreturn \"\"\nend try\nend run";let output=std::process::Command::new("osascript").args(["-e",script,"--",&name]).output().map_err(|_|"Save dialog unavailable")?;if !output.status.success(){return Err("Save dialog failed".into());}let path=String::from_utf8(output.stdout).map_err(|_|"Invalid destination")?;let path=path.trim_end_matches(['\r','\n']);if path.is_empty(){return Ok(serde_json::json!({"saved":false}));}std::path::PathBuf::from(path)};
 #[cfg(target_os="windows")]
 let destination={let Some(path)=rfd::FileDialog::new().set_title("Save PDF").set_file_name(&name).save_file()else{return Ok(serde_json::json!({"saved":false}));};path};
 #[cfg(not(any(target_os="macos",target_os="windows")))]
 let destination:std::path::PathBuf=return Err("Use Open in browser to save on this platform".into());
 check()?;
 let temp=destination.with_file_name(format!(".taut-pdf-{}",random_urlsafe()));
 let result=(||{use std::io::Write;let mut file=std::fs::OpenOptions::new().write(true).create_new(true).open(&temp)?;file.write_all(&bytes)?;file.sync_all()?;drop(file);durable_file::replace(&temp,&destination)})();
 if result.is_err(){let _=std::fs::remove_file(&temp);return Err("PDF could not be saved to the chosen location".into());}return Ok(serde_json::json!({"saved":true}));}
 Ok(serde_json::json!({"name":name,"base64":base64::engine::general_purpose::STANDARD.encode(bytes)}))
}).await}

#[tauri::command]
async fn desk_save_copy(name:String,base64:String)->Result<bool,String>{background_read(move||{
 use std::io::Write;
 if base64.len()>35*1024*1024{return Err("File exceeds the My Desk limit".into());}
 let bytes=base64::engine::general_purpose::STANDARD.decode(base64).map_err(|_|"Invalid file data")?;
 if bytes.len()>25*1024*1024{return Err("File exceeds the My Desk limit".into());}
 let name=save_attachment::suggested_name(&name);let name=name.as_str();
 #[cfg(target_os="macos")]
 let destination={let script="on run argv\ntry\nset destination to choose file name with prompt \"Save a copy from My Desk\" default name (item 1 of argv)\nreturn POSIX path of destination\non error number -128\nreturn \"\"\nend try\nend run";let output=std::process::Command::new("osascript").args(["-e",script,"--",name]).output().map_err(|_|"Save dialog unavailable")?;if !output.status.success(){return Err("Save dialog could not complete".into());}let path=String::from_utf8(output.stdout).map_err(|_|"Invalid destination")?;let path=path.trim_end_matches(['\r','\n']);if path.is_empty(){return Ok(false);}std::path::PathBuf::from(path)};
 #[cfg(target_os="windows")]
 let destination={let name=save_attachment::suggested_name(name);let Some(path)=rfd::FileDialog::new().set_title("Save a copy from My Desk").set_file_name(&name).save_file()else{return Ok(false);};path};
 #[cfg(not(any(target_os="macos",target_os="windows")))]
 let destination:std::path::PathBuf=return Err("Native downloads are not available on this platform yet. ".into());
 let temp=destination.with_file_name(format!(".taut-desk-{}",random_urlsafe()));
 let result=(||{let mut file=std::fs::OpenOptions::new().write(true).create_new(true).open(&temp)?;file.write_all(&bytes)?;file.sync_all()?;drop(file);durable_file::replace(&temp,&destination)})();
 if result.is_err(){let _=std::fs::remove_file(&temp);return Err("File could not be saved to the chosen location.".into());}Ok(true)
}).await}

#[tauri::command]
async fn files_download(state:State<'_,AuthState>,own_id:String,item_id:String)->Result<bool,String>{let state=AuthState(state.0.clone());background_read(move||{
 use std::io::{Read,Write};
 if deletion::own_id(&mut|m,p,b|graph_operation_request(&state,m,p,b))?!=own_id{return Err("Account changed. Reopen Files.".into());}
 let item=files::item(&item_id,files_permitted(&state)?,&mut|p|files_request(&state,p))?;
 if !item["file"].is_object()||item["remoteItem"].is_object(){return Err("Choose a file in your OneDrive. Shared shortcuts can be opened in your browser.".into());}
 const LIMIT:u64=100*1024*1024;if item["size"].as_u64().unwrap_or(LIMIT+1)>LIMIT{return Err("Downloads over 100 MB currently open in OneDrive. Use Open in browser.".into());}
 let mut url=files::download_url(item["@microsoft.graph.downloadUrl"].as_str().ok_or("Download unavailable. Refresh Files and try again.")?)?;
 let name=item["name"].as_str().unwrap_or("download").chars().filter(|c|!c.is_control()&&!"<>:\"/\\|?*".contains(*c)).take(180).collect::<String>();let name=if name.is_empty(){"download"}else{&name};
 #[cfg(target_os="macos")]
 let destination={let script="on run argv\ntry\nset destination to choose file name with prompt \"Download OneDrive file\" default name (item 1 of argv)\nreturn POSIX path of destination\non error number -128\nreturn \"\"\nend try\nend run";let output=std::process::Command::new("osascript").args(["-e",script,"--",name]).output().map_err(|_|"Save dialog unavailable")?;if !output.status.success(){return Err("Save dialog could not complete".into());}let path=String::from_utf8(output.stdout).map_err(|_|"Invalid destination")?;let path=path.trim_end_matches(['\r','\n']);if path.is_empty(){return Ok(false);}std::path::PathBuf::from(path)};
 #[cfg(target_os="windows")]
 let destination={let name=save_attachment::suggested_name(name);let Some(path)=rfd::FileDialog::new().set_title("Download OneDrive file").set_file_name(&name).save_file()else{return Ok(false);};path};
 #[cfg(not(any(target_os="macos",target_os="windows")))]
 let destination:std::path::PathBuf=return Err("Native downloads are not available on this platform yet. Use Open in browser.".into());
 // Preauthenticated URL receives no OAuth header; every redirect is independently checked.
 let client=Client::builder().timeout(Duration::from_secs(120)).redirect(reqwest::redirect::Policy::none()).build().map_err(|_|"Download client unavailable")?;let mut data=None;
 for _ in 0..5{let response=client.get(url.clone()).send().map_err(|_|"Download failed. Try again.")?;
  if response.status().is_redirection(){let location=response.headers().get(reqwest::header::LOCATION).and_then(|v|v.to_str().ok()).ok_or("Download redirect unavailable")?;url=files::download_url(url.join(location).map_err(|_|"Invalid download redirect")?.as_str())?;continue;}
  if response.status().as_u16()!=200{return Err("OneDrive download failed. Refresh and try again.".into());}if response.content_length().is_some_and(|size|size>LIMIT){return Err("Download exceeds the 100 MB limit. Use Open in browser.".into());}
  let mut bytes=vec![];response.take(LIMIT+1).read_to_end(&mut bytes).map_err(|_|"Download interrupted; nothing was saved")?;if bytes.len() as u64>LIMIT{return Err("Download exceeds the 100 MB limit".into());}data=Some(bytes);break;
 }
 let bytes=data.ok_or("Too many download redirects")?;
 if deletion::own_id(&mut|m,p,b|graph_operation_request(&state,m,p,b))?!=own_id{return Err("Account changed; nothing was saved.".into());}
 let temp=destination.with_file_name(format!(".taut-download-{}",random_urlsafe()));
 let result=(||{let mut file=std::fs::OpenOptions::new().write(true).create_new(true).open(&temp)?;file.write_all(&bytes)?;file.sync_all()?;drop(file);durable_file::replace(&temp,&destination)})();
 if result.is_err(){let _=std::fs::remove_file(&temp);return Err("File could not be saved to the chosen location.".into());}Ok(true)
}).await}

#[tauri::command]
async fn mail_permission(state:State<'_,AuthState>)->Result<bool,String>{let state=AuthState(state.0.clone());background_read(move||Ok(scope_has(&collaboration_scopes(&state)?,"Mail.Read"))).await}
#[tauri::command]
async fn mail_page(state:State<'_,AuthState>,query:mail::Query)->Result<Value,String>{let state=AuthState(state.0.clone());background_read(move||{let permitted=scope_has(&collaboration_scopes(&state)?,"Mail.Read");mail::page(&query,permitted,&mut|path|mail_request(&state,path))}).await}
#[tauri::command]
async fn mail_attachment(state:State<'_,AuthState>,message_id:String,attachment_id:String)->Result<Value,String>{let state=AuthState(state.0.clone());background_read(move||{let permitted=scope_has(&collaboration_scopes(&state)?,"Mail.Read");mail::attachment(&message_id,&attachment_id,permitted,&mut|path|mail_request(&state,path))}).await}
#[tauri::command]
async fn mail_external_image(url:String,allow_intranet:Option<bool>)->Result<String,String>{background_read(move||mail_images::load(&url,allow_intranet.unwrap_or(false))).await}
#[tauri::command]
async fn mail_save_attachment(state:State<'_,AuthState>,message_id:String,attachment_id:String)->Result<bool,String>{let state=AuthState(state.0.clone());background_read(move||{
 let permitted=scope_has(&collaboration_scopes(&state)?,"Mail.Read");
 let file=mail::attachment(&message_id,&attachment_id,permitted,&mut|path|mail_request(&state,path))?;
 #[cfg(target_os="macos")]{
  let name=file["name"].as_str().unwrap_or("attachment").chars().filter(|c|!c.is_control()&&!"/:\\".contains(*c)).take(180).collect::<String>();
  let script="on run argv\ntry\nset destination to choose file name with prompt \"Save mail attachment\" default name (item 1 of argv)\nreturn POSIX path of destination\non error number -128\nreturn \"\"\nend try\nend run";
  let output=std::process::Command::new("osascript").args(["-e",script,"--",if name.is_empty(){"attachment"}else{&name}]).output().map_err(|_|"Save dialog unavailable")?;
  if !output.status.success(){return Err("Save dialog could not complete".into());}
  let path=String::from_utf8(output.stdout).map_err(|_|"Save destination unavailable")?;let path=path.trim_end_matches(['\r','\n']);if path.is_empty(){return Ok(false);}
  let bytes=base64::engine::general_purpose::STANDARD.decode(file["base64"].as_str().ok_or("Attachment unavailable")?).map_err(|_|"Attachment could not be decoded")?;
  std::fs::write(path,bytes).map_err(|_|"Attachment could not be saved to that location")?;Ok(true)
 }
 #[cfg(target_os="windows")]{
  let name=save_attachment::suggested_name(file["name"].as_str().unwrap_or("attachment"));
  let Some(path)=rfd::FileDialog::new().set_title("Save mail attachment").set_file_name(&name).save_file() else{return Ok(false);};
  let bytes=base64::engine::general_purpose::STANDARD.decode(file["base64"].as_str().ok_or("Attachment unavailable")?).map_err(|_|"Attachment could not be decoded")?;
  std::fs::write(path,bytes).map_err(|_|"Attachment could not be saved to that location")?;Ok(true)
 }
 #[cfg(not(any(target_os="macos",target_os="windows"))) ]{let _=file;Err("Saving mail attachments is not supported on this platform yet. Open the message in Outlook.".into())}
 }).await}
// Graph action POSTs without payloads still need explicit HTTP message framing.
fn graph_operation_payload(request:reqwest::blocking::RequestBuilder,method:&reqwest::Method,body:Option<Value>)->reqwest::blocking::RequestBuilder {
    if let Some(body)=body {request.json(&body)}
    else if *method==reqwest::Method::POST {request.header(reqwest::header::CONTENT_LENGTH,"0")}
    else {request}
}
fn graph_operation_request(state:&AuthState,method:reqwest::Method,path:&str,body:Option<Value>)->Result<groups::Reply,String>{
    graph_operation_with_token(&get_access_token(state)?,method,path,body)
}
fn graph_operation_with_token(token:&str,method:reqwest::Method,path:&str,body:Option<Value>)->Result<groups::Reply,String>{
    let client=Client::builder().timeout(Duration::from_secs(30)).redirect(reqwest::redirect::Policy::none()).build().map_err(|_|"Microsoft 365 HTTP client unavailable")?;
    let message_read=method==reqwest::Method::GET && path.contains("/messages/");
    let request=client.request(method.clone(),format!("https://graph.microsoft.com/v1.0{path}")).bearer_auth(token);
    let request=if message_read {request.header("Prefer","include-unknown-enum-members")}else{request};
    let request=graph_operation_payload(request,&method,body);
    let response=request.send().map_err(|_|"Microsoft 365 operation was not confirmed. Refresh and check Teams before retrying")?;
    let status=response.status().as_u16();
    let body=if (200..300).contains(&status){
        let bytes=response.bytes().map_err(|_|"Microsoft 365 response unreadable; check Teams before retrying")?;
        if bytes.is_empty(){Value::Null}else{serde_json::from_slice(&bytes).map_err(|_|"Microsoft 365 response unreadable; check Teams before retrying")?}
    }else{Value::Null};
    Ok(groups::Reply{status,body})
}
fn group_permission_granted(state:&AuthState)->Result<bool,String>{
    get_access_token(state)?;
    let guard=state.0.lock().map_err(|_|"Authentication state unavailable")?;
    Ok(guard.token.as_ref().map(|token|token.scopes.split_whitespace().any(|s|s.eq_ignore_ascii_case("ChatMember.ReadWrite"))).unwrap_or(false))
}
#[tauri::command]
async fn group_member_permission(state:State<'_,AuthState>)->Result<bool,String>{
    let state=AuthState(state.0.clone());
    tauri::async_runtime::spawn_blocking(move ||group_permission_granted(&state)).await.map_err(|_|"Group permission check stopped")?
}
#[tauri::command]
async fn graph_create_group_chat(state:State<'_,AuthState>,recipients:Vec<String>,topic:String,first_message:String,own_id:String,formatted:Option<bool>)->Result<Value,String>{
    compose_format::body(&first_message,formatted.unwrap_or(false),false)?;
    let state=AuthState(state.0.clone());
    tauri::async_runtime::spawn_blocking(move ||groups::create(&recipients,&topic,&first_message,&own_id,&mut |m,p,b|graph_operation_request(&state,m,p,b)))
        .await.map_err(|_|"Group creation was not confirmed. Check Teams before retrying")?
}
#[tauri::command]
async fn graph_add_group_member(state:State<'_,AuthState>,chat_id:String,recipient:String,history:String)->Result<(),String>{
    let state=AuthState(state.0.clone());
    tauri::async_runtime::spawn_blocking(move ||groups::add(group_permission_granted(&state)?,&chat_id,&recipient,&history,&mut |m,p,b|graph_operation_request(&state,m,p,b)))
        .await.map_err(|_|"Member addition was not confirmed. Refresh members before retrying")?
}
#[tauri::command]
async fn graph_remove_group_member(state:State<'_,AuthState>,chat_id:String,membership_id:String)->Result<(),String>{
    let state=AuthState(state.0.clone());
    tauri::async_runtime::spawn_blocking(move ||groups::remove(group_permission_granted(&state)?,&chat_id,&membership_id,&mut |m,p,b|graph_operation_request(&state,m,p,b)))
        .await.map_err(|_|"Member removal was not confirmed. Check Teams before retrying")?
}
fn chat_write_permission_granted(state:&AuthState)->Result<bool,String>{
    get_access_token(state)?;
    let guard=state.0.lock().map_err(|_|"Authentication state unavailable")?;
    Ok(guard.token.as_ref().map(|token|token.scopes.split_whitespace().any(|s|s.eq_ignore_ascii_case("Chat.ReadWrite"))).unwrap_or(false))
}
#[tauri::command]
async fn chat_write_permission(state:State<'_,AuthState>)->Result<bool,String>{
    let state=AuthState(state.0.clone());
    tauri::async_runtime::spawn_blocking(move ||chat_write_permission_granted(&state)).await.map_err(|_|"Chat permission check stopped")?
}
#[tauri::command]
async fn graph_change_message(state:State<'_,AuthState>,chat_id:String,message_id:String,restore:bool)->Result<(),String>{
    let state=AuthState(state.0.clone());
    tauri::async_runtime::spawn_blocking(move ||deletion::change_message(chat_write_permission_granted(&state)?,&chat_id,&message_id,restore,&mut |m,p,b|graph_operation_request(&state,m,p,b)))
        .await.map_err(|_|"Message change was not confirmed. Check Teams before retrying")?
}
#[tauri::command]
async fn graph_message_status(state:State<'_,AuthState>,chat_id:String,message_id:String)->Result<bool,String>{
    let state=AuthState(state.0.clone());
    tauri::async_runtime::spawn_blocking(move ||deletion::message_status(&chat_id,&message_id,&mut |m,p,b|graph_operation_request(&state,m,p,b)))
        .await.map_err(|_|"Message status check stopped")?
}
#[tauri::command]
async fn graph_set_chat_visibility(state:State<'_,AuthState>,chat_id:String,hidden:bool)->Result<(),String>{
    let state=AuthState(state.0.clone());
    tauri::async_runtime::spawn_blocking(move ||deletion::set_visibility(chat_write_permission_granted(&state)?,&chat_id,hidden,TENANT,&mut |m,p,b|graph_operation_request(&state,m,p,b)))
        .await.map_err(|_|"Visibility change was not confirmed. Check Teams before retrying")?
}
#[tauri::command]
async fn graph_chat_visibility(state:State<'_,AuthState>,chat_id:String)->Result<bool,String>{
    let state=AuthState(state.0.clone());
    tauri::async_runtime::spawn_blocking(move ||deletion::visibility_status(&chat_id,&mut |m,p,b|graph_operation_request(&state,m,p,b)))
        .await.map_err(|_|"Chat visibility check stopped")?
}
#[tauri::command]
async fn graph_mark_chat_unread(state:State<'_,AuthState>,chat_id:String)->Result<(),String>{
    let state=AuthState(state.0.clone());
    tauri::async_runtime::spawn_blocking(move ||{
        let token=get_access_token(&state)?;
        let permitted=state.0.lock().map_err(|_|"Authentication state unavailable")?.token.as_ref()
            .is_some_and(|current|current.access==token&&scope_has(&current.scopes,"Chat.ReadWrite"));
        // Identity verification and the write share one token snapshot even if
        // the user signs out or changes accounts while the request is pending.
        read_state::mark_unread(permitted,&chat_id,TENANT,&mut |m,p,b|graph_operation_with_token(&token,m,p,b))
    }).await.map_err(|_|"Unread status was not confirmed. Refresh and check Teams before retrying.")?
}
#[tauri::command]
async fn graph_mark_chat_read(state:State<'_,AuthState>,chat_id:String,message_id:String)->Result<bool,String>{
    let state=AuthState(state.0.clone());
    tauri::async_runtime::spawn_blocking(move ||read_state::mark_read(chat_write_permission_granted(&state)?,&chat_id,&message_id,TENANT,&mut |m,p,b|graph_operation_request(&state,m,p,b))).await.map_err(|_|"Read-state update was not confirmed. Refresh before retrying.")?
}
#[tauri::command]
async fn graph_change_reaction(state:State<'_,AuthState>,chat_id:String,message_id:String,emoji:String,remove:bool)->Result<(),String>{
    let state=AuthState(state.0.clone());
    tauri::async_runtime::spawn_blocking(move ||reaction_ops::change(chat_write_permission_granted(&state)?,&chat_id,&message_id,&emoji,remove,&mut |m,p,b|graph_operation_request(&state,m,p,b))).await.map_err(|_|"Reaction change was not confirmed. Refresh status before retrying.")?
}
#[tauri::command]
async fn graph_reaction_state(state:State<'_,AuthState>,chat_id:String,message_id:String)->Result<Vec<String>,String>{
    let state=AuthState(state.0.clone());
    tauri::async_runtime::spawn_blocking(move ||reaction_ops::status(&chat_id,&message_id,&mut |m,p,b|graph_operation_request(&state,m,p,b))).await.map_err(|_|"Reaction status could not be refreshed")?
}
// Side effect: creates or returns a 1:1 chat. Only explicit first-message Send may call this.
#[tauri::command]
fn graph_create_chat(state: State<'_, AuthState>, recipient: String, own_id: String, first_message: String, formatted: Option<bool>) -> Result<Value, String> {
    compose_format::body(&first_message,formatted.unwrap_or(false),false)?;
    create_chat_with(&recipient, &own_id, &first_message, |method, endpoint, payload| {
        let token = get_access_token(&state)?;
        let request = http_client()?.request(method, format!("https://graph.microsoft.com/v1.0{endpoint}"))
            .bearer_auth(token);
        let request = if let Some(body) = payload { request.json(body) } else { request };
        let response = request.send().map_err(|_| "Graph request was not confirmed. Refresh your chat list before retrying".to_string())?;
        if !response.status().is_success() {
            return Err(format!("Graph returned HTTP {}. Refresh your chat list before retrying.", response.status()));
        }
        response.json().map_err(|_| "Graph response unreadable; refresh your chat list before retrying".into())
    })
}

// Inject the request boundary so safety tests never contact Microsoft 365.
fn create_chat_with(
    recipient: &str, own_id: &str, first_message: &str,
    mut request: impl FnMut(reqwest::Method, &str, Option<&Value>) -> Result<Value, String>,
) -> Result<Value, String> {
    compose_format::body(first_message,false,false)?;
    let recipient = recipient.trim();
    let valid_guid = recipient.len() == 36 && recipient.chars().all(|c| c.is_ascii_hexdigit() || c == '-');
    let valid_upn = recipient.len() <= 254 && recipient.contains('@') && !recipient.chars().any(|c| c.is_whitespace() || c == '\'' || c == '"' || c == '/');
    if !(valid_guid || valid_upn) { return Err("Choose a coworker or enter a valid work email".into()); }
    if own_id.len() < 8 || own_id.len() > 100 || !own_id.chars().all(|c| c.is_ascii_hexdigit() || c == '-') {
        return Err("Invalid signed-in user identifier".into());
    }
    // Resolve signed-in identity from Graph rather than trusting an identifier from the UI.
    let me = request(reqwest::Method::GET, "/me?$select=id", None)?;
    let me_id = me["id"].as_str().ok_or("Missing current user ID")?;
    if !me_id.eq_ignore_ascii_case(&own_id) { return Err("Signed-in identity mismatch".into()); }
    if recipient.eq_ignore_ascii_case(me_id) { return Err("A one-on-one chat needs another participant".into()); }
    // Resolve email aliases too, so typing one's own email cannot bypass self-chat protection.
    let encoded: String = url::form_urlencoded::byte_serialize(recipient.as_bytes()).collect();
    let user = request(reqwest::Method::GET, &format!("/users/{encoded}?$select=id"), None)?;
    let recipient = user["id"].as_str().ok_or("Missing recipient ID")?;
    if recipient.eq_ignore_ascii_case(me_id) { return Err("A one-on-one chat needs another participant".into()); }
    let base = "https://graph.microsoft.com/v1.0/users";
    let recipient_ref = format!("{base}('{}')", recipient.replace("'", ""));
    let self_ref = format!("{base}('{}')", me_id);
    let payload = serde_json::json!({
      "chatType":"oneOnOne",
      "members":[
        {"@odata.type":"#microsoft.graph.aadUserConversationMember","roles":["owner"],"user@odata.bind":self_ref},
        {"@odata.type":"#microsoft.graph.aadUserConversationMember","roles":["owner"],"user@odata.bind":recipient_ref}
      ]
    });
    request(reqwest::Method::POST, "/chats", Some(&payload))
}
// Only a message-owned hosted content ID is accepted; never fetch an arbitrary URL.
#[tauri::command]
async fn graph_hosted_image(state: State<'_, AuthState>, chat_id: String, message_id: String, content_id: String) -> Result<String, String> {
    let state=AuthState(state.0.clone());
    background_read(move||{
    if chat_id.is_empty() || message_id.is_empty() || content_id.is_empty() || chat_id.len()>512 || message_id.len()>512 || content_id.len()>1024 {
        return Err("Invalid image identifier".into());
    }
    let enc = |id: &str| -> String { url::form_urlencoded::byte_serialize(id.as_bytes()).collect() };
    let endpoint = format!("https://graph.microsoft.com/v1.0/chats/{}/messages/{}/hostedContents/{}/$value", enc(&chat_id), enc(&message_id), enc(&content_id));
    let response = http_client()?.get(endpoint).bearer_auth(get_access_token(&state)?).send()
        .map_err(|_| "Image request failed".to_string())?;
    if !response.status().is_success() { return Err(format!("Image unavailable (Graph HTTP {})", response.status())); }
    let mime = response.headers().get(reqwest::header::CONTENT_TYPE).and_then(|v| v.to_str().ok()).unwrap_or("").split(';').next().unwrap_or("").trim().to_ascii_lowercase();
    if !matches!(mime.as_str(), "image/png" | "image/jpeg" | "image/gif" | "image/webp") { return Err("Unsupported image type".into()); }
    if response.content_length().unwrap_or(0) > 8*1024*1024 { return Err("Image too large (8 MB limit)".into()); }
    let bytes = response.bytes().map_err(|_| "Could not read image".to_string())?;
    if bytes.len() > 8*1024*1024 { return Err("Image too large (8 MB limit)".into()); }
    use base64::engine::general_purpose::STANDARD;
    Ok(format!("data:{};base64,{}", mime, STANDARD.encode(bytes)))
    }).await
}
#[tauri::command]
async fn sign_out(state: State<'_, AuthState>, uploads: State<'_, attachments::AttachmentState>,notifications:State<'_,notifications::State>,away:State<'_,AwayState>) -> Result<(), String> {
    away.0.lock().map_err(|_|"Away state unavailable")?.suspend();
    notifications.0.lock().map_err(|_|"Notification state unavailable")?.tracker.reset();
    let state=AuthState(state.0.clone());let uploads=uploads.0.clone();let notifications=notifications.0.clone();let away=away.inner().clone();
    tauri::async_runtime::spawn_blocking(move ||{
        let result=state.0.lock().map_err(|_|"Authentication state unavailable")?.logout(&mut auth::SecureVault);
        notifications.lock().map_err(|_|"Notification state unavailable")?.tracker.reset();
        away.0.lock().map_err(|_|"Away state unavailable")?.suspend();
        uploads.lock().map_err(|_|"Attachment state unavailable")?.clear();
        result
    }).await.map_err(|_|"Sign-out stopped; saved credentials may remain")?
}

fn notify_snapshot(app:&tauri::AppHandle,state:&notifications::State,value:&Value,generation:u64){
    let focused=app.get_webview_window("main").map(|w|w.is_focused().unwrap_or(false)&&w.is_visible().unwrap_or(false)).unwrap_or(false);
    let (notices,session,revision)=match state.0.lock(){Ok(mut manager)=>{if manager.tracker.generation!=generation{return;}let settings=manager.settings;let notices=manager.tracker.observe(value,settings,focused);(notices,manager.tracker.session.clone(),manager.revision)},Err(_)=>return};
    for notice in notices{
        if !state.0.lock().map(|manager|manager.settings.enabled&&manager.revision==revision&&manager.tracker.generation==generation&&manager.tracker.session==session).unwrap_or(false){break;}
        if app.notification().builder().id(notice.id).title("TAUT").body(&notice.body).extra("tautSession",&session).show().is_err(){
            if let Ok(mut manager)=state.0.lock(){manager.error=Some("A notification could not be requested. Check system notification and Focus settings.".into());}
        }
    }
}
#[tauri::command]
fn notification_settings(state:State<'_,notifications::State>)->Result<notifications::Status,String>{Ok(state.0.lock().map_err(|_|"Notification settings unavailable")?.status())}
#[tauri::command]
async fn notification_configure(app:tauri::AppHandle,state:State<'_,notifications::State>,enabled:bool,show_names:bool,mail_enabled:bool)->Result<notifications::Status,String>{
    let state=state.inner().clone();
    tauri::async_runtime::spawn_blocking(move ||{
        if (enabled||mail_enabled)&&app.notification().request_permission().map_err(|_|"Notification permission could not be checked")?!=tauri::plugin::PermissionState::Granted{return Err("Notifications are not available. Check system settings.".into());}
        state.0.lock().map_err(|_|"Notification settings unavailable")?.configure(notifications::Settings{enabled,show_names,mail_enabled})
    }).await.map_err(|_|"Notification preferences could not be updated")?
}
#[tauri::command]
fn notification_view(state:State<'_,notifications::State>,chat_id:Option<String>,at_latest:bool)->Result<(),String>{
    if chat_id.as_ref().map(|id|id.len()>512||id.chars().any(char::is_control)).unwrap_or(false){return Err("Invalid conversation view".into());}
    let mut manager=state.0.lock().map_err(|_|"Notification state unavailable")?;manager.tracker.active_chat=chat_id;manager.tracker.at_latest=at_latest;Ok(())
}
#[tauri::command]
fn notification_take_open(state:State<'_,notifications::State>)->Result<Option<notifications::Target>,String>{Ok(state.0.lock().map_err(|_|"Notification state unavailable")?.tracker.pending_open.take())}
#[tauri::command]
fn notification_test(app:tauri::AppHandle,state:State<'_,notifications::State>)->Result<u64,String>{
    let settings=state.0.lock().map_err(|_|"Notification settings unavailable")?.settings;
    if !settings.enabled&&!settings.mail_enabled{return Err("Enable message or email notifications first".into());}
    static TEST_SEQUENCE:std::sync::atomic::AtomicU64=std::sync::atomic::AtomicU64::new(0);
    let sequence=TEST_SEQUENCE.fetch_add(1,std::sync::atomic::Ordering::Relaxed)+1;
    app.notification().builder().title("TAUT").body(format!("Test notification #{sequence}. Notifications are enabled in TAUT.")).show().map_err(|_|String::from("Test notification could not be requested"))?;
    Ok(sequence)
}
#[tauri::command]
fn calendar_reminder_settings(state:State<'_,reminders::State>)->Result<reminders::Status,String>{Ok(state.0.lock().map_err(|_|"Calendar reminders unavailable")?.status())}
#[tauri::command]
async fn calendar_reminder_configure(state:State<'_,reminders::State>,enabled:bool)->Result<reminders::Status,String>{
 let state=state.inner().clone();background_read(move||{
  state.0.lock().map_err(|_|"Calendar reminders unavailable")?.configure(enabled)
 }).await
}
#[tauri::command]
fn calendar_reminder_take_open(state:State<'_,reminders::State>,notifications:State<'_,notifications::State>)->Result<Option<String>,String>{
 let n=notifications.0.lock().map_err(|_|"Notification state unavailable")?;let mut m=state.0.lock().map_err(|_|"Calendar reminders unavailable")?;
 Ok(m.pending.take().and_then(|(session,own,event)|(m.status().enabled&&n.tracker.session==session&&n.tracker.own.as_deref()==Some(&own)).then_some(event)))
}
#[tauri::command]
fn calendar_reminder_layout(state:State<'_,reminders::State>)->Result<bool,String>{Ok(state.0.lock().map_err(|_|"Calendar reminders unavailable")?.status().compact)}
#[tauri::command]
fn calendar_reminder_compact(state:State<'_,reminders::State>,compact:bool)->Result<reminders::Status,String>{state.0.lock().map_err(|_|"Calendar reminders unavailable")?.compact(compact)}
#[tauri::command]
fn calendar_reminder_corner(state:State<'_,reminders::State>,corner:String)->Result<reminders::Status,String>{state.0.lock().map_err(|_|"Calendar reminders unavailable")?.corner(&corner)}
#[tauri::command]
fn calendar_reminder_preview(app:tauri::AppHandle,state:State<'_,reminders::State>,notifications:State<'_,notifications::State>)->Result<(),String>{
 state.0.lock().map_err(|_|"Calendar reminders unavailable")?.preview(notifications::now());
 sync_reminder_window(&app,state.inner(),notifications.inner());Ok(())
}
#[tauri::command]
fn calendar_reminder_cards(state:State<'_,reminders::State>,notifications:State<'_,notifications::State>)->Result<Vec<Value>,String>{
 let n=notifications.0.lock().map_err(|_|"Notification state unavailable")?;let mut m=state.0.lock().map_err(|_|"Calendar reminders unavailable")?;let now=notifications::now();let mut cards=n.tracker.own.as_deref().map(|own|m.card_views(own,&n.tracker.session,now)).unwrap_or_default();if let Some(preview)=m.preview_view(now){cards.push(preview);}Ok(cards)
}
#[tauri::command]
async fn calendar_reminder_card_action(app:tauri::AppHandle,auth:State<'_,AuthState>,state:State<'_,reminders::State>,notifications:State<'_,notifications::State>,key:String,action:String)->Result<(),String>{
 if key=="preview"{if action!="dismiss"{return Err("This is a preview, not a real meeting.".into());}state.0.lock().map_err(|_|"Calendar reminders unavailable")?.dismiss_preview();return Ok(());}
 let auth=AuthState(auth.0.clone());let state=state.inner().clone();let notifications=notifications.inner().clone();
 background_read(move||{
  if !["dismiss","snooze","open","join"].contains(&action.as_str()){return Err("Unknown reminder action".into());}
  let(own,session,target)={let n=notifications.0.lock().map_err(|_|"Notification state unavailable")?;let own=n.tracker.own.clone().ok_or("Reconnect Microsoft 365")?;let session=n.tracker.session.clone();let target=state.0.lock().map_err(|_|"Calendar reminders unavailable")?.card_target(&key,&own,&session)?;(own,session,target)};
  if action=="open"&&app.get_webview_window("main").is_none(){return Err("Reopen TAUT’s main window to view this meeting.".into());}
  let current=if action=="open"||action=="join"{
   let token=get_access_token(&auth)?;let(status,me)=meeting_request(&token,"GET","/me?$select=id",Value::Null)?;if status!=200||me["id"]!=own{return Err("Reminder account changed".into());}
   let event=calendar::event(&target.id,&mut |path|meeting_request(&token,"GET",path,Value::Null))?;
   if event["isCancelled"]==true||reminders::instant(&event["start"])!=Some(target.start){return Err("This meeting changed. Open Calendar to review its current details.".into());}Some(event)
  }else{None};
  let n=notifications.0.lock().map_err(|_|"Notification state unavailable")?;if n.tracker.session!=session||n.tracker.own.as_deref()!=Some(&own){return Err("Reminder account changed".into());}
  let mut m=state.0.lock().map_err(|_|"Calendar reminders unavailable")?;
  m.card_target(&key,&own,&session)?;
  if action=="join"{let url=reminders::join_url(current.as_ref().unwrap()).ok_or("No verified Teams link is available")?;app.opener().open_url(url,None::<&str>).map_err(|_|"Teams could not be opened")?;m.card_action(&key,&own,&session,"dismiss",notifications::now())?;}else{m.card_action(&key,&own,&session,&action,notifications::now())?;}
  if action=="open"{if let Some(window)=app.get_webview_window("main"){#[cfg(desktop)] { let _=window.unminimize(); }let _=window.show();let _=window.set_focus();}}
  Ok(())
 }).await
}
#[cfg(desktop)]
fn sync_reminder_window(app:&tauri::AppHandle,state:&reminders::State,notifications:&notifications::State){
 let handle=app.clone();let state=state.clone();let notifications=notifications.clone();
 let _=app.run_on_main_thread(move||{
  let Ok(n)=notifications.0.lock()else{return;};let Ok(mut m)=state.0.lock()else{return;};
  let now=notifications::now();let mut cards=n.tracker.own.as_deref().map(|own|m.card_views(own,&n.tracker.session,now)).unwrap_or_default();if let Some(preview)=m.preview_view(now){cards.push(preview);}
  if cards.is_empty(){if let Some(w)=handle.get_webview_window("reminders"){let _=w.hide();}return;}
  let status=m.status();let corner=status.corner;let compact=status.compact;drop(m);drop(n);
  let w=match handle.get_webview_window("reminders"){Some(w)=>w,None=>match tauri::WebviewWindowBuilder::new(&handle,"reminders",tauri::WebviewUrl::App("index.html?surface=reminders".into())).title("TAUT reminders").inner_size(400.0,500.0).resizable(false).decorations(false).always_on_top(true).visible_on_all_workspaces(true).skip_taskbar(true).focused(false).visible(false).build(){Ok(w)=>w,Err(_)=>{if let Ok(mut m)=state.0.lock(){m.error=Some("The reminder window could not be opened.".into());}return;}}};
  let monitor=handle.get_webview_window("main").and_then(|main|main.current_monitor().ok().flatten()).or_else(||w.primary_monitor().ok().flatten());
  if let Some(monitor)=monitor{let area=monitor.work_area();let(x,y,width,height)=reminders::placement_with_layout(area.position.x,area.position.y,area.size.width,area.size.height,monitor.scale_factor(),&corner,cards.len(),compact);let _=w.set_size(tauri::PhysicalSize::new(width,height));let _=w.set_position(tauri::PhysicalPosition::new(x,y));}

  if !w.is_visible().unwrap_or(false){let _=w.show();}
 });
}
// Floating reminder windows are desktop-only. Mobile reminder presentation
// needs its own lifecycle and UI rather than desktop window APIs.
#[cfg(mobile)]
fn sync_reminder_window(_app:&tauri::AppHandle,_state:&reminders::State,_notifications:&notifications::State){}
fn scan_calendar_reminders(_app:&tauri::AppHandle,auth:&AuthState,notifications:&notifications::State,state:&reminders::State)->Result<(),String>{
 {let mut m=state.0.lock().map_err(|_|"Calendar reminders unavailable")?;if !m.status().enabled{return Ok(());}m.last_check=Some(notifications::now());m.summary="Checking Outlook reminders…".into();}
 let (own,session)={let n=notifications.0.lock().map_err(|_|"Notification state unavailable")?;let Some(own)=n.tracker.own.clone()else{state.0.lock().map_err(|_|"Calendar reminders unavailable")?.summary="Waiting for a connected Microsoft 365 account.".into();return Ok(());};(own,n.tracker.session.clone())};
 let scopes=collaboration_scopes(auth)?;let permitted=scope_has(&scopes,"Calendars.Read")||scope_has(&scopes,"Calendars.ReadWrite");
 let token=get_access_token(auth)?;
 let mut request=|path:&str|meeting_request(&token,"GET",path,Value::Null);
 let due=reminders::candidates(notifications::now(),permitted,&own,&mut request)?;
 let due_count=due.len();let mut duplicates=0;let mut skipped=0;let mut requested=0;
 for item in due{
  let now=notifications::now();if item.fire<now-120000{continue;}
  if state.0.lock().map_err(|_|"Calendar reminders unavailable")?.seen(&own,&item){duplicates+=1;continue;}
  let Some(event)=reminders::verified(&item,&mut request)else{skipped+=1;continue;};
  let now=notifications::now();if item.start<now-120000||item.fire<now-120000{continue;}
  // Serialize delivery with account reset so an in-flight old-account read
  // cannot display a banner after sign-out or account replacement.
  let n=notifications.0.lock().map_err(|_|"Notification state unavailable")?;
  if n.tracker.session!=session||n.tracker.own.as_deref()!=Some(&own){return Ok(());}
  let mut m=state.0.lock().map_err(|_|"Calendar reminders unavailable")?;
  if !m.status().enabled{return Ok(());}if m.seen(&own,&item){duplicates+=1;continue;}
  m.queue_card(&own,&session,&item,event,now)?;
  m.last_request=Some(now);requested+=1;
 }
 // Refresh persisted/snoozed cards against the current occurrence before displaying.
 let pending={let mut m=state.0.lock().map_err(|_|"Calendar reminders unavailable")?;m.bind_cards(&session);m.pending_cards(&own)};
 for(key,pending)in pending{
  let current=calendar::event(&pending.id,&mut request);
  let event=match current{Ok(e)=>Some(e),Err(error)=>{if error.contains("HTTP 404"){None}else{continue;}}};
  let event=event.filter(|e|e["isCancelled"]==false&&e["isReminderOn"]==true&&e["responseStatus"]["response"]!="declined"&&reminders::instant(&e["start"])==Some(pending.start)&&reminders::instant(&e["end"]).is_some_and(|end|end>notifications::now()));
  let n=notifications.0.lock().map_err(|_|"Notification state unavailable")?;if n.tracker.session!=session||n.tracker.own.as_deref()!=Some(&own){return Ok(());}
  state.0.lock().map_err(|_|"Calendar reminders unavailable")?.update_card(&key,event,notifications::now())?;
 }
 let mut m=state.0.lock().map_err(|_|"Calendar reminders unavailable")?;m.error=None;m.summary=format!("Due: {due_count} · Prepared: {requested} · Already prepared: {duplicates} · Changed/unavailable: {skipped}.");Ok(())
}
fn setup_calendar_reminders(app:&mut tauri::App){
 let state=app.state::<reminders::State>().inner().clone();let notifications=app.state::<notifications::State>().inner().clone();let auth=AuthState(app.state::<AuthState>().0.clone());let handle=app.handle().clone();
 std::thread::spawn(move||{let mut next=Instant::now();loop{std::thread::sleep(Duration::from_secs(1));sync_reminder_window(&handle,&state,&notifications);if Instant::now()<next{continue;}next=Instant::now()+Duration::from_secs(30);if let Err(error)=scan_calendar_reminders(&handle,&auth,&notifications,&state){if error.contains("429"){next=Instant::now()+Duration::from_secs(60);}if let Ok(mut m)=state.0.lock(){m.error=Some(error);}}}});
}
// Fixed read-only Inbox metadata query, bound to one token and verified identity.
fn scan_mail_notifications(app:&tauri::AppHandle,auth:&AuthState,state:&notifications::State,generation:u64,own:&str)->Result<(),String>{
    let revision={let manager=state.0.lock().map_err(|_|"Notification state unavailable")?;if !manager.settings.mail_enabled||manager.tracker.generation!=generation{return Ok(());}manager.revision};
    if !scope_has(&collaboration_scopes(auth)?,"Mail.Read"){return Err("Email notifications need Mail.Read consent and a fresh sign-in.".into());}
    let token=get_access_token(auth)?;
    let client=Client::builder().timeout(Duration::from_secs(30)).redirect(reqwest::redirect::Policy::none()).build().map_err(|_|"Mail notification client unavailable")?;
    let mut read=|path:&str|->Result<Value,String>{
        let response=mailbox_transport::read(&client,&format!("https://graph.microsoft.com/v1.0{path}"),&token)?;
        if response.status().as_u16()!=200{return Err(format!("Email notification monitoring paused (HTTP {}).",response.status().as_u16()));}
        let mut bytes=vec![];response.take(262145).read_to_end(&mut bytes).map_err(|_|"Email notification response unreadable")?;
        if bytes.len()>262144{return Err("Email notification response exceeded its limit".into());}
        serde_json::from_slice(&bytes).map_err(|_|"Invalid email notification response".into())
    };
    let value=notifications::mail_snapshot(own,&mut read)?;
    let (notices,session)={let mut manager=state.0.lock().map_err(|_|"Notification state unavailable")?;
        if manager.revision!=revision||manager.tracker.generation!=generation||manager.tracker.own.as_deref()!=Some(own)||!manager.settings.mail_enabled{return Ok(());}
        let notices=manager.tracker.observe_mail(&value,true);(notices,manager.tracker.session.clone())};
    for notice in notices{
        if !state.0.lock().map(|m|m.settings.mail_enabled&&m.revision==revision&&m.tracker.generation==generation&&m.tracker.session==session).unwrap_or(false){break;}
        app.notification().builder().id(notice.id).title("TAUT").body(notice.body).extra("tautSession",&session).show().map_err(|_|"Email notification could not be requested")?;
    }
    Ok(())
}
fn setup_notifications(app:&mut tauri::App)->Result<(),Box<dyn std::error::Error>>{
    let path=app.path().app_config_dir().ok().map(|p|p.join("notifications.json"));
    let state=notifications::State(std::sync::Arc::new(Mutex::new(notifications::Manager::load(path))));app.manage(state.clone());
    let reminders=reminders::State(std::sync::Arc::new(Mutex::new(reminders::Manager::load(app.path().app_config_dir().ok().map(|p|p.join("calendar-reminders.json"))))));app.manage(reminders.clone());
    let handle=app.handle().clone();let click_state=state.clone();let click_handle=handle.clone();
    app.notification().on_action(move |action|{
        if action.action_id()!="tap"{return;}
        let note=action.notification();
        let opened=note.and_then(|note|click_state.0.lock().ok().and_then(|mut manager|{if note.extra().get("tautSession").and_then(Value::as_str)!=Some(manager.tracker.session.as_str()){return None;}manager.tracker.click(note.id())}));
        // Activation must work for test banners and stale destinations too.
        let activate=click_handle.clone();
        let _=click_handle.run_on_main_thread(move ||{
            if let Some(window)=activate.get_webview_window("main"){
                #[cfg(desktop)] { let _=window.unminimize(); }
                let _=window.show();let _=window.set_focus();
                if opened.is_some(){let _=window.emit("taut-notification-open",());}
            }
        });
    })?;
    let auth=AuthState(app.state::<AuthState>().0.clone());
    std::thread::spawn(move ||{
        let mut next=Instant::now()+Duration::from_secs(30);
        loop{
            std::thread::sleep(Duration::from_secs(1));if Instant::now()<next{continue;}
            let focused=handle.get_webview_window("main").map(|w|w.is_visible().unwrap_or(false)&&w.is_focused().unwrap_or(false)).unwrap_or(false);
            let config=state.0.lock().ok().and_then(|manager|manager.tracker.own.clone().map(|own|(manager.tracker.generation,own,manager.settings)));
            next=Instant::now()+Duration::from_secs(30);
            let Some((generation,own,settings))=config else{continue;};
            if settings.enabled&&!focused {
                match graph_get(&auth,CHAT_LIST_PATH,true){Ok(value)=>notify_snapshot(&handle,&state,&value,generation),Err(error)=>{if error.contains("429"){next=Instant::now()+Duration::from_secs(60);}}}
            }
            if settings.mail_enabled {
                if let Err(error)=scan_mail_notifications(&handle,&auth,&state,generation,&own){
                    if error.contains("429"){next=Instant::now()+Duration::from_secs(60);}
                    if let Ok(mut manager)=state.0.lock(){if manager.tracker.generation==generation{manager.error=Some(error);}}
                }
            }
        }
    });
    Ok(())
}

fn reminder_ipc_allowed(window:&str,command:&str)->bool{window=="main"||window=="reminders"&&["calendar_reminder_cards","calendar_reminder_card_action","calendar_reminder_layout"].contains(&command)}
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder=tauri::Builder::default();
    #[cfg(not(feature="demo"))]
    let builder=builder.plugin(tauri_plugin_opener::init()).plugin(tauri_plugin_notification::init());
    builder
        .setup(|app|{
            #[cfg(not(feature="demo"))]
            {setup_notifications(app)?;setup_calendar_reminders(app);setup_away(app);}
            let _=app;
            Ok(())
        })
        .manage(AuthState::default())
        .manage(std::sync::Arc::new(files_upload::State::default()))
        .manage(attachments::AttachmentState::default())
        .invoke_handler({let handler:fn(tauri::ipc::Invoke)->bool=tauri::generate_handler![desk_save_copy,channel_search_page,channel_search_open,file_pdf,calendar_group_sources,calendar_person_source,calendar_sources,calendar_source_page,mail_external_image,files_share_review,files_share_send,files_delete_items,files_create_folder,files_upload,files_upload_progress,files_page,files_open,files_download,calendar_reminder_preview,calendar_reminder_layout,calendar_reminder_compact,app_icon::app_icon_accent,calendar_reminder_corner,calendar_reminder_cards,calendar_reminder_card_action,calendar_reminder_settings,calendar_reminder_configure,calendar_reminder_take_open,calendar_manage_read,calendar_manage,mail_unread,calendar_rooms,calendar_availability,calendar_online_support,calendar_create,calendar_response_permission,calendar_event,calendar_response,calendar_permission,calendar_page,mail_write_permission,mail_set_read,mail_move_deleted,people_page,people_profile,mail_send_permission,mail_send_new,mail_permission,mail_page,mail_attachment,mail_save_attachment,away_settings,away_configure,away_watch_channel,collaboration_roster,collaboration_member_change,collaboration_permissions,graph_presence,graph_set_presence,graph_send_channel, graph_reply_with_quote, graph_chat_message, teams_permissions, graph_teams_page, notification_settings, notification_configure, notification_view, notification_take_open, notification_test, graph_change_reaction, graph_reaction_state, graph_mark_chat_read, graph_mark_chat_unread, sign_in, sign_out, restore_session, auth_persistence_status, graph_profile, graph_chats, graph_chat_members, graph_search_users, graph_messages, graph_send_message, graph_create_chat, graph_hosted_image, attachment_permission, graph_prepare_attachment, graph_send_attachments, group_member_permission, graph_create_group_chat, graph_add_group_member, graph_remove_group_member, graph_event_names, chat_write_permission, graph_change_message, graph_message_status, graph_set_chat_visibility, graph_chat_visibility];move |invoke:tauri::ipc::Invoke|{if cfg!(feature="demo"){invoke.resolver.reject("Native operations are disabled in TAUT Demo");return true;}if !reminder_ipc_allowed(invoke.message.webview_ref().label(),invoke.message.command()){invoke.resolver.reject("Command unavailable in this window");return true;}handler(invoke)}})
        .run(tauri::generate_context!())
        .expect("error while running TAUT desktop");
}

#[cfg(test)]
mod tests {
    #[test]fn reminder_window_cannot_invoke_auth_mail_chat_or_opener_commands(){for command in ["files_share_review","files_share_send","files_delete_items","files_page","files_open","files_download","sign_in","graph_send_message","mail_send_new","calendar_create","plugin:opener|open_url","calendar_reminder_configure"]{assert!(!super::reminder_ipc_allowed("reminders",command));assert!(super::reminder_ipc_allowed("main",command));}for command in ["calendar_reminder_cards","calendar_reminder_card_action"]{assert!(super::reminder_ipc_allowed("reminders",command));}assert!(!super::reminder_ipc_allowed("other","calendar_reminder_cards"));}

    #[test]
    fn recurring_request_keeps_named_zone_and_requests_utc_response(){
        let body=serde_json::json!({"start":{"dateTime":"2026-11-23T09:00:00","timeZone":"America/New_York"},"recurrence":{"range":{"recurrenceTimeZone":"America/New_York"}}});
        let request=super::meeting_request_builder(&reqwest::blocking::Client::new(),"mock-token","POST","/me/events",&body).build().unwrap();
        assert_eq!(request.headers()["Prefer"],"outlook.timezone=\"UTC\"");
        let sent:serde_json::Value=serde_json::from_slice(request.body().unwrap().as_bytes().unwrap()).unwrap();
        assert_eq!(sent,body);
    }
    #[test]
    fn refresh_does_not_silently_request_new_mail_scopes(){
        let form=super::refresh_form("mock-refresh");
        assert_eq!(form.iter().map(|(key,_)|*key).collect::<Vec<_>>(),vec!["client_id","grant_type","refresh_token"]);
        assert!(!form.iter().any(|(key,_)|*key=="scope"));
    }

    use super::*;
    const ME: &str = "11111111-1111-1111-1111-111111111111";
    const OTHER: &str = "22222222-2222-2222-2222-222222222222";

    #[test]
    fn blocking_reads_run_off_the_calling_thread(){
        let caller=std::thread::current().id();
        let worker=tauri::async_runtime::block_on(background_read(||Ok(std::thread::current().id()))).unwrap();
        assert_ne!(caller,worker);
        let error=tauri::async_runtime::block_on(background_read(||Err::<(),String>("mock failure".into()))).unwrap_err();
        assert_eq!(error,"mock failure");
    }
    #[test]
    fn message_read_requests_include_system_event_preference_without_sending() {
        let client=http_client().unwrap();
        let request=graph_read_builder(&client,"mock-token".into(),"/chats/chat/messages?$top=50",true).build().unwrap();
        assert_eq!(request.method(),reqwest::Method::GET);
        assert_eq!(request.headers().get("Prefer").unwrap(),"include-unknown-enum-members");
        let normal=graph_read_builder(&client,"mock-token".into(),"/me",false).build().unwrap();
        assert!(normal.headers().get("Prefer").is_none());
    }
    #[test]
    fn participant_name_lookup_is_bounded_and_skips_foreign_tenants() {
        let people=vec![EventPerson{id:ME.into(),tenant_id:None},EventPerson{id:ME.into(),tenant_id:None},EventPerson{id:OTHER.into(),tenant_id:Some("foreign-tenant".into())}];
        let mut calls=0;
        let names=event_names_with(&people,|_|{calls+=1;Ok(Some("Test Person".into()))}).unwrap();
        assert_eq!(calls,1);assert_eq!(names.as_array().unwrap().len(),1);
        assert!(event_names_with(&[EventPerson{id:"invalid".into(),tenant_id:None}],|_|panic!()).is_err());
    }
    #[test]
    fn group_membership_permission_requires_the_exact_delegated_grant() {
        let state=AuthState::default();
        for (scope, expected) in [("Chat.Read",false),("ChatMember.Read",false),("ChatMember.ReadWrite.All",false),("Chat.Read ChatMember.ReadWrite",true)] {
            store_token(&state,serde_json::json!({"access_token":"mock-token","scope":scope,"expires_in":3600})).unwrap();
            assert_eq!(group_permission_granted(&state).unwrap(),expected);
        }
    }
    #[test]
    fn chat_list_requests_latest_previews_in_message_order_without_writing() {
        let request=graph_read_builder(&Client::new(),"mock-token".into(),CHAT_LIST_PATH,true).build().unwrap();
        assert_eq!(request.method(),reqwest::Method::GET);
        let query:std::collections::HashMap<_,_>=request.url().query_pairs().collect();
        assert_eq!(query.get("$expand").map(|s|s.as_ref()),Some("members,lastMessagePreview"));
        assert_eq!(query.get("$orderby").map(|s|s.as_ref()),Some("lastMessagePreview/createdDateTime desc"));
        assert_eq!(request.headers()["Prefer"],"include-unknown-enum-members");
    }
    #[test]
    fn empty_graph_action_posts_have_zero_content_length_without_json_body() {
        let client=Client::new();
        for action in ["softDelete","undoSoftDelete"] {
            let method=reqwest::Method::POST;
            let request=graph_operation_payload(client.request(method.clone(),format!("https://graph.microsoft.com/v1.0/users/mock/chats/mock/messages/mock/{action}")),&method,None).build().unwrap();
            assert_eq!(request.headers()[reqwest::header::CONTENT_LENGTH],"0");
            assert!(request.body().is_none());
            assert!(!request.headers().contains_key(reqwest::header::CONTENT_TYPE));
        }
        // GET and DELETE reads/removals retain their prior framing; JSON actions keep their payload.
        for method in [reqwest::Method::GET,reqwest::Method::DELETE] {
            let request=graph_operation_payload(client.request(method.clone(),"https://graph.microsoft.com/v1.0/mock"),&method,None).build().unwrap();
            assert!(!request.headers().contains_key(reqwest::header::CONTENT_LENGTH));
            assert!(request.body().is_none());
        }
        let method=reqwest::Method::POST;
        let body=serde_json::json!({"user":{"id":"mock","tenantId":"mock"}});
        let request=graph_operation_payload(client.request(method.clone(),"https://graph.microsoft.com/v1.0/mock"),&method,Some(body.clone())).build().unwrap();
        assert_ne!(request.headers().get(reqwest::header::CONTENT_LENGTH).and_then(|v|v.to_str().ok()),Some("0"));
        assert_eq!(serde_json::from_slice::<Value>(request.body().unwrap().as_bytes().unwrap()).unwrap(),body);
    }
    #[test]
    fn message_and_visibility_permission_requires_exact_delegated_grant() {
        let state=AuthState::default();
        for (scope, expected) in [("Chat.Read",false),("Chat.ReadWrite.All",false),("Chat.ManageDeletion.All",false),("Chat.Read Chat.ReadWrite",true)] {
            store_token(&state,serde_json::json!({"access_token":"mock-token","scope":scope,"expires_in":3600})).unwrap();
            assert_eq!(chat_write_permission_granted(&state).unwrap(),expected);
        }
    }
    #[test]
    fn file_permission_stays_in_rust_and_requires_exact_grant() {
        let state=AuthState::default();
        for (scope, expected) in [("User.Read",false),("Files.ReadWrite.All",false),("User.Read Files.ReadWrite",true)] {
            store_token(&state,serde_json::json!({"access_token":"mock-token","scope":scope,"expires_in":3600})).unwrap();
            assert_eq!(attachment_permission_granted(&state).unwrap(),expected);
        }
    }
    #[test]
    fn shared_file_read_grant_does_not_enable_file_writes() {
        assert!(SCOPES.split_whitespace().any(|s|s=="Files.Read.All"));
        assert!(!SCOPES.split_whitespace().any(|s|s=="Files.ReadWrite.All"));
        let state=AuthState::default();
        for (scope,read,write) in [("User.Read",false,false),("Files.Read",true,false),("Files.ReadWrite",true,true),("Files.Read.All",true,false),("Files.ReadWrite Files.Read.All",true,true),("Files.Read.All.Extra",false,false)] {
            store_token(&state,serde_json::json!({"access_token":"mock-token","scope":scope,"expires_in":3600})).unwrap();
            assert_eq!(files_permitted(&state).unwrap(),read);
            assert_eq!(attachment_permission_granted(&state).unwrap(),write);
        }
    }
    #[test]
    fn empty_first_message_never_requests_graph() {
        for text in ["".to_owned(), "   ".to_owned(), "x".repeat(65537)] {
            assert!(create_chat_with(OTHER, ME, &text, |_, _, _| panic!("unexpected Graph request")).is_err());
        }
    }
    #[test]
    fn own_email_alias_never_creates_chat() {
        let mut calls = 0;
        let result = create_chat_with("me@example.com", ME, "Hello", |method, _, _| {
            calls += 1;
            assert_eq!(method, reqwest::Method::GET);
            Ok(serde_json::json!({"id": ME}))
        });
        assert!(result.is_err());
        assert_eq!(calls, 2);
    }
    #[test]
    fn explicit_first_message_creates_only_chat_with_resolved_members() {
        let mut calls = Vec::new();
        let result = create_chat_with("other@example.com", ME, "Hello", |method, endpoint, body| {
            calls.push((method.clone(), endpoint.to_owned()));
            if endpoint == "/me?$select=id" { return Ok(serde_json::json!({"id": ME})); }
            if method == reqwest::Method::GET { return Ok(serde_json::json!({"id": OTHER})); }
            assert_eq!(endpoint, "/chats");
            let body = body.unwrap();
            assert_eq!(body["chatType"], "oneOnOne");
            assert!(body["members"][1]["user@odata.bind"].as_str().unwrap().contains(OTHER));
            assert!(body.get("body").is_none());
            Ok(serde_json::json!({"id": "created"}))
        }).unwrap();
        assert_eq!(result["id"], "created");
        assert_eq!(calls.len(), 3);
        assert_eq!(calls.iter().filter(|(m, _)| *m == reqwest::Method::POST).count(), 1);
    }
    #[test]
    fn failed_creation_is_never_retried() {
        let mut posts = 0;
        assert!(create_chat_with(OTHER, ME, "Hello", |method, endpoint, _| {
            if method == reqwest::Method::POST { posts += 1; return Err("timeout".into()); }
            Ok(serde_json::json!({"id": if endpoint.starts_with("/me?") { ME } else { OTHER }}))
        }).is_err());
        assert_eq!(posts, 1);
    }
}

#[cfg(test)]mod away_dispatch_tests{
 use super::*;use serde_json::json;use reqwest::Method;
 const ME:&str="11111111-1111-1111-1111-111111111111";const OTHER:&str="22222222-2222-2222-2222-222222222222";
 #[test]fn away_dispatch_reserves_once_and_does_not_retry_timeout(){
 let now=notifications::now();let root=std::env::temp_dir().join(format!("taut-dispatch-{}",random_urlsafe()));let mut m=away::Manager::new(Some(root.clone()));m.account(ME);m.configure(away::Config{enabled:true,message:"Away".into(),..Default::default()},now-2000).unwrap();m.last_scan=Some(now-1000);
 let state=AwayState(std::sync::Arc::new(Mutex::new(m)));let msg=json!({"id":"new","createdDateTime":chrono::DateTime::from_timestamp_millis(now-500).unwrap().to_rfc3339(),"messageType":"message","from":{"user":{"id":OTHER}},"body":{"content":"hello"}});let mut writes=0;
 let mut request=|method:Method,path:&str,body:Option<Value>|{if method==Method::POST{writes+=1;assert!(state.0.try_lock().is_err());assert_eq!(path,"/chats/chat/messages");assert!(body.unwrap()["body"]["content"].as_str().unwrap().contains(away::MARKER));return Err("timeout".into());}let value=if path==CHAT_LIST_PATH{json!({"value":[{"id":"chat","chatType":"oneOnOne","lastMessagePreview":msg}]})}else if path.starts_with("/chats/"){json!({"value":[msg]})}else if path.starts_with("/users/"){json!({"id":OTHER,"userPrincipalName":"coworker@example.com"})}else{json!({"id":ME})};Ok(groups::Reply{status:200,body:value})};
 away_scan_with(&state,"ChatMessage.Send",&mut request).unwrap();state.0.lock().unwrap().last_scan=Some(now-1000);away_scan_with(&state,"ChatMessage.Send",&mut request).unwrap();assert_eq!(writes,1);assert_eq!(state.0.lock().unwrap().config.ledger[OTHER],"uncertain");std::fs::remove_dir_all(root).unwrap();
 }
 #[test]fn startup_baseline_never_reads_or_sends(){let mut m=away::Manager::new(None);m.own=Some(ME.into());m.config.enabled=true;let state=AwayState(std::sync::Arc::new(Mutex::new(m)));away_scan_with(&state,"ChatMessage.Send",&mut|_,_,_|panic!("baseline never dispatches")).unwrap();}
}
#[cfg(test)]mod away_routing_tests{
 use super::*;use serde_json::json;use reqwest::Method;
 const ME:&str="11111111-1111-1111-1111-111111111111";const OTHER:&str="22222222-2222-2222-2222-222222222222";
 #[test]fn groups_need_opt_in_and_missing_send_scope_cannot_reserve(){for (groups,scopes,expected)in [(false,"ChatMessage.Send",0),(true,"",0),(true,"ChatMessage.Send",1)]{let now=notifications::now();let root=std::env::temp_dir().join(format!("taut-away-group-{}",random_urlsafe()));let mut m=away::Manager::new(Some(root.clone()));m.account(ME);m.configure(away::Config{enabled:true,message:"Away".into(),groups,..Default::default()},now-2000).unwrap();m.last_scan=Some(now-1000);let state=AwayState(std::sync::Arc::new(Mutex::new(m)));let msg=json!({"id":"new","createdDateTime":chrono::DateTime::from_timestamp_millis(now-500).unwrap().to_rfc3339(),"messageType":"message","from":{"user":{"id":OTHER}},"body":{"content":"hello"}});let mut writes=0;
 away_scan_with(&state,scopes,&mut|method,path,_|{if method==Method::POST{writes+=1;return Ok(groups::Reply{status:201,body:json!({"id":"sent"})});}let value=if path==CHAT_LIST_PATH{json!({"value":[{"id":"chat","chatType":"group","lastMessagePreview":msg}]})}else if path.starts_with("/chats/"){json!({"value":[msg]})}else if path.starts_with("/users/"){json!({"id":OTHER,"userPrincipalName":"coworker@example.com"})}else{json!({"id":ME})};Ok(groups::Reply{status:200,body:value})}).unwrap();assert_eq!(writes,expected);assert_eq!(state.0.lock().unwrap().config.ledger.len(),expected);std::fs::remove_dir_all(root).unwrap();}}
 #[test]fn channel_reply_is_a_thread_reply_and_deduplicates_post_and_reply_author(){let now=notifications::now();let root=std::env::temp_dir().join(format!("taut-away-channel-{}",random_urlsafe()));let mut m=away::Manager::new(Some(root.clone()));m.account(ME);m.configure(away::Config{enabled:true,message:"Away".into(),channels:true,..Default::default()},now-2000).unwrap();m.channels.push(("team".into(),"channel".into()));m.last_scan=Some(now-1000);let state=AwayState(std::sync::Arc::new(Mutex::new(m)));let msg=json!({"id":"root","createdDateTime":chrono::DateTime::from_timestamp_millis(now-500).unwrap().to_rfc3339(),"messageType":"message","from":{"user":{"id":OTHER}},"body":{"content":"hello"}});let mut writes=0;
 away_scan_with(&state,"ChannelMessage.Send",&mut|method,path,_|{if method==Method::POST{writes+=1;assert_eq!(path,"/teams/team/channels/channel/messages/root/replies");return Ok(groups::Reply{status:201,body:json!({"id":"sent","replyToId":"root","from":{"user":{"id":ME}}})});}let value=if path==CHAT_LIST_PATH{json!({"value":[]})}else if path.contains("$expand=replies"){let mut post=msg.clone();post["replies"]=json!([{ "id":"reply","createdDateTime":msg["createdDateTime"],"messageType":"message","from":{"user":{"id":OTHER}},"body":{"content":"second"}}]);json!({"value":[post]})}else if path.starts_with("/users/"){json!({"id":OTHER,"userPrincipalName":"coworker@example.com"})}else if path.starts_with("/me?"){json!({"id":ME})}else if path.ends_with("/messages/root"){msg.clone()}else if path.ends_with("/channels/channel"){json!({"id":"channel","isArchived":false})}else{json!({"id":"team","isArchived":false})};Ok(groups::Reply{status:200,body:value})}).unwrap();assert_eq!(writes,1);std::fs::remove_dir_all(root).unwrap();}
}

#[cfg(test)]mod mail_away_dispatch_tests{
 use super::*;use reqwest::Method;use serde_json::json;
 const ME:&str="11111111-1111-1111-1111-111111111111";const OTHER:&str="22222222-2222-2222-2222-222222222222";
 #[test]fn mail_opt_in_scope_gates_durable_dedup_and_uncertain_results(){
 for (opt_in,scopes,accepted,already_replied,expected) in [(false,"Mail.Read Mail.Send",true,false,0),(true,"Mail.Read",true,false,0),(true,"Mail.Read Mail.Send",true,false,1),(true,"Mail.Read Mail.Send",false,false,1),(true,"Mail.Read Mail.Send",true,true,0)]{
  let now=notifications::now();let root=std::env::temp_dir().join(format!("taut-away-mail-{}",random_urlsafe()));let mut m=away::Manager::new(Some(root.clone()));m.account(ME);m.configure(away::Config{enabled:true,message:"Away now".into(),mail:opt_in,..Default::default()},now-2000).unwrap();m.last_scan=Some(now-1000);if already_replied{m.reserve(OTHER,now-1000).unwrap();m.finish(OTHER,true);}
  let state=AwayState(std::sync::Arc::new(Mutex::new(m)));let time=chrono::DateTime::from_timestamp_millis(now-500).unwrap().to_rfc3339();let mut writes=0;let mut mail_reads=0;
  let mut request=|method:Method,path:&str,body:Option<Value>|{
   if method==Method::POST{writes+=1;assert!(state.0.try_lock().is_err());assert_eq!(path,"/me/messages/new/reply");assert!(body.unwrap().is_string());if !accepted{return Err("timeout".into());}return Ok(groups::Reply{status:202,body:Value::Null});}
   let value=if path==CHAT_LIST_PATH{json!({"value":[]})}else if path=="/me?$select=id"{json!({"id":ME})}else if path.starts_with("/me?$select=id,mail"){json!({"id":ME,"mail":"me@example.com"})}else if path.starts_with("/me/mailFolders"){mail_reads+=1;json!({"value":[{"id":"new","receivedDateTime":time},{"id":"old","receivedDateTime":"2020-01-01T00:00:00Z"}]})}else if path.starts_with("/me/messages/new?"){json!({"id":"new","receivedDateTime":time,"isDraft":false,"from":{"emailAddress":{"address":"alex@example.com"}},"sender":{"emailAddress":{"address":"alex@example.com"}},"toRecipients":[{"emailAddress":{"address":"me@example.com"}}],"replyTo":[],"internetMessageHeaders":[],"subject":"Hello","internetMessageId":"<original@example.com>"})}else if path.starts_with("/users/"){json!({"id":OTHER,"mail":"alex@example.com","userPrincipalName":"alex@example.com"})}else{panic!("unexpected route {path}")};Ok(groups::Reply{status:200,body:value})
  };
  away_scan_with(&state,scopes,&mut request).unwrap();state.0.lock().unwrap().last_scan=Some(now-1000);away_scan_with(&state,scopes,&mut request).unwrap();drop(request);assert_eq!(writes,expected);
  if !opt_in||!scopes.contains("Mail.Send"){assert_eq!(mail_reads,0);}
  let mut restored=away::Manager::new(Some(root.clone()));restored.account(ME);if expected==1{assert_eq!(restored.config.ledger[OTHER],if accepted{"sent"}else{"uncertain"});assert!(!restored.reserve(OTHER,now).unwrap());}std::fs::remove_dir_all(root).unwrap();
 }
 }
}

#[cfg(test)]mod mail_away_transport_tests{use super::*;#[test]fn mime_reply_transport_uses_raw_text(){let request=mail_away_payload(Client::new().post("https://example.test/reply"),"YWJj").build().unwrap();assert_eq!(request.headers()["content-type"],"text/plain");assert_eq!(request.body().unwrap().as_bytes().unwrap(),b"YWJj");}}
