
#[test]
fn google_cannot_register_a_device_or_accept_an_invalid_token() {
    let mut f=fixture();
    let option=|r:&Response|String::from_utf8_lossy(&r.body).contains("googleOpen");
    assert!(!option(&call(&mut f,request("GET","/","",""),NOW)));
    let (jar,csrf)=challenge(&mut f);
    let body=format!("csrf={csrf}&google=untrusted&activation={}",f.activation);
    assert_eq!(call(&mut f,request("POST","/login",&jar,&body),NOW).status,403);
    assert_eq!(f.state.devices.len(),0);
    let jar=enroll(&mut f);
    let device=jar.split(';').next().unwrap();
    let reply=call(&mut f,request("GET","/",device,""),NOW);
    assert!(option(&reply));
    let cookie=format!("{}; __Host-dsp-pre={}",device,value(&reply,"__Host-dsp-pre"));
    let body=format!("csrf={}&google=invalid",hidden(&reply));
    assert_eq!(call(&mut f,request("POST","/login",&cookie,&body),NOW).status,403);
    assert_eq!(f.state.sessions.len(),1);
    assert_eq!(call(&mut f,request("POST","/login",&cookie,&body),NOW).status,403);
}
