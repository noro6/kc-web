import {
  applySimulationOutput,
  extractSimulationInput,
  runAirCalcSimulation,
} from './aerialCombat/simulationRunner';
import AirbaseInfo from './airbase/airbaseInfo';
import BattleInfo from './enemy/battleInfo';
import FleetInfo from './fleet/fleetInfo';

export default class CalcManager {
  /** 防空計算モードか否か 基地航空隊欄で制御 */
  public isDefense: boolean;

  public airbaseInfo: AirbaseInfo;

  public battleInfo: BattleInfo;

  public fleetInfo: FleetInfo;

  public mainBattle: number;

  constructor() {
    this.airbaseInfo = new AirbaseInfo();
    this.battleInfo = new BattleInfo();
    this.fleetInfo = new FleetInfo();
    this.isDefense = false;
    this.mainBattle = 0;
  }

  /**
   * 計算処理を行い、各種結果情報を更新
   * @return {*}  {Promise<void>}
   * @memberof CalcManager
   */
  public async updateInfo(simulationCount = 10000): Promise<void> {
    const input = extractSimulationInput(this, simulationCount);
    const output = runAirCalcSimulation(input);
    applySimulationOutput(this, output);
  }
}
