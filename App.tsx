import React, { useState } from 'react';
import { I18N } from './constants';
import { Language, DataPoint, Coefficients } from './types';
import { Button } from './components/Button';
import { Scatter, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Line, ComposedChart, Legend } from 'recharts';
import { LucideClipboardCopy, LucideEraser, LucideCalculator, LucideTrendingUp, LucideGlobe } from 'lucide-react';

// Math Logic Helper (Gaussian Elimination)
const solveLinearSystem = (A: number[][], B: number[]): number[] => {
  const size = A.length;
  // Deep copy to avoid mutating original arrays if passed by reference in a different context
  const m = A.map(row => [...row]);
  const r = [...B];

  for (let i = 0; i < size; i++) {
    let maxRow = i;
    for (let k = i + 1; k < size; k++) {
      if (Math.abs(m[k][i]) > Math.abs(m[maxRow][i])) maxRow = k;
    }
    [m[i], m[maxRow]] = [m[maxRow], m[i]];
    [r[i], r[maxRow]] = [r[maxRow], r[i]];

    for (let k = i + 1; k < size; k++) {
      const factor = m[k][i] / m[i][i];
      r[k] -= factor * r[i];
      for (let j = i; j < size; j++) {
        m[k][j] -= factor * m[i][j];
      }
    }
  }

  const x = new Array(size);
  for (let i = size - 1; i >= 0; i--) {
    x[i] = r[i] / m[i][i];
    for (let k = i - 1; k >= 0; k--) {
      r[k] -= m[k][i] * x[i];
    }
  }
  return x;
};

const App: React.FC = () => {
  const [lang, setLang] = useState<Language>('zh');
  const t = I18N[lang];

  // State for Fitting Section
  const [points, setPoints] = useState<DataPoint[]>(
    Array.from({ length: 5 }, (_, i) => ({ id: i, x: '', y: '' }))
  );
  const [fitResult, setFitResult] = useState<string>('');
  const [coeffs, setCoeffs] = useState<Coefficients | null>(null);
  
  // State for Reverse Section
  const [reverseParams, setReverseParams] = useState<string>('');
  const [reverseXInput, setReverseXInput] = useState<string>('');
  const [reverseResult, setReverseResult] = useState<string>('');
  
  // UI State
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);

  // --- Handlers ---

  const handlePointChange = (index: number, field: 'x' | 'y', value: string) => {
    const newPoints = [...points];
    newPoints[index][field] = value;
    setPoints(newPoints);
  };

  const handleClear = () => {
    setPoints(Array.from({ length: 5 }, (_, i) => ({ id: i, x: '', y: '' })));
    setFitResult('');
    setCoeffs(null);
    setReverseParams('');
    setReverseXInput('');
    setReverseResult('');
  };

  const calculateFit = () => {
    const validPoints = points
      .filter(p => p.x.trim() !== '' && p.y.trim() !== '')
      .map(p => ({ x: parseFloat(p.x), y: parseFloat(p.y) }));

    if (validPoints.length < 3) {
      alert(t.errorMinPoints);
      return;
    }

    const n = validPoints.length;
    let sumX = 0, sumX2 = 0, sumX3 = 0, sumX4 = 0;
    let sumY = 0, sumXY = 0, sumX2Y = 0;

    validPoints.forEach(p => {
      const { x, y } = p;
      const x2 = x * x;
      sumX += x;
      sumX2 += x2;
      sumX3 += x2 * x;
      sumX4 += x2 * x2;
      sumY += y;
      sumXY += x * y;
      sumX2Y += x2 * y;
    });

    const A = [
      [n, sumX, sumX2],
      [sumX, sumX2, sumX3],
      [sumX2, sumX3, sumX4]
    ];
    const B = [sumY, sumXY, sumX2Y];

    try {
      const solution = solveLinearSystem(A, B);
      // Mapping based on original logic:
      // Equation: y = C + Bx + Ax^2
      // solution[0] is constant term (C)
      // solution[1] is linear term (B)
      // solution[2] is quadratic term (A)
      
      const newCoeffs = {
        c: solution[0],
        b: solution[1],
        a: solution[2]
      };

      setCoeffs(newCoeffs);

      const resultText = 
        `COFA=${newCoeffs.a.toFixed(12)}\n` +
        `COFB=${newCoeffs.b.toFixed(12)}\n` +
        `COFC=${newCoeffs.c.toFixed(12)}`;
      
      setFitResult(resultText);
      // Auto-populate reverse params for convenience
      setReverseParams(resultText); 

    } catch (e) {
      console.error(e);
      alert("Singular matrix or calculation error.");
    }
  };

  const calculateReverse = () => {
    // Parse params
    const lines = reverseParams.split(/\r?\n/);
    const params: Record<string, number> = {};
    lines.forEach(line => {
      const parts = line.split('=');
      if (parts.length === 2) {
        const key = parts[0].trim();
        const value = parseFloat(parts[1].trim());
        if (!isNaN(value)) params[key] = value;
      }
    });

    if (params['COFA'] === undefined || params['COFB'] === undefined || params['COFC'] === undefined) {
      alert(t.errorInvalidParams);
      return;
    }

    const { COFA: a, COFB: b, COFC: c } = params;

    const xValuesStr = reverseXInput.split(/[\s,]+/);
    const results: string[] = [];

    xValuesStr.forEach(str => {
      const xVal = parseFloat(str);
      if (!isNaN(xVal)) {
        const yVal = c + (b * xVal) + (a * xVal * xVal);
        results.push(`x = ${xVal}  →  y = ${yVal.toFixed(4)}`);
      }
    });

    setReverseResult(results.length > 0 ? results.join('\n') : t.predictedDefault);
  };

  const copyToClipboard = (text: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text).then(() => {
      setCopyFeedback(t.copySuccess);
      setTimeout(() => setCopyFeedback(null), 2000);
    });
  };

  // --- Chart Data Preparation ---
  const { chartData, scatterData, hasFit } = React.useMemo(() => {
    const validPoints = points
      .filter(p => p.x.trim() !== '' && p.y.trim() !== '')
      .map(p => ({ x: parseFloat(p.x), y: parseFloat(p.y), id: p.id }));

    if (!coeffs || validPoints.length < 3) {
      // If no fit, chartData (for axes) is just points
      return { chartData: validPoints, scatterData: validPoints, hasFit: false };
    }

    // Generate curve points
    const allX = validPoints.map(p => p.x);
    const minX = Math.min(...allX);
    const maxX = Math.max(...allX);
    
    // Calculate domain padding
    const domainSpan = maxX - minX || 1; // avoid zero span
    const padding = domainSpan * 0.15; // 15% padding
    
    const startX = minX - padding;
    const endX = maxX + padding;
    
    const steps = 100;
    const stepSize = (endX - startX) / steps;

    const curvePoints = [];
    for (let i = 0; i <= steps; i++) {
      const x = startX + (i * stepSize);
      // y = c + bx + ax^2
      const y = coeffs.c + (coeffs.b * x) + (coeffs.a * x * x);
      curvePoints.push({ x, y });
    }

    return { chartData: curvePoints, scatterData: validPoints, hasFit: true };
  }, [points, coeffs]);

  return (
    <div className="min-h-screen p-4 md:p-8 flex flex-col items-center">
      <div className="w-full max-w-6xl space-y-6">
        
        {/* Header */}
        <header className="flex flex-col md:flex-row justify-between items-center bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
          <div className="flex items-center gap-3 mb-4 md:mb-0">
            <div className="bg-blue-600 p-2 rounded-lg text-white">
              <LucideTrendingUp size={24} />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-800">Quadratic Fit Pro</h1>
              <p className="text-xs text-slate-400">Scientific Regression Tool</p>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="relative">
              <LucideGlobe className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
              <select 
                value={lang} 
                onChange={(e) => setLang(e.target.value as Language)}
                className="pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-700 focus:ring-2 focus:ring-blue-500 outline-none appearance-none cursor-pointer hover:bg-slate-100 transition-colors"
              >
                <option value="zh">中文 (Chinese)</option>
                <option value="en">English</option>
                <option value="th">ไทย (Thai)</option>
              </select>
            </div>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* Left Column: Data Input */}
          <div className="lg:col-span-5 space-y-6">
            <section className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
              <div className="p-6 border-b border-slate-50">
                <h2 className="text-lg font-semibold text-slate-800">{t.fitTitle}</h2>
                <p className="text-sm text-slate-500 mt-1">{t.fitDesc}</p>
              </div>
              
              <div className="p-6">
                <div className="grid grid-cols-2 gap-4 mb-2 font-medium text-xs text-slate-500 uppercase tracking-wider">
                  <div>{t.xArrayTitle}</div>
                  <div>{t.yArrayTitle}</div>
                </div>
                
                <div className="space-y-3">
                  {points.map((point, idx) => (
                    <div key={point.id} className="grid grid-cols-2 gap-4">
                      <input
                        type="number"
                        placeholder={`x${idx + 1}`}
                        value={point.x}
                        onChange={(e) => handlePointChange(idx, 'x', e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all placeholder:text-slate-300 font-mono text-sm"
                      />
                      <input
                        type="number"
                        placeholder={`y${idx + 1}`}
                        value={point.y}
                        onChange={(e) => handlePointChange(idx, 'y', e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all placeholder:text-slate-300 font-mono text-sm"
                      />
                    </div>
                  ))}
                </div>

                <div className="flex gap-3 mt-6">
                  <Button onClick={calculateFit} className="flex-1">
                    <LucideCalculator className="w-4 h-4" />
                    {t.calcFitBtn}
                  </Button>
                  <Button variant="secondary" onClick={handleClear} title={t.clearBtn}>
                    <LucideEraser className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </section>

            {/* Result Box */}
            <section className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
               <div className="flex justify-between items-center mb-2">
                 <h3 className="text-sm font-semibold text-slate-700">Coefficients</h3>
                 {copyFeedback && <span className="text-xs text-green-600 bg-green-50 px-2 py-0.5 rounded-full animate-fade-in">{copyFeedback}</span>}
               </div>
               <div 
                 onClick={() => copyToClipboard(fitResult)}
                 className={`w-full p-4 rounded-xl bg-slate-800 text-slate-50 font-mono text-sm leading-relaxed cursor-pointer hover:bg-slate-700 transition-colors relative group min-h-[100px] flex items-center justify-center text-center ${fitResult ? 'items-start text-left' : ''}`}
               >
                 {fitResult ? (
                   <>
                     <div className="whitespace-pre-wrap w-full">{fitResult}</div>
                     <LucideClipboardCopy className="absolute top-3 right-3 text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity w-4 h-4" />
                   </>
                 ) : (
                   <span className="text-slate-500 italic">{t.resultDefault}</span>
                 )}
               </div>
               {fitResult && <p className="text-center text-xs text-slate-400 mt-2">{t.copyHint}</p>}
            </section>
          </div>

          {/* Right Column: Visualization & Reverse */}
          <div className="lg:col-span-7 space-y-6">
            
            {/* Chart */}
            <section className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6 min-h-[350px] flex flex-col">
              <h2 className="text-lg font-semibold text-slate-800 mb-4">{t.chartTitle}</h2>
              <div className="flex-1 w-full h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart 
                    data={chartData} 
                    margin={{ top: 20, right: 20, bottom: 20, left: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis 
                      dataKey="x" 
                      type="number" 
                      domain={['auto', 'auto']} 
                      tick={{fill: '#94a3b8', fontSize: 12}}
                      tickLine={false}
                      axisLine={{stroke: '#cbd5e1'}}
                      allowDataOverflow={false}
                    />
                    <YAxis 
                      tick={{fill: '#94a3b8', fontSize: 12}} 
                      tickLine={false}
                      axisLine={{stroke: '#cbd5e1'}}
                      domain={['auto', 'auto']}
                    />
                    <Tooltip 
                      cursor={{ strokeDasharray: '3 3' }}
                      contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                      labelFormatter={(label) => `x: ${parseFloat(label).toFixed(2)}`}
                    />
                    <Legend />
                    {/* The calculated curve */}
                    {hasFit && (
                      <Line 
                        type="monotone" 
                        dataKey="y" 
                        stroke="#2563eb" 
                        strokeWidth={2} 
                        dot={false} 
                        name="Fit Curve"
                        activeDot={false}
                        animationDuration={500}
                        connectNulls
                      />
                    )}
                    {/* The input points - Explicitly passed via data prop to ensure they render over line */}
                    <Scatter 
                      data={scatterData}
                      name="Data Points" 
                      dataKey="y" 
                      fill="#ef4444" 
                      shape="circle"
                      animationDuration={500}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* Reverse Calculation */}
            <section className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
              <div className="border-b border-slate-50 pb-4 mb-4">
                <h2 className="text-lg font-semibold text-slate-800">{t.reverseTitle}</h2>
                <p className="text-sm text-slate-500">{t.reverseDesc}</p>
              </div>

              <div className="space-y-4">
                <textarea
                  value={reverseParams}
                  onChange={(e) => setReverseParams(e.target.value)}
                  placeholder="COFA=-0.00057...&#10;COFB=0.054...&#10;COFC=-0.000..."
                  className="w-full h-24 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-green-500 outline-none transition-all font-mono text-sm resize-none"
                />

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">{t.xInputDesc}</label>
                  <input
                    type="text"
                    value={reverseXInput}
                    onChange={(e) => setReverseXInput(e.target.value)}
                    placeholder="1, 2.5, 3, 10..."
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-green-500 outline-none transition-all font-mono text-sm"
                  />
                </div>

                <Button onClick={calculateReverse} className="w-full !bg-green-600 hover:!bg-green-700 hover:!shadow-green-200">
                  {t.predictYBtn}
                </Button>

                <div 
                   onClick={() => copyToClipboard(reverseResult)}
                   className={`w-full p-4 mt-2 rounded-xl bg-green-50 text-green-900 border border-green-100 font-mono text-sm cursor-pointer hover:bg-green-100 transition-colors relative group min-h-[60px] flex items-center justify-center text-center ${reverseResult ? 'items-start text-left' : ''}`}
                >
                  {reverseResult ? (
                     <>
                       <div className="whitespace-pre-wrap w-full">{reverseResult}</div>
                       <LucideClipboardCopy className="absolute top-3 right-3 text-green-700 opacity-0 group-hover:opacity-100 transition-opacity w-4 h-4" />
                     </>
                  ) : (
                    <span className="text-green-800/50 italic">{t.predictedDefault}</span>
                  )}
                </div>
              </div>
            </section>

          </div>
        </div>

        {/* Footer */}
        <footer className="text-center py-6 text-slate-400 text-sm">
          <p>© 2025 Created by <span className="font-semibold text-slate-600">@khunkish</span></p>
        </footer>
      </div>
    </div>
  );
};

export default App;