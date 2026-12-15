import {securityHeaders} from './api/_shared.js';
export async function onRequest(context){const r=await context.next();return securityHeaders(r)}
