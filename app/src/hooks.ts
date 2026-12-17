import { useEffect, useState } from 'react';
import type { Unsubscribe } from 'firebase/firestore';

import { needsGroupForValidation } from '@engagement/shared';

import type { UserProfile } from './auth-context';
import { firebaseErrorMessage } from './auth-context';
import {
  subscribeActivityTypes,
  subscribeGroupSubmissions,
  subscribeLeaderboard,
  subscribeOwnLedger,
  subscribeOwnSubmissions,
  subscribePublishedNews,
  subscribeUpcomingEvents,
  subscribeValidationQueue,
  type ActivityType,
  type EventItem,
  type LedgerEntry,
  type MemberItem,
  type NewsItem,
  type Submission,
} from './db';

function useSubscribed<T>(
  start: (
    onChange: (items: T[]) => void,
    onError: (error: Error) => void,
  ) => Unsubscribe,
  deps: React.DependencyList,
) {
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);

    const unsubscribe = start(
      (next) => {
        if (!active) return;
        setItems(next);
        setError(null);
        setLoading(false);
      },
      (nextError) => {
        if (!active) return;
        setError(firebaseErrorMessage(nextError));
        setLoading(false);
      },
    );

    return () => {
      active = false;
      unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { items, loading, error };
}

export function useActivityTypes() {
  return useSubscribed<ActivityType>((onChange, onError) => subscribeActivityTypes(onChange, onError), []);
}

export function useOwnSubmissions(uid: string) {
  return useSubscribed<Submission>(
    (onChange, onError) => subscribeOwnSubmissions(uid, onChange, onError),
    [uid],
  );
}

export function useOwnLedger(uid: string) {
  return useSubscribed<LedgerEntry>(
    (onChange, onError) => subscribeOwnLedger(uid, onChange, onError),
    [uid],
  );
}

export function useUpcomingEvents() {
  return useSubscribed<EventItem>(
    (onChange, onError) => subscribeUpcomingEvents(onChange, onError),
    [],
  );
}

export function usePublishedNews() {
  return useSubscribed<NewsItem>(
    (onChange, onError) => subscribePublishedNews(onChange, onError),
    [],
  );
}

export function useLeaderboard() {
  return useSubscribed<MemberItem>(
    (onChange, onError) => subscribeLeaderboard(onChange, onError),
    [],
  );
}

export function useValidationQueue(profile: UserProfile | null) {
  return useSubscribed<Submission>(
    (onChange, onError) => {
      if (!profile) return () => undefined;
      if (needsGroupForValidation(profile.role) && !profile.groupId) {
        return () => undefined;
      }
      if (profile.role === 'responsable' && !profile.id) {
        return () => undefined;
      }
      return subscribeValidationQueue(profile, onChange, onError);
    },
    [profile?.id, profile?.role, profile?.groupId],
  );
}

export function useGroupSubmissions(groupId: string | null | undefined) {
  return useSubscribed<Submission>(
    (onChange, onError) => {
      if (!groupId) return () => undefined;
      return subscribeGroupSubmissions(groupId, onChange, onError);
    },
    [groupId],
  );
}
