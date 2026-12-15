import {json,requireAuth} from '../_shared.js';
export async function onRequestGet(context){const a=await requireAuth(context);if(!a)return json({error:'로그인이 필요합니다.'},401);return json({email:a.email,csrf:a.csrf_token})}
