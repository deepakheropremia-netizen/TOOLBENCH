import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

const { ADMIN_USER, ADMIN_PASSWORD, SESSION_SECRET } = process.env;
const NAME = '__Host-admin';
export const HOURS = 2;

// Weak or missing settings switch the admin area off instead of leaving it open.
export const configured = () =>
  Boolean(ADMIN_USER && ADMIN_PASSWORD?.length >= 12 && SESSION_SECRET?.length >= 32);

const same = (a, b) =>
  timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());

export function checkLogin(user, password) {
  const u = same(String(user), ADMIN_USER);
  const p = same(String(password), ADMIN_PASSWORD);
  return u && p;
}

// The password is part of the signature, so changing it ends all sessions.
const sign = (text) =>
  createHmac('sha256', SESSION_SECRET).update(`${text}\n${ADMIN_USER}\n${ADMIN_PASSWORD}`).digest('base64url');

export function cookie(login) {
  const expires = String(Date.now() + HOURS * 3600e3);
  const value = login ? `${expires}.${sign(expires)}` : '';
  return `${NAME}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${login ? HOURS * 3600 : 0}`;
}

export function loggedIn(req) {
  if (!configured()) return false;
  const found = String(req.headers.cookie || '').split(';').map((c) => c.trim()).find((c) => c.startsWith(`${NAME}=`));
  const [expires, signature] = (found?.slice(NAME.length + 1) || '').split('.');
  return Boolean(signature) && same(signature, sign(expires)) && Number(expires) > Date.now();
}
