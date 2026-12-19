function json(data, status=200, headers={}) {
  return new Response(JSON.stringify(data), {
    status,
    headers:{
      'Content-Type':'application/json; charset=utf-8',
      'Cache-Control':'no-store',
      ...headers
    }
  });
}

function parseCookies(req){
  const out={};
  for(const p of (req.headers.get('Cookie')||'').split(';')){
    const i=p.indexOf('=');
    if(i>0) out[p.slice(0,i).trim()]=decodeURIComponent(p.slice(i+1).trim());
  }
  return out;
}

function b64url(bytes){
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g,'-')
    .replace(/\//g,'_')
    .replace(/=+$/,'');
}

function randomToken(n=32){
  const a=new Uint8Array(n);
  crypto.getRandomValues(a);
  return b64url(a);
}

async function sha256(s){
  const b=await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(s)
  );
  return b64url(new Uint8Array(b));
}

async function passwordHash(password,saltB64,iterations=20000){
  let s=saltB64.replace(/-/g,'+').replace(/_/g,'/');
  while(s.length%4) s+='=';

  const raw=Uint8Array.from(atob(s),c=>c.charCodeAt(0));

  const key=await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );

  const bits=await crypto.subtle.deriveBits(
    {
      name:'PBKDF2',
      hash:'SHA-256',
      salt:raw,
      iterations
    },
    key,
    256
  );

  return b64url(new Uint8Array(bits));
}

function newSalt(){
  const a=new Uint8Array(16);
  crypto.getRandomValues(a);
  return b64url(a);
}

async function requireAuth(request,env,checkCsrf=false){
  const token=parseCookies(request)['__Host-modelo_admin'];
  if(!token) return null;

  const th=await sha256(token);
  const now=Math.floor(Date.now()/1000);

  const row=await env.DB.prepare(
    'SELECT s.admin_id,s.csrf_token,s.expires_at,a.email FROM sessions s JOIN admins a ON a.id=s.admin_id WHERE s.token_hash=? AND s.expires_at>?'
  ).bind(th,now).first();

  if(!row) return null;

  if(
    checkCsrf &&
    request.headers.get('X-CSRF-Token')!==row.csrf_token
  ){
    return null;
  }

  return row;
}

function addSecurity(r){
  const h=new Headers(r.headers);
  h.set('X-Content-Type-Options','nosniff');
  h.set('X-Frame-Options','DENY');
  h.set('Referrer-Policy','strict-origin-when-cross-origin');
  h.set('Permissions-Policy','camera=(), microphone=(), geolocation=()');

  return new Response(r.body,{
    status:r.status,
    statusText:r.statusText,
    headers:h
  });
}

function cleanTreatment(t){
  return {
    title:String(t.title||'').slice(0,100),
    subtitle:String(t.subtitle||'').slice(0,160),
    keywords:String(t.keywords||'').slice(0,500),
    bullets:Array.isArray(t.bullets)
      ? t.bullets.slice(0,30).map(x=>String(x).slice(0,1000))
      : [],
    callout:String(t.callout||'').slice(0,2000),
    imageUrl:String(t.imageUrl||'').slice(0,2000),
    imageAssetId:String(t.imageAssetId||'').slice(0,100),
    imageCaption:String(t.imageCaption||'').slice(0,500)
  };
}

async function getData(env){
  const s=await env.DB.prepare(
    'SELECT homepage_url,treatments_json,logo_asset_id,mark_asset_id FROM settings WHERE id=1'
  ).first();

  const treatments=JSON.parse(s?.treatments_json||'[]');

  for(const t of treatments){
    if(t.imageAssetId){
      t.imageUrl=`/api/image/${encodeURIComponent(t.imageAssetId)}`;
    }
  }

  return {
    homepageUrl:s?.homepage_url||'',
    treatments,
    logoAssetId:s?.logo_asset_id||'',
    markAssetId:s?.mark_asset_id||'',
    logoUrl:s?.logo_asset_id
      ? `/api/image/${encodeURIComponent(s.logo_asset_id)}`
      : '',
    markUrl:s?.mark_asset_id
      ? `/api/image/${encodeURIComponent(s.mark_asset_id)}`
      : ''
  };
}

async function api(request,env,url){
  if(!env.DB){
    return json(
      {error:'D1 데이터베이스가 아직 연결되지 않았습니다.'},
      503
    );
  }

  const p=url.pathname;
  const m=request.method;

  try{

    if(p==='/api/content' && m==='GET'){
      return json(await getData(env));
    }

    if(p==='/api/setup' && m==='GET'){
      const r=await env.DB.prepare(
        'SELECT COUNT(*) n FROM admins'
      ).first();

      return json({
        initialized:Number(r?.n||0)>0
      });
    }

    if(p==='/api/setup' && m==='POST'){
      const c=await env.DB.prepare(
        'SELECT COUNT(*) n FROM admins'
      ).first();

      if(Number(c?.n||0)>0){
        return json(
          {error:'이미 관리자 설정이 완료되었습니다.'},
          409
        );
      }

      const b=await request.json();

      if(!env.SETUP_SECRET || b.secret!==env.SETUP_SECRET){
        return json(
          {error:'설치 암호가 맞지 않습니다.'},
          403
        );
      }

      const email=String(b.email||'').trim().toLowerCase();
      const pw=String(b.password||'');

      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){
        return json(
          {error:'이메일 형식을 확인해주세요.'},
          400
        );
      }

      if(pw.length<12){
        return json(
          {error:'비밀번호는 12자 이상이어야 합니다.'},
          400
        );
      }

      const salt=newSalt();
      const iterations=20000;
      const hash=await passwordHash(pw,salt,iterations);

      await env.DB.prepare(
        'INSERT INTO admins(email,salt,password_hash,iterations,created_at) VALUES(?,?,?,?,?)'
      ).bind(
        email,
        salt,
        hash,
        iterations,
        Math.floor(Date.now()/1000)
      ).run();

      return json({ok:true});
    }

    if(p==='/api/auth/login' && m==='POST'){
      const ip=request.headers.get('CF-Connecting-IP')||'unknown';
      const now=Math.floor(Date.now()/1000);

      const at=await env.DB.prepare(
        'SELECT count,blocked_until FROM login_attempts WHERE ip=?'
      ).bind(ip).first();

      if(at && Number(at.blocked_until||0)>now){
        return json(
          {error:'로그인 시도가 너무 많습니다. 잠시 후 다시 시도해주세요.'},
          429
        );
      }

      let b;

      try{
        b=await request.json();
      }catch{
        return json(
          {error:'입력값을 확인해주세요.'},
          400
        );
      }

      const email=String(b.email||'').trim().toLowerCase();
      const pw=String(b.password||'');

      const a=await env.DB.prepare(
        'SELECT id,email,salt,password_hash,iterations FROM admins WHERE email=?'
      ).bind(email).first();

      let ok=false;

      if(a){
        const h=await passwordHash(
          pw,
          a.salt,
          Number(a.iterations||20000)
        );
        ok=h===a.password_hash;
      }

      if(!ok){
        const count=Number(at?.count||0)+1;
        const blocked=count>=5 ? now+900 : 0;

        await env.DB.prepare(
          'INSERT INTO login_attempts(ip,count,blocked_until,updated_at) VALUES(?,?,?,?) ON CONFLICT(ip) DO UPDATE SET count=excluded.count,blocked_until=excluded.blocked_until,updated_at=excluded.updated_at'
        ).bind(
          ip,
          count,
          blocked,
          now
        ).run();

        return json(
          {
            error:count>=5
              ? '5회 실패하여 15분간 잠겼습니다.'
              : '이메일 또는 비밀번호가 맞지 않습니다.'
          },
          401
        );
      }

      await env.DB.prepare(
        'DELETE FROM login_attempts WHERE ip=?'
      ).bind(ip).run();

      const token=randomToken(32);
      const th=await sha256(token);
      const csrf=randomToken(24);
      const exp=now+43200;

      await env.DB.prepare(
        'DELETE FROM sessions WHERE expires_at<=?'
      ).bind(now).run();

      await env.DB.prepare(
        'INSERT INTO sessions(token_hash,admin_id,csrf_token,expires_at,created_at) VALUES(?,?,?,?,?)'
      ).bind(
        th,
        a.id,
        csrf,
        exp,
        now
      ).run();

      return json(
        {ok:true,csrf},
        200,
        {
          'Set-Cookie':
            `__Host-modelo_admin=${encodeURIComponent(token)}; Path=/; Max-Age=43200; HttpOnly; Secure; SameSite=Strict`
        }
      );
    }

    if(p==='/api/auth/me' && m==='GET'){
      const a=await requireAuth(request,env);

      if(!a){
        return json(
          {error:'로그인이 필요합니다.'},
          401
        );
      }

      return json({
        email:a.email,
        csrf:a.csrf_token
      });
    }

    if(p==='/api/auth/logout' && m==='POST'){
      const a=await requireAuth(request,env,true);

      if(!a){
        return json(
          {error:'인증이 필요합니다.'},
          401
        );
      }

      const token=parseCookies(request)['__Host-modelo_admin'];

      if(token){
        await env.DB.prepare(
          'DELETE FROM sessions WHERE token_hash=?'
        ).bind(await sha256(token)).run();
      }

      return json(
        {ok:true},
        200,
        {
          'Set-Cookie':
            '__Host-modelo_admin=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict'
        }
      );
    }

    if(p==='/api/admin/content' && m==='GET'){
      const a=await requireAuth(request,env);

      if(!a){
        return json(
          {error:'로그인이 필요합니다.'},
          401
        );
      }

      return json(await getData(env));
    }

    if(p==='/api/admin/content' && m==='PUT'){
      const a=await requireAuth(request,env,true);

      if(!a){
        return json(
          {error:'인증이 필요합니다.'},
          401
        );
      }

      let b;

      try{
        b=await request.json();
      }catch{
        return json(
          {error:'저장 내용을 읽지 못했습니다.'},
          400
        );
      }

      const homepage=String(b.homepageUrl||'').trim();

      if(!/^https:\/\//i.test(homepage)){
        return json(
          {error:'홈페이지 주소는 https:// 로 시작해야 합니다.'},
          400
        );
      }

      const treatments=Array.isArray(b.treatments)
        ? b.treatments.slice(0,100).map(cleanTreatment)
        : [];

      await env.DB.prepare(
        'UPDATE settings SET homepage_url=?,treatments_json=?,logo_asset_id=?,mark_asset_id=?,updated_at=CURRENT_TIMESTAMP WHERE id=1'
      ).bind(
        homepage,
        JSON.stringify(treatments),
        String(b.logoAssetId||'')||null,
        String(b.markAssetId||'')||null
      ).run();

      return json(await getData(env));
    }

    if(p==='/api/admin/upload' && m==='POST'){
      const a=await requireAuth(request,env,true);

      if(!a){
        return json(
          {error:'인증이 필요합니다.'},
          401
        );
      }

      let form;

      try{
        form=await request.formData();
      }catch{
        return json(
          {error:'파일을 읽지 못했습니다.'},
          400
        );
      }

      const file=form.get('file');

      if(!file || typeof file.arrayBuffer!=='function'){
        return json(
          {error:'파일을 선택해주세요.'},
          400
        );
      }

      const allowed=[
        'image/png',
        'image/jpeg',
        'image/webp'
      ];

      if(!allowed.includes(file.type)){
        return json(
          {error:'PNG, JPG, WEBP 이미지만 가능합니다.'},
          400
        );
      }

      if(file.size>1400000){
        return json(
          {error:'이미지는 1.4MB 이하로 줄여주세요.'},
          400
        );
      }

      const id=randomToken(18);
      const buf=await file.arrayBuffer();

      await env.DB.prepare(
        'INSERT INTO assets(id,mime,data,created_at) VALUES(?,?,?,?)'
      ).bind(
        id,
        file.type,
        buf,
        Math.floor(Date.now()/1000)
      ).run();

      return json({
        id,
        url:`/api/image/${encodeURIComponent(id)}`
      });
    }

    if(p.startsWith('/api/image/') && m==='GET'){
      const id=decodeURIComponent(
        p.slice('/api/image/'.length)
      );

      const row=await env.DB.prepare(
        'SELECT mime,data FROM assets WHERE id=?'
      ).bind(id).first();

      if(!row){
        return new Response(
          'Not found',
          {status:404}
        );
      }

      return new Response(
        row.data,
        {
          headers:{
            'Content-Type':row.mime,
            'Cache-Control':'public, max-age=3600',
            'X-Content-Type-Options':'nosniff'
          }
        }
      );
    }

    return json(
      {error:'Not found'},
      404
    );

  }catch(e){
    return json(
      {
        error:'서버 처리 중 오류가 발생했습니다.',
        detail:String(e?.message||e)
      },
      500
    );
  }
}

export default {
  async fetch(request, env) {
    const url=new URL(request.url);

    let r;

    if(url.pathname.startsWith('/api/')){
      r=await api(request,env,url);
    }else{
      r=await env.ASSETS.fetch(request);
    }

    return addSecurity(r);
  }
}
