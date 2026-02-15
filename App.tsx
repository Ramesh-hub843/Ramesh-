
import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { DataPoint, ColumnMetadata, DataType, ChartType, Statistics } from './types';
import { calculateStatistics, calculateCorrelation } from './services/statsEngine';
import { generateDataInsights } from './services/gemini';
import { 
  BarChart, Bar, LineChart, Line, ScatterChart, Scatter, PieChart, Pie, AreaChart, Area,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Cell 
} from 'recharts';

// Main Application
export default function App() {
  const [data, setData] = useState<DataPoint[]>([]);
  const [columns, setColumns] = useState<ColumnMetadata[]>([]);
  const [fileName, setFileName] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'charts' | 'table' | 'ai'>('overview');
  
  // Chart state
  const [chartType, setChartType] = useState<ChartType>(ChartType.BAR);
  const [xAxis, setXAxis] = useState<string>('');
  const [yAxis, setYAxis] = useState<string>('');
  const [aiInsight, setAiInsight] = useState<string>('');

  const numericColumns = useMemo(() => columns.filter(c => c.type === 'numeric').map(c => c.name), [columns]);
  const categoricalColumns = useMemo(() => columns.filter(c => c.type === 'categorical').map(c => c.name), [columns]);

  const stats = useMemo(() => {
    const s: Record<string, Statistics> = {};
    numericColumns.forEach(col => {
      s[col] = calculateStatistics(data, col);
    });
    return s;
  }, [data, numericColumns]);

  const correlations = useMemo(() => {
    if (numericColumns.length < 2) return [];
    const pairs: { x: string, y: string, value: number }[] = [];
    for (let i = 0; i < numericColumns.length; i++) {
      for (let j = i + 1; j < numericColumns.length; j++) {
        pairs.push({
          x: numericColumns[i],
          y: numericColumns[j],
          value: calculateCorrelation(data, numericColumns[i], numericColumns[j])
        });
      }
    }
    return pairs;
  }, [data, numericColumns]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsLoading(true);
    setFileName(file.name);
    setAiInsight('');

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const rows = text.split('\n').map(row => row.split(','));
        const headers = rows[0].map(h => h.trim());
        const parsedData = rows.slice(1)
          .filter(row => row.length === headers.length)
          .map(row => {
            const obj: DataPoint = {};
            headers.forEach((h, i) => {
              const val = row[i].trim();
              obj[h] = isNaN(Number(val)) ? val : Number(val);
            });
            return obj;
          });

        const meta: ColumnMetadata[] = headers.map(h => ({
          name: h,
          type: typeof parsedData[0]?.[h] === 'number' ? 'numeric' : 'categorical'
        }));

        setColumns(meta);
        setData(parsedData);
        if (meta.length > 0) {
          setXAxis(meta[0].name);
          const firstNum = meta.find(m => m.type === 'numeric')?.name || meta[0].name;
          setYAxis(firstNum);
        }
      } catch (err) {
        alert("Error parsing CSV. Please ensure it is a valid comma-separated file.");
      } finally {
        setIsLoading(false);
      }
    };
    reader.readAsText(file);
  };

  const fetchAIInsights = async () => {
    if (data.length === 0) return;
    setIsLoading(true);
    const result = await generateDataInsights(fileName, stats, data.slice(0, 5));
    setAiInsight(result);
    setActiveTab('ai');
    setIsLoading(false);
  };

  const renderChart = () => {
    if (!data.length || !xAxis || !yAxis) return <div className="h-full flex items-center justify-center text-slate-400">Select axis to view chart</div>;

    const CommonProps = {
      data: data.slice(0, 100), // Limit for performance in preview
      margin: { top: 20, right: 30, left: 20, bottom: 60 }
    };

    const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

    switch (chartType) {
      case ChartType.BAR:
        return (
          <BarChart {...CommonProps}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
            <XAxis dataKey={xAxis} angle={-45} textAnchor="end" height={80} />
            <YAxis />
            <Tooltip />
            <Legend />
            <Bar dataKey={yAxis} fill="#3b82f6" radius={[4, 4, 0, 0]} />
          </BarChart>
        );
      case ChartType.LINE:
        return (
          <LineChart {...CommonProps}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
            <XAxis dataKey={xAxis} angle={-45} textAnchor="end" height={80} />
            <YAxis />
            <Tooltip />
            <Legend />
            <Line type="monotone" dataKey={yAxis} stroke="#3b82f6" strokeWidth={2} dot={{ r: 4 }} />
          </LineChart>
        );
      case ChartType.AREA:
        return (
          <AreaChart {...CommonProps}>
            <defs>
              <linearGradient id="colorY" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.8}/>
                <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
            <XAxis dataKey={xAxis} angle={-45} textAnchor="end" height={80} />
            <YAxis />
            <Tooltip />
            <Area type="monotone" dataKey={yAxis} stroke="#3b82f6" fillOpacity={1} fill="url(#colorY)" />
          </AreaChart>
        );
      case ChartType.SCATTER:
        return (
          <ScatterChart {...CommonProps}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis type="number" dataKey={xAxis} name={xAxis} />
            <YAxis type="number" dataKey={yAxis} name={yAxis} />
            <Tooltip cursor={{ strokeDasharray: '3 3' }} />
            <Scatter name="Data Points" data={data.slice(0, 100)} fill="#3b82f6" />
          </ScatterChart>
        );
      case ChartType.PIE:
        return (
          <PieChart>
            <Pie
              data={data.slice(0, 10)}
              cx="50%"
              cy="50%"
              labelLine={false}
              label={({ name }) => name}
              outerRadius={120}
              fill="#8884d8"
              dataKey={yAxis}
              nameKey={xAxis}
            >
              {data.slice(0, 10).map((entry, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip />
          </PieChart>
        );
      default:
        return null;
    }
  };

  return (
    <div className="flex flex-col h-screen max-w-[1600px] mx-auto overflow-hidden">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="bg-blue-600 p-2 rounded-lg">
            <i className="fas fa-chart-line text-white text-xl"></i>
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">InsightDash <span className="text-blue-600">AI</span></h1>
            <p className="text-xs text-slate-500 font-medium">Empower your data with intelligence</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 bg-blue-50 hover:bg-blue-100 text-blue-700 px-4 py-2 rounded-lg cursor-pointer transition-all border border-blue-200 font-medium text-sm">
            <i className="fas fa-upload"></i>
            {fileName ? 'Change Dataset' : 'Upload CSV'}
            <input type="file" accept=".csv" onChange={handleFileUpload} className="hidden" />
          </label>
          
          {data.length > 0 && (
            <button 
              onClick={fetchAIInsights}
              disabled={isLoading}
              className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg transition-all shadow-sm shadow-indigo-200 font-medium text-sm disabled:opacity-50"
            >
              <i className="fas fa-robot"></i>
              {isLoading ? 'Thinking...' : 'AI Insights'}
            </button>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex overflow-hidden">
        {data.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-12 text-center bg-slate-50">
            <div className="w-24 h-24 bg-blue-100 rounded-full flex items-center justify-center mb-6">
              <i className="fas fa-cloud-upload-alt text-4xl text-blue-600"></i>
            </div>
            <h2 className="text-2xl font-bold text-slate-800 mb-2">Get Started</h2>
            <p className="text-slate-500 max-w-md mb-8">
              Upload your CSV dataset to unlock interactive visualizations, statistical analysis, and AI-driven business reports.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full max-w-4xl">
              {[
                { icon: 'fa-chart-pie', title: 'Interactive Charts', desc: 'Bar, Line, Scatter and more with real-time updates.' },
                { icon: 'fa-calculator', title: 'Deep Stats', desc: 'Mean, Median, StdDev and Correlations out of the box.' },
                { icon: 'fa-brain', title: 'AI Storytelling', desc: 'Let Gemini explain your data trends and next steps.' }
              ].map((feature, i) => (
                <div key={i} className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                  <i className={`fas ${feature.icon} text-2xl text-blue-500 mb-4`}></i>
                  <h3 className="font-semibold mb-2">{feature.title}</h3>
                  <p className="text-sm text-slate-500">{feature.desc}</p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <>
            {/* Sidebar Controls */}
            <aside className="w-80 border-r border-slate-200 bg-white p-6 overflow-y-auto shrink-0 space-y-8">
              <div>
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4">Views</h3>
                <nav className="space-y-1">
                  {[
                    { id: 'overview', icon: 'fa-th-large', label: 'Overview' },
                    { id: 'charts', icon: 'fa-chart-area', label: 'Visualizer' },
                    { id: 'table', icon: 'fa-table', label: 'Raw Data' },
                    { id: 'ai', icon: 'fa-magic', label: 'AI Reports' }
                  ].map(tab => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id as any)}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                        activeTab === tab.id 
                        ? 'bg-blue-600 text-white shadow-md shadow-blue-100' 
                        : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <i className={`fas ${tab.icon} w-5`}></i>
                      {tab.label}
                    </button>
                  ))}
                </nav>
              </div>

              {activeTab === 'charts' && (
                <div className="space-y-6 animate-in slide-in-from-left duration-300">
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4">Chart Configuration</h3>
                  
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-2">Chart Type</label>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: ChartType.BAR, icon: 'fa-chart-bar' },
                        { id: ChartType.LINE, icon: 'fa-chart-line' },
                        { id: ChartType.AREA, icon: 'fa-chart-area' },
                        { id: ChartType.SCATTER, icon: 'fa-braille' },
                        { id: ChartType.PIE, icon: 'fa-chart-pie' }
                      ].map(type => (
                        <button
                          key={type.id}
                          onClick={() => setChartType(type.id)}
                          className={`p-3 rounded-lg border text-center transition-all ${
                            chartType === type.id 
                            ? 'border-blue-500 bg-blue-50 text-blue-600' 
                            : 'border-slate-200 hover:border-slate-300 text-slate-500'
                          }`}
                        >
                          <i className={`fas ${type.icon}`}></i>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-2">X-Axis (Label)</label>
                    <select 
                      value={xAxis}
                      onChange={(e) => setXAxis(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                    >
                      {columns.map(c => <option key={c.name} value={c.name}>{c.name}</option>)}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-2">Y-Axis (Value)</label>
                    <select 
                      value={yAxis}
                      onChange={(e) => setYAxis(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                    >
                      {numericColumns.map(c => <option key={c} value={c}>{c}</option>)}
                      {categoricalColumns.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                </div>
              )}

              <div className="pt-6 border-t border-slate-100">
                <div className="bg-slate-50 rounded-xl p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Storage Info</span>
                    <i className="fas fa-database text-slate-300 text-xs"></i>
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-500">Rows</span>
                      <span className="font-bold">{data.length.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-500">Columns</span>
                      <span className="font-bold">{columns.length}</span>
                    </div>
                  </div>
                </div>
              </div>
            </aside>

            {/* Dashboard Content */}
            <div className="flex-1 bg-slate-50 p-8 overflow-y-auto">
              <div className="max-w-6xl mx-auto space-y-8">
                
                {/* View Switcher Content */}
                {activeTab === 'overview' && (
                  <div className="space-y-8 animate-in fade-in duration-500">
                    <div className="flex items-center justify-between">
                      <h2 className="text-2xl font-bold">Data Summary</h2>
                      <div className="text-sm text-slate-500 italic">Analyzed {numericColumns.length} numerical fields</div>
                    </div>

                    {/* Quick Stats Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                      {numericColumns.slice(0, 4).map(col => {
                        const s = stats[col];
                        return (
                          <div key={col} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
                            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">{col}</p>
                            <div className="text-2xl font-black text-slate-800 mb-1">{s.mean.toLocaleString(undefined, { maximumFractionDigits: 2 })}</div>
                            <div className="flex items-center justify-between">
                              <span className="text-xs text-slate-500">Average Value</span>
                              <div className="bg-blue-50 px-2 py-0.5 rounded text-[10px] font-bold text-blue-600">NUMERIC</div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Stats Table */}
                    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                      <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50">
                        <h3 className="font-bold text-slate-800">Key Performance Indicators</h3>
                      </div>
                      <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50/50 text-slate-500 border-b border-slate-100">
                          <tr>
                            <th className="px-6 py-3 font-semibold">Column</th>
                            <th className="px-6 py-3 font-semibold">Min</th>
                            <th className="px-6 py-3 font-semibold">Max</th>
                            <th className="px-6 py-3 font-semibold">Median</th>
                            <th className="px-6 py-3 font-semibold">Std Dev</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {numericColumns.map(col => (
                            <tr key={col} className="hover:bg-slate-50 transition-colors">
                              <td className="px-6 py-4 font-bold text-slate-700">{col}</td>
                              <td className="px-6 py-4 text-slate-600">{stats[col].min.toLocaleString()}</td>
                              <td className="px-6 py-4 text-slate-600">{stats[col].max.toLocaleString()}</td>
                              <td className="px-6 py-4 text-slate-600">{stats[col].median.toLocaleString()}</td>
                              <td className="px-6 py-4 text-slate-600">{stats[col].stdDev.toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Correlation Heatmap Style List */}
                    {correlations.length > 0 && (
                      <div className="space-y-4">
                        <h3 className="font-bold text-lg text-slate-800">Strongest Correlations</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {correlations.sort((a, b) => Math.abs(b.value) - Math.abs(a.value)).slice(0, 4).map((c, i) => (
                            <div key={i} className="bg-white p-4 rounded-xl border border-slate-200 flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${Math.abs(c.value) > 0.7 ? 'bg-green-100 text-green-600' : 'bg-slate-100 text-slate-500'}`}>
                                  <i className="fas fa-project-diagram"></i>
                                </div>
                                <div>
                                  <div className="text-xs font-bold text-slate-400 uppercase">{c.x} × {c.y}</div>
                                  <div className="text-sm font-medium">{Math.abs(c.value) > 0.7 ? 'Strong Relationship' : 'Moderate Relationship'}</div>
                                </div>
                              </div>
                              <div className="text-xl font-black text-slate-800">{(c.value * 100).toFixed(1)}%</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {activeTab === 'charts' && (
                  <div className="space-y-6 h-full animate-in fade-in zoom-in-95 duration-500">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-2xl font-bold">Visualization</h2>
                        <p className="text-slate-500 text-sm">Interactive {chartType} chart for {yAxis} by {xAxis}</p>
                      </div>
                      <div className="flex gap-2">
                        <button className="p-2 bg-white border border-slate-200 rounded hover:bg-slate-50 text-slate-600" title="Download Image">
                          <i className="fas fa-download"></i>
                        </button>
                      </div>
                    </div>
                    <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm aspect-[16/9] min-h-[500px]">
                      <ResponsiveContainer width="100%" height="100%">
                        {renderChart() as any}
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}

                {activeTab === 'table' && (
                  <div className="space-y-6 animate-in fade-in slide-in-from-bottom duration-500">
                    <div className="flex items-center justify-between">
                      <h2 className="text-2xl font-bold">Raw Data Viewer</h2>
                      <div className="bg-slate-100 px-3 py-1 rounded-full text-xs font-bold text-slate-500">
                        SHOWING FIRST 100 ROWS
                      </div>
                    </div>
                    <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto shadow-sm">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 text-slate-500 sticky top-0 border-b border-slate-100">
                          <tr>
                            {columns.map(c => (
                              <th key={c.name} className="px-6 py-4 font-bold whitespace-nowrap">{c.name}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {data.slice(0, 100).map((row, i) => (
                            <tr key={i} className="hover:bg-slate-50/50 transition-colors">
                              {columns.map(c => (
                                <td key={c.name} className="px-6 py-3 text-slate-600 font-mono text-xs truncate max-w-[200px]">
                                  {row[c.name]}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {activeTab === 'ai' && (
                  <div className="space-y-6 animate-in fade-in duration-700">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-2xl font-bold">AI Executive Report</h2>
                        <p className="text-slate-500 text-sm">Generated by Gemini 3 Flash based on your dataset metrics</p>
                      </div>
                      <button 
                        onClick={fetchAIInsights}
                        className="bg-slate-200 hover:bg-slate-300 text-slate-700 px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2"
                      >
                        <i className="fas fa-sync-alt"></i> Regenerate
                      </button>
                    </div>

                    {!aiInsight ? (
                      <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center space-y-4">
                        <div className="w-16 h-16 bg-indigo-50 text-indigo-500 rounded-full flex items-center justify-center mx-auto animate-pulse">
                          <i className="fas fa-brain text-3xl"></i>
                        </div>
                        <h3 className="font-bold text-lg">AI Ready to Analyze</h3>
                        <p className="text-slate-500 max-w-sm mx-auto">Click "Generate Insights" to let Gemini review your data patterns and suggest business improvements.</p>
                        <button 
                          onClick={fetchAIInsights}
                          className="px-6 py-3 bg-indigo-600 text-white rounded-xl font-bold shadow-lg shadow-indigo-100 hover:scale-105 transition-transform"
                        >
                          Generate Now
                        </button>
                      </div>
                    ) : (
                      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 prose prose-slate max-w-none">
                        <div className="flex items-start gap-6">
                           <div className="w-12 h-12 bg-indigo-100 text-indigo-600 rounded-2xl flex items-center justify-center shrink-0">
                             <i className="fas fa-robot text-2xl"></i>
                           </div>
                           <div className="flex-1 space-y-4 text-slate-700 leading-relaxed whitespace-pre-wrap">
                             {aiInsight.split('\n').map((line, i) => {
                               if (line.startsWith('# ')) return <h1 key={i} className="text-3xl font-bold text-slate-900 border-b pb-4 mb-6">{line.replace('# ', '')}</h1>;
                               if (line.startsWith('## ')) return <h2 key={i} className="text-xl font-bold text-slate-900 mt-8 mb-4">{line.replace('## ', '')}</h2>;
                               if (line.startsWith('### ')) return <h3 key={i} className="text-lg font-bold text-slate-800 mt-6 mb-2">{line.replace('### ', '')}</h3>;
                               if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 mb-2">{line.replace(/^[-*] /, '')}</li>;
                               return <p key={i} className="mb-4">{line}</p>;
                             })}
                           </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

              </div>
            </div>
          </>
        )}
      </main>

      {/* Loading Overlay */}
      {isLoading && (
        <div className="fixed inset-0 bg-white/80 backdrop-blur-sm z-50 flex flex-col items-center justify-center animate-in fade-in duration-200">
          <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-4"></div>
          <p className="font-bold text-slate-700">Crunching the numbers...</p>
          <p className="text-sm text-slate-500">Gemini is looking for patterns</p>
        </div>
      )}
    </div>
  );
}
