import type { PageSummaryDto } from '@tavlo/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiClientError } from '../../lib/api';

export type SaveStatus = 'saved' | 'unsaved' | 'saving' | 'error' | 'conflict';

export interface PageDraft {
  title: string;
  contentJson: Record<string, unknown>;
}

export interface UsePageAutosaveOptions {
  page: PageSummaryDto | null;
  saveFn: (
    pageId: string,
    payload: { title: string; contentJson: Record<string, unknown>; expectedVersion: number },
  ) => Promise<{ page: PageSummaryDto }>;
  onSaved?: (page: PageSummaryDto) => void;
  debounceMs?: number;
}

function serializeDraft(draft: PageDraft): string {
  return JSON.stringify({ title: draft.title, contentJson: draft.contentJson });
}

export function usePageAutosave({
  page,
  saveFn,
  onSaved,
  debounceMs = 1000,
}: UsePageAutosaveOptions) {
  const [status, setStatus] = useState<SaveStatus>('saved');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const activePageIdRef = useRef<string | null>(page?.id ?? null);
  const versionRef = useRef<number>(page?.version ?? 1);
  const inFlightRef = useRef<boolean>(false);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const lastSavedKeyRef = useRef<string>(
    page ? serializeDraft({ title: page.title, contentJson: page.contentJson }) : '',
  );
  const latestDraftRef = useRef<PageDraft | null>(
    page ? { title: page.title, contentJson: page.contentJson } : null,
  );
  const latestDraftKeyRef = useRef<string>(lastSavedKeyRef.current);

  const saveFnRef = useRef(saveFn);
  saveFnRef.current = saveFn;
  const onSavedRef = useRef(onSaved);
  onSavedRef.current = onSaved;

  const clearDebounce = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
  }, []);

  const resetForPage = useCallback(
    (nextPage: PageSummaryDto | null) => {
      clearDebounce();
      activePageIdRef.current = nextPage?.id ?? null;
      versionRef.current = nextPage?.version ?? 1;
      inFlightRef.current = false;

      if (nextPage) {
        const draft: PageDraft = {
          title: nextPage.title,
          contentJson: nextPage.contentJson,
        };
        const key = serializeDraft(draft);
        lastSavedKeyRef.current = key;
        latestDraftRef.current = draft;
        latestDraftKeyRef.current = key;
      } else {
        lastSavedKeyRef.current = '';
        latestDraftRef.current = null;
        latestDraftKeyRef.current = '';
      }

      setStatus('saved');
      setErrorMessage(null);
    },
    [clearDebounce],
  );

  // Sync when switching to a different page
  const prevPageIdRef = useRef<string | null>(page?.id ?? null);
  useEffect(() => {
    const nextId = page?.id ?? null;
    if (prevPageIdRef.current !== nextId) {
      prevPageIdRef.current = nextId;
      resetForPage(page);
    }
  }, [page, resetForPage]);

  const executeSave = useCallback(async () => {
    const targetPageId = activePageIdRef.current;
    const draft = latestDraftRef.current;
    const draftKey = latestDraftKeyRef.current;

    if (!targetPageId || !draft) return;
    if (inFlightRef.current) return;
    if (draftKey === lastSavedKeyRef.current) {
      setStatus('saved');
      return;
    }

    inFlightRef.current = true;
    setStatus('saving');
    setErrorMessage(null);

    const payloadTitle = draft.title.trim() || 'Untitled';

    try {
      const { page: savedPage } = await saveFnRef.current(targetPageId, {
        title: payloadTitle,
        contentJson: draft.contentJson,
        expectedVersion: versionRef.current,
      });

      // Stale response guard: ignore if user switched to another page
      if (activePageIdRef.current !== targetPageId) {
        return;
      }

      versionRef.current = savedPage.version;
      lastSavedKeyRef.current = draftKey;
      inFlightRef.current = false;
      onSavedRef.current?.(savedPage);

      // If user continued editing while save was in-flight, immediately save the latest draft
      if (latestDraftKeyRef.current !== lastSavedKeyRef.current) {
        void executeSave();
      } else {
        setStatus('saved');
      }
    } catch (error: unknown) {
      if (activePageIdRef.current !== targetPageId) {
        return;
      }
      inFlightRef.current = false;

      if (error instanceof ApiClientError && error.status === 409) {
        setStatus('conflict');
        setErrorMessage(error.message);
        return;
      }

      setStatus('error');
      setErrorMessage(error instanceof ApiClientError ? error.message : 'Unable to save changes.');
    }
  }, []);

  const queueChange = useCallback(
    (partial: Partial<PageDraft>) => {
      if (!activePageIdRef.current || !latestDraftRef.current) return;
      if (status === 'conflict') return;

      const nextDraft: PageDraft = {
        title: partial.title !== undefined ? partial.title : latestDraftRef.current.title,
        contentJson:
          partial.contentJson !== undefined
            ? partial.contentJson
            : latestDraftRef.current.contentJson,
      };
      const nextKey = serializeDraft(nextDraft);
      latestDraftRef.current = nextDraft;
      latestDraftKeyRef.current = nextKey;

      if (nextKey === lastSavedKeyRef.current) {
        clearDebounce();
        if (!inFlightRef.current) {
          setStatus('saved');
        }
        return;
      }

      if (!inFlightRef.current) {
        setStatus('unsaved');
      }

      clearDebounce();
      debounceTimerRef.current = setTimeout(() => {
        debounceTimerRef.current = null;
        void executeSave();
      }, debounceMs);
    },
    [clearDebounce, debounceMs, executeSave, status],
  );

  const flushNow = useCallback(() => {
    clearDebounce();
    if (status === 'conflict') return;
    if (latestDraftKeyRef.current !== lastSavedKeyRef.current && !inFlightRef.current) {
      void executeSave();
    }
  }, [clearDebounce, executeSave, status]);

  const retry = useCallback(() => {
    if (status === 'conflict') return;
    setErrorMessage(null);
    void executeSave();
  }, [executeSave, status]);

  useEffect(() => {
    return () => {
      clearDebounce();
    };
  }, [clearDebounce]);

  return {
    status,
    errorMessage,
    queueChange,
    flushNow,
    retry,
    resetForPage,
  };
}
