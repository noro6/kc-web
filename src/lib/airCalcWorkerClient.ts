import {
  runAirCalcSimulation,
  type SimulationInput,
  type SimulationOutput,
} from '@/classes/aerialCombat/simulationRunner';
import type { AirCalcWorkerRequest, AirCalcWorkerResponse } from '@/workers/airCalc.worker';

export interface AirCalcRunResult {
  cancelled: boolean;
  output?: SimulationOutput;
}

interface PendingRequest {
  requestId: number;
  input: SimulationInput;
  isHeavy: boolean;
  resolve: (result: AirCalcRunResult) => void;
  reject: (reason?: unknown) => void;
}

const HEAVY_SIMULATION_THRESHOLD = 50000;

export class AirCalcWorkerClient {
  private worker: Worker | null = null;

  private nextRequestId = 1;

  private pending: PendingRequest | null = null;

  /** 一度でも応答があれば Worker は起動できている */
  private hasResponded = false;

  /** 起動・読込に失敗した環境では以降ずっと同期実行する */
  private isUnavailable = false;

  private ensureWorker(): Worker {
    if (!this.worker) {
      this.worker = new Worker(
        new URL('../workers/airCalc.worker.ts', import.meta.url),
        { type: 'module' },
      );
      this.worker.addEventListener('message', this.handleMessage);
      this.worker.addEventListener('error', this.handleError);
    }
    return this.worker;
  }

  private handleMessage = (event: MessageEvent<AirCalcWorkerResponse>): void => {
    this.hasResponded = true;
    const current = this.pending;
    if (!current || event.data.requestId !== current.requestId) {
      return;
    }
    this.pending = null;
    if (event.data.error) {
      current.reject(new Error(event.data.error));
      return;
    }
    current.resolve({ cancelled: false, output: event.data.output });
  };

  private handleError = (event: ErrorEvent): void => {
    const current = this.pending;
    this.pending = null;
    this.terminateWorker();
    if (!this.hasResponded) {
      this.isUnavailable = true;
      if (current) this.runSync(current);
      return;
    }
    current?.reject(event.error ?? new Error(event.message || 'Worker calculation failed'));
  };

  private runSync(request: Pick<PendingRequest, 'input' | 'resolve' | 'reject'>): void {
    try {
      request.resolve({ cancelled: false, output: runAirCalcSimulation(request.input) });
    } catch (error) {
      request.reject(error);
    }
  }

  private terminateWorker(): void {
    if (this.worker) {
      this.worker.removeEventListener('message', this.handleMessage);
      this.worker.removeEventListener('error', this.handleError);
      this.worker.terminate();
      this.worker = null;
    }
  }

  public async run(input: SimulationInput): Promise<AirCalcRunResult> {
    // 最新優先：直前の未完了リクエストは即キャンセル扱い
    if (this.pending) {
      const prev = this.pending;
      this.pending = null;
      prev.resolve({ cancelled: true });
      if (prev.isHeavy) {
        this.terminateWorker();
      }
    }

    // 防空通常・重爆は O(1)、および Worker を使えない環境（Node テスト等）では即時同期実行
    if (input.mode === 'defense' || this.isUnavailable || typeof Worker === 'undefined') {
      const output = runAirCalcSimulation(input);
      return { cancelled: false, output };
    }

    const requestId = this.nextRequestId;
    this.nextRequestId += 1;

    return new Promise<AirCalcRunResult>((resolve, reject) => {
      let worker: Worker;
      try {
        worker = this.ensureWorker();
      } catch (error) {
        console.error(error);
        this.isUnavailable = true;
        this.runSync({ input, resolve, reject });
        return;
      }
      this.pending = {
        requestId,
        input,
        isHeavy: input.maxCount >= HEAVY_SIMULATION_THRESHOLD,
        resolve,
        reject,
      };
      const message: AirCalcWorkerRequest = { requestId, input };
      try {
        worker.postMessage(message);
      } catch (error) {
        if (this.pending?.requestId === requestId) {
          this.pending = null;
        }
        // Structured Clone 失敗などの場合は同期フォールバックせず呼び出し側へ通知
        reject(error);
      }
    });
  }

  public dispose(): void {
    if (this.pending) {
      const prev = this.pending;
      this.pending = null;
      prev.resolve({ cancelled: true });
    }
    this.terminateWorker();
  }
}

export const airCalcWorkerClient = new AirCalcWorkerClient();
