import AsyncStorage from '@react-native-async-storage/async-storage';
import { generateIdempotencyKey } from '@holstein/shared-utils';
import { mobileApiClient } from './api';

const QUEUE_KEY = 'holstein_offline_field_queue_v1';

export interface QueuedMilkEntry {
  clientRequestId: string;
  type: 'MILK_COLLECTION';
  payload: {
    farmId?: string;
    collectionCenterName?: string;
    sourceType: 'FARM' | 'CENTER';
    shift: 'MORNING' | 'EVENING';
    quantityLitres: number;
    fatPercent?: number;
    snfPercent?: number;
    proteinPercent?: number;
    collectionDate: string;
  };
  createdAt: string;
}

export async function getOfflineQueue(): Promise<QueuedMilkEntry[]> {
  const raw = await AsyncStorage.getItem(QUEUE_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as QueuedMilkEntry[];
  } catch {
    return [];
  }
}

export async function enqueueMilkCollection(
  payload: Omit<QueuedMilkEntry['payload'], 'collectionDate'>,
): Promise<QueuedMilkEntry> {
  const entry: QueuedMilkEntry = {
    clientRequestId: generateIdempotencyKey('mob_milk'),
    type: 'MILK_COLLECTION',
    payload: {
      ...payload,
      collectionDate: new Date().toISOString(),
    },
    createdAt: new Date().toISOString(),
  };
  const current = await getOfflineQueue();
  current.push(entry);
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(current));
  return entry;
}

/**
 * Flushes pending offline entries to the backend using unique clientRequestId keys.
 * Backend guarantees idempotency so duplicate records are never created on retries.
 */
export async function syncOfflineQueue(): Promise<{ synced: number; remaining: number }> {
  const current = await getOfflineQueue();
  if (current.length === 0) return { synced: 0, remaining: 0 };

  const remaining: QueuedMilkEntry[] = [];
  let synced = 0;

  for (const item of current) {
    try {
      await mobileApiClient.erp.createMilkCollection({
        ...item.payload,
        clientRequestId: item.clientRequestId,
      });
      synced += 1;
    } catch {
      remaining.push(item);
    }
  }

  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(remaining));
  return { synced, remaining: remaining.length };
}
