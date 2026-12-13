import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, Pressable, ScrollView, Modal, ActivityIndicator, StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import Svg, { Circle } from 'react-native-svg';
import { connect, loadRaw } from './src/health';
import { compute, Dash } from './src/scoring';
import { INFO } from './src/info';

const C = { bg: '#0E1113', card: '#171C20', track: '#232A30', text: '#E8EEF0', muted: '#8C99A0', green: '#2FD38A', yellow: '#F2B84B', red: '#F0616D', blue: '#4DB2FF', violet: '#9AA8FF' };
const hm = (m: number) => `${Math.floor(m / 60)}h ${String(Math.round(m % 60)).padStart(2, '0')}m`;
const recColor = (s: number | null) => (s == null ? C.muted : s >= 67 ? C.green : s >= 34 ? C.yellow : C.red);

function InfoDot({ k, onInfo }: { k: string; onInfo: (k: string) => void }) {
  return (
    <Pressable accessibilityLabel={`About ${INFO[k][0]}`} onPress={() => onInfo(k)} style={s.dotHit}>
      <View style={s.dot}><Text style={s.dotText}>i</Text></View>
    </Pressable>
  );
}

function Ring({ size, sw, pct, color, big, unit, label, k, onInfo }: any) {
  const r = (size - sw) / 2, circ = 2 * Math.PI * r, h = size / 2;
  return (
    <View style={{ width: size, height: size, alignSelf: 'center' }}>
      <Svg width={size} height={size}>
        <Circle cx={h} cy={h} r={r} stroke={C.track} strokeWidth={sw} fill="none" />
        <Circle cx={h} cy={h} r={r} stroke={color} strokeWidth={sw} fill="none" strokeLinecap="round"
          strokeDasharray={`${(circ * Math.max(0, Math.min(100, pct))) / 100} ${circ}`} transform={`rotate(-90 ${h} ${h})`} />
      </Svg>
      <View style={s.ringCenter}>
        <Text style={s.big}>{big}<Text style={s.bigUnit}>{unit}</Text></Text>
        <Text style={s.muted}>{label}</Text>
      </View>
      <View style={{ position: 'absolute', top: -6, right: -6 }}><InfoDot k={k} onInfo={onInfo} /></View>
    </View>
  );
}

function Tile({ label, value, unit, sub, k, onInfo }: any) {
  return (
    <View style={s.tile}>
      <Text style={s.tileLabel}>{label}</Text>
      <Text style={s.tileValue}>{value}<Text style={s.tileUnit}> {unit}</Text></Text>
      <Text style={s.tileSub}>{sub}</Text>
      <View style={{ position: 'absolute', top: 0, right: 0 }}><InfoDot k={k} onInfo={onInfo} /></View>
    </View>
  );
}

export default function App() {
  const [tab, setTab] = useState<'Recovery' | 'Strain' | 'Sleep'>('Recovery');
  const [dash, setDash] = useState<Dash | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [msg, setMsg] = useState('');
  const [info, setInfo] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setState('loading');
    try { await connect(); setDash(compute(await loadRaw())); setState('ready'); }
    catch (e: any) { setMsg(e?.message ?? String(e)); setState('error'); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const d = dash;
  const date = new Date().toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
  const z = d?.strain.zones ?? [0, 0, 0, 0, 0];

  return (
    <View style={s.root}>
      <StatusBar style="light" />
      <View style={s.header}>
        <Text style={s.title}>{tab === 'Recovery' ? 'Today' : tab}</Text>
        <Pressable onPress={refresh} style={s.refresh}><Text style={s.muted}>{date}  Refresh</Text></Pressable>
      </View>
      {state === 'loading' && <ActivityIndicator color={C.text} style={{ marginTop: 80 }} />}
      {state === 'error' && (
        <View style={s.card}><Text style={s.text}>{msg}</Text>
          <Pressable onPress={refresh} style={s.btn}><Text style={s.btnText}>Try again</Text></Pressable></View>
      )}
      {state === 'ready' && d && (
        <ScrollView contentContainerStyle={{ paddingBottom: 100 }}>
          {tab === 'Recovery' && (<>
            <View style={{ marginTop: 24 }}><Ring size={240} sw={18} pct={d.recovery.score ?? 0} color={recColor(d.recovery.score)} big={d.recovery.score ?? '--'} unit={d.recovery.score == null ? '' : '%'} label="Recovery" k="recovery" onInfo={setInfo} /></View>
            {d.recovery.calibrating && <Text style={[s.muted, s.center]}>Calibrating: {d.recovery.baselineNights} of 5 nights of baseline</Text>}
            <View style={s.row}>
              <Tile label="HRV" value={d.recovery.hrv ?? '--'} unit="ms" sub={d.recovery.hrvPct == null ? 'No baseline yet' : `${d.recovery.hrvPct >= 0 ? '+' : ''}${d.recovery.hrvPct}% vs 30 days`} k="hrv" onInfo={setInfo} />
              <Tile label="Resting HR" value={d.recovery.rhr ?? '--'} unit="bpm" sub={d.recovery.rhrDelta == null ? 'No baseline yet' : `${d.recovery.rhrDelta >= 0 ? '+' : ''}${d.recovery.rhrDelta} vs baseline`} k="rhr" onInfo={setInfo} />
              <Tile label="Asleep" value={d.sleep ? hm(d.sleep.asleep) : '--'} unit="" sub={d.sleep ? `of ${hm(d.sleep.need)} needed` : 'No sleep found'} k="asleep" onInfo={setInfo} />
            </View>
          </>)}
          {tab === 'Strain' && (<>
            <View style={{ marginTop: 24 }}><Ring size={220} sw={16} pct={(d.strain.value / 21) * 100} color={C.blue} big={d.strain.value.toFixed(1)} unit="/21" label="Day strain" k="strain" onInfo={setInfo} /></View>
            <View style={s.card}>
              <Text style={s.cardTitle}>Time in heart rate zones</Text>
              {z.map((m, i) => (
                <View key={i} style={s.zoneRow}>
                  <Text style={[s.muted, { width: 56 }]}>Zone {i + 1}</Text>
                  <View style={{ flex: 1 }}><View style={{ height: 12, borderRadius: 6, backgroundColor: ['#1E4B6E', '#2D7DB8', C.blue, '#8CCBFF', '#D4ECFF'][i], width: `${Math.max(3, (m / Math.max(1, ...z)) * 100)}%` }} /></View>
                  <Text style={[s.text, { width: 58, textAlign: 'right' }]}>{m} min</Text>
                </View>))}
            </View>
            {d.strain.workouts.map((w, i) => (
              <View key={i} style={s.card}><Text style={s.cardTitle}>{w.name}</Text>
                <Text style={s.muted}>{w.min} min{w.avgHr ? `, avg ${w.avgHr} bpm` : ''}</Text></View>))}
          </>)}
          {tab === 'Sleep' && (d.sleep ? (<>
            <View style={{ marginTop: 24 }}><Ring size={220} sw={16} pct={d.sleep.perf} color={C.violet} big={d.sleep.perf} unit="%" label={`${hm(d.sleep.asleep)} of ${hm(d.sleep.need)} needed`} k="sleep" onInfo={setInfo} /></View>
            {d.sleep.stages && (
              <View style={s.card}><Text style={s.cardTitle}>Sleep stages</Text>
                <View style={{ flexDirection: 'row', height: 18, borderRadius: 9, overflow: 'hidden', gap: 2 }}>
                  {([['deep', '#5667E8'], ['rem', '#A5B1FF'], ['light', '#39406B'], ['awake', '#E8EEF0']] as const).map(([k, col]) => (
                    <View key={k} style={{ flex: Math.max(1, d.sleep!.stages![k]), backgroundColor: col }} />))}
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 12 }}>
                  {Object.entries(d.sleep.stages).map(([k, v]) => (
                    <Text key={k} style={[s.text, { width: '50%', paddingVertical: 4 }]}>{k[0].toUpperCase() + k.slice(1)}  <Text style={s.muted}>{hm(v as number)}</Text></Text>))}
                </View>
              </View>)}
            <View style={s.row}>
              <Tile label="Efficiency" value={d.sleep.eff} unit="%" sub="Asleep vs in bed" k="eff" onInfo={setInfo} />
              <Tile label="Consistency" value={d.sleep.cons ?? '--'} unit="%" sub="Bedtime, 7 nights" k="cons" onInfo={setInfo} />
              <Tile label="Sleep debt" value={hm(d.sleep.debt)} unit="" sub="Last 5 nights" k="debt" onInfo={setInfo} />
            </View>
          </>) : <View style={s.card}><Text style={s.text}>No sleep session found. Wear the watch overnight and make sure OHealth is syncing to Health Connect.</Text></View>)}
        </ScrollView>
      )}
      <View style={s.nav}>
        {(['Recovery', 'Strain', 'Sleep'] as const).map((t) => {
          const col = t === 'Recovery' ? C.green : t === 'Strain' ? C.blue : C.violet;
          return (<Pressable key={t} onPress={() => setTab(t)} style={[s.navBtn, { borderTopColor: tab === t ? col : 'transparent' }]}>
            <Text style={{ color: tab === t ? col : C.muted, fontSize: 15, fontWeight: '500' }}>{t}</Text></Pressable>);
        })}
      </View>
      <Modal visible={!!info} transparent animationType="fade" onRequestClose={() => setInfo(null)}>
        <View style={s.overlay}><View style={s.sheet}>
          <Text style={s.sheetTitle}>{info ? INFO[info][0] : ''}</Text>
          <Text style={s.sheetBody}>{info ? INFO[info][1] : ''}</Text>
          <Pressable onPress={() => setInfo(null)} style={s.btn}><Text style={s.btnText}>Got it</Text></Pressable>
        </View></View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg, paddingTop: 56, paddingHorizontal: 20 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  title: { color: C.text, fontSize: 34, fontWeight: '600' },
  refresh: { minHeight: 44, justifyContent: 'center' },
  muted: { color: C.muted, fontSize: 13 }, text: { color: C.text, fontSize: 15 },
  center: { textAlign: 'center', marginTop: 12 },
  ringCenter: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  big: { color: C.text, fontSize: 64, fontWeight: '600' }, bigUnit: { color: C.muted, fontSize: 22 },
  row: { flexDirection: 'row', gap: 10, marginTop: 26 },
  tile: { flex: 1, backgroundColor: C.card, borderRadius: 14, padding: 12, minHeight: 92 },
  tileLabel: { color: C.muted, fontSize: 12 }, tileValue: { color: C.text, fontSize: 24, fontWeight: '600', marginTop: 4 },
  tileUnit: { color: C.muted, fontSize: 12 }, tileSub: { color: C.muted, fontSize: 11, marginTop: 2 },
  card: { backgroundColor: C.card, borderRadius: 14, padding: 16, marginTop: 16 },
  cardTitle: { color: C.text, fontSize: 15, fontWeight: '500', marginBottom: 8 },
  zoneRow: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 30 },
  dotHit: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: C.muted, alignItems: 'center', justifyContent: 'center' },
  dotText: { color: C.muted, fontSize: 12, fontStyle: 'italic', fontWeight: '600' },
  nav: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 72, backgroundColor: '#12161A', borderTopWidth: 1, borderTopColor: C.track, flexDirection: 'row' },
  navBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', borderTopWidth: 3 },
  overlay: { flex: 1, backgroundColor: 'rgba(5,7,8,0.72)', justifyContent: 'flex-end', padding: 12 },
  sheet: { backgroundColor: '#1E252A', borderRadius: 18, padding: 20 },
  sheetTitle: { color: C.text, fontSize: 26, fontWeight: '600' }, sheetBody: { color: '#C9D3D8', fontSize: 16, lineHeight: 24, marginVertical: 12 },
  btn: { height: 48, borderRadius: 12, backgroundColor: C.text, alignItems: 'center', justifyContent: 'center', marginTop: 8 }, btnText: { color: C.bg, fontSize: 16, fontWeight: '500' },
});
