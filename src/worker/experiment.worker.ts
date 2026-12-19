import {
  ExperimentProgress,
  ExperimentRequest,
  ExperimentResults,
  runExperimentBatch,
} from '../sim/experiment';

export type WorkerInMessage =
  | { type: 'start'; request: ExperimentRequest }
  | { type: 'cancel' };

export type WorkerOutMessage =
  | { type: 'progress'; progress: ExperimentProgress }
  | { type: 'complete'; results: ExperimentResults }
  | { type: 'cancelled' }
  | { type: 'error'; message: string };

let cancelled = false;

self.onmessage = (event: MessageEvent<WorkerInMessage>) => {
  const msg = event.data;

  if (msg.type === 'cancel') {
    cancelled = true;
    return;
  }

  if (msg.type === 'start') {
    cancelled = false;
    try {
      const results = runExperimentBatch(
        msg.request,
        (progress) => {
          const out: WorkerOutMessage = { type: 'progress', progress };
          self.postMessage(out);
        },
        () => cancelled,
      );

      if (results === null || cancelled) {
        const out: WorkerOutMessage = { type: 'cancelled' };
        self.postMessage(out);
      } else {
        const out: WorkerOutMessage = { type: 'complete', results };
        self.postMessage(out);
      }
    } catch (err) {
      const out: WorkerOutMessage = {
        type: 'error',
        message: err instanceof Error ? err.message : String(err),
      };
      self.postMessage(out);
    }
  }
};
