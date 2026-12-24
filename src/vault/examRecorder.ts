import type { ExamEntry } from './examJournal';
import type { ExamPurposeReview } from './examDeposits';

type Draft = { entry: ExamEntry; review?: ExamPurposeReview };

/** Guarda o exame em andamento uma gravação por vez, sempre com a versão mais recente. */
export class ExamRecorder {
  #latest: Draft | null = null;
  #dirty = false;
  #running: Promise<void> | null = null;
  readonly #save: (entry: ExamEntry, review?: ExamPurposeReview) => Promise<void>;

  constructor(save: (entry: ExamEntry, review?: ExamPurposeReview) => Promise<void>) {
    this.#save = save;
  }

  update(entry: ExamEntry, review?: ExamPurposeReview): void {
    this.#latest = { entry, review };
    this.#dirty = true;
  }

  /** Resolve quando a última versão estiver gravada. Em falha, a versão continua pendente. */
  flush(): Promise<void> {
    this.#running ??= this.#drain();
    return this.#running;
  }

  async #drain(): Promise<void> {
    // Garante que `#running` já foi atribuído antes de ser limpo abaixo.
    await Promise.resolve();
    try {
      while (this.#dirty && this.#latest) {
        const { entry, review } = this.#latest;
        this.#dirty = false;
        try {
          await this.#save(entry, review);
        } catch (error) {
          this.#dirty = true;
          throw error;
        }
      }
    } finally {
      this.#running = null;
    }
  }
}
