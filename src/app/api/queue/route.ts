import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getConfig } from '@/lib/config';
import { listQueueItems } from '@/lib/storage/store';

function safeBearerEquals(headerValue: string | null, expectedToken: string): boolean {
  if (!headerValue) return false;
  const expected = Buffer.from(`Bearer ${expectedToken}`, 'utf8');
  const received = Buffer.from(headerValue, 'utf8');
  if (expected.length !== received.length) return false;
  return crypto.timingSafeEqual(expected, received);
}

export async function GET(req: NextRequest) {
  const token = process.env.LEXORA_ADMIN_TOKEN;
  if (!token || !safeBearerEquals(req.headers.get('authorization'), token)) {
    return NextResponse.json({ error: 'Acesso administrativo restrito.' }, { status: 403 });
  }
  const cfg = getConfig();
  const data = await listQueueItems(cfg);
  return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } });
}
