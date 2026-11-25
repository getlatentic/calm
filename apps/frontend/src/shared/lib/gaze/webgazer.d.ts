declare module "webgazer" {
  export interface GazePrediction {
    x: number;
    y: number;
  }
  export interface WebGazer {
    params: Record<string, unknown> & { faceMeshSolutionPath: string };
    setGazeListener(listener: (data: GazePrediction | null, elapsedMs: number) => void): WebGazer;
    saveDataAcrossSessions(value: boolean): WebGazer;
    applyKalmanFilter(value: boolean): WebGazer;
    showVideoPreview(value: boolean): WebGazer;
    showPredictionPoints(value: boolean): WebGazer;
    showFaceOverlay(value: boolean): WebGazer;
    showFaceFeedbackBox(value: boolean): WebGazer;
    recordScreenPosition(x: number, y: number, eventType?: string): WebGazer;
    begin(onFail?: () => void): Promise<WebGazer>;
    pause(): WebGazer;
    resume(): Promise<WebGazer>;
    end(): WebGazer;
    /** The face tracker; its positions are the latest face-mesh landmarks as [x, y] pairs, or null without a face. */
    getTracker(): { getPositions(): number[][] | null };
  }
  const webgazer: WebGazer;
  export default webgazer;
}
