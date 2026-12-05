declare module "webgazer" {
  export type GazePrediction = {
    x: number;
    y: number;
  };
  export type WebGazer = {
    applyKalmanFilter(value: boolean): WebGazer;
    begin(onFail?: () => void): Promise<WebGazer>;
    end(): WebGazer;
    /** The face tracker; its positions are the latest face-mesh landmarks as [x, y] pairs, or null without a face. */
    getTracker(): { getPositions(): null | number[][] };
    params: Record<string, unknown> & { faceMeshSolutionPath: string };
    pause(): WebGazer;
    recordScreenPosition(x: number, y: number, eventType?: string): WebGazer;
    resume(): Promise<WebGazer>;
    saveDataAcrossSessions(value: boolean): WebGazer;
    setGazeListener(listener: (data: GazePrediction | null, elapsedMs: number) => void): WebGazer;
    showFaceFeedbackBox(value: boolean): WebGazer;
    showFaceOverlay(value: boolean): WebGazer;
    showPredictionPoints(value: boolean): WebGazer;
    showVideoPreview(value: boolean): WebGazer;
  };
  const webgazer: WebGazer;
  export default webgazer;
}
