export type Language = 'zh' | 'en' | 'th';

export interface DataPoint {
  id: number;
  x: string;
  y: string;
}

export interface Coefficients {
  a: number; // Quadratic (x^2)
  b: number; // Linear (x)
  c: number; // Intercept (Constant)
}

export interface Translations {
  fitTitle: string;
  fitDesc: string;
  xArrayTitle: string;
  yArrayTitle: string;
  calcFitBtn: string;
  resultDefault: string;
  reverseTitle: string;
  reverseDesc: string;
  xInputDesc: string;
  predictYBtn: string;
  predictedDefault: string;
  copySuccess: string;
  errorMinPoints: string;
  errorInvalidParams: string;
  clearBtn: string;
  chartTitle: string;
  copyHint: string;
}