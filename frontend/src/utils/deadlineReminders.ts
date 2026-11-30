import { Platform } from 'react-native';
import {
  AndroidImportance,
  cancelScheduledNotificationAsync,
  getAllScheduledNotificationsAsync,
  requestPermissionsAsync,
  scheduleNotificationAsync,
  SchedulableTriggerInputTypes,
  setNotificationChannelAsync,
} from 'expo-notifications';
import { getOpportunity, getTracker } from '../api/pathReadyApi';

const REMINDER_MARKER = 'pathreadyDeadlineReminder';
const DAYS_BEFORE_DEADLINE = [7, 3, 1];
const MAX_SCHEDULED_REMINDERS = 60;

export async function syncDeadlineReminders(token: string | null, enabled: boolean[]) {
  if (Platform.OS === 'web') return;

  const jobs = token && enabled.some(Boolean)
    ? await buildReminderJobs(token, enabled)
    : [];
  if (jobs.length > 0) {
    if (Platform.OS === 'android') {
      await setNotificationChannelAsync('deadline-reminders', {
        name: 'Deadline reminders',
        importance: AndroidImportance.DEFAULT,
      });
    }
    const permission = await requestPermissionsAsync();
    if (permission.status !== 'granted') {
      throw new Error('Allow notifications in device settings to receive deadline reminders.');
    }
  }

  const scheduled = await getAllScheduledNotificationsAsync();
  await Promise.all(scheduled
    .filter(({ content }) => content.data?.[REMINDER_MARKER] === true)
    .map(({ identifier }) => cancelScheduledNotificationAsync(identifier)));

  await Promise.all(jobs
    .slice(0, MAX_SCHEDULED_REMINDERS)
    .map(({ opportunityId, category, title, daysBefore, fireAt }) =>
      scheduleNotificationAsync({
        content: {
          title: `Deadline in ${daysBefore} ${daysBefore === 1 ? 'day' : 'days'}`,
          body: `${title} — review your application checklist.`,
          data: { [REMINDER_MARKER]: true, opportunityId, category },
        },
        trigger: {
          type: SchedulableTriggerInputTypes.DATE,
          date: fireAt,
        },
      })));
}

async function buildReminderJobs(token: string, enabled: boolean[]) {
  const records = await getTracker(token);
  const activeRecords = records.filter(({ status }) => status !== 'Accepted' && status !== 'Rejected');
  const opportunities = await Promise.all(activeRecords.map((record) =>
    getOpportunity(record.opportunityType, String(record.opportunity))));
  const now = Date.now();
  const jobs: {
    opportunityId: string;
    category: string;
    title: string;
    daysBefore: number;
    fireAt: Date;
  }[] = [];

  opportunities.forEach((opportunity) => {
    if (!opportunity.deadline) return;
    const deadline = new Date(opportunity.deadline);
    if (!Number.isFinite(deadline.getTime())) {
      throw new Error(`The deadline for "${opportunity.title}" is invalid.`);
    }
    DAYS_BEFORE_DEADLINE.forEach((daysBefore, index) => {
      if (!enabled[index]) return;
      const fireAt = new Date(deadline);
      fireAt.setDate(fireAt.getDate() - daysBefore);
      fireAt.setHours(9, 0, 0, 0);
      if (fireAt.getTime() > now) {
        jobs.push({
          opportunityId: opportunity.id,
          category: opportunity.category,
          title: opportunity.title,
          daysBefore,
          fireAt,
        });
      }
    });
  });

  return jobs.sort((left, right) => left.fireAt.getTime() - right.fireAt.getTime());
}
