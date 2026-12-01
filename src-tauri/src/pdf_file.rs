//! Read-only PDF source validation. Sharing links are resolved without redemption.
use serde_json::Value;
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine as _};
pub const LIMIT:u64=10*1024*1024;
fn segment(value:&str)->Result<String,String>{if value.is_empty()||value.len()>2048{return Err("Invalid PDF source".into());}Ok(url::form_urlencoded::byte_serialize(value.as_bytes()).collect())}
pub fn chat_item(chat:&str,message:&str,reference:&str,request:&mut dyn FnMut(&str)->Result<(u16,Value),String>)->Result<Value,String>{
 let path=format!("/chats/{}/messages/{}",segment(chat)?,segment(message)?);
 let (status,body)=request(&path)?;if status!=200||!body["deletedDateTime"].is_null(){return Err("This message is unavailable. Refresh the conversation.".into());}
 let refs=body["attachments"].as_array().ok_or("PDF attachment unavailable")?;
 let file=refs.iter().find(|f|f["contentType"]=="reference"&&serde_json::to_string(&serde_json::json!([f["id"].as_str().unwrap_or(""),f["contentUrl"].as_str().unwrap_or("")])).ok().as_deref()==Some(reference)).ok_or("PDF attachment no longer matches this message")?;
 let raw=file["contentUrl"].as_str().ok_or("File link unavailable")?;
 super::files::web_url(raw).ok_or("Unsupported file source. Open this file in Teams.")?;
 let (status,item)=request(&format!("/shares/u!{}/driveItem",URL_SAFE_NO_PAD.encode(raw)))?;
 if status==200{return Ok(item);}
 // Teams also sends direct WebDAV URLs, rather than sharing links. Resolve
 // those against the message sender's drive, then verify the returned file URL.
 // Never infer a UPN by reversing an underscore-normalized personal folder.
 if matches!(status,400|403|404){
  if let (Some(sender),Some(relative))=(body["from"]["user"]["id"].as_str(),personal_file_path(raw)){
   let path=format!("/users/{}/drive/root:/{}?$select=*,webDavUrl",segment(sender)?,relative);
   let (direct_status,direct)=request(&path)?;
   if direct_status==200{
    if ["webDavUrl","webUrl"].iter().any(|key|direct[*key].as_str().is_some_and(|value|same_file_url(raw,value))){return Ok(direct);}
    return Err("PDF source could not be verified. Open the original file in Teams.".into());
   }
   return Err(format!("PDF access unavailable (file lookup HTTP {direct_status}; shared link HTTP {status}). Open the original file in Teams."));
  }
 }
 Err(format!("PDF access unavailable (shared link HTTP {status}). Open the original file in Teams."))
}
fn decoded_path(raw:&str)->Option<(url::Url,String)>{
 let url=url::Url::parse(raw).ok()?;super::files::web_url(raw)?;
 let path=percent_encoding::percent_decode_str(url.path()).decode_utf8().ok()?.into_owned();Some((url,path))
}
fn personal_file_path(raw:&str)->Option<String>{
 let (url,path)=decoded_path(raw)?;
 if !url.host_str()?.ends_with(".sharepoint.com")&&!url.host_str()?.ends_with(".sharepoint.us"){return None;}
 let parts:Vec<_>=path.split('/').collect();
 if parts.len()<5||parts[1]!="personal"||parts[2].is_empty()||parts[3]!="Documents"{return None;}
 let segments=&parts[4..];
 if segments.iter().any(|p|p.is_empty()||matches!(*p,"."|"..")||p.contains('\\')||p.chars().any(char::is_control)){return None;}
 Some(segments.iter().map(|p|url::form_urlencoded::byte_serialize(p.as_bytes()).collect::<String>().replace('+',"%20")).collect::<Vec<_>>().join("/"))
}
fn same_file_url(a:&str,b:&str)->bool{
 match (decoded_path(a),decoded_path(b)){(Some((a,ap)),Some((b,bp)))=>a.origin()==b.origin()&&ap==bp,_=>false}
}
pub fn validate(item:&Value)->Result<(),String>{
 if !item["file"].is_object()||item["remoteItem"].is_object(){return Err("Choose an original PDF file, rather than a shared shortcut.".into());}
 if item["file"]["mimeType"].as_str()!=Some("application/pdf"){return Err("This file is not identified as a PDF. Use Open in browser.".into());}
 if item["size"].as_u64().filter(|n|*n>0&&*n<=LIMIT).is_none(){return Err("PDF previews support files up to 10 MB. Use Download or Open in browser.".into());}Ok(())
}
#[cfg(test)]mod tests{
 use super::*;use serde_json::json;
 #[test]fn metadata_bounds(){for item in [json!({}),json!({"file":{"mimeType":"text/html"},"size":10}),json!({"file":{"mimeType":"application/pdf"},"size":LIMIT+1}),json!({"file":{"mimeType":"application/pdf"},"size":10,"remoteItem":{}})]{assert!(validate(&item).is_err());}assert!(validate(&json!({"file":{"mimeType":"application/pdf"},"size":10})).is_ok());}
 #[test]fn resolves_only_original_message_reference_without_writes(){let raw="https://example.sharepoint.com/Documents/report.pdf";let key=json!(["attachment",raw]).to_string();let mut calls=vec![];let item=chat_item("chat","message",&key,&mut|p|{calls.push(p.to_string());Ok((200,if p.starts_with("/chats/"){json!({"attachments":[{"id":"attachment","contentType":"reference","contentUrl":raw}]})}else{json!({"id":"file"})}))}).unwrap();assert_eq!(item["id"],"file");assert_eq!(calls.len(),2);assert!(calls[1].starts_with("/shares/u!"));assert!(calls[1].ends_with("/driveItem"));}
 #[test]fn stale_reference_never_resolves(){let mut calls=0;assert!(chat_item("chat","message","bad",&mut |_|{calls+=1;Ok((200,json!({"attachments":[]})))}).is_err());assert_eq!(calls,1);}
 #[test]fn direct_teams_url_falls_back_to_verified_sender_file(){
  let raw="https://example-my.sharepoint.com/personal/hannah_example_com/Documents/Microsoft%20Teams%20Chat%20Files/W-9%20Form.pdf";
  let key=json!(["attachment",raw]).to_string();let mut calls=vec![];
  let item=chat_item("chat","message",&key,&mut|path|{calls.push(path.to_string());Ok(if path.starts_with("/chats/"){(200,json!({"from":{"user":{"id":"sender-id"}},"attachments":[{"id":"attachment","contentType":"reference","contentUrl":raw}]}))}else if path.starts_with("/shares/"){(400,Value::Null)}else{assert_eq!(path,"/users/sender-id/drive/root:/Microsoft%20Teams%20Chat%20Files/W-9%20Form.pdf?$select=*,webDavUrl");(200,json!({"id":"pdf","webDavUrl":raw,"file":{"mimeType":"application/pdf"},"size":100}))})}).unwrap();
  assert_eq!(item["id"],"pdf");assert_eq!(calls.len(),3);
 }
 #[test]fn fallback_never_accepts_a_different_owners_same_named_file(){
  let raw="https://example-my.sharepoint.com/personal/hannah/Documents/notes.pdf";let key=json!(["file",raw]).to_string();
  let error=chat_item("chat","message",&key,&mut|path|Ok(if path.starts_with("/chats/"){(200,json!({"from":{"user":{"id":"forwarder"}},"attachments":[{"id":"file","contentType":"reference","contentUrl":raw}]}))}else if path.starts_with("/shares/"){(404,Value::Null)}else{(200,json!({"webDavUrl":"https://example-my.sharepoint.com/personal/forwarder/Documents/notes.pdf"}))})).unwrap_err();assert!(error.contains("could not be verified"));
 }
 #[test]fn direct_paths_preserve_literal_plus_and_reject_unsupported_sources(){
  assert_eq!(personal_file_path("https://example.sharepoint.com/personal/user/Documents/a%2Bb%20%C3%A9.pdf"),Some("a%2Bb%20%C3%A9.pdf".into()));
  for raw in ["https://example.sharepoint.com/_layouts/15/onedrive.aspx?id=file","https://example.sharepoint.com/personal/user/Documents/a%2F..%2Fb.pdf","https://example.sharepoint.com/personal/user/Documents/a%5Cb.pdf","https://evil.test/personal/user/Documents/a.pdf"]{assert!(personal_file_path(raw).is_none());}
 }
 #[test]fn lookup_failure_reports_status_without_source_urls(){
  let raw="https://example.sharepoint.com/a.pdf?secret=hidden";let key=json!(["file",raw]).to_string();let error=chat_item("chat","message",&key,&mut|p|Ok(if p.starts_with("/chats/"){(200,json!({"attachments":[{"id":"file","contentType":"reference","contentUrl":raw}]}))}else{(403,Value::Null)})).unwrap_err();assert!(error.contains("HTTP 403"));assert!(!error.contains("hidden"));assert!(!error.contains("sharepoint"));
 }

}
