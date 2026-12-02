//! Read-only Microsoft Search, followed by exact source revalidation on open.
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use url::Url;
fn identifier(s: &str) -> Result<&str, String> {
    if s.is_empty()
        || s.len() > 512
        || s == "."
        || s == ".."
        || s.chars().any(|c| c.is_control() || "/\\?#".contains(c))
    {
        Err("Invalid channel search identity".into())
    } else {
        Ok(s)
    }
}
fn enc(s: &str) -> String {
    percent_encoding::utf8_percent_encode(s, percent_encoding::NON_ALPHANUMERIC).to_string()
}
#[derive(Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Target {
    pub team_id: String,
    pub channel_id: String,
    pub message_id: String,
    pub root_id: String,
}
fn target(resource: &Value) -> Option<Target> {
    let team = identifier(resource["channelIdentity"]["teamId"].as_str()?).ok()?;
    let channel = identifier(resource["channelIdentity"]["channelId"].as_str()?).ok()?;
    let message = identifier(resource["id"].as_str()?).ok()?;
    // Search may omit webUrl. Keep its source-scoped IDs; open() must still
    // confirm this candidate is a root before displaying any thread.
    let link = resource["webUrl"].as_str().or_else(|| {
        // Some Search responses use webLink for an Outlook URL. It cannot
        // establish a Teams parent; never navigate it or send credentials to it.
        resource["webLink"].as_str().filter(|s| {
            Url::parse(s)
                .ok()
                .is_some_and(|u| u.host_str() == Some("teams.microsoft.com"))
        })
    });
    let Some(link) = link.filter(|s| !s.is_empty()) else {
        let root = resource["replyToId"].as_str().unwrap_or(message);
        identifier(root).ok()?;
        return Some(Target {
            team_id: team.into(),
            channel_id: channel.into(),
            message_id: message.into(),
            root_id: root.into(),
        });
    };
    let url = Url::parse(link).ok()?;
    if url.scheme() != "https"
        || url.host_str() != Some("teams.microsoft.com")
        || url.port_or_known_default() != Some(443)
        || !url.username().is_empty()
        || url.password().is_some()
    {
        return None;
    }
    let parts = url
        .path_segments()?
        .map(|p| {
            percent_encoding::percent_decode_str(p)
                .decode_utf8()
                .ok()
                .map(|s| s.into_owned())
        })
        .collect::<Option<Vec<_>>>()?;
    if parts.len() != 4
        || parts[0] != "l"
        || parts[1] != "message"
        || parts[2] != channel
        || parts[3] != message
    {
        return None;
    }
    let parents = url
        .query_pairs()
        .filter(|(k, _)| k == "parentMessageId")
        .map(|(_, v)| v.into_owned())
        .collect::<Vec<_>>();
    if parents.len() > 1 {
        return None;
    }
    let root = parents.first().map(String::as_str).unwrap_or(message);
    identifier(root).ok()?;
    Some(Target {
        team_id: team.into(),
        channel_id: channel.into(),
        message_id: message.into(),
        root_id: root.into(),
    })
}
pub fn search(
    text: &str,
    offset: u32,
    permitted: bool,
    request: &mut impl FnMut(&Value) -> Result<(u16, Value), String>,
) -> Result<Value, String> {
    if !permitted {
        return Err(
            "Channel search needs ChannelMessage.Read.All consent and a fresh sign-in.".into(),
        );
    }
    let text = text.trim();
    if text.is_empty()
        || text.chars().count() > 500
        || text.chars().any(char::is_control)
        || offset > 975
        || offset % 25 != 0
    {
        return Err("Invalid channel search query or page".into());
    }
    // A literal phrase prevents accidental KQL operators from changing the search scope.
    let phrase = format!("\"{}\"", text.replace('\\', "\\\\").replace('"', "\\\""));
    let (status,body)=request(&json!({"requests":[{"entityTypes":["chatMessage"],"query":{"queryString":phrase},"from":offset,"size":25}]})).map_err(|_|"Channel search network error. Try again.")?;
    if status != 200 {
        return Err(format!(
            "Channel search unavailable (HTTP {status}). Other search results remain available."
        ));
    }
    let container = body["value"]
        .as_array()
        .and_then(|v| v.first())
        .and_then(|v| v["hitsContainers"].as_array())
        .and_then(|v| v.first())
        .ok_or("Invalid channel search response")?;
    let empty = vec![];
    let hits = match container.get("hits") {
        Some(Value::Array(hits)) => hits,
        None | Some(Value::Null)
            if container["total"] == 0 || container["moreResultsAvailable"] == false =>
        {
            &empty
        }
        _ => return Err("Microsoft returned an unreadable channel search page. Try again.".into()),
    };
    if hits.len() > 25 {
        return Err("Channel search page exceeded its limit".into());
    }
    // A terminal page may retain total metadata while omitting hits.
    // Never infer more pages from total (Teams Search totals are page metadata).
    let more = !hits.is_empty() && container["moreResultsAvailable"] == true;
    let mut rows = vec![];
    let mut unavailable = 0;
    for hit in hits {
        let r = &hit["resource"];
        if r["channelIdentity"]["channelId"].as_str().is_none() {
            continue;
        }
        if let Some(t) = target(r) {
            rows.push(json!({"target":t,"subject":r["subject"].as_str().unwrap_or(""),"summary":hit["summary"].as_str().unwrap_or(""),"date":r["createdDateTime"].as_str().unwrap_or(""),"sender":r["from"]["emailAddress"]["name"].as_str().or(r["from"]["user"]["displayName"].as_str()).unwrap_or("Participant unavailable"),"address":r["from"]["emailAddress"]["address"].as_str().unwrap_or("")}));
        } else {
            unavailable += 1;
        }
    }
    Ok(
        json!({"value":rows,"checked":hits.len(),"unavailable":unavailable,"next":if more&&offset<975 {Some(offset+25)}else{None},"limited":more&&offset==975}),
    )
}
pub fn open(
    t: &Target,
    permitted: bool,
    read: &mut impl FnMut(&str) -> Result<(u16, Value), String>,
) -> Result<Value, String> {
    if !permitted {
        return Err("Channel message read permission unavailable. Sign in again.".into());
    }
    for s in [&t.team_id, &t.channel_id, &t.root_id, &t.message_id] {
        identifier(s)?;
    }
    let base = format!("/teams/{}/channels/{}", enc(&t.team_id), enc(&t.channel_id));
    let mut get = |path: &str| -> Result<Value, String> {
        let (status, value) =
            read(path).map_err(|_| "Channel result could not be checked. Try again.")?;
        if status != 200 {
            return Err(format!(
                "Channel result unavailable (HTTP {status}). Access may have changed."
            ));
        }
        Ok(value)
    };
    let team = get(&format!(
        "/teams/{}?$select=id,displayName,isArchived",
        enc(&t.team_id)
    ))?;
    let mut channel = get(&format!(
        "{base}?$select=id,displayName,membershipType,isArchived"
    ))?;
    if team["id"] != t.team_id || channel["id"] != t.channel_id {
        return Err("Channel result source did not match".into());
    }
    let root = get(&format!("{base}/messages/{}", enc(&t.root_id)))?;
    if root["id"] != t.root_id
        || root["replyToId"].as_str().is_some()
        || root["deletedDateTime"].as_str().is_some()
    {
        return Err("Original channel thread is unavailable".into());
    }
    let reply = if t.message_id != t.root_id {
        let r = get(&format!(
            "{base}/messages/{}/replies/{}",
            enc(&t.root_id),
            enc(&t.message_id)
        ))?;
        if r["id"] != t.message_id
            || r["replyToId"] != t.root_id
            || r["deletedDateTime"].as_str().is_some()
        {
            return Err("Original channel reply is unavailable".into());
        }
        Some(r)
    } else {
        None
    };
    channel["hostTeamId"] = json!(t.team_id);
    Ok(json!({"team":team,"channel":channel,"root":root,"reply":reply}))
}
#[cfg(test)]
mod tests {
    use super::*;
    fn resource() -> Value {
        json!({"id":"2","channelIdentity":{"teamId":"team","channelId":"19:c"},"webUrl":"https://teams.microsoft.com/l/message/19%3Ac/2?parentMessageId=1"})
    }
    #[test]
    fn exact_identity_and_deep_link() {
        let t = target(&resource()).unwrap();
        assert_eq!(t.root_id, "1");
        for link in [
            "https://evil.test/l/message/19%3Ac/2",
            "https://teams.microsoft.com/l/message/other/2",
            "https://teams.microsoft.com/l/message/19%3Ac/3",
        ] {
            let mut r = resource();
            r["webUrl"] = json!(link);
            assert!(target(&r).is_none());
        }
    }
    #[test]
    fn missing_link_keeps_source_ids_and_open_checks_root() {
        let r = json!({"id":"2","channelIdentity":{"teamId":"team","channelId":"19:c"}});
        let t = target(&r).unwrap();
        let mut outlook = r.clone();
        outlook["webLink"] = json!("https://outlook.office365.com/owa/?ItemID=example");
        assert_eq!(target(&outlook).unwrap().root_id, "2");
        assert_eq!(t.root_id, "2");
        assert!(open(&t, true, &mut |path| Ok((
            200,
            if path.contains("/messages/") {
                json!({"id":"2","replyToId":"1"})
            } else if path.contains("/channels/") {
                json!({"id":"19:c"})
            } else {
                json!({"id":"team"})
            }
        )))
        .is_err());
    }
    #[test]
    fn empty_search_page_may_omit_hits() {
        for hits in [json!(null), json!([])] {
            let result = search("schedule",25,true,&mut |_| Ok((200,json!({"value":[{"hitsContainers":[{"total":0,"hits":hits,"moreResultsAvailable":false}]}]})))).unwrap();
            assert_eq!(result["checked"], 0);
            assert!(result["next"].is_null());
        }
        assert!(search("schedule", 0, true, &mut |_| Ok((
            200,
            json!({"value":[{"hitsContainers":[{"total":2,"hits":null}]}]})
        )))
        .is_err());
    }
    #[test]
    fn search_paging_counts_all_hits_and_never_exposes_chats() {
        let result=search("project",0,true,&mut|body|{assert_eq!(body["requests"][0]["query"]["queryString"],"\"project\"");Ok((200,json!({"value":[{"hitsContainers":[{"hits":[{"resource":resource(),"summary":"<c0>project</c0>"},{"resource":{"id":"private","chatId":"chat"}}],"moreResultsAvailable":true}]}]})))}).unwrap();
        assert_eq!(result["value"].as_array().unwrap().len(), 1);
        assert_eq!(result["checked"], 2);
        assert_eq!(result["next"], 25);
    }
    #[test]
    fn terminal_pages_stop_even_with_inconsistent_metadata() {
        for container in [
            json!({"total":6,"moreResultsAvailable":false}),
            json!({"total":0,"hits":null,"moreResultsAvailable":true}),
            json!({"total":0,"hits":[],"moreResultsAvailable":true}),
        ] {
            let result = search("schedule", 25, true, &mut |_| {
                Ok((200, json!({"value":[{"hitsContainers":[container]}]})))
            })
            .unwrap();
            assert_eq!(result["checked"], 0);
            assert!(result["next"].is_null());
            assert_eq!(result["limited"], false);
        }
    }
    #[test]
    fn invalid_requests_never_call_graph() {
        for (text, offset, permission) in [
            ("", 0, true),
            ("x", 1, true),
            ("x", 1000, true),
            ("x", 0, false),
        ] {
            assert!(search(text, offset, permission, &mut |_| panic!("unexpected HTTP")).is_err());
        }
    }
    #[test]
    fn errors_do_not_expose_server_body() {
        let error = search("x", 0, true, &mut |_| {
            Ok((403, json!({"secret":"do not expose"})))
        })
        .unwrap_err();
        assert!(error.contains("403"));
        assert!(!error.contains("secret"));
    }
    #[test]
    fn reply_open_is_source_scoped_and_verified() {
        let t = target(&resource()).unwrap();
        let mut paths = vec![];
        let result = open(&t, true, &mut |path| {
            paths.push(path.to_owned());
            Ok((
                200,
                if path.contains("/replies/") {
                    json!({"id":"2","replyToId":"1"})
                } else if path.contains("/messages/") {
                    json!({"id":"1"})
                } else if path.contains("/channels/") {
                    json!({"id":"19:c"})
                } else {
                    json!({"id":"team"})
                },
            ))
        })
        .unwrap();
        assert_eq!(result["reply"]["id"], "2");
        assert_eq!(paths.len(), 4);
        assert!(paths[3].ends_with("/messages/1/replies/2"));
    }
    #[test]
    fn mismatched_reply_is_rejected() {
        let t = target(&resource()).unwrap();
        assert!(open(&t, true, &mut |path| Ok((
            200,
            if path.contains("/replies/") {
                json!({"id":"2","replyToId":"wrong"})
            } else if path.contains("/messages/") {
                json!({"id":"1"})
            } else if path.contains("/channels/") {
                json!({"id":"19:c"})
            } else {
                json!({"id":"team"})
            }
        )))
        .is_err());
    }
}
