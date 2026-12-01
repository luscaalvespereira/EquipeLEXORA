import { NextRequest, NextResponse } from 'next/server';
import { getConfig } from '@/lib/config';
import { listQueueItems } from '@/lib/storage/store';

export async function GET(req: NextRequest) {
  const token = process.env.LEXORA_ADMIN_TOKEN;
  if (!token || req.headers.get('authorization') !== `Bearer ${token}`) {
    return NextResponse.json({ error: 'Acesso administrativo restrito.' }, { status: 403 });
  }
  const cfg = getConfig();
  const data = await listQueueItems(cfg);
  return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } });
}
