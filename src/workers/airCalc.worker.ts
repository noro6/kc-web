import {
  runAirCalcSimulation,
  type SimulationInput,
  type SimulationOutput,
} from '@/classes/aerialCombat/simulationRunner';

export interface AirCalcWorkerRequest {
  requestId: number;
  input: SimulationInput;
}

export interface AirCalcWorkerResponse {
  requestId: number;
  output?: SimulationOutput;
  error?: string;
}

self.addEventListener('message', (event: MessageEvent<AirCalcWorkerRequest>) => {
  const { requestId, input } = event.data;
  try {
    const output = runAirCalcSimulation(input);
    const response: AirCalcWorkerResponse = { requestId, output };
    self.postMessage(response);
  } catch (error) {
    const response: AirCalcWorkerResponse = {
      requestId,
      error: error instanceof Error ? error.message : String(error),
    };
    self.postMessage(response);
  }
});
