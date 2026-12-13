export const INFO: Record<string, [string, string]> = {
  recovery: ['Recovery', 'How ready your body is to take on strain today, from 0 to 100. It combines overnight HRV (the heaviest weight), resting heart rate and sleep, each compared with your own 30-day baseline. 67 and above is green, 34 to 66 is yellow, below 34 is red.'],
  hrv: ['Heart rate variability', 'The millisecond variation between heartbeats (RMSSD), measured while you sleep. Higher than your baseline usually means a well-recovered nervous system. Compare it with your own trend, since normal values differ a lot between people.'],
  rhr: ['Resting heart rate', 'Your lowest sustained heart rate during sleep. Lower than your baseline points to good recovery. A rise of several bpm can signal fatigue, illness, alcohol or poor sleep.'],
  asleep: ['Time asleep', 'Total time asleep last night, not counting time awake in bed.'],
  strain: ['Strain', 'Your cardiovascular load for the day on a 0 to 21 scale. It comes from time in heart rate zones (a TRIMP method) on a logarithmic curve, so going from 14 to 15 takes far more effort than going from 4 to 5.'],
  sleep: ['Sleep performance', "Hours slept divided by the hours you needed. Your need is a baseline plus extra for yesterday's strain and any sleep debt. Aim for 85% or more."],
  eff: ['Sleep efficiency', 'The share of your time in bed that you were actually asleep. 85 to 90% or higher is considered good.'],
  cons: ['Sleep consistency', 'How steady your bedtime is from day to day over the last week. Regular timing is linked to better recovery.'],
  debt: ['Sleep debt', "Hours you owe from recent nights of sleeping less than you needed. It is added to tonight's sleep need, so you can pay it back gradually."],
};
