import { buildBackboneBuffers, loadCableCollection } from "@/globe/backbone";

let abortController: AbortController | null = null;

self.onmessage = () => {
  abortController?.abort();
  abortController = new AbortController();
  const { signal } = abortController;

  void loadCableCollection(signal)
    .then((collection) => {
      if (signal.aborted) return;
      const buffers = buildBackboneBuffers(collection);
      if (signal.aborted) return;
      self.postMessage(
        { ok: true, buffers },
        {
          transfer: [
            buffers.positions.buffer,
            buffers.sides.buffer,
            buffers.along.buffer,
            buffers.phase.buffer,
            buffers.indices.buffer,
          ],
        },
      );
    })
    .catch((err: unknown) => {
      if (signal.aborted) return;
      self.postMessage({
        ok: false,
        error: err instanceof Error ? err.message : "cable load failed",
      });
    });
};
