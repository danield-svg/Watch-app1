import { initialize, requestPermission, readRecords, getSdkStatus, SdkAvailabilityStatus } from 'react-native-health-connect';

const TYPES = ['HeartRate', 'RestingHeartRate', 'HeartRateVariabilityRmssd', 'SleepSession', 'ExerciseSession'];

export async function connect(): Promise<void> {
  const status = await getSdkStatus();
  if (status !== SdkAvailabilityStatus.SDK_AVAILABLE) {
    throw new Error('Health Connect is not available. Install or update it from the Play Store.');
  }
  await initialize();
  const granted: any[] = await requestPermission(TYPES.map((recordType) => ({ accessType: 'read', recordType })) as any);
  if (!granted.length) throw new Error('No permissions granted. Allow access to heart rate and sleep data.');
}

async function readAll(type: string, start: Date, end: Date): Promise<any[]> {
  const out: any[] = [];
  let pageToken: string | undefined;
  do {
    const res: any = await readRecords(type as any, {
      timeRangeFilter: { operator: 'between', startTime: start.toISOString(), endTime: end.toISOString() },
      pageSize: 5000,
      pageToken,
    });
    out.push(...res.records);
    pageToken = res.pageToken;
  } while (pageToken);
  return out;
}

export async function loadRaw() {
  const now = new Date();
  const d = (n: number) => new Date(now.getTime() - n * 86400000);
  const [hr, rhr, hrv, sleep, ex] = await Promise.all([
    readAll('HeartRate', d(8), now),
    readAll('RestingHeartRate', d(35), now),
    readAll('HeartRateVariabilityRmssd', d(35), now),
    readAll('SleepSession', d(35), now),
    readAll('ExerciseSession', d(2), now),
  ]);
  return { hr, rhr, hrv, sleep, ex };
}
