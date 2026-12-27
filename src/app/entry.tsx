import { Redirect, useLocalSearchParams } from 'expo-router';
import { longDate } from '../lib/days.ts';
import { Back } from '../ui';
import { EntryEditor } from '../ui/EntryEditor.tsx';

export default function PastEntry() {
  const { day } = useLocalSearchParams<{ day?: string }>();
  if (!day || !/^\d{4}-\d\d-\d\d$/.test(day)) return <Redirect href="/entries" />;
  return <EntryEditor day={day} header={<Back note={day.slice(0, 4)} />} title={longDate(day)} />;
}
