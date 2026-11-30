import { NextResponse } from 'next/server';
import { getConfig } from '@/lib/config';
import { listQueueItems } from '@/lib/storage/store';

export async function GET() {
  const cfg = getConfig();
  const data = await listQueueItems(cfg);
  return NextResponse.json(data);
}
