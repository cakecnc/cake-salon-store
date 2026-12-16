use super::*;
use std::{io::Write, process::{Command, Stdio}, time::{Duration, Instant}};

// The password page never loads external scripts. Only the authorized origin
// can obtain a token from its isolated Google popup.
pub(super) fn login_option(r: &mut Response, c: &Config, csrf: &str) {
    let nonce = token();
    let page = include_str!("login-option.html")
        .replace("@NONCE@", &nonce)
        .replace("@CHALLENGE@", &hash(csrf))
        .replace("@PATH@", &c.script_path);
    if r.body.ends_with(b"</html>") {r.body.truncate(r.body.len()-7);}
    r.body.extend_from_slice(page.as_bytes());
    r.body.extend_from_slice(b"</html>");
    for (name, value) in &mut r.headers {
        if name == "Referrer-Policy" { *value = "same-origin".into(); }
        if name == "Content-Security-Policy" {
            value.push_str(&format!("; script-src 'nonce-{nonce}'"));
        }
    }
}

pub(super) fn popup(c: &Config, root: &Path) -> Response {
    let Ok(client) = fs::read_to_string(root.join("google-client.id")) else {return rejected(503)};
    let client = client.trim();
    if !client.ends_with(".apps.googleusercontent.com") || client.len() > 180
        || !client.bytes().all(|b| b.is_ascii_alphanumeric() || b"-._".contains(&b)) {
        return rejected(503);
    }
    let nonce = token();
    let page = include_str!("google-popup.html")
        .replace("@NONCE@", &nonce)
        .replace("@CLIENT@", client)
        .replace("@OPENER@", &serde_json::to_string(&c.origin).unwrap().replace('<', "\\u003c"));
    let mut out = response(200, page.into_bytes(), "text/html; charset=utf-8");
    for (key, value) in &mut out.headers {
        if key == "Content-Security-Policy" {
            *value = format!("default-src 'none'; script-src 'nonce-{nonce}' https://accounts.google.com/gsi/client; frame-src https://accounts.google.com/gsi/; connect-src https://accounts.google.com/gsi/; style-src 'unsafe-inline' https://accounts.google.com/gsi/style; img-src data: https://*.googleusercontent.com; form-action 'none'; frame-ancestors 'none'; base-uri 'none'");
        }
        if key == "Referrer-Policy" { *value = "strict-origin".into(); }
    }
    out
}

pub(super) fn verify(root: &Path, credential: &str, csrf: &str) -> bool {
    if !(80..=3800).contains(&credential.len()) || credential.split('.').count() != 3
        || !credential.bytes().all(|b| b.is_ascii_alphanumeric() || b"-_.".contains(&b)) {
        return false;
    }
    let Ok(mut child) = Command::new("/usr/local/bin/php")
        .arg(root.join("verify-pro.php")).env_clear().env("PATH", "/usr/bin:/bin")
        .stdin(Stdio::piped()).stdout(Stdio::null()).stderr(Stdio::null()).spawn()
        else {return false};
    let sent = child.stdin.take().is_some_and(|mut pipe|
        writeln!(pipe, "{}\n{}", hash(csrf), credential).is_ok());
    let start = Instant::now();
    while sent && start.elapsed() < Duration::from_secs(6) {
        match child.try_wait() {
            Ok(Some(status)) => return status.code() == Some(23),
            Ok(None) => std::thread::sleep(Duration::from_millis(15)),
            Err(_) => break,
        }
    }
    let _ = child.kill();
    let _ = child.wait();
    false
}
