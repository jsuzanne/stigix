import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
    RefreshCw, Download, AlertCircle, CheckCircle, Clock, Shield, Globe, Lock, Terminal,
    Network, Sliders, ChevronDown, ChevronRight, Server, CheckCircle2, Upload, Power,
    Settings as SettingsIcon, Database, Activity, Cpu, Plus, Edit2, Trash2, MapPin, Zap, Info, XCircle, ShieldAlert, Layers, X, Radio,
    Clipboard, ExternalLink, BarChart3, AlertTriangle, Gauge, Bug, TrendingUp, Search, Users, Copy, History, ChevronUp, PhoneCall, Bot,
    Key, ShieldCheck, FileText, FileCode, Sparkles, Check, Cloud
} from 'lucide-react';
import {
    LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as ReTooltip,
    ResponsiveContainer, AreaChart, Area, ReferenceLine, Legend
} from 'recharts';
import { clsx } from 'clsx';
import { Favicon } from './components/Favicon';
import { twMerge } from 'tailwind-merge';
import { toast } from 'react-hot-toast';
import { ApiStudio } from './ApiStudio';
import { usePeerContext } from './PeerContext';
import { triggerFileDownload } from './utils/download';
import { SettingsSkeleton } from './components/skeletons/SettingsSkeleton';
import { StigixSelect } from './components/common/StigixSelect';

function cn(...inputs: (string | undefined | null | false)[]) {
    return twMerge(clsx(inputs));
}

function formatUptime(seconds: number): string {
    if (!seconds || isNaN(seconds)) return '0m';
    const d = Math.floor(seconds / (3600 * 24));
    const h = Math.floor((seconds % (3600 * 24)) / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);

    const parts = [];
    if (d > 0) parts.push(`${d}d`);
    if (h > 0 || d > 0) parts.push(`${h}h`);
    if (m > 0 || h > 0 || d > 0) parts.push(`${m}m`);
    if (parts.length === 0) {
        parts.push(`${s}s`);
    }
    return parts.join(' ');
}

// Interfaces & Types
interface AppConfig {
    domain: string;
    weight: number;
    endpoint: string;
}

interface Category {
    name: string;
    apps: AppConfig[];
    expanded?: boolean;
}

interface ContentMatch {
    enabled: boolean;
    mode: 'contains' | 'not_contains';
    value: string;
    case_sensitive: boolean;
}

interface CustomProbe {
    name: string;
    type: 'HTTP' | 'HTTPS' | 'TCP' | 'PING' | 'DNS' | 'UDP' | 'CLOUD';
    target: string;
    timeout: number;
    frequency?: number;
    enabled?: boolean;
    source?: 'discovery' | 'manual' | 'cloud';
    content_match?: ContentMatch;
    effectiveUrl?: string;
}

interface MaintenanceStatus {
    current: string;
    latest: string;
    updateAvailable: boolean;
    dockerReady?: boolean;
    channel?: string;
    targetImage?: string;
    remoteBuildDate?: string | null;
}

interface UpgradeStatus {
    inProgress: boolean;
    version: string | null;
    stage: 'idle' | 'pulling' | 'restarting' | 'failed' | 'complete';
    logs: string[];
    error: string | null;
    startTime: number | null;
}

// ─── Targets Registry ────────────────────────────────────────────────────────
type TargetCapability = {
    voice: boolean;
    convergence: boolean;
    custom_app?: boolean;
    xfr: boolean;
    security: boolean;
    connectivity: boolean;
};

type TargetDefinition = {
    id: string;
    name: string;
    host: string;
    enabled: boolean;
    capabilities: TargetCapability;
    ports?: {
        voice?: number;
        convergence?: number;
        iperf?: number;
        http?: number;
        xfr?: number;
    };
    source?: 'managed' | 'synthesized';
    created_at?: string;
    updated_at?: string;
    meta?: {
        registry?: boolean;
        location?: any;
        ip_public?: string;
        last_seen?: string;
        [key: string]: any;
    };
};

const formatTargetTimestamp = (isoStr?: string) => {
    if (!isoStr) return null;
    const date = new Date(isoStr);
    if (isNaN(date.getTime())) return null;
    const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
    let relative = '';
    if (diffSec < 60) relative = `${diffSec}s ago`;
    else if (diffSec < 3600) relative = `${Math.floor(diffSec / 60)}m ago`;
    else if (diffSec < 86400) relative = `${Math.floor(diffSec / 3600)}h ago`;
    else relative = date.toLocaleDateString([], { month: 'short', day: 'numeric' });
    return {
        relative,
        time: date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        full: date.toLocaleString()
    };
};

interface TargetServiceStatus {
    status?: string;
    service?: string;
    port?: number;
    eicar_endpoint?: string;
    error?: string;
}

const EMPTY_TARGET_CAPS: TargetCapability = {
    voice: true, convergence: true, custom_app: true, xfr: true, security: true, connectivity: true,
};

const EMPTY_TARGET: Omit<TargetDefinition, 'id' | 'source'> = {
    name: '',
    host: '',
    enabled: true,
    capabilities: { ...EMPTY_TARGET_CAPS },
};
// ─────────────────────────────────────────────────────────────────────────────

const BetaBadge = ({ className }: { className?: string }) => (
    <span className={cn(
        "px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-widest bg-amber-500/20 text-amber-400 border border-amber-500/30",
        className
    )}>
        Beta
    </span>
);

const NewBadge = ({ className }: { className?: string }) => (
    <span className={cn(
        "px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-widest bg-emerald-500/20 text-emerald-400 border border-emerald-500/30",
        className
    )}>
        New
    </span>
);

// ─── IoT Advanced Debug Monitor ──────────────────────────────────────────────

const MAX_HISTORY_PTS = 720; // 720 × 30s = 6h

interface DebugPoint {
    ts: number;
    time: string;
    active: number;
    queued: number;
    idle: number;
    cpu: number;
    dstate: number;
    udp: number;
    pps: number;
    ppm: number;
    attackMode: boolean;
    maxConcurrent: number;
    globalScore: number | null;
    avgMos: number | null;
}

function IoTDebugMonitor({ token }: { token: string }) {
    const { gFetch } = usePeerContext();
    const apiFetch = gFetch;
    const [open, setOpen] = useState(false);
    const [timeWindow, setTimeWindow] = useState<'15m' | '1h' | '6h'>('1h');
    const historyRef = useRef<DebugPoint[]>([]);
    const [points, setPoints] = useState<DebugPoint[]>([]);
    const [concMarkers, setConcMarkers] = useState<{ label: string; value: number }[]>([]);
    const lastMaxConc = useRef<number | null>(null);

    const authH = useCallback(() => ({ 'Authorization': `Bearer ${token}` }), [token]);

    const collect = useCallback(async () => {
        try {
            const res = await apiFetch('/api/system/iot-debug-history', { headers: authH() });
            if (res.ok) {
                const data = await res.json();
                historyRef.current = data;
                setPoints(data);
                
                // Reconstruct concMarkers for the graph
                const markers: { label: string; value: number }[] = [];
                let lastMax = null;
                for (const p of data) {
                    if (lastMax !== null && lastMax !== p.maxConcurrent) {
                        markers.push({ label: p.time, value: p.maxConcurrent });
                    }
                    lastMax = p.maxConcurrent;
                }
                setConcMarkers(markers.slice(-20));
            }
        } catch { /* silently ignore */ }
    }, [authH]);

    useEffect(() => {
        if (!open) return;
        collect();
        const iv = setInterval(collect, 30000);
        return () => clearInterval(iv);
    }, [open, collect]);

    const visiblePoints = React.useMemo(() => {
        const ms = timeWindow === '15m' ? 15 * 60e3 : timeWindow === '1h' ? 60 * 60e3 : 6 * 60 * 60e3;
        const cutoff = Date.now() - ms;
        return points.filter(p => p.ts >= cutoff);
    }, [points, timeWindow]);

    const lastPt = points[points.length - 1];

    const tStyle = {
        contentStyle: { backgroundColor: 'var(--card)', border: '1px solid var(--border)', borderRadius: '10px', fontSize: '10px' },
        itemStyle:    { color: 'var(--text-primary)', fontSize: '10px', fontWeight: 700 },
        labelStyle:   { color: 'var(--text-muted)', fontSize: '9px', fontWeight: 700, marginBottom: 2 },
    };

    return (
        <div className="pt-8 border-t border-border/50">
            <button onClick={() => setOpen(o => !o)} className="w-full flex items-center justify-between mb-2 group">
                <div className="flex items-center gap-3">
                    <div className="p-1.5 bg-violet-500/10 rounded-lg text-violet-400"><Bug size={16} /></div>
                    <div className="text-left">
                        <div className="flex items-center gap-2">
                            <span className="text-sm font-black text-text-primary tracking-tight uppercase">IoT Advanced Debug Monitor</span>
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-widest bg-violet-500/20 text-violet-400 border border-violet-500/30">Debug</span>
                        </div>
                        <p className="text-[10px] text-text-muted mt-0.5">Time-series · 30s polling · up to 6h · detect Scapy degradation</p>
                    </div>
                </div>
                <ChevronRight size={16} className={cn('text-text-muted transition-transform duration-200', open && 'rotate-90')} />
            </button>

            {open && (
                <div className="mt-4 space-y-4 animate-in fade-in duration-300">
                    {/* Toolbar */}
                    <div className="flex items-center justify-between flex-wrap gap-2">
                        <div className="flex items-center gap-0.5 bg-card-secondary rounded-lg border border-border p-0.5">
                            {(['15m', '1h', '6h'] as const).map(w => (
                                <button key={w} onClick={() => setTimeWindow(w)} className={cn(
                                    'px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-tighter transition-all',
                                    timeWindow === w ? 'bg-violet-600 text-white shadow' : 'text-text-muted hover:text-text-primary'
                                )}>{w}</button>
                            ))}
                        </div>
                        {lastPt && (
                            <div className="flex items-center gap-3 flex-wrap text-[10px] font-bold">
                                <span className="text-text-muted">@<span className="text-text-primary">{lastPt.time}</span></span>
                                <span className={cn(lastPt.attackMode ? 'text-red-400' : 'text-emerald-400')}>
                                    AttackMode <span className="font-black">{lastPt.attackMode ? 'ON' : 'OFF'}</span>
                                </span>
                                <span className="text-text-muted">MaxConc: <span className="font-black text-blue-400">{lastPt.maxConcurrent}</span></span>
                                {lastPt.globalScore !== null && <span className={cn('font-black', lastPt.globalScore >= 80 ? 'text-emerald-400' : lastPt.globalScore >= 50 ? 'text-amber-400' : 'text-red-400')}>Score {lastPt.globalScore}/100</span>}
                                {lastPt.avgMos !== null && <span className={cn('font-black', lastPt.avgMos >= 4 ? 'text-emerald-400' : lastPt.avgMos >= 3 ? 'text-amber-400' : 'text-red-400')}>MOS {lastPt.avgMos}</span>}
                            </div>
                        )}
                        <button onClick={collect} className="text-[10px] text-text-muted hover:text-violet-400 flex items-center gap-1 transition-colors">
                            <RefreshCw size={11} /> Refresh
                        </button>
                    </div>

                    {visiblePoints.length === 0 ? (
                        <div className="h-20 flex items-center justify-center text-text-muted text-xs italic opacity-60 border border-dashed border-border rounded-xl">
                            Collecting data… first sample in ~30s
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 gap-4">
                            {/* IoT States */}
                            <div className="bg-card border border-border rounded-xl p-4">
                                <div className="text-[10px] font-black text-text-muted uppercase tracking-widest mb-3 flex items-center gap-2">
                                    <Activity size={12} className="text-emerald-400" /> Device States (Active · Queued · Idle)
                                </div>
                                <div className="h-[110px]">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <AreaChart data={visiblePoints} margin={{ top: 2, right: 4, bottom: 0, left: -28 }}>
                                            <defs>
                                                <linearGradient id="dbgA" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#22c55e" stopOpacity={0.35} /><stop offset="95%" stopColor="#22c55e" stopOpacity={0} /></linearGradient>
                                                <linearGradient id="dbgQ" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#f59e0b" stopOpacity={0.35} /><stop offset="95%" stopColor="#f59e0b" stopOpacity={0} /></linearGradient>
                                                <linearGradient id="dbgI" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#3b82f6" stopOpacity={0.25} /><stop offset="95%" stopColor="#3b82f6" stopOpacity={0} /></linearGradient>
                                            </defs>
                                            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.4} vertical={false} />
                                            <XAxis dataKey="time" stroke="var(--text-muted)" fontSize={8} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                                            <YAxis stroke="var(--text-muted)" fontSize={8} tickLine={false} axisLine={false} width={26} />
                                            <ReTooltip {...tStyle} />
                                            {concMarkers.map((m, i) => (
                                                <ReferenceLine key={i} x={m.label} stroke="#a78bfa" strokeDasharray="3 2" strokeOpacity={0.8}
                                                    label={{ value: `→${m.value}`, position: 'insideTopRight', fontSize: 8, fill: '#a78bfa', offset: 4 }} />
                                            ))}
                                            <Area type="monotone" dataKey="active" stackId="s" stroke="#22c55e" strokeWidth={1.5} fill="url(#dbgA)" name="Active" dot={false} />
                                            <Area type="monotone" dataKey="queued" stackId="s" stroke="#f59e0b" strokeWidth={1.5} fill="url(#dbgQ)" name="Queued" dot={false} />
                                            <Area type="monotone" dataKey="idle"   stackId="s" stroke="#3b82f6" strokeWidth={1.5} fill="url(#dbgI)" name="Idle"   dot={false} />
                                        </AreaChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>

                            {/* System Health */}
                            <div className="bg-card border border-border rounded-xl p-4">
                                <div className="text-[10px] font-black text-text-muted uppercase tracking-widest mb-3 flex items-center gap-2">
                                    <Cpu size={12} className="text-orange-400" /> System Health — CPU% · D-state · UDP Errors
                                </div>
                                <div className="h-[100px]">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <LineChart data={visiblePoints} margin={{ top: 2, right: 4, bottom: 0, left: -28 }}>
                                            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.4} vertical={false} />
                                            <XAxis dataKey="time" stroke="var(--text-muted)" fontSize={8} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                                            <YAxis yAxisId="pct" domain={[0, 100]} stroke="var(--text-muted)" fontSize={8} tickLine={false} axisLine={false} width={26} />
                                            <YAxis yAxisId="cnt" orientation="right" stroke="var(--text-muted)" fontSize={8} tickLine={false} axisLine={false} width={22} />
                                            <ReTooltip {...tStyle} />
                                            <ReferenceLine yAxisId="pct" y={80} stroke="#ef4444" strokeDasharray="3 2" strokeOpacity={0.4} />
                                            <Line yAxisId="pct" type="monotone" dataKey="cpu"    stroke="#f97316" strokeWidth={1.5} dot={false} name="CPU %" />
                                            <Line yAxisId="cnt" type="monotone" dataKey="dstate" stroke="#ef4444" strokeWidth={1.5} dot={false} name="D-state" strokeDasharray="4 2" />
                                            <Line yAxisId="cnt" type="monotone" dataKey="udp"    stroke="#a78bfa" strokeWidth={1}   dot={false} name="UDP err"  strokeDasharray="2 2" />
                                        </LineChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>

                            {/* Traffic rate */}
                            <div className="bg-card border border-border rounded-xl p-4">
                                <div className="text-[10px] font-black text-text-muted uppercase tracking-widest mb-3 flex items-center gap-2">
                                    <TrendingUp size={12} className="text-blue-400" /> Traffic Rate — pps · ppm
                                </div>
                                <div className="h-[90px]">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <LineChart data={visiblePoints} margin={{ top: 2, right: 4, bottom: 0, left: -28 }}>
                                            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.4} vertical={false} />
                                            <XAxis dataKey="time" stroke="var(--text-muted)" fontSize={8} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                                            <YAxis yAxisId="pps" stroke="var(--text-muted)" fontSize={8} tickLine={false} axisLine={false} width={26} />
                                            <YAxis yAxisId="ppm" orientation="right" stroke="var(--text-muted)" fontSize={8} tickLine={false} axisLine={false} width={28} />
                                            <ReTooltip {...tStyle} />
                                            <Line yAxisId="pps" type="monotone" dataKey="pps" stroke="#38bdf8" strokeWidth={1.5} dot={false} name="pps" />
                                            <Line yAxisId="ppm" type="monotone" dataKey="ppm" stroke="#818cf8" strokeWidth={1}   dot={false} name="ppm" strokeDasharray="4 2" />
                                        </LineChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>

                            {/* Global score + Voice MOS */}
                            {visiblePoints.some(p => p.globalScore !== null || p.avgMos !== null) && (
                                <div className="bg-card border border-border rounded-xl p-4">
                                    <div className="text-[10px] font-black text-text-muted uppercase tracking-widest mb-3 flex items-center gap-2">
                                        <Gauge size={12} className="text-indigo-400" /> Global Experience Score · Voice MOS
                                    </div>
                                    <div className="h-[90px]">
                                        <ResponsiveContainer width="100%" height="100%">
                                            <LineChart data={visiblePoints} margin={{ top: 2, right: 4, bottom: 0, left: -28 }}>
                                                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.4} vertical={false} />
                                                <XAxis dataKey="time" stroke="var(--text-muted)" fontSize={8} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                                                <YAxis yAxisId="sc" domain={[0, 100]} stroke="var(--text-muted)" fontSize={8} tickLine={false} axisLine={false} width={26} />
                                                <YAxis yAxisId="mos" orientation="right" domain={[0, 5]} stroke="var(--text-muted)" fontSize={8} tickLine={false} axisLine={false} width={22} />
                                                <ReTooltip {...tStyle} />
                                                <ReferenceLine yAxisId="sc" y={80} stroke="#22c55e" strokeDasharray="3 2" strokeOpacity={0.3} />
                                                <ReferenceLine yAxisId="sc" y={50} stroke="#f59e0b" strokeDasharray="3 2" strokeOpacity={0.3} />
                                                <Line yAxisId="sc"  type="monotone" dataKey="globalScore" stroke="#6366f1" strokeWidth={2}   dot={false} name="Score/100" connectNulls />
                                                <Line yAxisId="mos" type="monotone" dataKey="avgMos"      stroke="#22d3ee" strokeWidth={1.5} dot={false} name="Avg MOS"   connectNulls strokeDasharray="4 2" />
                                            </LineChart>
                                        </ResponsiveContainer>
                                    </div>
                                </div>
                            )}

                            <div className="flex items-start gap-2 text-[10px] text-text-muted bg-violet-500/5 border border-violet-500/20 rounded-lg px-3 py-2">
                                <Info size={11} className="text-violet-400 mt-0.5 shrink-0" />
                                <span>
                                    Polling every <strong>30s</strong>. Purple markers = MaxConcurrent changed. D-state ≥ 2 indicates blocked Scapy processes.
                                    Data is in-memory only — resets on page reload.
                                </span>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

// Helper to format ISO sync timestamp into human readable relative + absolute
const formatSyncTime = (isoString?: string): { rel: string; time: string } | null => {
    if (!isoString) return null;
    try {
        const d = new Date(isoString);
        if (isNaN(d.getTime())) return null;
        const diffSec = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
        const timeStr = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
        if (diffSec < 60) return { rel: `${diffSec}s ago`, time: timeStr };
        if (diffSec < 3600) return { rel: `${Math.floor(diffSec / 60)}m ago`, time: timeStr };
        if (diffSec < 86400) return { rel: `${Math.floor(diffSec / 3600)}h ago`, time: timeStr };
        return { rel: `${Math.floor(diffSec / 86400)}d ago`, time: timeStr };
    } catch {
        return null;
    }
};

const getSessionLogs = (logs?: string[], targetVer?: string | null): string[] => {
    if (!logs || !logs.length) return [];
    const delimIdx = logs.map(l => l.includes('=================================================')).lastIndexOf(true);
    let sessionLines = delimIdx !== -1 ? logs.slice(delimIdx + 1) : logs;
    if (targetVer) {
        const targetIdx = sessionLines.findIndex(l => l.includes(targetVer));
        if (targetIdx !== -1) {
            sessionLines = sessionLines.slice(targetIdx);
        }
    }
    return sessionLines;
};

export default function Settings({ token, uiConfig, onUpdateUIConfig, onUpdateCopilotConfig, initialTab, initialSubSection, onOpenNodeRoleModal }: { 
    token: string, 
    uiConfig?: { maxCaptures: number; globalScoreTypes?: string[] },
    onUpdateUIConfig?: () => void,
    onUpdateCopilotConfig?: () => void,
    initialTab?: 'probes' | 'distribution' | 'maintenance' | 'system' | 'targets' | 'convergence' | 'registry' | 'targetService' | 'mcp' | 'prisma-api' | 'strata' | 'custom-tcp' | 'api-studio' | 'cloud',
    initialSubSection?: string | null,
    onOpenNodeRoleModal?: () => void
}) {
    // Route all API calls through the peer gateway when in remote view
    const { gFetch, activePeerId, peers } = usePeerContext();
    const isRemoteView = activePeerId !== null;
    const apiFetch = gFetch;

    const [activeTab, setActiveTab] = useState<'probes' | 'distribution' | 'maintenance' | 'system' | 'targets' | 'convergence' | 'registry' | 'targetService' | 'mcp' | 'prisma-api' | 'strata' | 'custom-tcp' | 'api-studio' | 'cloud'>(initialTab || 'distribution');
    const [systemSubTab, setSystemSubTab] = useState<'hardware' | 'persistence' | 'interfaces' | 'all'>('hardware');

    useEffect(() => {
        if (initialTab) {
            setActiveTab(initialTab);
        }
    }, [initialTab]);

    useEffect(() => {
        if (initialSubSection && ['hardware', 'persistence', 'interfaces', 'all'].includes(initialSubSection)) {
            setSystemSubTab(initialSubSection as any);
        }
    }, [initialSubSection]);

    // Shared State
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [successMsg, setSuccessMsg] = useState<string | null>(null);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    // Config State (from Config.tsx)
    const [categories, setCategories] = useState<Category[]>([]);
    const [interfaces, setInterfaces] = useState<string[]>([]);
    const [availableInterfaces, setAvailableInterfaces] = useState<string[]>([]);
    const [customProbes, setCustomProbes] = useState<CustomProbe[]>([]);
    const [newProbe, setNewProbe] = useState<CustomProbe>({ name: '', type: 'HTTP', target: '', timeout: 5000, frequency: 300 });
    const [editingIndex, setEditingIndex] = useState<number | null>(null);
    const [isProbeModalOpen, setIsProbeModalOpen] = useState(false);
    const [isSyncing, setIsSyncing] = useState(false);
    const [showOverview, setShowOverview] = useState(false);

    // Maintenance State (from System.tsx)
    const [status, setStatus] = useState<MaintenanceStatus | null>(null);
    const [upgradeStatus, setUpgradeStatus] = useState<UpgradeStatus | null>(null);
    const [upgrading, setUpgrading] = useState(false);
    const [isPruning, setIsPruning] = useState(false);
    const [upgradeModal, setUpgradeModal] = useState<{
        open: boolean;
        phase: 'pulling' | 'restarting' | 'reconnecting' | 'complete' | 'failed';
        version: string | null;
        reconnectAttempts: number;
        countdown: number;
        error: string | null;
    }>({
        open: false,
        phase: 'pulling',
        version: null,
        reconnectAttempts: 0,
        countdown: 3,
        error: null
    });

    // Peer Maintenance & Remote Upgrade State (Leader Orchestrated)
    const [peerMaintStatus, setPeerMaintStatus] = useState<Record<string, {
        current?: string;
        latest?: string;
        channel?: string;
        updateAvailable?: boolean;
        dockerReady?: boolean;
        loading?: boolean;
        error?: string | null;
    }>>({});

    const [remoteUpgradeModal, setRemoteUpgradeModal] = useState<{
        open: boolean;
        peerId: string | null;
        peerName: string | null;
        phase: 'idle' | 'pulling' | 'restarting' | 'reconnecting' | 'complete' | 'failed';
        version: string | null;
        reconnectAttempts: number;
        error: string | null;
        logs: string[];
    }>({
        open: false,
        peerId: null,
        peerName: null,
        phase: 'idle',
        version: null,
        reconnectAttempts: 0,
        error: null,
        logs: []
    });

    const [fleetUpgradingPeers, setFleetUpgradingPeers] = useState<Record<string, {
        phase: 'idle' | 'pulling' | 'restarting' | 'reconnecting' | 'complete' | 'failed';
        targetVersion?: string;
        reconnectAttempts: number;
        error?: string | null;
        logs: string[];
    }>>({});

    const [systemInfo, setSystemInfo] = useState<any>(null);
    const [telemetryData, setTelemetryData] = useState<{ history: any[]; current: any; specs: any } | null>(null);
    const [targetServiceStatus, setTargetServiceStatus] = useState<TargetServiceStatus | null>(null);

    // Fetch Target Service Status
    const fetchTargetServiceStatus = async () => {
        try {
            const res = await apiFetch('/api/target-service/status', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setTargetServiceStatus(data);
            } else {
                setTargetServiceStatus({ error: 'Unreachable' } as any);
            }
        } catch (e) {
            setTargetServiceStatus({ error: 'Connection failed' } as any);
        }
    };

    useEffect(() => {
        if (activeTab !== 'targetService') return;
        fetchTargetServiceStatus();
        const interval = setInterval(fetchTargetServiceStatus, 5000);
        return () => clearInterval(interval);
    }, [activePeerId, activeTab]);
    const [latestEgressResult, setLatestEgressResult] = useState<any>(null);
    const [containerStats, setContainerStats] = useState<any[]>([]);
    const [isGeneratingTechSupport, setIsGeneratingTechSupport] = useState(false);

    const handleDownloadTechSupport = async () => {
        setIsGeneratingTechSupport(true);
        const toastId = toast.loading('Generating and packaging Tech-Support bundle...');
        try {
            const res = await apiFetch('/api/system/tech-support', {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });

            if (!res.ok) {
                const errData = await res.json().catch(() => ({}));
                throw new Error(errData.details || errData.error || `HTTP ${res.status}`);
            }

            const blob = await res.blob();
            const disposition = res.headers.get('content-disposition');
            let filename = 'stigix-techsupport.tar.gz';
            if (disposition && disposition.includes('filename=')) {
                const match = disposition.match(/filename="?([^"]+)"?/);
                if (match && match[1]) filename = match[1];
            }

            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.style.display = 'none';
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            setTimeout(() => {
                document.body.removeChild(a);
                window.URL.revokeObjectURL(url);
            }, 2000);

            toast.success('Tech-Support bundle downloaded successfully!', { id: toastId });
        } catch (err: any) {
            toast.error(`Failed to generate Tech-Support: ${err.message}`, { id: toastId });
        } finally {
            setIsGeneratingTechSupport(false);
        }
    };

    // Targets State
    const [targets, setTargets] = useState<TargetDefinition[]>([]);
    const [newTarget, setNewTarget] = useState<Omit<TargetDefinition, 'id' | 'source'>>(EMPTY_TARGET);
    const [targetError, setTargetError] = useState<string | null>(null);
    const [editingTargetId, setEditingTargetId] = useState<string | null>(null);
    const [isTargetModalOpen, setIsTargetModalOpen] = useState(false);
    const [showTargetPorts, setShowTargetPorts] = useState(false);
    const [registryStatus, setRegistryStatus] = useState<any>(null);
    const [staticLeaderUrl, setStaticLeaderUrl] = useState<string>('');
    const [joinTokenInput, setJoinTokenInput] = useState('');
    const [isJoiningToken, setIsJoiningToken] = useState(false);
    const [showManualLeaderInput, setShowManualLeaderInput] = useState(false);
    const [isTestingConnectivity, setIsTestingConnectivity] = useState(false);
    const [connectivityResult, setConnectivityResult] = useState<{ success?: boolean; error?: string; leaderInfo?: string } | null>(null);
    // Peer installation card state
    // Starts empty — populated by useEffect once registryStatus.detected_ip is available
    const [peerInstallLeaderUrl, setPeerInstallLeaderUrl] = useState('');
    const [peerInstallLeaderUrlEdited, setPeerInstallLeaderUrlEdited] = useState(false);
    const [peerCommandCopied, setPeerCommandCopied] = useState(false);
    // Site name editing state
    const [siteNameEdit, setSiteNameEdit] = useState('');
    const [siteNameSaving, setSiteNameSaving] = useState(false);
    const [siteNameSaved, setSiteNameSaved] = useState(false);
    const [siteNameError, setSiteNameError] = useState<string | null>(null);

    const [targetReachability, setTargetReachability] = useState<Record<string, boolean | 'loading'>>({});

    // Reset target reachability cache on peer switch so stale results from the
    // previous peer don't show incorrect red dots while the new check runs.
    useEffect(() => {
        setTargetReachability({});
    }, [activePeerId]);

    useEffect(() => {
        if (!targets.length) return;
        // Only ping targets when user is viewing the targets or convergence tab
        if (activeTab !== 'targets' && activeTab !== 'convergence') return;

        const checkReachability = async () => {
            const targetsToPing = targets.map(t => ({ id: t.id, host: t.host, port: t.ports?.convergence ?? 6200 }));
            // Set all to loading in one batch
            setTargetReachability(prev => {
                const next = { ...prev };
                targetsToPing.forEach(t => { next[t.id] = 'loading'; });
                return next;
            });

            // Parallelize checks via Promise.allSettled to avoid sequential blocking
            await Promise.allSettled(targetsToPing.map(async (t) => {
                try {
                    const res = await apiFetch('/api/convergence/reachability', {
                        method: 'POST',
                        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
                        body: JSON.stringify({ target: t.host, port: t.port })
                    });
                    const data = await res.json();
                    setTargetReachability(prev => ({ ...prev, [t.id]: !!data.reachable }));
                } catch {
                    setTargetReachability(prev => ({ ...prev, [t.id]: false }));
                }
            }));
        };

        checkReachability();
        const interval = setInterval(checkReachability, 60000);
        return () => clearInterval(interval);
    }, [targets, token, activePeerId, activeTab]);

    const authHeaders = {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
    };

    const [testingTargetId, setTestingTargetId] = useState<string | null>(null);
    const [targetTestResults, setTargetTestResults] = useState<Record<string, any>>({});

    const handleTestTarget = async (t: TargetDefinition) => {
        setTestingTargetId(t.id);
        setTargetReachability(prev => ({ ...prev, [t.id]: 'loading' }));
        try {
            const res = await apiFetch(`/api/targets/${encodeURIComponent(t.id)}/test`, {
                method: 'POST',
                headers: authHeaders,
                body: JSON.stringify({ host: t.host })
            });
            const data = await res.json();
            setTargetTestResults(prev => ({ ...prev, [t.id]: data }));
            setTargetReachability(prev => ({ ...prev, [t.id]: !!data.reachable }));

            if (data.reachable) {
                const parts: string[] = [];
                if (data.ping?.rtt_ms !== undefined) parts.push(`⚡ RTT: ${data.ping.rtt_ms.toFixed(1)}ms`);
                if (data.http?.isStigix) parts.push(`📡 Stigix Node (${data.http.siteName || t.name} v${data.http.version || '2.0.2'})`);
                else if (data.http?.reachable) parts.push(`🌐 HTTP 200 OK`);
                if (data.services?.convergence) parts.push(`🔀 Failover OK`);
                if (data.services?.custom_tcp) parts.push(`🔄 TCP Apps OK`);

                toast.success(
                    `Target ${t.name} (${t.host}) is REACHABLE!\n${parts.join(' • ')}`,
                    { duration: 5000 }
                );
            } else {
                toast.error(
                    `Target ${t.name} (${t.host}) is UNREACHABLE (Timeout / Refused)`,
                    { duration: 5000 }
                );
            }
        } catch (err: any) {
            setTargetReachability(prev => ({ ...prev, [t.id]: false }));
            toast.error(`Test failed for ${t.name}: ${err.message}`);
        } finally {
            setTestingTargetId(null);
        }
    };

    const [cloudScenarios, setCloudScenarios] = useState<any[]>([]);
    const [cloudConfig, setCloudConfig] = useState<{ baseUrl: string; hasKey: boolean; isUiDefined?: boolean; stats?: { dateUtc: string; countToday: number } } | null>(null);
    const [isSavingCloud, setIsSavingCloud] = useState(false);
    const [isTestingCloud, setIsTestingCloud] = useState(false);
    const [cloudTestResult, setCloudTestResult] = useState<{ success?: boolean; error?: string } | null>(null);
    const [cloudDirty, setCloudDirty] = useState(false);
    const [relayUrl, setRelayUrl] = useState('');
    const [isTestingRelay, setIsTestingRelay] = useState(false);
    const [relayTestResult, setRelayTestResult] = useState<{ success?: boolean; error?: string; service?: string; version?: string } | null>(null);
    const [isSavingRelay, setIsSavingRelay] = useState(false);

    // Convergence & Traffic SLA State
    const [convergenceThresholds, setConvergenceThresholds] = useState({ good: 1, degraded: 5, critical: 10, retention_days: 7 });
    const [trafficThresholds, setTrafficThresholds] = useState({
        good_latency_ms: 80,
        degraded_latency_ms: 200,
        critical_latency_ms: 350,
        ttfb_warning_ms: 150,
        error_rate_warning_pct: 5
    });
    const [mcpStatus, setMcpStatus] = useState<{ online: boolean; enabled?: boolean; status?: string; transport?: string; url?: string; error?: string } | null>(null);
    const [isTogglingMcp, setIsTogglingMcp] = useState(false);
    const [mcpHistory, setMcpHistory] = useState<{ entries: any[]; stats: { totalCalls: number; errorCount: number; avgDuration: number } } | null>(null);
    const [copilotConfig, setCopilotConfig] = useState<any>(null);
    const [copilotProvider, setCopilotProvider] = useState<'anthropic' | 'deepseek' | 'vertex'>('anthropic');
    const [copilotApiKey, setCopilotApiKey] = useState('');
    const [vertexProjectId, setVertexProjectId] = useState('');
    const [vertexLocation, setVertexLocation] = useState('global');
    const [vertexCredentials, setVertexCredentials] = useState('');
    const [isSavingCopilot, setIsSavingCopilot] = useState(false);
    const [isTestingCopilot, setIsTestingCopilot] = useState(false);
    const [customGuidelines, setCustomGuidelines] = useState('');
    const [isSavingGuidelines, setIsSavingGuidelines] = useState(false);
    const [slsConfig, setSlsConfig] = useState<any>(null);
    const [isTestingPrisma, setIsTestingPrisma] = useState(false);
    const [prismaTestResult, setPrismaTestResult] = useState<{ success?: boolean; error?: string } | null>(null);
    const [prismaDirty, setPrismaDirty] = useState(false);

    // SSL Decryption & Certificate Management States
    const [certStatus, setCertStatus] = useState<any>(null);
    const [isFetchingCerts, setIsFetchingCerts] = useState(false);
    const [isUploadingCert, setIsUploadingCert] = useState(false);
    const [showUploadModal, setShowUploadModal] = useState(false);
    const [uploadPem, setUploadPem] = useState('');
    const [uploadCertName, setUploadCertName] = useState('');
    const [viewPemModal, setViewPemModal] = useState<{ open: boolean; name: string; pem: string }>({ open: false, name: '', pem: '' });
    
    // Prisma Remote Networks & Firewall Whitelist States
    const [remoteNetworksData, setRemoteNetworksData] = useState<any>(null);
    const [isSyncingNetworks, setIsSyncingNetworks] = useState(false);
    const [showAddNetworkModal, setShowAddNetworkModal] = useState(false);
    const [showExportFormatsModal, setShowExportFormatsModal] = useState(false);
    const [selectedFormatTab, setSelectedFormatTab] = useState<'cidr' | 'comma' | 'iptables' | 'ufw' | 'json'>('cidr');
    const [copiedFormatKey, setCopiedFormatKey] = useState<string | null>(null);
    const [newNetworkForm, setNewNetworkForm] = useState({
        name: '',
        region: '',
        gateway_ips: '',
        egress_ips: '',
        notes: ''
    });
    const [probeFilterType, setProbeFilterType] = useState('ALL');
    const [probeSearchQuery, setProbeSearchQuery] = useState('');
    const [maxCaptures, setMaxCaptures] = useState(uiConfig?.maxCaptures || 10);
    const ALL_PROBE_TYPES = ['HTTP', 'HTTPS', 'PING', 'DNS', 'UDP', 'TCP', 'CLOUD'];
    const [globalScoreTypes, setGlobalScoreTypes] = useState<string[]>(uiConfig?.globalScoreTypes || ALL_PROBE_TYPES);
    // System startup behaviour
    const [systemSettings, setSystemSettings] = useState<any>({ auto_restart_iot: false, auto_restart_voice: false, auto_restart_traffic: true, auto_restart_probes: true, auto_restart_custom_tcp: true, registry_mode: 'auto' });
    const [savingSystemSettings, setSavingSystemSettings] = useState(false);
    const [showEgressTelemetry, setShowEgressTelemetry] = useState<boolean>(() => {
        if (typeof window === 'undefined') return true;
        return localStorage.getItem('stigix_show_egress_telemetry') !== 'false';
    });
    // Engine Runtime Benchmark & Hot-Switcher (Legacy Python/Bash vs Go Native)
    const [engineRuntimeInfo, setEngineRuntimeInfo] = useState<any>(null);
    const [switchingEngineRuntime, setSwitchingEngineRuntime] = useState(false);
    const [capturingBaseline, setCapturingBaseline] = useState(false);
    // Config validity for startup behaviour guards
    const [iotHasConfig, setIotHasConfig] = useState<boolean | null>(null);  // null = loading
    const [voiceHasConfig, setVoiceHasConfig] = useState<boolean | null>(null);
    // All groups expanded by default; toggled by clicking the group header
    const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({});
    const toggleCategory = (name: string) =>
        setExpandedCategories(prev => ({ ...prev, [name]: prev[name] === false ? true : false }));
    const isCategoryExpanded = (name: string) => expandedCategories[name] !== false;

    useEffect(() => {
        if (uiConfig?.maxCaptures) setMaxCaptures(uiConfig.maxCaptures);
        if (uiConfig?.globalScoreTypes) setGlobalScoreTypes(uiConfig.globalScoreTypes);
    }, [uiConfig?.maxCaptures]);

    const showSuccess = (msg: string) => {
        setSuccessMsg(msg);
        setTimeout(() => setSuccessMsg(null), 3000);
    };

    // Data Fetching
    useEffect(() => {
        // ── Core config fetch — extracted so it can be polled every 30 s ──
        // This ensures remote-view data stays fresh when BR5's config changes
        // independently (e.g., edited directly on sdwanbr5) without requiring
        // the user to navigate away and come back.
        const fetchCoreConfig = () => {
            Promise.all([
                apiFetch('/api/config/apps', { headers: { 'Authorization': `Bearer ${token}` } }).then(r => r.json()),
                apiFetch('/api/config/interfaces', { headers: { 'Authorization': `Bearer ${token}` } }).then(r => r.json()),
                apiFetch('/api/connectivity/custom', { headers: { 'Authorization': `Bearer ${token}` } }).then(r => r.json()),
            ]).then(([catsData, ifaceData, probesData]) => {
                setCategories(catsData.map((c: any) => ({ ...c, expanded: true })));
                setInterfaces(ifaceData);
                setCustomProbes(probesData || []);

                // Fetch Cloud Scenarios (secondary — runs once after initial load)
                apiFetch('/api/target/scenarios', { headers: authHeaders })
                    .then(r => r.json())
                    .then(data => {
                        // Filter out EICAR for performance probes as requested
                        const filtered = (data || []).filter((s: any) => s.id !== 'security-eicar');
                        setCloudScenarios(filtered);
                    })
                    .catch(() => { });

                // Fetch Cloud Config
                apiFetch('/api/config/cloud', { headers: authHeaders })
                    .then(r => r.json())
                    .then(setCloudConfig)
                    .catch(() => { });

                // Fetch ALL detected interfaces (secondary)
                apiFetch('/api/config/interfaces?all=true', { headers: { 'Authorization': `Bearer ${token}` } })
                    .then(r => r.json())
                    .then(setAvailableInterfaces)
                    .catch(() => { });

                // Fetch Convergence Thresholds (failover parameters)
                apiFetch('/api/config/convergence', { headers: { 'Authorization': `Bearer ${token}` } })
                    .then(r => r.json())
                    .then(data => {
                        if (data && typeof data === 'object' && 'good' in data) {
                            setConvergenceThresholds({
                                good: Number(data.good) || 1,
                                degraded: Number(data.degraded) || 5,
                                critical: Number(data.critical) || 10,
                                retention_days: Number(data.retention_days) || 7
                            });
                        }
                    })
                    .catch(() => { });

                // Fetch Traffic SLA Thresholds
                apiFetch('/api/config/traffic-thresholds', { headers: { 'Authorization': `Bearer ${token}` } })
                    .then(r => r.json())
                    .then(data => {
                        if (data && typeof data === 'object' && 'good_latency_ms' in data) {
                            setTrafficThresholds(data);
                        }
                    })
                    .catch(() => { });

                setLoading(false);
            }).catch(() => setLoading(false));
        };

        const fetchTargets = () => {
            apiFetch('/api/targets', { headers: authHeaders })
                .then(r => r.json())
                .then(data => setTargets(Array.isArray(data) ? data : []))
                .catch(() => { });
        };

        setLoading(true);
        fetchCoreConfig();
        fetchTargets();
        // Poll config data every 30 s — keeps remote-view current when the
        // active peer's config changes without triggering a full page reload.
        const coreConfigInterval = setInterval(fetchCoreConfig, 30000);
        const targetsInterval = setInterval(fetchTargets, 30000);

        // Fetch Registry Status
        const fetchRegistryStatus = () => {
            apiFetch('/api/registry/status', { headers: authHeaders })
                .then(r => r.json())
                .then(setRegistryStatus)
                .catch(e => console.error("Failed to fetch registry status", e));
        };
        fetchRegistryStatus();

        // Fetch Cloud Config
        const fetchCloudConfig = () => {
            apiFetch('/api/config/cloud', { headers: authHeaders })
                .then(r => r.json())
                .then(setCloudConfig)
                .catch(e => console.error("Failed to fetch cloud config", e));
        };
        fetchCloudConfig();

        // Fetch SLS Config
        apiFetch('/api/security/config', { headers: authHeaders })
            .then(r => r.json())
            .then(data => {
                if (data && data.sls_config) {
                    setSlsConfig(data.sls_config);
                } else {
                    setSlsConfig({}); // Fix hang if sls_config is missing
                }
            })
            .catch(() => { 
                setSlsConfig({}); // Fix hang on error
            });

        // Fetch Installed CA Certificates
        const fetchCertificates = () => {
            apiFetch('/api/security/certificates', { headers: authHeaders })
                .then(r => r.json())
                .then(data => {
                    if (data && data.success) {
                        setCertStatus(data);
                    }
                })
                .catch(e => console.error("Failed to fetch certificates status", e));
        };
        fetchCertificates();

        // Fetch Prisma Remote Networks Status
        const fetchRemoteNetworks = () => {
            apiFetch('/api/sase/remote-networks', { headers: authHeaders })
                .then(r => r.json())
                .then(data => {
                    if (data && data.success) {
                        setRemoteNetworksData(data);
                    }
                })
                .catch(e => console.error("Failed to fetch remote networks status", e));
        };
        fetchRemoteNetworks();

        const fetchCopilotConfig = () => {
            apiFetch('/api/copilot/config', { headers: authHeaders })
                .then(r => r.ok ? r.json() : null)
                .then(data => {
                    if (data) {
                        const cfg = data.config || data;
                        setCopilotConfig(cfg);
                        if (cfg.provider) setCopilotProvider(cfg.provider);
                        else if (cfg.hasDeepseekKey && !cfg.hasAnthropicKey) setCopilotProvider('deepseek');
                        else if (cfg.hasVertexConfig && !cfg.hasAnthropicKey) setCopilotProvider('vertex');
                        if (cfg.vertexProjectId !== undefined) setVertexProjectId(cfg.vertexProjectId || '');
                        if (cfg.vertexLocation !== undefined) setVertexLocation(cfg.vertexLocation || 'global');
                        if (cfg.systemPromptCustom !== undefined) setCustomGuidelines(cfg.systemPromptCustom || '');
                    }
                })
                .catch(() => {});
        };
        fetchCopilotConfig();

        return () => {
            clearInterval(coreConfigInterval);
            clearInterval(targetsInterval);
        };

    }, [token, activePeerId]);

    // System tab metrics & live monitoring — only active when System tab is open
    useEffect(() => {
        if (activeTab !== 'system') return;

        const fetchSystemInfo = () => {
            apiFetch('/api/admin/system/info', { headers: { 'Authorization': `Bearer ${token}` } })
                .then(r => r.json())
                .then(newInfo => {
                    setSystemInfo((prev: any) => {
                        const now = Date.now();
                        if (prev && prev.network && newInfo.network && prev.timestamp) {
                            const timeDiff = (now - prev.timestamp) / 1000;
                            if (timeDiff > 0) {
                                const rxSpeed = ((newInfo.network.rx - prev.network.rx) * 8) / 1000000 / timeDiff;
                                const txSpeed = ((newInfo.network.tx - prev.network.tx) * 8) / 1000000 / timeDiff;
                                return { ...newInfo, networkSpeed: { rx: Math.max(0, rxSpeed), tx: Math.max(0, txSpeed) }, timestamp: now };
                            }
                        }
                        return { ...newInfo, networkSpeed: { rx: 0, tx: 0 }, timestamp: now };
                    });
                })
                .catch(() => { });
        };
        fetchSystemInfo();
        const sysInfoInterval = setInterval(fetchSystemInfo, 5000);

        const fetchTelemetryHistory = () => {
            apiFetch('/api/admin/system/metrics-history', { headers: { 'Authorization': `Bearer ${token}` } })
                .then(r => r.json())
                .then(data => {
                    if (data && data.success) {
                        setTelemetryData(data);
                    }
                })
                .catch(() => { });
        };
        fetchTelemetryHistory();
        const telemetryInterval = setInterval(fetchTelemetryHistory, 15000);

        const fetchContainerStats = () => {
            apiFetch('/api/containers/stats', { headers: authHeaders })
                .then(r => r.json())
                .then(setContainerStats)
                .catch(() => { });
        };
        fetchContainerStats();
        const containerStatsInterval = setInterval(fetchContainerStats, 5000);

        const fetchEgressInfo = () => {
            apiFetch('/api/connectivity/results?limit=50', { headers: { 'Authorization': `Bearer ${token}` } })
                .then(r => r.json())
                .then(data => {
                    const results = data.results || [];
                    const egress = results.find((r: any) => 
                        r.endpointName.toLowerCase().includes('egress-info') || 
                        (r.endpointType === 'CLOUD' && r.data?.ip)
                    );
                    if (egress) setLatestEgressResult(egress);
                })
                .catch(() => { });
        };
        fetchEgressInfo();
        const egressInterval = setInterval(fetchEgressInfo, 30000);

        return () => {
            clearInterval(sysInfoInterval);
            clearInterval(telemetryInterval);
            clearInterval(containerStatsInterval);
            clearInterval(egressInterval);
        };
    }, [token, activePeerId, activeTab]);

    // MCP tab status & history — only active when MCP tab is open
    useEffect(() => {
        if (activeTab !== 'mcp') return;

        const fetchMcpStatus = () => {
            apiFetch('/api/admin/system/mcp-status', { headers: authHeaders })
                .then(r => r.json())
                .then(setMcpStatus)
                .catch(e => console.error("Failed to fetch MCP status", e));
        };
        fetchMcpStatus();
        const mcpInterval = setInterval(fetchMcpStatus, 15000);

        const fetchMcpHistory = () => {
            apiFetch('/api/admin/mcp/history?limit=30', { headers: authHeaders })
                .then(r => r.json())
                .then(setMcpHistory)
                .catch(() => {});
        };
        fetchMcpHistory();
        const mcpHistoryInterval = setInterval(fetchMcpHistory, 3000);

        return () => {
            clearInterval(mcpInterval);
            clearInterval(mcpHistoryInterval);
        };
    }, [token, activePeerId, activeTab]);

    // Maintenance & version status — only fetched when viewing Maintenance or System tabs
    useEffect(() => {
        if (activeTab !== 'maintenance' && activeTab !== 'system') return;
        const query = activeTab === 'maintenance' ? '?force=true' : '';
        apiFetch(`/api/admin/maintenance/version${query}`, { headers: { 'Authorization': `Bearer ${token}` } })
            .then(r => r.json())
            .then(maintenanceData => {
                setStatus(maintenanceData);
            })
            .catch(() => { });
    }, [token, activePeerId, activeTab]);

    // Poll Engine Runtime telemetry & benchmark comparison when viewing System tab
    useEffect(() => {
        if (activeTab !== 'system') return;
        const fetchEngineRuntime = () => {
            apiFetch('/api/system/engine-runtime', { headers: authHeaders })
                .then(r => r.json())
                .then(data => {
                    if (data && !data.error) setEngineRuntimeInfo(data);
                })
                .catch(() => { });
        };
        fetchEngineRuntime();
        const timer = setInterval(fetchEngineRuntime, 3000);
        return () => clearInterval(timer);
    }, [token, activePeerId, activeTab]);

    // Fetch system settings (startup behaviour)
    useEffect(() => {
        // system-settings.json for probes/iot/voice
        apiFetch('/api/config/system-settings', { headers: authHeaders })
            .then(r => r.json())
            .then(data => {
                setSystemSettings((prev: any) => ({
                    ...prev,
                    auto_restart_iot: !!data.auto_restart_iot,
                    auto_restart_voice: !!data.auto_restart_voice,
                    auto_restart_probes: data.auto_restart_probes !== false,
                    auto_sync_probes_to_fleet: data.auto_sync_probes_to_fleet !== false, // default true
                    auto_restart_traffic: data.auto_restart_traffic !== false, // default true
                    auto_restart_custom_tcp: data.auto_restart_custom_tcp !== false, // default true
                    registry_mode: data.registry_mode || 'standalone',
                    registry_url: data.registry_url || '',
                }));
                if (data.registry_url !== undefined) {
                    setRelayUrl(data.registry_url || '');
                }
            })
            .catch(() => {});

        // traffic status comes from applications-config.json via /api/traffic/status
        apiFetch('/api/traffic/status', { headers: authHeaders })
            .then(r => r.json())
            .then(data => setSystemSettings((prev: any) => ({ ...prev, auto_restart_traffic: !!data.running })))
            .catch(() => {});

        // Check if IoT has at least 1 enabled device
        apiFetch('/api/iot/devices', { headers: authHeaders })
            .then(r => r.json())
            .then((devices: any[]) => setIotHasConfig(Array.isArray(devices) && devices.some(d => d.enabled !== false)))
            .catch(() => setIotHasConfig(false));

        // Check if Voice has at least 1 server configured
        // API returns servers as a raw pipe-delimited string (not an array)
        apiFetch('/api/voice/config', { headers: authHeaders })
            .then(r => r.json())
            .then((cfg: any) => setVoiceHasConfig(typeof cfg?.servers === 'string' && cfg.servers.trim().length > 0))
            .catch(() => setVoiceHasConfig(false));
    }, [token, activePeerId]);

    // Polling for upgrade status and registry status
    useEffect(() => {
        const fetchMaintenanceStatus = async () => {
            try {
                const res = await apiFetch('/api/admin/maintenance/status', {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                const data = await res.json();
                if (res.ok) {
                    setUpgradeStatus(data);
                    if (data.inProgress) {
                        setUpgrading(true);
                    }
                }
            } catch (e) {
                console.error('Failed to fetch upgrade status');
            }
        };

        const fetchRegistryStatus = async () => {
            try {
                const res = await apiFetch('/api/registry/status', { headers: authHeaders });
                const data = await res.json();
                if (res.ok) {
                    setRegistryStatus(data);
                }
            } catch (e) {
                console.error('Failed to fetch registry status');
            }
        };

        fetchMaintenanceStatus();
        fetchRegistryStatus();
        const interval = setInterval(() => {
            fetchMaintenanceStatus();
            fetchRegistryStatus();
        }, 30000);
        return () => clearInterval(interval);
    }, [token, activePeerId]);

    // Restore upgrade modal if page was refreshed during container recreation
    useEffect(() => {
        const active = sessionStorage.getItem('stigix_upgrade_active');
        const ver = sessionStorage.getItem('stigix_upgrade_version');
        if (active === 'true') {
            setUpgrading(true);
            setUpgradeModal({
                open: true,
                phase: 'reconnecting',
                version: ver,
                reconnectAttempts: 1,
                countdown: 3,
                error: null
            });
        }
    }, []);

    // Active fast-polling when upgrade is in progress (2s interval, tolerant to container recreation)
    useEffect(() => {
        if (!upgrading) return;
        const fastPoll = async () => {
            try {
                const res = await apiFetch('/api/admin/maintenance/status', {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                if (res.ok) {
                    const data = await res.json();
                    setUpgradeStatus(data);
                    if (data.inProgress) {
                        setUpgradeModal(prev => ({
                            ...prev,
                            open: true,
                            phase: data.stage === 'restarting' ? 'restarting' : 'pulling',
                            version: data.version || prev.version,
                            reconnectAttempts: 0
                        }));
                    } else if (data.stage === 'complete' || (!data.inProgress && data.stage === 'idle')) {
                        setUpgrading(false);
                        setUpgradeModal(prev => ({
                            ...prev,
                            open: true,
                            phase: 'complete',
                            version: data.version || prev.version || 'latest',
                            countdown: 3
                        }));
                        sessionStorage.removeItem('stigix_upgrade_active');
                        sessionStorage.removeItem('stigix_upgrade_version');
                        apiFetch('/api/admin/maintenance/dismiss', { method: 'POST', headers: { 'Authorization': `Bearer ${token}` } }).catch(() => {});
                    } else if (data.stage === 'failed') {
                        setUpgrading(false);
                        setErrorMsg(data.error || 'Upgrade failed');
                        setUpgradeModal(prev => ({
                            ...prev,
                            open: true,
                            phase: 'failed',
                            error: data.error || 'Upgrade failed'
                        }));
                        sessionStorage.removeItem('stigix_upgrade_active');
                        sessionStorage.removeItem('stigix_upgrade_version');
                        apiFetch('/api/admin/maintenance/dismiss', { method: 'POST', headers: { 'Authorization': `Bearer ${token}` } }).catch(() => {});
                    }
                }
            } catch (e) {
                // Expected connection refusal while the container is restarting
                setUpgradeModal(prev => {
                    if (!prev.open) return prev;
                    return {
                        ...prev,
                        phase: 'reconnecting',
                        reconnectAttempts: prev.reconnectAttempts + 1
                    };
                });
            }
        };
        const fastTimer = setInterval(fastPoll, 2000);
        return () => clearInterval(fastTimer);
    }, [upgrading, token]);

    // Countdown and automatic reload on complete
    useEffect(() => {
        if (upgradeModal.open && upgradeModal.phase === 'complete') {
            if (upgradeModal.countdown <= 0) {
                try {
                    localStorage.setItem('activeView', 'home');
                } catch { }
                window.location.reload();
                return;
            }
            const timer = setTimeout(() => {
                setUpgradeModal(prev => ({ ...prev, countdown: prev.countdown - 1 }));
            }, 1000);
            return () => clearTimeout(timer);
        }
    }, [upgradeModal.open, upgradeModal.phase, upgradeModal.countdown]);

    const [checkingVersion, setCheckingVersion] = useState(false);

    // Leader-Orchestrated Peer Maintenance Handlers
    const fetchPeerMaintStatus = useCallback(async (peerId: string, force = false) => {
        setPeerMaintStatus(prev => ({
            ...prev,
            [peerId]: { ...prev[peerId], loading: true, error: null }
        }));
        try {
            const query = force ? '?force=true' : '';
            const res = await apiFetch(`/api/gateway/${peerId}/api/admin/maintenance/version${query}`, {
                headers: authHeaders
            });
            if (res.ok) {
                const data = await res.json();
                setPeerMaintStatus(prev => ({
                    ...prev,
                    [peerId]: {
                        current: data.current,
                        latest: data.latest,
                        channel: data.channel,
                        updateAvailable: data.updateAvailable,
                        dockerReady: data.dockerReady,
                        loading: false,
                        error: null
                    }
                }));
            } else {
                setPeerMaintStatus(prev => ({
                    ...prev,
                    [peerId]: { ...prev[peerId], loading: false, error: 'Unreachable' }
                }));
            }
        } catch (e: any) {
            setPeerMaintStatus(prev => ({
                ...prev,
                [peerId]: { ...prev[peerId], loading: false, error: e.message || 'Error' }
            }));
        }
    }, [token]);

    const isLeaderNode = useCallback((inst: any) => {
        if (!inst || !inst.instance_id) return false;
        if (inst.is_leader || inst.meta?.is_leader || inst.role === 'leader' || inst.type === 'leader') return true;
        if (registryStatus?.instance_id && inst.instance_id.toLowerCase() === registryStatus.instance_id.toLowerCase()) return true;
        if (registryStatus?.detected_ip && inst.ip_private && inst.ip_private === registryStatus.detected_ip) return true;
        return false;
    }, [registryStatus]);

    const remoteFleetNodes = useMemo(() => {
        if (!registryStatus?.local_instances || !Array.isArray(registryStatus.local_instances)) return [];
        return registryStatus.local_instances.filter((inst: any) => !isLeaderNode(inst));
    }, [registryStatus, isLeaderNode]);

    const activeUpgradingNodes = useMemo(() => {
        return Object.entries(fleetUpgradingPeers).filter(([_, s]) =>
            ['pulling', 'restarting', 'reconnecting'].includes(s.phase)
        );
    }, [fleetUpgradingPeers]);

    const handleCheckNewVersion = useCallback(async (showToast = true) => {
        setCheckingVersion(true);
        try {
            const res = await apiFetch('/api/admin/maintenance/version?force=true', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setStatus(data);
                if (showToast) {
                    if (data.updateAvailable) {
                        toast.success(`New version available: ${data.latest}`);
                    } else {
                        toast.success(`Up to date (${data.current})`);
                    }
                }
            }
        } catch {
            if (showToast) toast.error('Failed to check latest version');
        } finally {
            setCheckingVersion(false);
        }
    }, [token]);

    const checkAllPeersVersions = useCallback(() => {
        handleCheckNewVersion(true);
        if (!remoteFleetNodes.length) return;
        remoteFleetNodes.forEach((inst: any) => {
            if (inst.instance_id) {
                fetchPeerMaintStatus(inst.instance_id, true);
            }
        });
    }, [remoteFleetNodes, fetchPeerMaintStatus, handleCheckNewVersion]);

    // Auto-fetch peer versions when viewing registry or maintenance tab as leader
    useEffect(() => {
        if ((activeTab === 'registry' || activeTab === 'maintenance') && registryStatus?.mode === 'leader' && remoteFleetNodes.length > 0) {
            remoteFleetNodes.forEach((inst: any) => {
                if (inst.instance_id && !peerMaintStatus[inst.instance_id]) {
                    fetchPeerMaintStatus(inst.instance_id);
                }
            });
        }
    }, [activeTab, remoteFleetNodes, registryStatus?.mode, fetchPeerMaintStatus]);

    const handleCloseRemoteUpgradeModal = () => {
        if (['complete', 'failed'].includes(remoteUpgradeModal.phase)) {
            setRemoteUpgradeModal({
                open: false,
                peerId: null,
                peerName: null,
                phase: 'idle',
                version: null,
                reconnectAttempts: 0,
                error: null,
                logs: []
            });
        } else {
            setRemoteUpgradeModal(prev => ({ ...prev, open: false }));
        }
    };

    const openTerminalForPeer = (peerId: string) => {
        const peerProgress = fleetUpgradingPeers[peerId];
        const targetVer = peerProgress?.targetVersion || peerMaintStatus[peerId]?.latest || 'latest';
        setRemoteUpgradeModal({
            open: true,
            peerId,
            peerName: peerId,
            phase: peerProgress?.phase || 'idle',
            version: targetVer,
            reconnectAttempts: peerProgress?.reconnectAttempts || 0,
            error: peerProgress?.error || null,
            logs: peerProgress?.logs?.length ? peerProgress.logs : [`[${new Date().toISOString()}] Viewing upgrade stream for ${peerId}`]
        });
    };

    const triggerPeerUpgrade = async (peerId: string, targetVer: string) => {
        setFleetUpgradingPeers(prev => ({
            ...prev,
            [peerId]: {
                phase: 'pulling',
                targetVersion: targetVer,
                reconnectAttempts: 0,
                error: null,
                logs: [`[${new Date().toISOString()}] Upgrade command dispatched from Leader to node ${peerId}`]
            }
        }));

        try {
            const res = await apiFetch(`/api/gateway/${peerId}/api/admin/maintenance/upgrade`, {
                method: 'POST',
                headers: authHeaders,
                body: JSON.stringify({ version: targetVer })
            });
            if (!res.ok) {
                const data = await res.json().catch(() => ({}));
                const errMsg = data.error || data.message || `Failed to initiate upgrade on ${peerId}`;
                setFleetUpgradingPeers(prev => ({
                    ...prev,
                    [peerId]: {
                        ...(prev[peerId] || { logs: [], reconnectAttempts: 0 }),
                        phase: 'failed',
                        error: errMsg,
                        logs: [...(prev[peerId]?.logs || []), `[ERROR] ${errMsg}`]
                    }
                }));
                setRemoteUpgradeModal(prev => {
                    if (prev.peerId === peerId) {
                        return { ...prev, phase: 'failed', error: errMsg };
                    }
                    return prev;
                });
            }
        } catch (e: any) {
            const errMsg = e.message || `Failed to dispatch upgrade command to ${peerId}`;
            setFleetUpgradingPeers(prev => ({
                ...prev,
                [peerId]: {
                    ...(prev[peerId] || { logs: [], reconnectAttempts: 0 }),
                    phase: 'failed',
                    error: errMsg,
                    logs: [...(prev[peerId]?.logs || []), `[ERROR] ${errMsg}`]
                }
            }));
            setRemoteUpgradeModal(prev => {
                if (prev.peerId === peerId) {
                    return { ...prev, phase: 'failed', error: errMsg };
                }
                return prev;
            });
        }
    };

    // Unified polling loop for all remote peer upgrades in progress
    useEffect(() => {
        const activePeers = Object.entries(fleetUpgradingPeers).filter(([_, s]) =>
            ['pulling', 'restarting', 'reconnecting'].includes(s.phase)
        );

        if (activePeers.length === 0) return;

        const pollTimer = setInterval(() => {
            activePeers.forEach(async ([peerId, peerState]) => {
                try {
                    const res = await apiFetch(`/api/gateway/${peerId}/api/admin/maintenance/status`, {
                        headers: authHeaders
                    });
                    if (res.ok) {
                        const data = await res.json();
                        const isTargetMatch = !data.version || !peerState.targetVersion || data.version === peerState.targetVersion;

                        if (data.inProgress) {
                            const nextPhase = data.stage === 'restarting' ? 'restarting' : 'pulling';
                            setFleetUpgradingPeers(prev => {
                                const cur = prev[peerId];
                                if (!cur) return prev;
                                return {
                                    ...prev,
                                    [peerId]: {
                                        ...cur,
                                        phase: nextPhase,
                                        logs: isTargetMatch && data.logs && data.logs.length > 0 ? data.logs : cur.logs,
                                        reconnectAttempts: 0
                                    }
                                };
                            });
                            setRemoteUpgradeModal(prev => {
                                if (prev.peerId === peerId) {
                                    return {
                                        ...prev,
                                        phase: nextPhase,
                                        logs: isTargetMatch && data.logs && data.logs.length > 0 ? data.logs : prev.logs,
                                        reconnectAttempts: 0
                                    };
                                }
                                return prev;
                            });
                        } else if (data.stage === 'complete' && isTargetMatch) {
                            setFleetUpgradingPeers(prev => {
                                const cur = prev[peerId];
                                if (!cur) return prev;
                                return {
                                    ...prev,
                                    [peerId]: {
                                        ...cur,
                                        phase: 'complete',
                                        targetVersion: data.version || cur.targetVersion,
                                        logs: data.logs && data.logs.length > 0 ? data.logs : cur.logs
                                    }
                                };
                            });
                            setRemoteUpgradeModal(prev => {
                                if (prev.peerId === peerId) {
                                    return {
                                        ...prev,
                                        phase: 'complete',
                                        version: data.version || prev.version,
                                        logs: data.logs && data.logs.length > 0 ? data.logs : prev.logs
                                    };
                                }
                                return prev;
                            });
                            fetchPeerMaintStatus(peerId, true);
                            apiFetch(`/api/gateway/${peerId}/api/admin/maintenance/dismiss`, { method: 'POST', headers: authHeaders }).catch(() => {});
                        } else if (data.stage === 'failed' && isTargetMatch) {
                            setFleetUpgradingPeers(prev => {
                                const cur = prev[peerId];
                                if (!cur) return prev;
                                return {
                                    ...prev,
                                    [peerId]: {
                                        ...cur,
                                        phase: 'failed',
                                        error: data.error || 'Remote upgrade failed',
                                        logs: data.logs && data.logs.length > 0 ? data.logs : cur.logs
                                    }
                                };
                            });
                            setRemoteUpgradeModal(prev => {
                                if (prev.peerId === peerId) {
                                    return {
                                        ...prev,
                                        phase: 'failed',
                                        error: data.error || 'Remote upgrade failed',
                                        logs: data.logs && data.logs.length > 0 ? data.logs : prev.logs
                                    };
                                }
                                return prev;
                            });
                            apiFetch(`/api/gateway/${peerId}/api/admin/maintenance/dismiss`, { method: 'POST', headers: authHeaders }).catch(() => {});
                        }
                    } else if (res.status === 502 || res.status === 504 || res.status === 404) {
                        setFleetUpgradingPeers(prev => {
                            const cur = prev[peerId];
                            if (!cur) return prev;
                            return {
                                ...prev,
                                [peerId]: {
                                    ...cur,
                                    phase: 'reconnecting',
                                    reconnectAttempts: cur.reconnectAttempts + 1
                                }
                            };
                        });
                        setRemoteUpgradeModal(prev => {
                            if (prev.peerId === peerId) {
                                return {
                                    ...prev,
                                    phase: 'reconnecting',
                                    reconnectAttempts: prev.reconnectAttempts + 1
                                };
                            }
                            return prev;
                        });
                    }
                } catch (e) {
                    setFleetUpgradingPeers(prev => {
                        const cur = prev[peerId];
                        if (!cur) return prev;
                        return {
                            ...prev,
                            [peerId]: {
                                ...cur,
                                phase: 'reconnecting',
                                reconnectAttempts: cur.reconnectAttempts + 1
                            }
                        };
                    });
                    setRemoteUpgradeModal(prev => {
                        if (prev.peerId === peerId) {
                            return {
                                ...prev,
                                phase: 'reconnecting',
                                reconnectAttempts: prev.reconnectAttempts + 1
                            };
                        }
                        return prev;
                    });
                }
            });
        }, 2500);

        return () => clearInterval(pollTimer);
    }, [fleetUpgradingPeers, fetchPeerMaintStatus]);

    const handleRemotePeerUpgrade = async (peerId: string, _peerIp: string) => {
        const peerInfo = peerMaintStatus[peerId];
        const targetVer = peerInfo?.latest || 'latest';

        // Go directly to the premium dark mode upgrade window
        setRemoteUpgradeModal({
            open: true,
            peerId,
            peerName: peerId,
            phase: 'pulling',
            version: targetVer,
            reconnectAttempts: 0,
            error: null,
            logs: [`[${new Date().toISOString()}] Upgrade command dispatched from Leader to node ${peerId}`]
        });

        await triggerPeerUpgrade(peerId, targetVer);
    };

    const handleUpgradeAllRemoteNodes = async () => {
        const eligibleNodes = remoteFleetNodes.filter((inst: any) => {
            const info = peerMaintStatus[inst.instance_id];
            if (info?.dockerReady === false) return false;
            const progress = fleetUpgradingPeers[inst.instance_id];
            if (progress && ['pulling', 'restarting', 'reconnecting'].includes(progress.phase)) return false;
            return true;
        });

        if (eligibleNodes.length === 0) {
            toast.error('No remote nodes available to upgrade.');
            return;
        }

        toast.success(`Launching parallel upgrade for ${eligibleNodes.length} remote node(s)...`);

        for (const inst of eligibleNodes) {
            const targetVer = peerMaintStatus[inst.instance_id]?.latest || 'latest';
            triggerPeerUpgrade(inst.instance_id, targetVer);
        }
    };

    useEffect(() => {
        if (registryStatus?.static_leader_url && !staticLeaderUrl) {
            setStaticLeaderUrl(registryStatus.static_leader_url);
        }
    }, [registryStatus?.static_leader_url]);

    // Auto-populate the peer install Leader URL from the detected LAN IP.
    // Only sets it once (on first load) — user edits are preserved.
    useEffect(() => {
        if (registryStatus?.detected_ip && !peerInstallLeaderUrlEdited && !peerInstallLeaderUrl) {
            const port = window.location.port || '8080';
            setPeerInstallLeaderUrl(`http://${registryStatus.detected_ip}:${port}`);
        }
    }, [registryStatus?.detected_ip]);

    // Sync site name edit field with current registry status (only on first load)
    useEffect(() => {
        if (registryStatus?.site_name && !siteNameEdit) {
            setSiteNameEdit(registryStatus.site_name);
        }
    }, [registryStatus?.site_name]);

    const previewControllerUrl = (input: string) => {
        if (!input) return '';
        let val = input.trim();
        if (!val.startsWith('http')) val = `http://${val}`;
        try {
            const url = new URL(val);
            const hostPart = val.split('://')[1] || '';
            const portPart = hostPart.split('/')[0] || '';
            if (url.protocol === 'http:' && !portPart.includes(':') && url.port === '') url.port = '8080';
            if (url.pathname === '/' || url.pathname === '') url.pathname = '/api/registry';
            else if (!url.pathname.includes('/api/registry')) {
                url.pathname = url.pathname.replace(/\/$/, '') + '/api/registry';
            }
            return url.toString().replace(/\/$/, '');
        } catch (e) {
            return val;
        }
    };

    const handleTestConnectivity = async () => {
        const isTunnelConnected = registryStatus?.mode !== 'leader' && !!registryStatus?.tunnel_active;
        const urlToTest = staticLeaderUrl || (isTunnelConnected ? 'fleet-tunnel' : '');
        if (!urlToTest) return;
        setIsTestingConnectivity(true);
        setConnectivityResult(null);
        try {
            const res = await apiFetch('/api/registry/test-connectivity', {
                method: 'POST',
                headers: authHeaders,
                body: JSON.stringify({ url: urlToTest })
            });
            const data = await res.json();
            if (res.ok && data.status === 'ok') {
                const rttStr = data.data?.rtt !== undefined ? ` (${data.data.rtt}ms)` : '';
                const leaderName = data.data?.site_name || data.data?.leaderId;
                setConnectivityResult({ success: true, leaderInfo: leaderName ? `${leaderName}${rttStr}` : undefined });
            } else {
                setConnectivityResult({ success: false, error: data.error || 'Connection failed' });
            }
        } catch (e) {
            setConnectivityResult({ success: false, error: String(e) });
        } finally {
            setIsTestingConnectivity(false);
        }
    };

    const handleSaveStaticLeader = async (url: string | null) => {
        setSaving(true);
        try {
            const trimmed = url ? url.trim() : null;
            const isStxToken = trimmed && /^stx-/i.test(trimmed);
            const res = await apiFetch(isStxToken ? '/api/registry/join-with-token' : '/api/registry/static-leader', {
                method: 'POST',
                headers: authHeaders,
                body: JSON.stringify(isStxToken ? { token: trimmed, force: true } : { url: trimmed })
            });
            const data = await res.json().catch(() => ({}));
            if (res.ok) {
                showSuccess(isStxToken ? `Successfully joined Leader (${(data.endpoints || []).join(', ')})!` : (url ? "Static Leader configured!" : "Reverted to auto-discovery"));
                // Refresh status
                const sres = await apiFetch('/api/registry/status', { headers: authHeaders });
                const sdata = await sres.json();
                setRegistryStatus(sdata);
            } else {
                setErrorMsg(data.message || data.error || "Failed to save static leader");
            }
        } catch (e) {
            setErrorMsg(String(e));
        } finally {
            setSaving(false);
        }
    };

    const handleJoinWithToken = async () => {
        if (!joinTokenInput.trim()) return;
        setIsJoiningToken(true);
        try {
            const res = await apiFetch('/api/registry/join-with-token', {
                method: 'POST',
                headers: authHeaders,
                body: JSON.stringify({ token: joinTokenInput.trim(), force: true })
            });
            const data = await res.json();
            if (res.ok && (data.success || data.status === 'ok')) {
                showSuccess("Successfully joined cluster! Leader connected via WebSocket.");
                setJoinTokenInput('');
                const sres = await apiFetch('/api/registry/status', { headers: authHeaders });
                const sdata = await sres.json();
                setRegistryStatus(sdata);
            } else {
                setErrorMsg(data.message || data.error || "Failed to join cluster with token");
            }
        } catch (e: any) {
            setErrorMsg(String(e));
        } finally {
            setIsJoiningToken(false);
        }
    };

    const handleUnenroll = async () => {
        if (!window.confirm("Are you sure you want to disconnect this node from the cluster?")) return;
        setSaving(true);
        try {
            const res = await apiFetch('/api/registry/unenroll', {
                method: 'POST',
                headers: authHeaders
            });
            if (res.ok) {
                showSuccess("Node unenrolled from cluster.");
                setStaticLeaderUrl('');
                const sres = await apiFetch('/api/registry/status', { headers: authHeaders });
                const sdata = await sres.json();
                setRegistryStatus(sdata);
            } else {
                setErrorMsg("Failed to unenroll from cluster");
            }
        } catch (e: any) {
            setErrorMsg(String(e));
        } finally {
            setSaving(false);
        }
    };

    const copyToClipboard = (text: string) => {
        if (navigator.clipboard && window.isSecureContext) {
            navigator.clipboard.writeText(text).catch(() => {
                const ta = document.createElement('textarea');
                ta.value = text;
                ta.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0';
                document.body.appendChild(ta);
                ta.focus(); ta.select();
                document.execCommand('copy');
                document.body.removeChild(ta);
            });
        } else {
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0';
            document.body.appendChild(ta);
            ta.focus(); ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
        }
    };

    const handleCopyPeerCommand = () => {
        const installScriptUrl = 'https://raw.githubusercontent.com/jsuzanne/stigix/main/install.sh';
        const leaderUrl = peerInstallLeaderUrl || (registryStatus?.detected_ip ? `http://${registryStatus.detected_ip}:8080` : '<leader-url>');
        const cmd = `curl -fsSL ${installScriptUrl} | sudo bash -s -- --controller ${leaderUrl}`;
        copyToClipboard(cmd);
        setPeerCommandCopied(true);
        setTimeout(() => setPeerCommandCopied(false), 2000);
    };

    const handleSaveSiteName = async () => {
        if (!siteNameEdit.trim()) return;
        setSiteNameSaving(true);
        setSiteNameError(null);
        setSiteNameSaved(false);
        try {
            const res = await apiFetch('/api/registry/site-name', {
                method: 'POST',
                headers: { ...authHeaders, 'Content-Type': 'application/json' },
                body: JSON.stringify({ siteName: siteNameEdit.trim() })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Failed to save');
            setSiteNameSaved(true);
            // Refresh registry status to sync the new name
            const sres = await apiFetch('/api/registry/status', { headers: authHeaders });
            if (sres.ok) setRegistryStatus(await sres.json());
            setTimeout(() => setSiteNameSaved(false), 3000);
        } catch (e: any) {
            setSiteNameError(e.message);
        } finally {
            setSiteNameSaving(false);
        }
    };

    // ─── Global Provisioning State & Handlers ───
    const [provisioningData, setProvisioningData] = useState<{
        state: any;
        manifest: any;
        pending?: {
            applications?: boolean;
            connectivityProbes?: boolean;
            convergenceSla?: boolean;
            prismaSase?: boolean;
            securityConfig?: boolean;
            voiceConfig?: boolean;
            iotConfig?: boolean;
            customTcpApps?: boolean;
            cloudConfig?: boolean;
            caCertificates?: boolean;
            xfrPresets?: boolean;
        };
    } | null>(null);
    const [publishingType, setPublishingType] = useState<string | null>(null);
    const [provisioningToggling, setProvisioningToggling] = useState(false);
    const [isSyncingPeer, setIsSyncingPeer] = useState(false);
    const [historyExpanded, setHistoryExpanded] = useState(false);
    const lastToastedRevs = useRef<{ [bundleType: string]: number }>({});

    const fetchProvisioningData = useCallback(() => {
        apiFetch('/api/provisioning/config', { headers: { 'Authorization': `Bearer ${token}` } })
            .then(res => res.json())
            .then(data => setProvisioningData(data))
            .catch(() => {});
    }, [token, activePeerId]);

    useEffect(() => {
        fetchProvisioningData();
        const interval = setInterval(fetchProvisioningData, 10000);
        return () => clearInterval(interval);
    }, [fetchProvisioningData]);

    useEffect(() => {
        if (provisioningData?.state?.appliedRevisions) {
            const bundleTypes = [
                'applications', 'connectivity-probes', 'convergence-sla',
                'prisma-sase', 'security-config', 'voice-config', 'iot-config',
                'custom-tcp-apps', 'cloud-config', 'xfr-presets'
            ];

            const updatedToasted: { [k: string]: number } = { ...lastToastedRevs.current };

            for (const bType of bundleTypes) {
                const bRev = provisioningData.state.appliedRevisions[bType];
                if (bRev && bRev.status === 'applied') {
                    if (lastToastedRevs.current[bType] !== undefined && lastToastedRevs.current[bType] !== bRev.revision) {
                        const latestHist = provisioningData.state.history?.find((h: any) => h.type === bType && h.revision === bRev.revision);
                        const label = bType === 'applications' ? 'Applications'
                            : bType === 'connectivity-probes' ? 'Probes'
                            : bType === 'convergence-sla' ? 'Convergence SLA'
                            : bType === 'prisma-sase' ? 'Prisma SASE Credentials'
                            : bType === 'security-config' ? 'Security Policy'
                            : bType === 'voice-config' ? 'Voice Settings'
                            : bType === 'custom-tcp-apps' ? 'Custom TCP Apps'
                            : bType === 'cloud-config' ? 'Cloud Probes Credentials'
                            : bType === 'xfr-presets' ? 'Speedtest Presets'
                            : 'IoT Simulation';

                        const summaryText = latestHist?.summary
                            ? latestHist.summary.added || latestHist.summary.removed
                                ? `(+${latestHist.summary.added} added, -${latestHist.summary.removed} removed)`
                                : `(~${latestHist.summary.modified} modified)`
                            : '';
                        toast.success(`🌐 Global Sync: ${label} rev ${bRev.revision} applied! ${summaryText}`, { duration: 6000 });
                    }
                    updatedToasted[bType] = bRev.revision;
                }
            }

            lastToastedRevs.current = updatedToasted;
        }
    }, [provisioningData]);

    const handlePublishBundle = async (type: string) => {
        setPublishingType(type);
        try {
            const res = await apiFetch(`/api/provisioning/publish/${type}`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' }
            });
            const data = await res.json();
            if (data.success) {
                fetchProvisioningData();
                toast.success(`Published ${type} revision ${data.published.revision}`);
            } else {
                toast.error(`Failed to publish: ${data.error || 'Unknown error'}`);
            }
        } catch {
            toast.error('Publish network request failed');
        } finally {
            setPublishingType(null);
        }
    };

    const handleSyncNow = async () => {
        setIsSyncingPeer(true);
        try {
            const res = await apiFetch('/api/provisioning/sync', {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` }
            });
            const data = await res.json();
            if (data.success) {
                toast.success('Provisioning sync completed successfully!');
                fetchProvisioningData();
            } else {
                toast.error(data.error || 'Failed to sync with Leader');
            }
        } catch {
            toast.error('Sync network request failed');
        } finally {
            setIsSyncingPeer(false);
        }
    };

    const handleToggleProvisioning = async (enabled: boolean) => {
        setProvisioningToggling(true);
        try {
            const res = await apiFetch('/api/provisioning/config', {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
                body: JSON.stringify({ enabled })
            });
            const data = await res.json();
            if (data.success) {
                fetchProvisioningData();
                toast.success(`Global provisioning ${enabled ? 'enabled' : 'disabled'}`);
            }
        } catch {
            toast.error('Failed to update provisioning state');
        } finally {
            setProvisioningToggling(false);
        }
    };

    // Handlers
    const GLOBAL_TOTAL = 1000;

    const handleAppPercentageChange = (categoryName: string, domain: string, newAppPercent: number) => {
        const category = categories.find(c => c.name === categoryName);
        if (!category) return;
        const categoryApps = category.apps;
        const currentCategoryTotalWeight = categoryApps.reduce((s, a) => s + a.weight, 0) || (GLOBAL_TOTAL / categories.length);

        const newApps = categoryApps.map(a => {
            if (a.domain === domain) {
                return { ...a, weight: Math.round((newAppPercent / 100) * currentCategoryTotalWeight) };
            }
            const currentObj = categoryApps.find(o => o.domain === domain);
            const otherPercentOriginal = 100 - (currentObj?.weight || 0) / currentCategoryTotalWeight * 100;
            const otherPercentTarget = 100 - newAppPercent;

            if (otherPercentOriginal <= 0) {
                return { ...a, weight: Math.round((otherPercentTarget / (categoryApps.length - 1) / 100) * currentCategoryTotalWeight) };
            }
            const currentShareOfOthers = (a.weight / currentCategoryTotalWeight * 100) / otherPercentOriginal;
            return { ...a, weight: Math.round((otherPercentTarget * currentShareOfOthers / 100) * currentCategoryTotalWeight) };
        });

        const finalSum = newApps.reduce((s, a) => s + a.weight, 0);
        if (finalSum > 0 && finalSum !== currentCategoryTotalWeight) {
            const ratio = currentCategoryTotalWeight / finalSum;
            newApps.forEach(a => a.weight = Math.round(a.weight * ratio));
        }

        const newCats = categories.map(c => c.name === categoryName ? { ...c, apps: newApps } : c);
        setCategories(newCats);
        saveCategoryBulk(newApps);
    };

    const handleCategoryPercentageChange = (categoryName: string, newGroupPercent: number) => {
        const currentTotal = categories.reduce((sum, c) => sum + c.apps.reduce((asum, a) => asum + a.weight, 0), 0) || GLOBAL_TOTAL;
        const otherCategories = categories.filter(c => c.name !== categoryName);
        const otherCategoriesWeight = otherCategories.reduce((s, c) => s + c.apps.reduce((as, a) => as + a.weight, 0), 0);
        const otherPercentOriginal = (otherCategoriesWeight / currentTotal) * 100;
        const otherPercentTarget = 100 - newGroupPercent;

        const newCats = categories.map(c => {
            const currentCatWeight = c.apps.reduce((s, a) => s + a.weight, 0);
            let targetCatWeight = 0;
            if (c.name === categoryName) {
                targetCatWeight = (newGroupPercent / 100) * currentTotal;
            } else if (otherPercentOriginal <= 0) {
                targetCatWeight = (otherPercentTarget / otherCategories.length / 100) * currentTotal;
            } else {
                const currentShareOfOthers = (currentCatWeight / currentTotal * 100) / otherPercentOriginal;
                targetCatWeight = (otherPercentTarget * currentShareOfOthers / 100) * currentTotal;
            }
            const appCount = c.apps.length;
            if (currentCatWeight <= 0) {
                return { ...c, apps: c.apps.map(a => ({ ...a, weight: Math.round(targetCatWeight / appCount) })) };
            }
            const scale = targetCatWeight / currentCatWeight;
            return { ...c, apps: c.apps.map(a => ({ ...a, weight: Math.round(a.weight * scale) })) };
        });

        const finalGlobalSum = newCats.reduce((sum, c) => sum + c.apps.reduce((as, a) => as + a.weight, 0), 0);
        if (finalGlobalSum > 0 && finalGlobalSum !== GLOBAL_TOTAL) {
            const globalRatio = GLOBAL_TOTAL / finalGlobalSum;
            newCats.forEach(c => c.apps.forEach(a => a.weight = Math.round(a.weight * globalRatio)));
        }
        setCategories(newCats);
        saveAllBulk(newCats);
    };

    const saveCategoryBulk = async (apps: AppConfig[]) => {
        const updates: Record<string, number> = {};
        apps.forEach(a => updates[a.domain] = a.weight);
        try {
            await apiFetch('/api/config/apps-bulk', {
                method: 'POST',
                headers: authHeaders,
                body: JSON.stringify({ updates })
            });
        } catch (e) { console.error("Failed to save category bulk"); }
    };

    const saveAllBulk = async (allCats: Category[]) => {
        const updates: Record<string, number> = {};
        allCats.forEach(c => c.apps.forEach(a => updates[a.domain] = a.weight));
        try {
            await apiFetch('/api/config/apps-bulk', {
                method: 'POST',
                headers: authHeaders,
                body: JSON.stringify({ updates })
            });
        } catch (e) { console.error("Failed to save all bulk"); }
    };

    const toggleInterface = (iface: string) => {
        const newInterfaces = interfaces.includes(iface)
            ? interfaces.filter(i => i !== iface)
            : [...interfaces, iface];
        setInterfaces(newInterfaces);
        saveInterfaces(newInterfaces);
    };

    const saveInterfaces = async (newInterfaces: string[]) => {
        try {
            await apiFetch('/api/config/interfaces', {
                method: 'POST',
                headers: authHeaders,
                body: JSON.stringify({ interfaces: newInterfaces })
            });
            showSuccess('Interfaces saved');
        } catch (e) { console.error('Failed to save interfaces'); }
    };

    const addProbe = async () => {
        if (!newProbe.name || !newProbe.target) return;

        let formattedTarget = newProbe.target.trim();
        if ((newProbe.type === 'HTTP' || newProbe.type === 'HTTPS') && !formattedTarget.startsWith('http://') && !formattedTarget.startsWith('https://')) {
            formattedTarget = `${newProbe.type.toLowerCase()}://${formattedTarget}`;
        }
        const defaultFreq = newProbe.type === 'CLOUD' ? 600 : (['HTTP', 'HTTPS'].includes(newProbe.type) ? 300 : 60);
        const rawTimeout = parseInt(String(newProbe.timeout));
        const rawFreq = parseInt(String(newProbe.frequency));
        const probeToSave = {
            ...newProbe,
            target: formattedTarget,
            timeout: isNaN(rawTimeout) ? 5000 : Math.min(60000, Math.max(1000, rawTimeout)),
            frequency: isNaN(rawFreq) ? defaultFreq : Math.min(3600, Math.max(30, rawFreq)),
            enabled: newProbe.enabled ?? true
        };
        let updatedProbes: CustomProbe[];
        if (editingIndex !== null) {
            updatedProbes = [...customProbes];
            updatedProbes[editingIndex] = probeToSave;
            setEditingIndex(null);
        } else {
            updatedProbes = [...customProbes, probeToSave];
        }
        await saveProbes(updatedProbes);
        setCustomProbes(updatedProbes);
        setNewProbe({ name: '', type: 'HTTP', target: '', timeout: 5000, frequency: 300 });
    };

    const saveProbes = async (probes: CustomProbe[]) => {
        try {
            await apiFetch('/api/connectivity/custom', {
                method: 'POST',
                headers: authHeaders,
                body: JSON.stringify({ endpoints: probes })
            });
            showSuccess('Probes updated');
        } catch (e) { console.error('Failed to save probes'); }
    };

    const startEditProbe = (index: number) => {
        const probe = customProbes[index];
        setNewProbe({ ...probe });
        setEditingIndex(index);
        setIsProbeModalOpen(true);
    };

    const deleteProbe = async (index: number) => {
        const updatedProbes = customProbes.filter((_, i) => i !== index);
        await saveProbes(updatedProbes);
        setCustomProbes(updatedProbes);
    };

    const toggleProbeEnabled = async (index: number) => {
        const updatedProbes = [...customProbes];
        updatedProbes[index].enabled = !updatedProbes[index].enabled;
        await saveProbes(updatedProbes);
        setCustomProbes(updatedProbes);
    };

    const handleExportProbes = async () => {
        try {
            const res = await apiFetch('/api/connectivity/custom/export', { headers: { 'Authorization': `Bearer ${token}` } });
            if (res.ok) {
                const data = await res.json();
                await triggerFileDownload(data, `probes-config-${new Date().toISOString().split('T')[0]}.json`, 'application/json');
            }
        } catch (e) { alert('Export failed'); }
    };

    const handleImportProbes = async (content: string) => {
        try {
            const data = JSON.parse(content);
            const endpoints = Array.isArray(data) ? data : data.endpoints;
            if (!endpoints) throw new Error("Invalid format");

            await apiFetch('/api/connectivity/custom', {
                method: 'POST',
                headers: authHeaders,
                body: JSON.stringify({ endpoints })
            });
            showSuccess('Probes imported successfully');
            setTimeout(() => window.location.reload(), 1500);
        } catch (e) { alert('Import failed: ' + (e as Error).message); }
    };

    const syncDiscovery = async () => {
        setIsSyncing(true);
        try {
            const res = await apiFetch('/api/probes/discovery/sync', {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` }
            });
            const data = await res.json();
            if (res.ok) {
                toast.success(`Discovery Sync Complete: ${data.created || 0} created, ${data.updated || 0} updated, ${data.staleMarked || 0} stale.`);
                const probesRes = await apiFetch('/api/connectivity/custom', {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                if (probesRes.ok) {
                    const probesData = await probesRes.json();
                    setCustomProbes(probesData || []);
                }
            } else {
                toast.error(data.error || 'Sync failed');
            }
        } catch (e) {
            console.error("Sync failed", e);
            toast.error('Sync failed');
        } finally {
            setIsSyncing(false);
        }
    };

    const handleExportTargets = async () => {
        try {
            const dataToExport = targets.map(t => ({
                name: t.name,
                host: t.host,
                enabled: t.enabled,
                capabilities: t.capabilities,
                ports: t.ports
            }));
            await triggerFileDownload(dataToExport, `stigix-targets-${new Date().toISOString().split('T')[0]}.json`, 'application/json');
        } catch (e) { alert('Export failed'); }
    };

    const handleImportTargets = async (content: string) => {
        try {
            const data = JSON.parse(content);
            const targetsToImport = Array.isArray(data) ? data : data.targets;
            if (!targetsToImport) throw new Error("Invalid format");

            await apiFetch('/api/targets/import', {
                method: 'POST',
                headers: authHeaders,
                body: JSON.stringify({ targets: targetsToImport })
            });
            showSuccess('Targets imported successfully');
            setTimeout(() => window.location.reload(), 1500);
        } catch (e) { alert('Import failed: ' + (e as Error).message); }
    };

    const handleExportApps = async () => {
        try {
            const res = await apiFetch('/api/config/applications/export?format=json', { headers: { 'Authorization': `Bearer ${token}` } });
            if (res.ok) {
                const data = await res.json();
                await triggerFileDownload(data, `applications-config-${new Date().toISOString().split('T')[0]}.json`, 'application/json');
            }
        } catch (e) { alert('Export failed'); }
    };

    const handleImportApps = async (content: string) => {
        try {
            const res = await apiFetch('/api/config/applications/import', {
                method: 'POST',
                headers: authHeaders,
                body: JSON.stringify({ content })
            });
            if (res.ok) {
                showSuccess('Applications imported successfully');
                setTimeout(() => window.location.reload(), 1500);
            } else {
                let errMsg = `HTTP ${res.status}`;
                try { const b = await res.json(); errMsg = b.error || b.detail || errMsg; } catch { }
                throw new Error(errMsg);
            }
        } catch (e) { alert('Import failed: ' + (e as Error).message); }
    };

    const handleUpgrade = async (forceLatest = false) => {
        if (status?.dockerReady === false) {
            setErrorMsg("Docker socket (/var/run/docker.sock) is not mounted into this container. Self-upgrade cannot proceed.");
            return;
        }
        const detectedChannel = status?.channel || ((status?.current?.startsWith('v2') || status?.current?.includes('dev')) ? 'v2' : 'stable');
        const cleanLatest = (status?.latest || '').replace(/\s*\(.*?\)/g, '').trim();
        const targetVer = forceLatest ? detectedChannel : (cleanLatest || detectedChannel);
        sessionStorage.setItem('stigix_upgrade_active', 'true');
        sessionStorage.setItem('stigix_upgrade_version', targetVer);
        setUpgrading(true);
        setErrorMsg(null);
        setUpgradeModal({
            open: true,
            phase: 'pulling',
            version: targetVer,
            reconnectAttempts: 0,
            countdown: 3,
            error: null
        });
        try {
            const res = await apiFetch('/api/admin/maintenance/upgrade', {
                method: 'POST',
                headers: authHeaders,
                body: JSON.stringify({ version: targetVer })
            });
            if (res.ok) {
                showSuccess(`Upgrade to ${targetVer} started in background.`);
            } else {
                const data = await res.json();
                setErrorMsg(data.details || data.error || 'Upgrade failed');
                setUpgrading(false);
                setUpgradeModal(prev => ({ ...prev, open: false }));
                sessionStorage.removeItem('stigix_upgrade_active');
                sessionStorage.removeItem('stigix_upgrade_version');
            }
        } catch (e) {
            setErrorMsg('Connection lost during upgrade initiation');
            setUpgrading(false);
            setUpgradeModal(prev => ({ ...prev, open: false }));
            sessionStorage.removeItem('stigix_upgrade_active');
            sessionStorage.removeItem('stigix_upgrade_version');
        }
    };

    const handleRestart = async (type: 'restart' | 'redeploy') => {
        if (type === 'redeploy' && status?.dockerReady === false) {
            setErrorMsg("Docker socket (/var/run/docker.sock) is not mounted into this container. System redeploy cannot proceed.");
            return;
        }
        const msg = type === 'restart'
            ? 'Are you sure you want to restart all services? The dashboard will be briefly unavailable.'
            : 'This will recreate containers and reload configuration. Are you sure?';
        if (!confirm(msg)) return;
        setUpgrading(true);
        try {
            await apiFetch('/api/admin/maintenance/restart', {
                method: 'POST',
                headers: authHeaders,
                body: JSON.stringify({ type })
            });
        } catch (e) { setUpgrading(false); }
    };

    const handlePruneImages = async () => {
        if (status?.dockerReady === false) {
            setErrorMsg("Docker socket (/var/run/docker.sock) is not mounted into this container.");
            return;
        }
        if (!confirm("This will clean up unused and dangling Docker images to reclaim host disk space. Currently running containers will not be affected. Continue?")) return;
        setIsPruning(true);
        try {
            const res = await apiFetch('/api/admin/maintenance/prune', {
                method: 'POST',
                headers: authHeaders
            });
            const data = await res.json();
            if (res.ok) {
                showSuccess(data.message || 'Docker images pruned successfully.');
            } else {
                setErrorMsg(data.error || 'Failed to prune Docker images.');
            }
        } catch (e: any) {
            setErrorMsg(e.message || 'Failed to prune images');
        } finally {
            setIsPruning(false);
        }
    };

    const saveConvergenceThresholds = async () => {
        setSaving(true);
        try {
            const sanitized = {
                good: Math.max(1, Math.min(100, Number(convergenceThresholds.good) || 1)),
                degraded: Math.max(1, Math.min(100, Number(convergenceThresholds.degraded) || 5)),
                critical: Math.max(1, Math.min(100, Number(convergenceThresholds.critical) || 10)),
                retention_days: Math.max(1, Math.min(365, Math.round(Number(convergenceThresholds.retention_days) || 7)))
            };
            setConvergenceThresholds(sanitized);
            const res = await apiFetch('/api/config/convergence', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(sanitized)
            });
            if (res.ok) {
                showSuccess(`Failover config saved (retention: ${sanitized.retention_days} days)`);
            } else {
                setErrorMsg('Failed to save thresholds');
            }
        } catch (e) {
            setErrorMsg('Network error');
        } finally {
            setSaving(false);
        }
    };

    const saveTrafficThresholds = async () => {
        setSaving(true);
        try {
            const sanitized = {
                good_latency_ms: Math.max(1, Number(trafficThresholds.good_latency_ms) || 80),
                degraded_latency_ms: Math.max(1, Number(trafficThresholds.degraded_latency_ms) || 200),
                critical_latency_ms: Math.max(1, Number(trafficThresholds.critical_latency_ms) || 350),
                ttfb_warning_ms: Math.max(1, Number(trafficThresholds.ttfb_warning_ms) || 150),
                error_rate_warning_pct: Math.max(0.1, Number(trafficThresholds.error_rate_warning_pct) || 5)
            };
            setTrafficThresholds(sanitized);
            const res = await apiFetch('/api/config/traffic-thresholds', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(sanitized)
            });
            if (res.ok) {
                showSuccess('Application SLA thresholds saved successfully');
            } else {
                setErrorMsg('Failed to save SLA thresholds');
            }
        } catch (e) {
            setErrorMsg('Network error');
        } finally {
            setSaving(false);
        }
    };
    const saveUIConfig = async () => {
        setSaving(true);
        try {
            const res = await apiFetch('/api/config/ui', {
                method: 'POST',
                headers: authHeaders,
                body: JSON.stringify({ maxCaptures, globalScoreTypes })
            });
            if (res.ok) {
                showSuccess('UI Configuration saved');
                if (onUpdateUIConfig) onUpdateUIConfig();
            } else {
                setErrorMsg('Failed to save UI config');
            }
        } catch (e) {
            setErrorMsg('Network error');
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return <SettingsSkeleton />;
    }

    const saveSystemSetting = async (key: 'auto_restart_iot' | 'auto_restart_voice' | 'auto_restart_traffic' | 'auto_restart_probes' | 'auto_restart_custom_tcp' | 'auto_sync_probes_to_fleet' | 'registry_mode' | 'registry_url', value: any) => {
        const next = { ...systemSettings, [key]: value };
        setSystemSettings(next);
        setSavingSystemSettings(true);
        try {
            if (key === 'auto_restart_traffic') {
                // Traffic is controlled directly via applications-config.json
                await apiFetch(value ? '/api/traffic/start' : '/api/traffic/stop', { method: 'POST', headers: authHeaders });
            } else {
                await apiFetch('/api/config/system-settings', {
                    method: 'POST',
                    headers: authHeaders,
                    body: JSON.stringify({ [key]: value })
                });
            }
            showSuccess(key === 'registry_url' ? (value ? 'Rendezvous Relay URL saved' : 'Relay disabled (standalone LAN mode)') : 'Startup setting saved');
        } catch (e) {
            setErrorMsg(key === 'registry_url' ? 'Failed to save relay URL' : 'Failed to save startup setting');
            setSystemSettings(systemSettings); // rollback
        } finally {
            setSavingSystemSettings(false);
        }
    };

    const handleSwitchEngineRuntime = async (targetRuntime: 'legacy' | 'go') => {
        if (switchingEngineRuntime) return;
        setSwitchingEngineRuntime(true);
        setErrorMsg(null);
        try {
            const res = await apiFetch('/api/system/engine-runtime', {
                method: 'POST',
                headers: authHeaders,
                body: JSON.stringify({ runtime: targetRuntime })
            });
            const data = await res.json();
            if (!res.ok) {
                setErrorMsg(data.detail || data.error || 'Failed to switch engine runtime');
                return;
            }
            setEngineRuntimeInfo((prev: any) => ({
                ...prev,
                active_runtime: data.active_runtime,
                configured_runtime: data.active_runtime,
                live: data.live,
                snapshots: data.snapshots
            }));
            showSuccess(data.message || `Switched to ${targetRuntime.toUpperCase()} engine`);
        } catch (e: any) {
            setErrorMsg(e.message || 'Failed to switch engine runtime');
        } finally {
            setSwitchingEngineRuntime(false);
        }
    };

    const handleCaptureEngineBaseline = async () => {
        if (capturingBaseline) return;
        setCapturingBaseline(true);
        try {
            const res = await apiFetch('/api/system/engine-runtime/baseline', {
                method: 'POST',
                headers: authHeaders
            });
            const data = await res.json();
            if (res.ok) {
                setEngineRuntimeInfo((prev: any) => ({
                    ...prev,
                    live: data.snapshot,
                    snapshots: data.snapshots
                }));
                showSuccess(`Captured ${data.active_runtime === 'go' ? 'Go Native' : 'Legacy Python/Bash'} baseline snapshot`);
            }
        } catch (e) {
            setErrorMsg('Failed to capture baseline snapshot');
        } finally {
            setCapturingBaseline(false);
        }
    };

    // ─── Target CRUD Handlers ────────────────────────────────────────────────
    const fetchTargets = () => apiFetch('/api/targets', { headers: authHeaders })
        .then(r => r.json()).then(d => setTargets(Array.isArray(d) ? d : []));

    const saveTarget = async () => {
        setTargetError(null);
        if (!newTarget.name.trim() || !newTarget.host.trim()) {
            setTargetError('Name and host (IP or FQDN) are required');
            return;
        }
        try {
            let res;
            if (editingTargetId) {
                res = await apiFetch(`/api/targets/${editingTargetId}`, {
                    method: 'PUT', headers: authHeaders, body: JSON.stringify(newTarget)
                });
            } else {
                res = await apiFetch('/api/targets', {
                    method: 'POST', headers: authHeaders, body: JSON.stringify(newTarget)
                });
            }
            if (!res.ok) {
                let errMsg = `HTTP ${res.status}`;
                try { const body = await res.json(); errMsg = body.error || body.detail || errMsg; } catch { }
                throw new Error(errMsg);
            }
            showSuccess(editingTargetId ? 'Target updated' : 'Target added');
            setNewTarget({ ...EMPTY_TARGET, capabilities: { ...EMPTY_TARGET_CAPS } });
            setEditingTargetId(null);
            setIsTargetModalOpen(false);
            setShowTargetPorts(false);
            fetchTargets();
        } catch (e: any) { setTargetError(e.message); }
    };

    const handleTestCloud = async () => {
        setIsTestingCloud(true);
        setCloudTestResult(null);
        try {
            const res = await apiFetch('/api/config/cloud/test', {
                method: 'POST',
                headers: authHeaders,
                body: JSON.stringify({ 
                    baseUrl: cloudConfig?.baseUrl || '',
                    tsgId: slsConfig?.tsg_id || registryStatus?.poc_id
                })
            });
            const data = await res.json();
            setCloudTestResult(data);
            setCloudDirty(false);
        } catch (e: any) {
            setCloudTestResult({ success: false, error: 'Network error' });
        } finally {
            setIsTestingCloud(false);
        }
    };

    const handleTestRelay = async () => {
        setIsTestingRelay(true);
        setRelayTestResult(null);
        try {
            const res = await apiFetch('/api/registry/test-relay', {
                method: 'POST',
                headers: authHeaders,
                body: JSON.stringify({ relayUrl: relayUrl.trim() })
            });
            const data = await res.json();
            setRelayTestResult(data);
        } catch (e: any) {
            setRelayTestResult({ success: false, error: 'Network error' });
        } finally {
            setIsTestingRelay(false);
        }
    };

    const handleSaveRelay = async () => {
        setIsSavingRelay(true);
        try {
            await saveSystemSetting('registry_url', relayUrl.trim());
        } finally {
            setIsSavingRelay(false);
        }
    };

    const handleTestPrisma = async () => {
        setIsTestingPrisma(true);
        setPrismaTestResult(null);
        try {
            const res = await apiFetch('/api/security/config/test', {
                method: 'POST',
                headers: authHeaders,
                body: JSON.stringify({ sls_config: slsConfig })
            });
            const data = await res.json();
            setPrismaTestResult(data);
            setPrismaDirty(false);
        } catch (e: any) {
            setPrismaTestResult({ success: false, error: 'Network error' });
        } finally {
            setIsTestingPrisma(false);
        }
    };

    const handleFetchPrismaCerts = async () => {
        setIsFetchingCerts(true);
        try {
            const res = await apiFetch('/api/security/certificates/fetch-prisma', {
                method: 'POST',
                headers: authHeaders,
                body: JSON.stringify({ sls_config: slsConfig })
            });
            const data = await res.json();
            if (data && data.success) {
                showSuccess(`Successfully imported ${data.count} CA certificate(s) from Prisma SASE`);
                const r = await apiFetch('/api/security/certificates', { headers: authHeaders });
                const updated = await r.json();
                if (updated && updated.success) setCertStatus(updated);
            } else {
                setErrorMsg(`Failed to import certificates: ${data?.error || 'Unknown error'}`);
            }
        } catch (err: any) {
            setErrorMsg(`Network error: ${err.message}`);
        } finally {
            setIsFetchingCerts(false);
        }
    };

    const handleUploadManualCert = async () => {
        if (!uploadPem.trim()) {
            setErrorMsg('Please paste or upload a valid PEM certificate');
            return;
        }
        setIsUploadingCert(true);
        try {
            const res = await apiFetch('/api/security/certificates/upload', {
                method: 'POST',
                headers: authHeaders,
                body: JSON.stringify({ pem: uploadPem, name: uploadCertName || undefined })
            });
            const data = await res.json();
            if (data && data.success) {
                showSuccess(`Certificate "${data.certificate?.name || 'CA'}" installed successfully`);
                setUploadPem('');
                setUploadCertName('');
                setShowUploadModal(false);
                const r = await apiFetch('/api/security/certificates', { headers: authHeaders });
                const updated = await r.json();
                if (updated && updated.success) setCertStatus(updated);
            } else {
                setErrorMsg(`Upload failed: ${data?.error || 'Unknown error'}`);
            }
        } catch (err: any) {
            setErrorMsg(`Network error: ${err.message}`);
        } finally {
            setIsUploadingCert(false);
        }
    };

    const handleDeleteCert = async (id?: string) => {
        try {
            const query = id ? `?id=${encodeURIComponent(id)}` : '';
            const res = await apiFetch(`/api/security/certificates${query}`, {
                method: 'DELETE',
                headers: authHeaders
            });
            const data = await res.json();
            if (data && data.success) {
                showSuccess(id ? 'Certificate removed' : 'All CA certificates cleared');
                const r = await apiFetch('/api/security/certificates', { headers: authHeaders });
                const updated = await r.json();
                if (updated && updated.success) setCertStatus(updated);
            }
        } catch (err: any) {
            setErrorMsg(`Failed to delete: ${err.message}`);
        }
    };

    const handleDownloadBundle = async () => {
        try {
            const res = await apiFetch('/api/security/certificates/bundle', { headers: authHeaders });
            if (!res.ok) throw new Error('Failed to download bundle');
            const blob = await res.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.style.display = 'none';
            a.href = url;
            a.download = 'stigix-ca-bundle.pem';
            document.body.appendChild(a);
            a.click();
            setTimeout(() => {
                document.body.removeChild(a);
                window.URL.revokeObjectURL(url);
            }, 2000);
        } catch (err: any) {
            setErrorMsg('Download failed');
        }
    };

    const handleSyncRemoteNetworks = async () => {
        setIsSyncingNetworks(true);
        try {
            const res = await apiFetch('/api/sase/remote-networks/sync', {
                method: 'POST',
                headers: authHeaders,
                body: JSON.stringify({ sls_config: slsConfig })
            });
            const data = await res.json();
            if (data && data.success) {
                showSuccess(`Successfully synchronized ${data.count} Remote Network(s)`);
                const r = await apiFetch('/api/sase/remote-networks', { headers: authHeaders });
                const updated = await r.json();
                if (updated && updated.success) setRemoteNetworksData(updated);
            } else {
                setErrorMsg(`Failed to sync Remote Networks: ${data?.error || 'Unknown error'}`);
            }
        } catch (err: any) {
            setErrorMsg(`Network error: ${err.message}`);
        } finally {
            setIsSyncingNetworks(false);
        }
    };

    const handleAddCustomRemoteNetwork = async () => {
        if (!newNetworkForm.name.trim()) {
            setErrorMsg('Network name is required');
            return;
        }
        try {
            const gwIps = newNetworkForm.gateway_ips.split(/[\n,]+/).map(s => s.trim()).filter(Boolean);
            const egIps = newNetworkForm.egress_ips.split(/[\n,]+/).map(s => s.trim()).filter(Boolean);

            const res = await apiFetch('/api/sase/remote-networks/custom', {
                method: 'POST',
                headers: authHeaders,
                body: JSON.stringify({
                    name: newNetworkForm.name.trim(),
                    region: newNetworkForm.region.trim() || undefined,
                    gateway_ips: gwIps,
                    egress_ips: egIps,
                    notes: newNetworkForm.notes.trim() || undefined
                })
            });
            const data = await res.json();
            if (data && data.success) {
                showSuccess(`Remote Network "${newNetworkForm.name}" added`);
                setNewNetworkForm({ name: '', region: '', gateway_ips: '', egress_ips: '', notes: '' });
                setShowAddNetworkModal(false);
                const r = await apiFetch('/api/sase/remote-networks', { headers: authHeaders });
                const updated = await r.json();
                if (updated && updated.success) setRemoteNetworksData(updated);
            } else {
                setErrorMsg(`Failed to add: ${data?.error || 'Unknown error'}`);
            }
        } catch (err: any) {
            setErrorMsg(`Error: ${err.message}`);
        }
    };

    const handleDeleteRemoteNetwork = async (id: string) => {
        try {
            const res = await apiFetch(`/api/sase/remote-networks/${encodeURIComponent(id)}`, {
                method: 'DELETE',
                headers: authHeaders
            });
            const data = await res.json();
            if (data && data.success) {
                showSuccess('Remote Network entry removed');
                const r = await apiFetch('/api/sase/remote-networks', { headers: authHeaders });
                const updated = await r.json();
                if (updated && updated.success) setRemoteNetworksData(updated);
            }
        } catch (err: any) {
            setErrorMsg(`Failed to delete: ${err.message}`);
        }
    };

    const handleCopyText = (text: string, label: string) => {
        if (!text) return;
        navigator.clipboard.writeText(text);
        setCopiedFormatKey(label);
        showSuccess(`Copied ${label} to clipboard!`);
        setTimeout(() => setCopiedFormatKey(null), 2500);
    };

    const saveCloudConfig = async () => {
        setIsSavingCloud(true);
        try {
            const res = await apiFetch('/api/config/cloud', {
                method: 'POST',
                headers: authHeaders,
                body: JSON.stringify({ 
                    baseUrl: cloudConfig?.baseUrl 
                })
            });
            if (res.ok) {
                showSuccess('Cloud configuration saved');
                setCloudDirty(false);
                const data = await apiFetch('/api/config/cloud', { headers: authHeaders }).then(r => r.json());
                setCloudConfig(data);
            } else {
                setErrorMsg('Failed to save cloud configuration');
            }
        } catch (e) {
            setErrorMsg('Network error');
        } finally {
            setIsSavingCloud(false);
        }
    };

    const openAddTargetModal = () => {
        setEditingTargetId(null);
        setNewTarget({ ...EMPTY_TARGET, capabilities: { ...EMPTY_TARGET_CAPS } });
        setTargetError(null);
        setIsTargetModalOpen(true);
    };

    const startEditTarget = (t: TargetDefinition) => {
        setEditingTargetId(t.id);
        setNewTarget({ name: t.name, host: t.host, enabled: t.enabled, capabilities: { ...t.capabilities }, ports: t.ports ? { ...t.ports } : undefined });
        setTargetError(null);
        setIsTargetModalOpen(true);
    };

    const cancelEditTarget = () => {
        setEditingTargetId(null);
        setIsTargetModalOpen(false);
        setNewTarget({ ...EMPTY_TARGET, capabilities: { ...EMPTY_TARGET_CAPS } });
        setTargetError(null);
    };

    const deleteTarget = async (id: string) => {
        if (!confirm('Delete this target?')) return;
        const res = await apiFetch(`/api/targets/${id}`, { method: 'DELETE', headers: authHeaders });
        if (res.ok) { showSuccess('Target deleted'); fetchTargets(); }
    };

    const toggleTargetEnabled = async (t: TargetDefinition) => {
        await apiFetch(`/api/targets/${t.id}`, {
            method: 'PUT', headers: authHeaders, body: JSON.stringify({ ...t, enabled: !t.enabled })
        });
        fetchTargets();
    };

    const CAP_LABELS: { key: keyof TargetCapability; label: string; color: string; dotClass: string }[] = [
        { key: 'voice', label: 'Voice', color: 'blue', dotClass: 'bg-blue-500' },
        { key: 'convergence', label: 'Failover', color: 'purple', dotClass: 'bg-purple-500' },
        { key: 'custom_app', label: 'Custom Apps', color: 'teal', dotClass: 'bg-teal-500' },
        { key: 'xfr', label: 'Speedtest', color: 'cyan', dotClass: 'bg-cyan-500' },
        { key: 'security', label: 'Security', color: 'red', dotClass: 'bg-rose-500' },
        { key: 'connectivity', label: 'Connectivity', color: 'green', dotClass: 'bg-emerald-500' },
    ];
    // ─────────────────────────────────────────────────────────────────────────


    const tabs = [
        { id: 'distribution', label: 'Traffic Distribution' },
        { id: 'probes', label: 'Synthetic Probes' },
        { id: 'cloud', label: 'Cloud Edge' },
        { id: 'convergence', label: 'Failover' },
        { id: 'system', label: 'System Info' },
        { id: 'maintenance', label: 'Maintenance & Updates' },
        { id: 'targets', label: 'Stigix Targets' },
        { id: 'registry', label: 'Target Controller' },
        ...(copilotConfig?.featureEnabled ? [{ id: 'mcp', label: 'AI & Copilot' }] : []),
        { id: 'prisma-api', label: 'Prisma SASE API' },
        { id: 'api-studio', label: 'API Studio' },
    ];

    return (
        <div className="space-y-6 animate-in fade-in duration-500 w-full">
            {/* Header / Nav */}
            <div className="bg-card border border-border p-6 rounded-2xl shadow-sm">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-purple-600/10 rounded-xl">
                            <SettingsIcon size={24} className="text-purple-500" />
                        </div>
                        <div>
                            <div className="flex items-center gap-3">
                                <h2 className="text-2xl font-black text-text-primary tracking-tight">Settings</h2>
                                <span className="text-[10px] text-text-muted font-bold tracking-widest opacity-60">Control Center • {status?.current || 'v1.2.1-patch.237'}</span>
                            </div>
                            <div className="flex items-center gap-4 mt-2 overflow-x-auto scrollbar-none flex-nowrap">
                                {tabs.map((tab: any) => (
                                    <button
                                        key={tab.id}
                                        onClick={() => setActiveTab(tab.id as any)}
                                        className={cn(
                                            "text-xs font-bold tracking-wider transition-colors pt-1 flex items-center gap-1.5 whitespace-nowrap flex-shrink-0 cursor-pointer",
                                            activeTab === tab.id
                                                ? "text-purple-500 border-b-2 border-purple-500 pb-1"
                                                : "text-text-muted hover:text-text-secondary"
                                        )}
                                    >
                                        {tab.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Success/Error Toasts */}
            {successMsg && (
                <div className="fixed top-24 right-8 bg-green-500/10 border border-green-500/20 text-green-600 dark:text-green-400 px-6 py-3.5 rounded-2xl flex items-center gap-3 shadow-2xl backdrop-blur-md animate-in fade-in slide-in-from-top-4 z-50">
                    <CheckCircle size={18} />
                    <span className="text-[10px] font-black tracking-[0.15em]">{successMsg}</span>
                </div>
            )}
            {errorMsg && (
                <div className="fixed top-24 right-8 bg-red-600/10 border border-red-500/20 text-red-600 dark:text-red-400 px-6 py-3.5 rounded-2xl flex items-center gap-3 shadow-2xl backdrop-blur-md animate-in fade-in slide-in-from-top-4 z-50">
                    <AlertCircle size={18} className="flex-shrink-0" />
                    <span className="text-[10px] font-black tracking-[0.15em]">{errorMsg}</span>
                    <button
                        onClick={() => {
                            setErrorMsg(null);
                            apiFetch('/api/admin/maintenance/dismiss', { method: 'POST', headers: { 'Authorization': `Bearer ${token}` } }).catch(() => {});
                        }}
                        className="ml-2 hover:opacity-100 opacity-60 transition-opacity p-0.5 rounded cursor-pointer"
                        title="Dismiss"
                    >
                        <X size={14} />
                    </button>
                </div>
            )}

            {/* Active Tab Content */}
            <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                {/* Interfaces removed as standalone tab */}

                {activeTab === 'convergence' && (
                    <div className="bg-card border border-border rounded-2xl p-8 shadow-sm space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-300">
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-purple-600/10 rounded-lg text-purple-600 dark:text-purple-400 font-bold">
                                <Zap size={20} />
                            </div>
                            <div>
                                <h2 className="text-lg font-black text-text-primary tracking-tight">Failover Thresholds &amp; History Retention</h2>
                                <p className="text-[10px] font-bold text-text-muted tracking-widest mt-1 opacity-70">Define failover performance criteria and automatic test history retention</p>
                            </div>
                        </div>

                        <div className="max-w-2xl space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                {[
                                    { key: 'good', label: 'Good Threshold', color: 'text-green-500', icon: CheckCircle2, def: 1 },
                                    { key: 'degraded', label: 'Degraded Threshold', color: 'text-orange-500', icon: AlertCircle, def: 5 },
                                    { key: 'critical', label: 'Critical Threshold', color: 'text-red-500', icon: Shield, def: 10 },
                                ].map(({ key, label, color, icon: Icon, def }) => (
                                    <div key={key} className="space-y-2">
                                        <div className="flex items-center gap-2 pl-1">
                                            <Icon size={12} className={color} />
                                            <label className="text-[9px] font-black text-text-muted uppercase tracking-widest">{label}</label>
                                        </div>
                                        <div className="relative group">
                                            <input
                                                type="number"
                                                min="1"
                                                max="100"
                                                value={(convergenceThresholds as any)[key] ?? ''}
                                                onChange={e => {
                                                    const raw = e.target.value;
                                                    setConvergenceThresholds(prev => ({ ...prev, [key]: raw === '' ? ('' as any) : Number(raw) }));
                                                }}
                                                onBlur={() => {
                                                    setConvergenceThresholds(prev => {
                                                        const current = Number((prev as any)[key]);
                                                        const clamped = isNaN(current) || current <= 0 ? def : Math.max(1, Math.min(100, current));
                                                        return { ...prev, [key]: clamped };
                                                    });
                                                }}
                                                className="w-full bg-card-secondary border border-border text-text-primary rounded-xl px-4 py-3 text-sm font-black outline-none focus:ring-1 focus:ring-purple-500 transition-all shadow-inner"
                                            />
                                            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-black text-text-muted opacity-40">SEC</span>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            <div className="p-4 bg-purple-600/5 border border-purple-500/20 rounded-xl space-y-3">
                                <div className="flex items-center gap-2 text-purple-500 dark:text-purple-400">
                                    <Info size={14} />
                                    <span className="text-[10px] font-black uppercase tracking-widest">Threshold Logic</span>
                                </div>
                                <div className="space-y-2">
                                    <div className="flex items-center gap-2 text-[10px]">
                                        <div className="w-2 h-2 rounded-full bg-green-500" />
                                        <span className="font-bold text-text-secondary">Good:</span>
                                        <span className="text-text-muted">Max blackout is less than <span className="text-text-primary font-black">{convergenceThresholds.good}s</span></span>
                                    </div>
                                    <div className="flex items-center gap-2 text-[10px]">
                                        <div className="w-2 h-2 rounded-full bg-yellow-500" />
                                        <span className="font-bold text-text-secondary">Degraded:</span>
                                        <span className="text-text-muted">Max blackout is between <span className="text-text-primary font-black">{convergenceThresholds.good}s</span> and <span className="text-text-primary font-black">{convergenceThresholds.degraded}s</span></span>
                                    </div>
                                    <div className="flex items-center gap-2 text-[10px]">
                                        <div className="w-2 h-2 rounded-full bg-orange-500" />
                                        <span className="font-bold text-text-secondary">Bad:</span>
                                        <span className="text-text-muted">Max blackout is between <span className="text-text-primary font-black">{convergenceThresholds.degraded}s</span> and <span className="text-text-primary font-black">{convergenceThresholds.critical}s</span></span>
                                    </div>
                                    <div className="flex items-center gap-2 text-[10px]">
                                        <div className="w-2 h-2 rounded-full bg-red-500" />
                                        <span className="font-bold text-text-secondary">Critical:</span>
                                        <span className="text-text-muted">Max blackout exceeds <span className="text-text-primary font-black">{convergenceThresholds.critical}s</span></span>
                                    </div>
                                </div>
                            </div>

                            {/* Test History Retention */}
                            <div className="pt-2 border-t border-border/60 space-y-4">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                    <div className="space-y-1">
                                        <div className="flex items-center gap-2">
                                            <Clock size={14} className="text-purple-500 dark:text-purple-400" />
                                            <span className="text-xs font-black text-text-primary uppercase tracking-wider">Test History Retention</span>
                                            <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-400 border border-purple-500/20">
                                                Default: 7 Days
                                            </span>
                                        </div>
                                        <p className="text-[10px] text-text-muted leading-relaxed">
                                            Automatically purge completed Failover Lab tests older than <span className="text-text-primary font-bold">{convergenceThresholds.retention_days || 7} day{Number(convergenceThresholds.retention_days || 7) > 1 ? 's' : ''}</span> to keep history loading instant across the fleet.
                                        </p>
                                    </div>

                                    <div className="relative w-full sm:w-36 shrink-0">
                                        <input
                                            type="number"
                                            min="1"
                                            max="365"
                                            value={convergenceThresholds.retention_days ?? ''}
                                            onChange={e => {
                                                const raw = e.target.value;
                                                setConvergenceThresholds(prev => ({
                                                    ...prev,
                                                    retention_days: raw === '' ? ('' as any) : Number(raw)
                                                }));
                                            }}
                                            onBlur={() => {
                                                setConvergenceThresholds(prev => {
                                                    const current = Number(prev.retention_days);
                                                    const clamped = isNaN(current) || current <= 0 ? 7 : Math.max(1, Math.min(365, Math.round(current)));
                                                    return { ...prev, retention_days: clamped };
                                                });
                                            }}
                                            className="w-full bg-card-secondary border border-border text-text-primary rounded-xl px-4 py-2.5 text-sm font-black outline-none focus:ring-1 focus:ring-purple-500 transition-all shadow-inner"
                                        />
                                        <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[10px] font-black text-text-muted opacity-40">DAYS</span>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2 flex-wrap">
                                    <span className="text-[9px] font-bold text-text-muted uppercase tracking-wider mr-1">Quick Presets:</span>
                                    {[
                                        { days: 1, label: '24 Hours (1d)' },
                                        { days: 3, label: '3 Days' },
                                        { days: 7, label: '1 Week (7d)' },
                                        { days: 14, label: '2 Weeks (14d)' },
                                        { days: 30, label: '1 Month (30d)' },
                                    ].map(preset => {
                                        const isSelected = Number(convergenceThresholds.retention_days) === preset.days;
                                        return (
                                            <button
                                                key={preset.days}
                                                type="button"
                                                onClick={() => setConvergenceThresholds(prev => ({ ...prev, retention_days: preset.days }))}
                                                className={`px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all border cursor-pointer ${
                                                    isSelected
                                                        ? 'bg-purple-600 text-white border-purple-500 shadow-sm shadow-purple-500/20'
                                                        : 'bg-card-secondary hover:bg-card text-text-secondary border-border hover:border-purple-500/40'
                                                }`}
                                            >
                                                {preset.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="flex justify-end pt-4">
                                <button
                                    onClick={saveConvergenceThresholds}
                                    disabled={saving}
                                    className="px-8 py-3 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-[10px] font-black tracking-[0.2em] transition-all flex items-center gap-2 shadow-lg shadow-purple-900/40 disabled:opacity-50"
                                >
                                    {saving ? <RefreshCw size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                                    {saving ? 'SAVING...' : 'SAVE FAILOVER CONFIG'}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {activeTab === 'probes' && (
                    <div className="bg-card border border-border rounded-2xl p-8 shadow-sm space-y-8">
                        <div className="flex justify-between items-center">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-blue-600/10 rounded-lg text-blue-600 dark:text-blue-400">
                                    <Activity size={20} />
                                </div>
                                <div>
                                    <h2 className="text-lg font-black text-text-primary tracking-tight flex items-center gap-2">
                                        <span>Active Monitoring Probes</span>
                                        <span className="px-2.5 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20 font-mono text-xs">
                                            {customProbes.length} total
                                        </span>
                                    </h2>
                                    <p className="text-[10px] font-bold text-text-muted tracking-widest mt-1 opacity-70">Real-time performance and availability tracking</p>
                                </div>
                            </div>
                            <div className="flex gap-2">
                                <button
                                    onClick={syncDiscovery}
                                    disabled={isSyncing}
                                    className={cn(
                                        "px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 border",
                                        isSyncing
                                            ? "bg-card-secondary text-text-muted border-border cursor-not-allowed"
                                            : "bg-card/40 text-blue-600 dark:text-blue-400 border-blue-500/20 hover:bg-blue-500/10 shadow-sm"
                                    )}
                                >
                                    <RefreshCw size={14} className={cn(isSyncing && "animate-spin")} />
                                    {isSyncing ? "Syncing..." : "Sync Prisma SD-WAN"}
                                </button>
                                <button
                                    onClick={handleExportProbes}
                                    className="px-4 py-2 bg-card-secondary hover:bg-card-hover border border-border rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2"
                                >
                                    <Download size={14} />
                                    Export
                                </button>
                                <input
                                    id="import-probes"
                                    type="file"
                                    className="hidden"
                                    accept=".json"
                                    onChange={(e) => {
                                        const file = e.target.files?.[0];
                                        if (file) {
                                            const reader = new FileReader();
                                            reader.onload = (ev) => handleImportProbes(ev.target?.result as string);
                                            reader.readAsText(file);
                                        }
                                    }}
                                />
                                <button
                                    onClick={() => document.getElementById('import-probes')?.click()}
                                    className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 shadow-lg shadow-blue-900/20"
                                >
                                    <Upload size={14} />
                                    Import
                                </button>
                            </div>
                        </div>

                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-4">
                            <div className="flex p-1 bg-card-secondary rounded-lg border border-border flex-wrap gap-0.5">
                                {['ALL', 'HTTP', 'HTTPS', 'PING', 'TCP', 'UDP', 'DNS', 'CLOUD', 'PRISMA', 'STIGIX'].map(t => {
                                    const count = t === 'ALL'
                                        ? customProbes.length
                                        : t === 'CLOUD'
                                            ? customProbes.filter((p: any) => p.type === 'CLOUD' || p.type === 'STIGIX CLOUD').length
                                            : t === 'PRISMA'
                                                ? customProbes.filter((p: any) => (p as any).source === 'discovery').length
                                                : (t === 'STIGIX' || t === 'AUTOMESH')
                                                    ? customProbes.filter((p: any) => (p as any).source === 'auto-mesh' || (p.name && (p.name.startsWith('[Stigix]') || p.name.startsWith('[AutoMesh]')))).length
                                                    : customProbes.filter((p: any) => p.type === t).length;
                                    return (
                                        <button
                                            key={t}
                                            onClick={() => setProbeFilterType(t)}
                                            className={cn(
                                                "px-3 py-1 value-btn rounded-md text-[11px] font-bold transition-all uppercase tracking-tighter flex items-center gap-1.5",
                                                probeFilterType === t ? "bg-blue-600 text-white shadow-lg shadow-blue-500/20" : "text-text-muted hover:text-text-primary"
                                            )}
                                        >
                                            <span>{t === 'CLOUD' ? 'STIGIX CLOUD' : t}</span>
                                            <span className={cn(
                                                "px-1.5 py-0.2 rounded-full font-mono text-[9.5px]",
                                                probeFilterType === t ? "bg-white/20 text-white" : "bg-card-secondary/80 text-text-muted"
                                            )}>
                                                {count}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                            <div className="relative flex-grow max-w-md">
                                <input
                                    type="text"
                                    placeholder="Search probes (name or target)..."
                                    value={probeSearchQuery}
                                    onChange={(e) => setProbeSearchQuery(e.target.value)}
                                    className="w-full bg-card-secondary border border-border text-text-primary rounded-xl pl-10 pr-4 py-2 text-xs font-bold outline-none focus:ring-1 focus:ring-blue-500 transition-all"
                                />
                                <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted opacity-50">
                                    <Search size={14} />
                                </div>
                            </div>
                        </div>

                        <div className="space-y-4">
                            <div className="flex flex-col gap-4">

                                <div className="grid gap-4 grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
                                    {/* Action Card: Add New */}
                                    <div 
                                        onClick={() => {
                                            setNewProbe({ name: '', type: 'HTTP', target: '', timeout: 5000, frequency: 300 });
                                            setEditingIndex(null);
                                            setIsProbeModalOpen(true);
                                        }}
                                        className="group bg-blue-600/5 border border-dashed border-blue-500/30 hover:border-blue-500/60 hover:bg-blue-600/10 rounded-2xl p-5 flex flex-col items-center justify-center gap-3 cursor-pointer transition-all min-h-[120px]"
                                    >
                                        <div className="w-10 h-10 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-lg shadow-blue-900/40 group-hover:scale-110 transition-transform">
                                            <Plus size={20} />
                                        </div>
                                        <span className="text-[10px] font-black uppercase tracking-[0.2em] text-blue-500">Configure New Probe</span>
                                    </div>

                                    {customProbes
                                        .filter(probe => {
                                            // 1. Type Filter
                                            let matchesType = true;
                                            if (probeFilterType === 'PRISMA') {
                                                matchesType = (probe as any).source === 'discovery';
                                            } else if (probeFilterType === 'STIGIX' || probeFilterType === 'AUTOMESH') {
                                                matchesType = (probe as any).source === 'auto-mesh' || Boolean(probe.name?.startsWith('[Stigix]') || probe.name?.startsWith('[AutoMesh]'));
                                            } else if (probeFilterType !== 'ALL') {
                                                matchesType = probe.type === probeFilterType;
                                            }
                                            
                                            // 2. Search Query Filter
                                            let matchesSearch = true;
                                            if (probeSearchQuery.trim() !== '') {
                                                const query = probeSearchQuery.toLowerCase();
                                                const nameMatch = (probe.name || '').toLowerCase().includes(query);
                                                const targetMatch = (probe.target || '').toLowerCase().includes(query);
                                                matchesSearch = nameMatch || targetMatch;
                                            }
                                            
                                            return matchesType && matchesSearch;
                                        })
                                        .map((probe) => {
                                        const isDiscovery = (probe as any).source === 'discovery';
                                        const isAutoMesh = (probe as any).source === 'auto-mesh' || (probe.name && (probe.name.startsWith('[Stigix]') || probe.name.startsWith('[AutoMesh]')));
                                        const isCloud = probe.type === 'CLOUD';
                                        
                                        // When filtering, the idx parameter of map corresponds to the filtered array, not the original.
                                        // We need the original index to perform edits/deletes correctly.
                                        const originalIdx = customProbes.indexOf(probe);
                                        
                                        return (
                                            <div key={originalIdx} className={cn(
                                                "group bg-card border border-border hover:border-blue-500/30 rounded-2xl p-5 pr-4 flex items-center justify-between transition-all shadow-sm",
                                                probe.enabled === false && "opacity-60 bg-card-secondary/30"
                                            )}>
                                                <div className="flex items-center gap-4">
                                                    <div className={cn(
                                                        "w-12 h-12 rounded-2xl flex items-center justify-center text-[10px] font-black shadow-inner transition-colors",
                                                        isCloud 
                                                            ? "bg-purple-600/10 text-purple-600 dark:text-purple-400" 
                                                            : isDiscovery 
                                                                ? "bg-indigo-600/10 text-indigo-600 dark:text-indigo-400"
                                                                : isAutoMesh
                                                                    ? "bg-cyan-600/10 text-cyan-600 dark:text-cyan-400"
                                                                    : "bg-amber-600/10 text-amber-600 dark:text-amber-500"
                                                    )}>
                                                        {isCloud ? <Globe size={24} /> : isDiscovery ? <Shield size={24} /> : isAutoMesh ? <Network size={24} /> : <Activity size={24} />}
                                                    </div>
                                                    <div>
                                                        <div className="flex items-center gap-2 flex-wrap">
                                                            <h4 className="text-[12px] font-black text-text-primary tracking-tight">{probe.name}</h4>
                                                            {(probe as any)._source === 'global' && (
                                                                <span className="px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-widest bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shadow-sm" title="Global provisioned probe from Leader">
                                                                    🌐 Global
                                                                </span>
                                                            )}
                                                            {(probe as any)._source === 'overridden' && (
                                                                <span className="px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-widest bg-amber-500/10 text-amber-400 border border-amber-500/20 shadow-sm" title="Global probe with local field override">
                                                                    ✏️ Overridden
                                                                </span>
                                                            )}
                                                            {(probe as any)._source === 'orphaned' && (
                                                                <span className="px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-widest bg-red-500/10 text-red-400 border border-red-500/20 shadow-sm" title="Global parent deleted on Leader">
                                                                    ⚠️ Orphaned
                                                                </span>
                                                            )}
                                                            <span className={cn(
                                                                "text-[8px] px-2 py-0.5 rounded-full font-black tracking-widest uppercase",
                                                                isCloud ? "bg-purple-600/10 text-purple-500" : isDiscovery ? "bg-indigo-600/10 text-indigo-500" : isAutoMesh ? "bg-cyan-600/10 text-cyan-500" : "bg-amber-600/10 text-amber-500"
                                                            )}>
                                                                {isDiscovery ? 'Prisma' : isAutoMesh ? 'Stigix' : isCloud ? 'Cloud' : probe.type}
                                                            </span>
                                                        </div>
                                                        {/* URL chip — full effective URL with copy-to-clipboard */}
                                                        {(() => {
                                                            let displayUrl = '';
                                                            let fullUrl = '';
                                                            if (probe.effectiveUrl && typeof probe.effectiveUrl === 'string' && probe.effectiveUrl.startsWith('http')) {
                                                                fullUrl = probe.effectiveUrl;
                                                                displayUrl = fullUrl;
                                                            } else if (probe.type === 'CLOUD') {
                                                                const baseOrigin = cloudConfig?.baseUrl || 'https://target.stigix.io';
                                                                let baseId = probe.target || '';
                                                                let overrides: any = {};
                                                                if (baseId.includes('#')) {
                                                                    const parts = baseId.split('#');
                                                                    baseId = parts[0];
                                                                    try { overrides = JSON.parse(parts[1]); } catch { }
                                                                }
                                                                if (baseId === 'advanced-custom') {
                                                                    const params = new URLSearchParams();
                                                                    params.set('mode', overrides.mode || 'info');
                                                                    if (overrides.delay !== undefined) params.set('delay', overrides.delay.toString());
                                                                    if (overrides.mode === 'large') params.set('size', overrides.size || '5m');
                                                                    if (overrides.mode === 'error') params.set('code', (overrides.code || 500).toString());
                                                                    displayUrl = `${baseOrigin}/advanced?${params.toString()}`;
                                                                    fullUrl = displayUrl;
                                                                } else {
                                                                    const scenario = cloudScenarios.find(s => s.id === baseId);
                                                                    if (scenario?.signedUrl) {
                                                                        try {
                                                                            const u = new URL(scenario.signedUrl);
                                                                            u.searchParams.delete('key');
                                                                            u.searchParams.delete('tsg');
                                                                            if (overrides.delay !== undefined) u.searchParams.set('delay', overrides.delay.toString());
                                                                            fullUrl = u.toString();
                                                                            displayUrl = fullUrl;
                                                                        } catch {
                                                                            fullUrl = scenario.signedUrl;
                                                                            displayUrl = fullUrl;
                                                                        }
                                                                    } else {
                                                                        const pathMap: Record<string, string> = {
                                                                            'egress-info': '/saas/info',
                                                                            'saas-slow': '/saas/slow',
                                                                            'saas-flap': '/saas/flap',
                                                                            'saas-wave': '/saas/wave',
                                                                            'saas-random': '/saas/random',
                                                                            'download-large': '/download/large',
                                                                            'security-eicar': '/security/eicar'
                                                                        };
                                                                        const p = pathMap[baseId] || (baseId.startsWith('saas-') ? `/${baseId.replace('-', '/')}` : `/${baseId}`);
                                                                        const params = new URLSearchParams();
                                                                        if (overrides.delay !== undefined) params.set('delay', overrides.delay.toString());
                                                                        const qs = params.toString() ? `?${params.toString()}` : '';
                                                                        fullUrl = `${baseOrigin}${p}${qs}`;
                                                                        displayUrl = fullUrl;
                                                                    }
                                                                }
                                                            } else {
                                                                fullUrl = probe.target || '';
                                                                displayUrl = fullUrl;
                                                            }
                                                            if (!displayUrl) return null;
                                                            const shortDisplay = displayUrl.replace(/^https?:\/\//, '');
                                                            return (
                                                                <div className="flex items-center gap-1 mt-1.5 group/url">
                                                                    <span
                                                                        className="text-[9px] font-mono font-bold text-text-muted opacity-60 truncate max-w-[160px] group-hover/url:max-w-none group-hover/url:opacity-80 transition-all"
                                                                        title={fullUrl}
                                                                    >
                                                                        {shortDisplay}
                                                                    </span>
                                                                    <button
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            copyToClipboard(fullUrl); showSuccess('URL copied!');
                                                                        }}
                                                                        className="opacity-40 hover:opacity-100 transition-opacity p-0.5 hover:bg-blue-500/10 rounded text-blue-500/60 hover:text-blue-500 flex-shrink-0"
                                                                        title="Copy full URL to clipboard"
                                                                    >
                                                                        <Clipboard size={10} />
                                                                    </button>
                                                                </div>
                                                            );
                                                        })()}
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <button
                                                        onClick={() => toggleProbeEnabled(originalIdx)}
                                                        className={cn(
                                                            "p-2.5 rounded-xl transition-all flex items-center gap-2",
                                                            probe.enabled !== false 
                                                                ? "bg-green-600/10 text-green-600 hover:bg-green-600/20" 
                                                                : "bg-card-secondary text-text-muted hover:bg-red-600/10 hover:text-red-500"
                                                        )}
                                                        title={probe.enabled !== false ? "Disable Probe" : "Enable Probe"}
                                                    >
                                                        <Power size={14} className={probe.enabled !== false ? "drop-shadow-[0_0_8px_rgba(22,163,74,0.4)]" : ""} />
                                                    </button>
                                                    
                                                    {!isAutoMesh && (
                                                        <div className="flex items-center gap-1 border-l border-border/50 pl-2 ml-1">
                                                            <button
                                                                onClick={(e) => { e.stopPropagation(); startEditProbe(originalIdx); }}
                                                                className="p-2 hover:bg-card-hover rounded-xl text-text-muted transition-all"
                                                                title="Edit Probe"
                                                            >
                                                                <Edit2 size={14} />
                                                            </button>
                                                            <button
                                                                onClick={(e) => { e.stopPropagation(); deleteProbe(originalIdx); }}
                                                                className="p-2 hover:bg-red-600/10 rounded-xl text-text-muted hover:text-red-500 transition-all"
                                                                title="Remove Probe"
                                                            >
                                                                <Trash2 size={14} />
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>

                        {/* History Display Settings */}
                        <div className="bg-card border border-border rounded-2xl p-6 shadow-sm overflow-hidden relative group">
                            <div className="flex items-center justify-between mb-6">
                                <div className="flex items-center gap-3">
                                    <div className="p-2 bg-amber-500/10 rounded-lg text-amber-500">
                                        <Clock size={20} />
                                    </div>
                                    <div>
                                        <h3 className="text-lg font-black text-text-primary tracking-tight">History Display Settings</h3>
                                        <p className="text-[10px] font-bold text-text-muted tracking-widest mt-1 opacity-70 uppercase">Global Dashboard Limits</p>
                                    </div>
                                </div>
                                <button
                                    onClick={saveUIConfig}
                                    disabled={saving || (maxCaptures === uiConfig?.maxCaptures && JSON.stringify(globalScoreTypes.sort()) === JSON.stringify((uiConfig?.globalScoreTypes || ALL_PROBE_TYPES).slice().sort()))}
                                    className={cn(
                                        "px-6 py-2.5 rounded-xl text-[10px] font-black tracking-widest transition-all flex items-center gap-2 shadow-lg",
                                        saving || maxCaptures === uiConfig?.maxCaptures
                                            ? "bg-card-secondary text-text-muted cursor-not-allowed border border-border"
                                            : "bg-blue-600 hover:bg-blue-500 text-white shadow-blue-900/20"
                                    )}
                                >
                                    {saving ? <RefreshCw size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                                    SAVE SETTINGS
                                </button>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <label className="text-[11px] font-black text-text-primary tracking-wider uppercase flex items-center gap-2">
                                            Number of Recent Captures
                                            <div className="group/tip relative">
                                                <Info size={12} className="text-blue-500" />
                                                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-2 bg-slate-900 text-white text-[9px] font-bold rounded-lg shadow-2xl opacity-0 group-hover/tip:opacity-100 transition-opacity pointer-events-none w-48 border border-white/10 z-[100] leading-relaxed">
                                                    Defines how many data points are displayed in the "Recent Captures" table under Performance Details.
                                                </div>
                                            </div>
                                        </label>
                                        <span className="text-[11px] font-mono font-black text-blue-500 bg-blue-500/5 px-2 py-0.5 rounded border border-blue-500/10">{maxCaptures} points</span>
                                    </div>
                                    <div className="bg-card-secondary/30 p-4 rounded-xl border border-border/50">
                                        <input
                                            type="range"
                                            min="5"
                                            max="100"
                                            step="5"
                                            value={maxCaptures}
                                            onChange={(e) => setMaxCaptures(parseInt(e.target.value))}
                                            className="w-full accent-blue-600 h-1.5 bg-card border border-border rounded-lg appearance-none cursor-pointer"
                                        />
                                        <div className="flex justify-between mt-2 text-[9px] font-black text-text-muted opacity-50 font-mono tracking-tighter">
                                            <span>5 POINTS</span>
                                            <span>25</span>
                                            <span>50</span>
                                            <span>75</span>
                                            <span>100 POINTS</span>
                                        </div>
                                    </div>
                                </div>
                                
                                <div className="p-4 bg-blue-600/5 border border-dashed border-blue-500/20 rounded-xl flex gap-3 items-start animate-in zoom-in-95 duration-300">
                                    <Info size={16} className="text-blue-500 mt-0.5 shrink-0" />
                                    <div className="space-y-1">
                                        <p className="text-[10px] font-black text-blue-600/80 uppercase tracking-widest">Refresh Awareness</p>
                                        <p className="text-[11px] font-bold text-text-secondary leading-relaxed opacity-80">
                                            This setting controls how many data points are shown in the <strong className="text-blue-500">Recent Captures table</strong> and <strong className="text-blue-500">latency breakdown graph</strong> inside each probe&#39;s detail modal.
                                            Probe frequency is fixed at <strong className="text-blue-500">1 minute</strong> server-side and cannot be changed from this UI — it requires a container restart with a different scheduler configuration.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>

                            {/* Global Score Probe Type Filter */}
                            <div className="space-y-4 mt-6 pt-6 border-t border-border">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <label className="text-[11px] font-black text-text-primary tracking-wider uppercase flex items-center gap-2">
                                            <Gauge size={14} className="text-indigo-500" />
                                            Global Experience Score — Probe Types
                                        </label>
                                        <p className="text-[10px] text-text-muted mt-1 leading-relaxed">
                                            Select which probe types contribute to the <strong className="text-indigo-500">Global Experience</strong> score and chart. Default: all types.
                                        </p>
                                    </div>
                                    <button
                                        onClick={() => setGlobalScoreTypes([...ALL_PROBE_TYPES])}
                                        className="text-[9px] font-black uppercase tracking-widest text-text-muted hover:text-blue-500 transition-colors border border-border px-2 py-1 rounded-lg"
                                    >
                                        Reset All
                                    </button>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    {ALL_PROBE_TYPES.map(type => {
                                        const active = globalScoreTypes.includes(type);
                                        return (
                                            <button
                                                key={type}
                                                onClick={() => {
                                                    if (active && globalScoreTypes.length === 1) return;
                                                    setGlobalScoreTypes(prev =>
                                                        active ? prev.filter(t => t !== type) : [...prev, type]
                                                    );
                                                }}
                                                className={cn(
                                                    "px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border transition-all flex items-center gap-1.5",
                                                    active
                                                        ? type === 'HTTP' || type === 'HTTPS' ? "bg-blue-500/10 text-blue-600 border-blue-500/30"
                                                        : type === 'PING' ? "bg-green-500/10 text-green-600 border-green-500/30"
                                                        : type === 'DNS' ? "bg-purple-500/10 text-purple-600 border-purple-500/30"
                                                        : type === 'UDP' ? "bg-orange-500/10 text-orange-600 border-orange-500/30"
                                                        : type === 'CLOUD' ? "bg-indigo-500/10 text-indigo-600 border-indigo-500/30"
                                                        : "bg-slate-500/10 text-slate-600 border-slate-500/30"
                                                        : "bg-card text-text-muted border-border opacity-50 hover:opacity-75"
                                                )}
                                            >
                                                {active && <CheckCircle2 size={11} />}
                                                {type === 'CLOUD' ? 'STIGIX CLOUD' : type}
                                            </button>
                                        );
                                    })}
                                </div>
                                {globalScoreTypes.length < ALL_PROBE_TYPES.length && (
                                    <div className="text-[10px] text-amber-500 font-bold flex items-center gap-1.5 bg-amber-500/5 border border-amber-500/20 px-3 py-2 rounded-lg">
                                        <AlertTriangle size={12} />
                                        {ALL_PROBE_TYPES.length - globalScoreTypes.length} type(s) excluded from the Global Experience score. Click SAVE SETTINGS to apply.
                                    </div>
                                )}
                            </div>

                        {/* Probe Modal */}
                        {isProbeModalOpen && (
                            <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-[100] p-4 animate-in fade-in duration-300" onClick={() => setIsProbeModalOpen(false)}>
                                <div className={cn(
                                    "bg-card border rounded-2xl w-full max-w-xl shadow-2xl transition-all duration-300 scale-in-center",
                                    editingIndex !== null ? "border-amber-500/30" : "border-border"
                                )} onClick={e => e.stopPropagation()}>
                                    <div className="p-6 border-b border-border flex items-center justify-between">
                                        <div className="flex items-center gap-3">
                                            <div className={cn(
                                                "p-2 rounded-lg",
                                                editingIndex !== null ? "bg-amber-500/10 text-amber-500" : "bg-blue-600/10 text-blue-600"
                                            )}>
                                                {editingIndex !== null ? <Edit2 size={20} /> : <Plus size={20} />}
                                            </div>
                                            <div>
                                                <h3 className="text-lg font-black text-text-primary tracking-tight">
                                                    {editingIndex !== null ? 'Edit Probe' : 'Configure New Probe'}
                                                </h3>
                                                <p className="text-[10px] text-text-muted font-bold tracking-widest uppercase opacity-70">
                                                    {editingIndex !== null ? `Modifying ${newProbe.name}` : 'Define a new monitoring endpoint'}
                                                </p>
                                            </div>
                                        </div>
                                        <button onClick={() => setIsProbeModalOpen(false)} className="p-2 hover:bg-card-secondary rounded-lg text-text-muted hover:text-text-primary transition-colors">
                                            <XCircle size={24} />
                                        </button>
                                    </div>

                                    <div className="p-8 space-y-6">
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                            <div className="space-y-2">
                                                <label className="text-[9px] font-black text-text-muted tracking-[0.2em] ml-1 uppercase">Probe Name</label>
                                                <input
                                                    type="text"
                                                    placeholder="HQ-GATEWAY"
                                                    className="w-full bg-card-secondary border border-border text-text-primary rounded-xl px-4 py-3 outline-none focus:ring-1 focus:ring-blue-500 text-[11px] font-black tracking-widest shadow-inner transition-all"
                                                    value={newProbe.name}
                                                    onChange={e => setNewProbe({ ...newProbe, name: e.target.value })}
                                                />
                                            </div>
                                            <div className="space-y-2">
                                                <label className="text-[9px] font-black text-text-muted tracking-[0.2em] ml-1 uppercase">Protocol</label>
                                                <StigixSelect
                                                    value={newProbe.type}
                                                    onChange={val => {
                                                        const t = val as any;
                                                        const isHttp = t === 'HTTP' || t === 'HTTPS';
                                                        const defaultFreq = t === 'CLOUD' ? 600 : isHttp ? 300 : 60;
                                                        setNewProbe({ ...newProbe, type: t, timeout: t === 'PING' ? 2000 : 5000, frequency: defaultFreq });
                                                    }}
                                                    size="md"
                                                    accent="blue"
                                                    options={[
                                                        { value: 'HTTP', label: 'HTTP' },
                                                        { value: 'HTTPS', label: 'HTTPS' },
                                                        { value: 'PING', label: 'ICMP (Ping)' },
                                                        { value: 'TCP', label: 'TCP Port' },
                                                        { value: 'DNS', label: 'DNS Query' },
                                                        { value: 'UDP', label: 'UDP Stream' },
                                                        { value: 'CLOUD', label: 'Stigix Cloud' },
                                                    ]}
                                                />
                                            </div>
                                            <div className="space-y-2">
                                                <div className="flex items-center justify-between ml-1 leading-none">
                                                    <label className="text-[9px] font-black text-text-muted tracking-[0.2em] uppercase">Timeout (ms)</label>
                                                    <span className="text-[8px] font-bold text-text-muted/50 tracking-wider">MIN 1000 — MAX 60000</span>
                                                </div>
                                                <input
                                                    type="number"
                                                    min="1000"
                                                    max="60000"
                                                    step="1000"
                                                    className="w-full bg-card-secondary border border-border text-text-primary rounded-xl px-4 py-3 outline-none focus:ring-1 focus:ring-blue-500 text-[11px] font-black tracking-widest shadow-inner transition-all"
                                                    value={newProbe.timeout ?? ''}
                                                    onChange={e => {
                                                        const raw = e.target.value;
                                                        setNewProbe({ ...newProbe, timeout: (raw === '' ? '' : parseInt(raw)) as any });
                                                    }}
                                                    onBlur={() => {
                                                        const val = parseInt(String(newProbe.timeout));
                                                        setNewProbe({ ...newProbe, timeout: isNaN(val) ? 5000 : Math.min(60000, Math.max(1000, val)) });
                                                    }}
                                                />
                                            </div>
                                            <div className="space-y-2">
                                                <div className="flex items-center justify-between ml-1 leading-none">
                                                    <label className="text-[9px] font-black text-text-muted tracking-[0.2em] uppercase">Freq (s)</label>
                                                    <span className="text-[8px] font-bold text-text-muted/50 tracking-wider">MIN 30 — MAX 3600 — default: Cloud=600 · HTTP/S=300 · other=60</span>
                                                </div>
                                                <input
                                                    type="number"
                                                    min="30"
                                                    max="3600"
                                                    step="10"
                                                    className="w-full bg-card-secondary border border-border text-text-primary rounded-xl px-4 py-3 outline-none focus:ring-1 focus:ring-blue-500 text-[11px] font-black tracking-widest shadow-inner transition-all"
                                                    value={newProbe.frequency ?? ''}
                                                    onChange={e => {
                                                        const raw = e.target.value;
                                                        setNewProbe({ ...newProbe, frequency: (raw === '' ? '' : parseInt(raw)) as any });
                                                    }}
                                                    onBlur={() => {
                                                        const val = parseInt(String(newProbe.frequency));
                                                        const fallback = newProbe.type === 'CLOUD' ? 600 : (['HTTP', 'HTTPS'].includes(newProbe.type) ? 300 : 60);
                                                        setNewProbe({ ...newProbe, frequency: isNaN(val) ? fallback : Math.min(3600, Math.max(30, val)) });
                                                    }}
                                                />
                                            </div>
                                        </div>

                                        <div className="space-y-2">
                                            <label className="text-[9px] font-black text-text-muted tracking-[0.2em] ml-1 uppercase">
                                                {newProbe.type === 'CLOUD' ? 'Stigix Probe' : 'Target URL / IP Address'}
                                            </label>
                                            {newProbe.type === 'CLOUD' ? (
                                                <div className="space-y-3">
                                                    <StigixSelect
                                                        value={newProbe.target.startsWith('advanced-custom#') ? 'advanced-custom#' : newProbe.target}
                                                        onChange={val => {
                                                            if (val === 'advanced-custom#') {
                                                                setNewProbe({ ...newProbe, target: 'advanced-custom#{"mode":"info","delay":0}', name: newProbe.name || 'Custom Probe' });
                                                            } else {
                                                                const scenario = cloudScenarios.find(s => s.id === val);
                                                                setNewProbe({
                                                                    ...newProbe,
                                                                    target: val,
                                                                    name: newProbe.name || scenario?.label || ''
                                                                });
                                                            }
                                                        }}
                                                        size="md"
                                                        accent="blue"
                                                        placeholder="Select Stigix Probe..."
                                                        triggerIcon={<Globe size={15} className="text-blue-500/70" />}
                                                        options={[
                                                            { value: '', label: 'Select Stigix Probe...' },
                                                            ...cloudScenarios.map(s => ({ value: s.id, label: s.label })),
                                                            { value: 'advanced-custom#', label: 'Advanced Stigix Probe...' },
                                                        ]}
                                                    />

                                                    {newProbe.target.startsWith('advanced-custom#') ? (
                                                        <div className="p-4 bg-card border border-border rounded-xl space-y-4 shadow-inner animate-in slide-in-from-top-2 duration-300">
                                                            {(() => {
                                                                let advConfig = { mode: 'info', delay: 0, size: '5m', code: 500 };
                                                                try { advConfig = { ...advConfig, ...JSON.parse(newProbe.target.split('#')[1]) }; } catch {}
                                                                const updateAdv = (updates: any) => setNewProbe({ ...newProbe, target: `advanced-custom#${JSON.stringify({ ...advConfig, ...updates })}` });
                                                                return (
                                                                    <>
                                                                        <div className="grid grid-cols-2 gap-4">
                                                                            <div className="space-y-1">
                                                                                <label className="text-[9px] font-black text-text-muted tracking-[0.2em] uppercase">Target Mode</label>
                                                                                <StigixSelect
                                                                                    value={advConfig.mode}
                                                                                    onChange={val => updateAdv({ mode: val })}
                                                                                    size="sm"
                                                                                    accent="blue"
                                                                                    options={[
                                                                                        { value: 'info', label: 'Data & Egress (info)' },
                                                                                        { value: 'large', label: 'Large Payload (download)' },
                                                                                        { value: 'error', label: 'HTTP Error (error)' },
                                                                                        { value: 'eicar', label: 'Threat File (security)' },
                                                                                    ]}
                                                                                />
                                                                            </div>
                                                                            <div className="space-y-1">
                                                                                <label className="text-[9px] font-black text-text-muted tracking-[0.2em] uppercase">Extra Delay (ms)</label>
                                                                                <input type="number" min="0" max="30000" className="w-full bg-card-secondary border border-border text-text-primary rounded-lg px-3 py-2 text-[11px] font-bold outline-none focus:ring-1 focus:ring-blue-500" value={advConfig.delay} onChange={e => {
                                                                                    const val = parseInt(e.target.value) || 0;
                                                                                    updateAdv({ delay: Math.min(30000, Math.max(0, val)) });
                                                                                }}/>
                                                                            </div>
                                                                        </div>
                                                                        {advConfig.mode === 'large' && (
                                                                            <div className="space-y-1">
                                                                                <label className="text-[9px] font-black text-text-muted tracking-[0.2em] uppercase">Payload Size (e.g. 10m)</label>
                                                                                <input type="text" placeholder="10m" className="w-full bg-card-secondary border border-border text-text-primary rounded-lg px-3 py-2 text-[11px] font-bold outline-none focus:ring-1 focus:ring-blue-500" value={advConfig.size} onChange={e => updateAdv({ size: e.target.value.toLowerCase().replace(/[^0-9m]/g, '') })}/>
                                                                            </div>
                                                                        )}
                                                                        {advConfig.mode === 'error' && (
                                                                            <div className="space-y-1">
                                                                                <label className="text-[9px] font-black text-text-muted tracking-[0.2em] uppercase">HTTP Status Code</label>
                                                                                <input type="number" min="400" max="599" className="w-full bg-card-secondary border border-border text-text-primary rounded-lg px-3 py-2 text-[11px] font-bold outline-none focus:ring-1 focus:ring-blue-500" value={advConfig.code} onChange={e => {
                                                                                    const code = parseInt(e.target.value);
                                                                                    if (!isNaN(code)) updateAdv({ code: Math.min(599, Math.max(400, code)) });
                                                                                    else updateAdv({ code: '' });
                                                                                }} onBlur={() => {
                                                                                    if (!advConfig.code || advConfig.code < 400) updateAdv({ code: 500 });
                                                                                }}/>
                                                                            </div>
                                                                        )}
                                                                    </>
                                                                );
                                                            })()}
                                                        </div>
                                                    ) : newProbe.target && (() => {
                                                         const targetParts = newProbe.target.split('#');
                                                         const baseId = targetParts[0];
                                                         let overrides: any = {};
                                                         try { if (targetParts[1]) overrides = JSON.parse(targetParts[1]); } catch { }

                                                         const scenario = cloudScenarios.find(s => s.id === baseId);
                                                         
                                                         // Calculate effective URL with overrides
                                                         let curlUrl = scenario?.signedUrl || '';
                                                         if (curlUrl && overrides.delay !== undefined) {
                                                             const u = new URL(curlUrl);
                                                             u.searchParams.set('delay', overrides.delay.toString());
                                                             curlUrl = u.toString();
                                                         }
                                                         
                                                         const displayUrl = curlUrl.split('?')[0]; // strip secrets for display

                                                         const updateOverride = (newOver: any) => {
                                                             const merged = { ...overrides, ...newOver };
                                                             // Clean up empty overrides
                                                             if (merged.delay === 0 || isNaN(merged.delay)) delete merged.delay;
                                                             
                                                             const suffix = Object.keys(merged).length > 0 ? `#${JSON.stringify(merged)}` : '';
                                                             setNewProbe({ ...newProbe, target: `${baseId}${suffix}` });
                                                         };

                                                         return (
                                                             <div className="space-y-3 animate-in zoom-in-95 duration-300">
                                                                 {/* Description & Delay Control */}
                                                                 <div className="bg-card border border-border rounded-xl overflow-hidden shadow-inner">
                                                                     <div className="p-3 bg-blue-600/5 border-b border-border/50 flex gap-3 items-start">
                                                                         <Info size={14} className="text-blue-500 mt-0.5 shrink-0" />
                                                                         <p className="text-[10px] font-bold text-text-secondary leading-relaxed opacity-80">
                                                                             {scenario?.description || 'No description available for this scenario.'}
                                                                         </p>
                                                                     </div>
                                                                     <div className="p-3 flex items-center justify-between gap-4">
                                                                         <div className="flex items-center gap-2">
                                                                             <Clock size={14} className="text-text-muted" />
                                                                             <span className="text-[10px] font-black text-text-muted uppercase tracking-widest">Extra Delay</span>
                                                                         </div>
                                                                         <div className="flex items-center gap-2">
                                                                             <input 
                                                                                 type="number" 
                                                                                 min="0" 
                                                                                 max="30000"
                                                                                 placeholder="0"
                                                                                 className="w-20 bg-card-secondary border border-border text-text-primary rounded-lg px-2 py-1 text-[11px] font-bold outline-none focus:ring-1 focus:ring-blue-500 text-right" 
                                                                                 value={overrides.delay || ''} 
                                                                                 onChange={e => {
                                                                                     const val = parseInt(e.target.value);
                                                                                     updateOverride({ delay: isNaN(val) ? 0 : Math.min(30000, Math.max(0, val)) });
                                                                                 }}
                                                                             />
                                                                             <span className="text-[10px] font-bold text-text-muted">ms</span>
                                                                         </div>
                                                                     </div>
                                                                 </div>

                                                                 {/* Effective URL (read-only, copy-able) */}
                                                                 {displayUrl && (
                                                                     <div className="space-y-1">
                                                                         <div className="flex items-center justify-between">
                                                                             <label className="text-[9px] font-black text-text-muted tracking-[0.2em] uppercase flex items-center gap-1.5">
                                                                                 <ExternalLink size={9} />
                                                                                 Effective URL <span className="opacity-50 normal-case font-bold tracking-normal">(read-only — includes overrides)</span>
                                                                             </label>
                                                                             <button
                                                                                 onClick={() => () => { copyToClipboard(curlUrl); showSuccess('Full URL copied! Key and overrides included.'); }}
                                                                                 className="text-[9px] font-black text-blue-500 hover:text-blue-400 flex items-center gap-1 px-2 py-0.5 rounded hover:bg-blue-500/10 transition-all font-mono"
                                                                                 title="Copy full signed URL (with key) for curl"
                                                                             >
                                                                                 <Clipboard size={10} /> Copy for curl
                                                                             </button>
                                                                         </div>
                                                                         <div className="bg-slate-900/60 border border-slate-700/50 rounded-xl px-4 py-2.5 flex items-center gap-2 group cursor-default">
                                                                             <Globe size={12} className="text-purple-400 flex-shrink-0" />
                                                                             <span className="text-[10px] font-mono text-slate-300 break-all leading-relaxed select-all">
                                                                                 {curlUrl}
                                                                             </span>
                                                                         </div>
                                                                         <p className="text-[9px] text-text-muted opacity-50 px-1">
                                                                             This URL is pre-signed and includes your custom parameters.
                                                                         </p>
                                                                     </div>
                                                                 )}
                                                             </div>
                                                         );
                                                    })()}
                                                </div>
                                            ) : (
                                                <div className="space-y-1">
                                                    <input
                                                        type="text"
                                                        placeholder={
                                                            newProbe.type === 'DNS' ? '8.8.8.8' :
                                                            newProbe.type === 'TCP' ? '192.168.1.100:8080' :
                                                            newProbe.type === 'UDP' ? '192.168.1.100:5201' :
                                                            'https://google.com'
                                                        }
                                                        className="w-full bg-card-secondary border border-border text-text-primary rounded-xl px-4 py-3 outline-none focus:ring-1 focus:ring-blue-500 text-[11px] font-black tracking-widest shadow-inner transition-all"
                                                        value={newProbe.target}
                                                        onChange={e => setNewProbe({ ...newProbe, target: e.target.value })}
                                                    />
                                                    {(newProbe.type === 'TCP' || newProbe.type === 'UDP') && (
                                                        <p className="text-[9px] text-text-muted opacity-60 px-1 font-bold">
                                                            Format must be <span className="font-mono text-blue-500">IP:PORT</span> (e.g. 192.168.203.100:8080).
                                                            {newProbe.type === 'UDP' && " Default port is 5201 (iperf3)."}
                                                        </p>
                                                    )}
                                                </div>
                                            )}
                                        </div>

                                        {/* ── Content Matching (HTTP/HTTPS only) ───────────────────── */}
                                        {(newProbe.type === 'HTTP' || newProbe.type === 'HTTPS') && (
                                            <div className="border border-border rounded-xl p-4 space-y-3 bg-card-secondary/30">
                                                <div className="flex items-center justify-between">
                                                    <div className="flex items-center gap-2">
                                                        <input
                                                            type="checkbox"
                                                            id="cm-enabled"
                                                            checked={newProbe.content_match?.enabled ?? false}
                                                            onChange={e => setNewProbe({ ...newProbe, content_match: { enabled: e.target.checked, mode: newProbe.content_match?.mode ?? 'contains', value: newProbe.content_match?.value ?? '', case_sensitive: newProbe.content_match?.case_sensitive ?? false } })}
                                                            className="accent-blue-500 w-3.5 h-3.5 cursor-pointer"
                                                        />
                                                        <label htmlFor="cm-enabled" className="text-[10px] font-black uppercase tracking-widest text-text-primary cursor-pointer select-none">Enable content matching</label>
                                                    </div>
                                                    <span className="text-[9px] text-text-muted opacity-50 font-bold uppercase tracking-widest">HTTP / HTTPS only</span>
                                                </div>
                                                {newProbe.content_match?.enabled && (
                                                    <div className="space-y-3 pt-1">
                                                        <div className="grid grid-cols-2 gap-3">
                                                            <div>
                                                                <label className="block text-[9px] font-black text-text-muted uppercase tracking-widest mb-1.5">Match mode</label>
                                                                <StigixSelect
                                                                    value={newProbe.content_match?.mode ?? 'contains'}
                                                                    onChange={val => setNewProbe({ ...newProbe, content_match: { ...newProbe.content_match!, mode: val as 'contains' | 'not_contains' } })}
                                                                    size="sm"
                                                                    accent="blue"
                                                                    options={[
                                                                        { value: 'contains', label: 'contains' },
                                                                        { value: 'not_contains', label: 'not_contains' },
                                                                    ]}
                                                                />
                                                            </div>
                                                            <div className="flex items-end">
                                                                <label className="flex items-center gap-2 cursor-pointer">
                                                                    <input
                                                                        type="checkbox"
                                                                        checked={newProbe.content_match?.case_sensitive ?? false}
                                                                        onChange={e => setNewProbe({ ...newProbe, content_match: { ...newProbe.content_match!, case_sensitive: e.target.checked } })}
                                                                        className="accent-blue-500 w-3.5 h-3.5 cursor-pointer"
                                                                    />
                                                                    <span className="text-[10px] font-black uppercase tracking-widest text-text-muted select-none">Case sensitive</span>
                                                                </label>
                                                            </div>
                                                        </div>
                                                        <div>
                                                            <label className="block text-[9px] font-black text-text-muted uppercase tracking-widest mb-1.5">Expected text</label>
                                                            <input
                                                                type="text"
                                                                placeholder="e.g. Welcome, 200 OK, healthy"
                                                                value={newProbe.content_match?.value ?? ''}
                                                                onChange={e => setNewProbe({ ...newProbe, content_match: { ...newProbe.content_match!, value: e.target.value } })}
                                                                className="w-full bg-card-secondary border border-border text-text-primary rounded-xl px-4 py-3 outline-none focus:ring-1 focus:ring-blue-500 text-[11px] font-mono shadow-inner transition-all"
                                                            />
                                                            <p className="text-[9px] text-text-muted opacity-60 px-1 mt-1 font-bold">Plain text search — max 80 chars. Body read is capped at 50 KB.</p>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        )}

                                        <div className="flex justify-end gap-3 pt-4">
                                            <button
                                                onClick={() => setIsProbeModalOpen(false)}
                                                className="px-6 py-3 rounded-xl text-[10px] font-black tracking-[0.2em] text-text-muted hover:text-text-primary hover:bg-card-secondary transition-all"
                                            >
                                                CANCEL
                                            </button>
                                            <button
                                                disabled={!newProbe.name || !newProbe.target}
                                                onClick={() => { addProbe(); setIsProbeModalOpen(false); }}
                                                className={cn(
                                                    "px-8 py-3 rounded-xl text-[10px] font-black tracking-[0.2em] transition-all flex items-center justify-center gap-2 shadow-lg",
                                                    (!newProbe.name || !newProbe.target)
                                                        ? "bg-card-hover text-text-muted opacity-50 cursor-not-allowed"
                                                        : editingIndex !== null
                                                            ? "bg-amber-600 hover:bg-amber-500 text-white shadow-amber-900/40"
                                                            : "bg-blue-600 hover:bg-blue-500 text-white shadow-blue-900/40"
                                                )}
                                            >
                                                {editingIndex !== null ? <RefreshCw size={14} className="animate-in spin-in duration-500" /> : <CheckCircle2 size={14} />}
                                                {editingIndex !== null ? 'UPDATE PROBE' : 'SAVE CONFIGURATION'}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                    </div>
                )}
                {activeTab === 'cloud' && (() => {
                    const activeCloudProbes = customProbes.filter(p => p.type === 'CLOUD' && p.enabled !== false);
                    const clusterNodeCount = registryStatus?.local_instances && Array.isArray(registryStatus.local_instances) && registryStatus.local_instances.length > 0
                        ? registryStatus.local_instances.length
                        : (peers.length + 1);
                    const totalNodes = Math.max(peers.length + 1, clusterNodeCount);
                    const dailyRequestsPerNode = activeCloudProbes.reduce((sum, p) => sum + Math.round(86400 / Math.max(1, p.frequency || 60)), 0);
                    const fleetDailyForecast = totalNodes * dailyRequestsPerNode;
                    const dailyFreeLimit = 100000;
                    const quotaUsagePct = Math.min(100, Math.round((fleetDailyForecast / dailyFreeLimit) * 100));
                    const todayRecorded = cloudConfig?.stats?.countToday ?? 0;

                    return (
                        <div className="bg-card border border-border rounded-2xl p-8 shadow-sm space-y-8 animate-in fade-in duration-300">
                            {/* ── BYOC (Bring Your Own Cloudflare) 1-Click Deploy Banner ── */}
                            <div className="bg-gradient-to-br from-amber-500/10 via-orange-500/5 to-transparent border border-amber-500/30 rounded-2xl p-6 relative overflow-hidden shadow-sm">
                                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                                    <div className="space-y-2 max-w-2xl">
                                        <div className="flex items-center gap-2">
                                            <span className="p-2 bg-amber-500/20 text-amber-500 rounded-xl">
                                                <Zap size={20} />
                                            </span>
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <h3 className="text-sm font-black text-text-primary tracking-tight">Bring Your Own Cloudflare (BYOC)</h3>
                                                    <span className="text-[9px] font-black uppercase tracking-widest bg-amber-500/20 text-amber-600 dark:text-amber-400 px-2.5 py-0.5 rounded-full border border-amber-500/30">
                                                        100,000 Req/Day Free
                                                    </span>
                                                </div>
                                                <p className="text-[11px] text-text-muted mt-0.5">
                                                    Deploy a dedicated Stigix Cloud Target on your personal Cloudflare account with a single click.
                                                </p>
                                            </div>
                                        </div>
                                        <p className="text-xs text-text-muted leading-relaxed pl-1">
                                            Running synthetic SaaS, payload inspection, and TTFB layer benchmarks against your private Cloudflare Worker target prevents rate limits, guarantees 100% data sovereignty, and operates entirely within Cloudflare's permanent Free Tier.
                                        </p>
                                    </div>

                                    <div className="flex flex-col sm:flex-row items-center gap-3">
                                        <a
                                            href="https://deploy.workers.cloudflare.com/?url=https://github.com/jsuzanne/stigix/tree/v3/stigix-cloudflare-target"
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="w-full sm:w-auto px-5 py-3 bg-[#F38020] hover:bg-[#E56A05] text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-orange-500/20 transition-all hover:scale-[1.02] active:scale-[0.98]"
                                        >
                                            <Cloud size={16} />
                                            <span>Deploy with Cloudflare</span>
                                            <ExternalLink size={13} className="opacity-80" />
                                        </a>
                                    </div>
                                </div>

                                {/* Step-by-step Setup Pipeline */}
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 mt-6 pt-5 border-t border-amber-500/20 text-xs">
                                    <div className="bg-card/70 border border-border/80 rounded-xl p-3.5 space-y-1">
                                        <div className="flex items-center gap-2 text-amber-500 font-black text-[11px] uppercase tracking-wider">
                                            <span className="w-5 h-5 rounded-full bg-amber-500/20 flex items-center justify-center text-[10px]">1</span>
                                            <span>Deploy Worker</span>
                                        </div>
                                        <p className="text-[11px] text-text-muted leading-relaxed">
                                            Click the button above to authorize Cloudflare. Cloudflare automatically builds and provisions the worker from GitHub.
                                        </p>
                                    </div>
                                    <div className="bg-card/70 border border-border/80 rounded-xl p-3.5 space-y-1">
                                        <div className="flex items-center gap-2 text-blue-500 font-black text-[11px] uppercase tracking-wider">
                                            <span className="w-5 h-5 rounded-full bg-blue-500/20 flex items-center justify-center text-[10px]">2</span>
                                            <span>Copy Worker URL</span>
                                        </div>
                                        <p className="text-[11px] text-text-muted leading-relaxed">
                                            In your Cloudflare dashboard, copy your deployed Worker URL (e.g. <span className="font-mono text-[10px] text-text-primary">https://stigix-target.xxx.workers.dev</span>).
                                        </p>
                                    </div>
                                    <div className="bg-card/70 border border-border/80 rounded-xl p-3.5 space-y-1">
                                        <div className="flex items-center gap-2 text-emerald-500 font-black text-[11px] uppercase tracking-wider">
                                            <span className="w-5 h-5 rounded-full bg-emerald-500/20 flex items-center justify-center text-[10px]">3</span>
                                            <span>Save &amp; Auto-Sync</span>
                                        </div>
                                        <p className="text-[11px] text-text-muted leading-relaxed">
                                            Paste your URL below and save. Stigix Leader automatically replicates this cloud target to all spoke peers via WebSocket.
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {/* ── Daily Quota & Fleet Consumption Budget ── */}
                            <div className="bg-card-secondary/30 border border-border/70 rounded-2xl p-6 space-y-5">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/40 pb-4">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2.5 bg-purple-600/10 rounded-xl text-purple-500">
                                            <Gauge size={22} />
                                        </div>
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <h3 className="text-sm font-black text-text-primary tracking-tight">Daily Cloud Quota &amp; Fleet Budget</h3>
                                                <span className={cn(
                                                    "text-[8.5px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full border shadow-sm",
                                                    fleetDailyForecast < 60000 
                                                        ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                                                        : fleetDailyForecast < 100000 
                                                            ? "bg-amber-500/10 text-amber-500 border-amber-500/20"
                                                            : "bg-red-500/10 text-red-500 border-red-500/20"
                                                )}>
                                                    {fleetDailyForecast < 100000 ? "Within Free Quota" : "Exceeds Free Tier (100k)"}
                                                </span>
                                            </div>
                                            <p className="text-[10px] text-text-muted mt-0.5 opacity-70">
                                                Mathematical forecast based on configured probe frequencies across all active fleet nodes vs actual telemetry
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                {/* Quota Stats Grid */}
                                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                                    <div className="bg-card border border-border/80 rounded-xl p-3.5 space-y-1">
                                        <span className="text-[9px] font-black uppercase tracking-widest text-text-muted">Cloudflare Free Limit</span>
                                        <div className="text-lg font-black text-text-primary">100,000 <span className="text-[10px] font-normal text-text-muted">req/day</span></div>
                                        <p className="text-[9.5px] text-text-muted opacity-70">Default per account</p>
                                    </div>

                                    <div className="bg-card border border-border/80 rounded-xl p-3.5 space-y-1">
                                        <span className="text-[9px] font-black uppercase tracking-widest text-text-muted">Fleet Size</span>
                                        <div className="text-lg font-black text-text-primary">{totalNodes} <span className="text-[10px] font-normal text-text-muted">nodes</span></div>
                                        <p className="text-[9.5px] text-text-muted opacity-70">
                                            {registryStatus?.mode === 'spoke' ? `${totalNodes} cluster nodes (Spoke view)` : `1 Leader + ${Math.max(0, totalNodes - 1)} Spokes`}
                                        </p>
                                    </div>

                                    <div className="bg-card border border-border/80 rounded-xl p-3.5 space-y-1">
                                        <span className="text-[9px] font-black uppercase tracking-widest text-text-muted">Active Cloud Probes</span>
                                        <div className="text-lg font-black text-text-primary">{activeCloudProbes.length} <span className="text-[10px] font-normal text-text-muted">probes</span></div>
                                        <p className="text-[9.5px] text-text-muted opacity-70">Scheduled per node</p>
                                    </div>

                                    <div className="bg-card border border-border/80 rounded-xl p-3.5 space-y-1">
                                        <span className="text-[9px] font-black uppercase tracking-widest text-text-muted">Theoretical Daily Load</span>
                                        <div className={cn(
                                            "text-lg font-black",
                                            fleetDailyForecast < 60000 ? "text-emerald-500" : fleetDailyForecast < 100000 ? "text-amber-500" : "text-red-500"
                                        )}>
                                            {fleetDailyForecast.toLocaleString()} <span className="text-[10px] font-normal text-text-muted">req/day</span>
                                        </div>
                                        <p className="text-[9.5px] text-text-muted opacity-70">{quotaUsagePct}% of daily allowance</p>
                                    </div>
                                </div>

                                {/* Progress Bar */}
                                <div className="space-y-2 pt-1">
                                    <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-text-muted">
                                        <span>Quota Consumption Budget</span>
                                        <span className={fleetDailyForecast >= 100000 ? "text-red-500 font-bold" : "text-text-primary"}>
                                            {fleetDailyForecast.toLocaleString()} / 100,000 reqs ({quotaUsagePct}%)
                                        </span>
                                    </div>
                                    <div className="h-2.5 w-full bg-card border border-border/80 rounded-full overflow-hidden p-0.5">
                                        <div 
                                            className={cn(
                                                "h-full rounded-full transition-all duration-500",
                                                fleetDailyForecast < 60000 ? "bg-emerald-500" : fleetDailyForecast < 100000 ? "bg-amber-500" : "bg-red-500"
                                            )}
                                            style={{ width: `${quotaUsagePct}%` }}
                                        />
                                    </div>
                                </div>

                                {/* Recorded Requests Telemetry */}
                                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3.5 bg-card/60 border border-border/80 rounded-xl text-xs">
                                    <div className="flex items-center gap-2.5">
                                        <Activity size={15} className="text-blue-500" />
                                        <div>
                                            <span className="font-bold text-text-primary">Recorded Probes Sent Today: </span>
                                            <span className="font-mono font-black text-blue-500">{todayRecorded.toLocaleString()}</span>
                                            <span className="text-[10px] text-text-muted ml-1.5">(Local node counter • UTC {cloudConfig?.stats?.dateUtc || 'today'})</span>
                                        </div>
                                    </div>
                                    <span className="text-[10px] text-text-muted opacity-80">
                                        Calculated based on <code className="text-text-primary font-mono">{totalNodes} nodes × Σ(86,400s / probe_interval)</code>
                                    </span>
                                </div>
                            </div>

                            {/* ── Stigix Cloudflare Worker Credentials & Fleet Propagation ── */}
                            <div className="bg-card-secondary/30 border border-border/70 rounded-2xl p-6 space-y-6">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/40 pb-4">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2.5 bg-blue-600/10 rounded-xl text-blue-500">
                                            <Globe size={22} />
                                        </div>
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <h3 className="text-sm font-black text-text-primary tracking-tight">Synthetic Probes Target (<code className="font-mono text-blue-400 text-xs">stigix-cloudflare-target</code>)</h3>
                                                {cloudConfig?.hasKey && (
                                                    <span className="flex items-center gap-1.5 text-[8.5px] font-black text-emerald-500 uppercase tracking-widest bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/20 shadow-sm">
                                                        <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                                        Active
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-[10px] text-text-muted mt-0.5 opacity-70">
                                                Optional edge responder for SaaS benchmarks, TTFB latency, and cloud synthetic probes
                                            </p>
                                        </div>
                                    </div>
                                    {!isRemoteView && (
                                        <div className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-blue-500 bg-blue-500/10 px-3 py-1 rounded-xl border border-blue-500/20">
                                            <Layers size={12} />
                                            <span>Leader Node • Auto-Replicates to Fleet</span>
                                        </div>
                                    )}
                                </div>

                                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                                    {/* Left inputs */}
                                    <div className="lg:col-span-2 space-y-4">
                                        <div className="space-y-1.5">
                                            <div className="flex items-center justify-between pl-1">
                                                <label className="text-[10px] font-black text-text-muted uppercase tracking-[0.2em]">Worker Base URL</label>
                                                {cloudConfig?.baseUrl && (
                                                    <span className="text-[9px] font-bold text-emerald-500">
                                                        Active
                                                    </span>
                                                )}
                                            </div>
                                            <input
                                                type="text"
                                                placeholder="https://stigix-target.<subdomain>.workers.dev"
                                                value={cloudConfig?.baseUrl || ''}
                                                onChange={e => { setCloudConfig(prev => prev ? { ...prev, baseUrl: e.target.value } : null); setCloudDirty(true); setCloudTestResult(null); }}
                                                className="w-full bg-card hover:bg-card-hover border border-border text-xs font-mono text-text-primary rounded-xl px-4 py-2.5 outline-none focus:ring-1 focus:ring-blue-500 transition-all"
                                            />
                                        </div>

                                        <div className="flex flex-wrap items-center gap-2.5 pt-1">
                                            <button
                                                onClick={handleTestCloud}
                                                disabled={isTestingCloud || !cloudConfig?.baseUrl}
                                                className="px-4 py-2 bg-card hover:bg-card-hover border border-border hover:border-blue-500/40 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 shadow-sm disabled:opacity-50"
                                            >
                                                {isTestingCloud ? <RefreshCw size={12} className="animate-spin text-blue-500" /> : <Activity size={12} className="text-blue-500" />}
                                                Test Reachability
                                            </button>
                                            <button
                                                onClick={saveCloudConfig}
                                                disabled={isSavingCloud || !cloudDirty}
                                                className={cn(
                                                    "px-5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 shadow-sm disabled:opacity-50",
                                                    isSavingCloud ? "bg-card-secondary text-text-muted border border-border" : "bg-blue-600 hover:bg-blue-500 text-white shadow-blue-900/20"
                                                )}
                                            >
                                                {isSavingCloud ? <RefreshCw size={12} className="animate-spin" /> : <CheckCircle2 size={12} />}
                                                <span>Save &amp; Sync Fleet 📢</span>
                                            </button>
                                            {cloudTestResult && (
                                                <div className={cn(
                                                    "px-3 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-widest border flex items-center gap-1.5",
                                                    cloudTestResult.success ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/30" : "bg-red-500/10 text-red-500 border-red-500/30"
                                                )}>
                                                    {cloudTestResult.success ? (
                                                        <>
                                                            <CheckCircle2 size={11} />
                                                            <span>Worker Reachable • Ready</span>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <XCircle size={11} />
                                                            <span>{cloudTestResult.error || 'Test Failed'}</span>
                                                        </>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Right Info Box */}
                                    <div className="p-4 bg-blue-600/5 border border-dashed border-blue-500/20 rounded-xl space-y-3">
                                        <div className="flex items-center gap-2 text-blue-500">
                                            <Info size={14} />
                                            <h4 className="text-[11px] font-black uppercase tracking-wider">Fleet Automatic Propagation</h4>
                                        </div>
                                        <p className="text-[10px] text-text-muted leading-relaxed opacity-85">
                                            When you save on the Leader, the Worker Base URL is securely bundled and pushed to all active spoke peers in real-time over the encrypted WebSocket tunnel.
                                        </p>
                                        <div className="pt-2 border-t border-border/40 text-[9.5px] text-text-muted space-y-1">
                                            <div className="flex items-center gap-1.5">
                                                <ShieldCheck size={12} className="text-emerald-500" />
                                                <span>Zero configuration required on spoke nodes</span>
                                            </div>
                                            <div className="flex items-center gap-1.5">
                                                <Zap size={12} className="text-amber-500" />
                                                <span>Hot-reloaded without node restart</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* ── WAN Rendezvous Relay Configuration (Universal Magic Join) ── */}
                            <div className="bg-card-secondary/30 border border-border/70 rounded-2xl p-6 space-y-6">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/40 pb-4">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2.5 bg-purple-600/10 rounded-xl text-purple-500">
                                            <Radio size={22} />
                                        </div>
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <h3 className="text-sm font-black text-text-primary tracking-tight">WAN Rendezvous Relay (<code className="font-mono text-purple-400 text-xs">stigix-registry</code>)</h3>
                                                {relayUrl ? (
                                                    <span className="flex items-center gap-1.5 text-[8.5px] font-black text-emerald-500 uppercase tracking-widest bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/20 shadow-sm">
                                                        <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                                        Configured
                                                    </span>
                                                ) : (
                                                    <span className="text-[8.5px] font-black text-text-muted uppercase tracking-widest bg-card px-2.5 py-0.5 rounded-full border border-border shadow-sm">
                                                        Standalone / LAN Only
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-[10px] text-text-muted mt-0.5 opacity-70">
                                                Server-Sent Events (SSE) push channel for multi-site WAN peer discovery behind NATs and corporate firewalls
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <a
                                            href="https://deploy.workers.cloudflare.com/?url=https://github.com/jsuzanne/stigix/tree/v3/stigix-registry"
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="px-4 py-2 bg-[#F38020] hover:bg-[#E56A05] text-white rounded-xl text-[10px] font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-sm transition-all hover:scale-[1.02] active:scale-[0.98]"
                                        >
                                            <Radio size={13} />
                                            <span>Deploy Relay Worker</span>
                                            <ExternalLink size={11} className="opacity-80" />
                                        </a>
                                    </div>
                                </div>

                                {/* Educational Notice */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs">
                                    <div className="bg-card/70 border border-emerald-500/20 rounded-xl p-3.5 space-y-1">
                                        <div className="flex items-center gap-2 text-emerald-500 font-black text-[11px] uppercase tracking-wider">
                                            <ShieldCheck size={14} />
                                            <span>Private LAN / Local Lab (Zero Cloud)</span>
                                        </div>
                                        <p className="text-[10.5px] text-text-muted leading-relaxed">
                                            By default, Stigix operates in <strong>Standalone Mode</strong> with 0 external network requests. In private labs, spokes join leaders directly via private IP or Join Tokens (<code className="font-mono text-text-primary text-[10px]">STX-...</code>). No Cloudflare worker is needed.
                                        </p>
                                    </div>
                                    <div className="bg-card/70 border border-purple-500/20 rounded-xl p-3.5 space-y-1">
                                        <div className="flex items-center gap-2 text-purple-500 font-black text-[11px] uppercase tracking-wider">
                                            <Globe size={14} />
                                            <span>Multi-Site WAN Traversal (Optional Relay)</span>
                                        </div>
                                        <p className="text-[10.5px] text-text-muted leading-relaxed">
                                            If your cluster spans remote sites across the internet behind NAT routers without static public IPs or VPNs, deploy your own Relay Worker. Private Leaders open a silent SSE push channel to receive peer announcements instantaneously.
                                        </p>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start pt-2">
                                    <div className="lg:col-span-2 space-y-4">
                                        <div className="space-y-1.5">
                                            <label className="text-[10px] font-black text-text-muted uppercase tracking-[0.2em] pl-1">Rendezvous Relay Worker URL</label>
                                            <input
                                                type="text"
                                                placeholder="https://stigix-registry.<subdomain>.workers.dev (Leave empty for LAN-only / standalone)"
                                                value={relayUrl}
                                                onChange={e => { setRelayUrl(e.target.value); setRelayTestResult(null); }}
                                                className="w-full bg-card hover:bg-card-hover border border-border text-xs font-mono text-text-primary rounded-xl px-4 py-2.5 outline-none focus:ring-1 focus:ring-purple-500 transition-all"
                                            />
                                            <p className="text-[9.5px] text-text-muted pl-1 opacity-70">
                                                Leave this field empty to prevent any remote registry connections and ensure 100% private local operation.
                                            </p>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-2.5 pt-1">
                                            <button
                                                onClick={handleTestRelay}
                                                disabled={isTestingRelay || !relayUrl}
                                                className="px-4 py-2 bg-card hover:bg-card-hover border border-border hover:border-purple-500/40 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 shadow-sm disabled:opacity-50"
                                            >
                                                {isTestingRelay ? <RefreshCw size={12} className="animate-spin text-purple-500" /> : <Activity size={12} className="text-purple-500" />}
                                                Test Reachability
                                            </button>
                                            <button
                                                onClick={handleSaveRelay}
                                                disabled={isSavingRelay}
                                                className={cn(
                                                    "px-5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 shadow-sm disabled:opacity-50",
                                                    isSavingRelay ? "bg-card-secondary text-text-muted border border-border" : "bg-purple-600 hover:bg-purple-500 text-white shadow-purple-900/20"
                                                )}
                                            >
                                                {isSavingRelay ? <RefreshCw size={12} className="animate-spin" /> : <CheckCircle2 size={12} />}
                                                <span>Save Relay URL</span>
                                            </button>
                                            {relayTestResult && (
                                                <div className={cn(
                                                    "px-3 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-widest border flex items-center gap-1.5",
                                                    relayTestResult.success ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/30" : "bg-red-500/10 text-red-500 border-red-500/30"
                                                )}>
                                                    {relayTestResult.success ? (
                                                        <>
                                                            <CheckCircle2 size={11} />
                                                            <span>Relay Online • {relayTestResult.service} (v{relayTestResult.version || '3.0'})</span>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <XCircle size={11} />
                                                            <span>{relayTestResult.error || 'Connection Failed'}</span>
                                                        </>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Right Relay Info */}
                                    <div className="p-4 bg-purple-600/5 border border-dashed border-purple-500/20 rounded-xl space-y-3">
                                        <div className="flex items-center gap-2 text-purple-500">
                                            <Info size={14} />
                                            <h4 className="text-[11px] font-black uppercase tracking-wider">Zero-Polling Architecture</h4>
                                        </div>
                                        <p className="text-[10px] text-text-muted leading-relaxed opacity-85">
                                            Unlike legacy registries that polled every few seconds, this v3 Relay uses in-memory Server-Sent Events (SSE). Spoke nodes push a single 10ms HTTP POST when booting up, and the Leader receives it over the open stream instantly.
                                        </p>
                                        <div className="pt-2 border-t border-border/40 text-[9.5px] text-text-muted space-y-1">
                                            <div className="flex items-center gap-1.5">
                                                <Zap size={12} className="text-amber-500" />
                                                <span>Sub-millisecond rendezvous latency</span>
                                            </div>
                                            <div className="flex items-center gap-1.5">
                                                <ShieldCheck size={12} className="text-emerald-500" />
                                                <span>0 KV reads/writes, 0 Cloudflare quota drain</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    );
                })()}
                {activeTab === 'distribution' && (
                    <div className="bg-card border border-border rounded-2xl p-8 shadow-sm space-y-8">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-blue-600/10 rounded-lg text-blue-600 dark:text-blue-400 font-bold">
                                    <Sliders size={20} />
                                </div>
                                <div>
                                    <h2 className="text-lg font-black text-text-primary tracking-tight">Traffic Distribution</h2>
                                    <p className="text-[10px] font-bold text-text-muted tracking-widest mt-1 opacity-70">Adjust weights by category or individual app</p>
                                </div>
                            </div>
                            <div className="flex gap-2">
                                <button
                                    onClick={handleExportApps}
                                    className="px-4 py-2 bg-card-secondary hover:bg-card-hover border border-border rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2"
                                >
                                    <Download size={14} />
                                    Export
                                </button>
                                <input
                                    type="file"
                                    id="import-apps"
                                    className="hidden"
                                    accept=".json,.txt"
                                    onChange={(e) => {
                                        const file = e.target.files?.[0];
                                        if (file) {
                                            const reader = new FileReader();
                                            reader.onload = (ev) => handleImportApps(ev.target?.result as string);
                                            reader.readAsText(file);
                                        }
                                    }}
                                />
                                <button
                                    onClick={() => document.getElementById('import-apps')?.click()}
                                    className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 shadow-lg shadow-blue-900/20"
                                >
                                    <Upload size={14} />
                                    Import
                                </button>
                            </div>
                        </div>

                        {/* ── Traffic Distribution Overview ─────────────────────────────── */}
                        <div className="w-full">
                        {(() => {
                            const APP_COLORS = [
                                '#3b82f6', '#8b5cf6', '#10b981', '#f59e0b', '#ef4444',
                                '#06b6d4', '#ec4899', '#6366f1', '#84cc16', '#f97316',
                                '#14b8a6', '#a855f7', '#fb923c', '#22c55e', '#e879f9',
                            ];
                            const totalWeight = categories.reduce((s, c) =>
                                s + c.apps.reduce((a, ap) => a + ap.weight, 0), 0) || 1;

                            return (
                                <div className="bg-card-secondary/30 border border-border rounded-2xl p-5 space-y-1.5">
                                    <div
                                        className="text-[9px] font-black text-text-muted uppercase tracking-[0.2em] mb-3 flex items-center gap-2 cursor-pointer select-none hover:text-text-primary transition-colors"
                                        onClick={() => setShowOverview(!showOverview)}
                                    >
                                        <div className={cn(
                                            "transition-transform duration-200",
                                            showOverview ? "rotate-0" : "-rotate-90"
                                        )}>
                                            <ChevronDown size={12} className="text-text-muted" />
                                        </div>
                                        <BarChart3 size={12} className="text-blue-500" />
                                        Distribution Overview
                                        <span className="ml-auto flex items-center gap-2 text-[8px] font-semibold text-text-muted/60 normal-case tracking-normal">
                                            <span>{categories.length} categories · {categories.reduce((acc, c) => acc + c.apps.length, 0)} apps</span>
                                            {showOverview ? <span>◀ weight · apps ▶</span> : <span className="text-blue-400 font-bold">Expand ▾</span>}
                                        </span>
                                    </div>
                                    {showOverview && (() => {
                                        const maxCatPct = Math.max(...categories.map(c =>
                                            Math.round((c.apps.reduce((s, a) => s + a.weight, 0) / totalWeight) * 100)
                                        )) || 1;
                                        return categories.map((category) => {
                                            const catWeight = category.apps.reduce((s, a) => s + a.weight, 0);
                                            const catPct = Math.round((catWeight / totalWeight) * 100);
                                            const gaugeWidth = Math.round((catPct / maxCatPct) * 100);
                                            let colorIdx = 0;
                                            return (
                                                <div key={category.name} className="flex items-center gap-2 group animate-in fade-in duration-200">
                                                    {/* Name label — narrower, no % (shown in gauge) */}
                                                    <div className="w-28 flex-shrink-0">
                                                        <span className="text-[9px] font-black text-text-primary truncate tracking-tight leading-tight block">{category.name}</span>
                                                    </div>

                                                    {/* ── Dual-zone bar ─────────────────────────────────────── */}
                                                    <div className="flex-1 h-7 rounded-lg overflow-hidden border border-border/60 flex">

                                                        {/* Zone 1 — proportional gauge (fixed w-24, normalized to max) */}
                                                        <div className="w-24 flex-shrink-0 h-full bg-card-secondary relative">
                                                            <div
                                                                className="h-full bg-gradient-to-r from-blue-500/60 to-blue-400/30 transition-all duration-300"
                                                                style={{ width: `${gaugeWidth}%` }}
                                                            />
                                                            {/* % label pinned right of gauge */}
                                                            <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[8px] font-black text-blue-400 drop-shadow-sm">
                                                                {catPct}%
                                                            </span>
                                                        </div>

                                                        {/* Separator */}
                                                        <div className="w-px flex-shrink-0 bg-border/60" />

                                                        {/* Zone 2 — apps, always 100% filled, no wasted space */}
                                                        <div className="flex-1 h-full flex">
                                                            {category.apps.map((app) => {
                                                                const appPctOfCat = catWeight > 0 ? (app.weight / catWeight) * 100 : 0;
                                                                const appPctGlobal = Math.round((app.weight / totalWeight) * 100);
                                                                const color = APP_COLORS[colorIdx++ % APP_COLORS.length];
                                                                return (
                                                                    <div
                                                                        key={app.domain}
                                                                        className="h-full relative group/seg flex items-center justify-center overflow-hidden"
                                                                        style={{
                                                                            width: `${appPctOfCat}%`,
                                                                            backgroundColor: color,
                                                                            minWidth: appPctOfCat > 0 ? '1px' : 0,
                                                                        }}
                                                                        title={`${app.domain} — ${appPctGlobal}% global`}
                                                                    >
                                                                        {/* Favicon + label — adaptive */}
                                                                        {appPctOfCat > 12 && (
                                                                            <div className="flex items-center gap-1 px-1.5 pointer-events-none select-none min-w-0">
                                                                                <div className="flex-shrink-0 w-3.5 h-3.5 rounded-[3px] overflow-hidden bg-white/20 flex items-center justify-center">
                                                                                    <Favicon domain={app.domain} size={12} />
                                                                                </div>
                                                                                <span className="text-[8px] font-black text-white/90 truncate drop-shadow">
                                                                                    {app.domain.replace(/^www\./, '').split('.')[0]}
                                                                                </span>
                                                                            </div>
                                                                        )}
                                                                        {appPctOfCat > 3 && appPctOfCat <= 12 && (
                                                                            <div className="flex-shrink-0 w-3.5 h-3.5 rounded-[3px] overflow-hidden bg-white/20 flex items-center justify-center pointer-events-none">
                                                                                <Favicon domain={app.domain} size={12} />
                                                                            </div>
                                                                        )}
                                                                        {/* Tooltip */}
                                                                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 px-2 py-1 bg-[#0f172a] border border-[#1e293b] rounded-lg text-[9px] font-bold text-white shadow-xl opacity-0 group-hover/seg:opacity-100 transition-opacity pointer-events-none z-20 whitespace-nowrap flex items-center gap-1.5">
                                                                            <Favicon domain={app.domain} size={10} />
                                                                            {app.domain}
                                                                            <span className="text-blue-300">{appPctGlobal}% global</span>
                                                                            <div className="absolute top-full left-1/2 -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-t-4 border-l-transparent border-r-transparent border-t-[#1e293b]" />
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        });
                                    })()}
                                </div>
                            );
                        })()}
                        </div>

                        <div className="w-full space-y-3">
                            {categories.map(category => {
                                const categoryWeight = category.apps.reduce((s, a) => s + a.weight, 0);
                                const categoryPercent = Math.round((categoryWeight / GLOBAL_TOTAL) * 100);
                                const expanded = isCategoryExpanded(category.name);
                                return (
                                    <div key={category.name} className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
                                        {/* ── Group Header — click to collapse/expand ── */}
                                        <div
                                            className="bg-card-secondary/30 px-5 py-4 flex items-center justify-between border-b border-border cursor-pointer select-none hover:bg-card-secondary/50 transition-colors"
                                            onClick={() => toggleCategory(category.name)}
                                        >
                                            <div className="flex items-center gap-3">
                                                <div className={cn(
                                                    "transition-transform duration-200",
                                                    expanded ? "rotate-0" : "-rotate-90"
                                                )}>
                                                    <ChevronDown size={14} className="text-text-muted" />
                                                </div>
                                                <Database size={14} className="text-blue-600" />
                                                <span className="text-[11px] font-black text-text-primary tracking-widest">{category.name}</span>
                                                <span className="text-[9px] font-bold text-text-muted opacity-60">{category.apps.length} apps</span>
                                            </div>
                                            <div className="flex items-center gap-4" onClick={e => e.stopPropagation()}>
                                                <span className="text-xs font-black text-blue-600 dark:text-blue-400">{categoryPercent}%</span>
                                                <input
                                                    type="range"
                                                    min="1" max="100"
                                                    className="w-32 accent-blue-600 h-1 bg-card-secondary border border-border rounded-lg"
                                                    value={categoryPercent}
                                                    onChange={(e) => handleCategoryPercentageChange(category.name, parseInt(e.target.value))}
                                                />
                                            </div>
                                        </div>
                                        {/* ── Apps Grid — shown when expanded ── */}
                                        {expanded && (
                                            <div className="p-6 grid gap-4 grid-cols-1 lg:grid-cols-2 animate-in fade-in slide-in-from-top-2 duration-200">
                                                {category.apps.map(app => {
                                                    const appPercent = categoryWeight > 0 ? Math.round((app.weight / categoryWeight) * 100) : 0;
                                                    return (
                                                        <div key={app.domain} className="bg-card-secondary/20 border border-border rounded-xl p-4 space-y-3">
                                                            <div className="flex justify-between items-center bg-card mb-2 -mx-4 -mt-4 p-3 border-b border-border/50 rounded-t-xl">
                                                                <div className="flex items-center gap-2 truncate">
                                                                    <Favicon domain={app.domain} size={14} />
                                                                    <span className="text-[10px] font-black text-text-primary truncate">{app.domain}</span>
                                                                </div>
                                                                <span className="text-[10px] font-black text-blue-600">{appPercent}%</span>
                                                            </div>
                                                            <input
                                                                type="range"
                                                                min="0" max="100"
                                                                value={appPercent}
                                                                onChange={(e) => handleAppPercentageChange(category.name, app.domain, parseInt(e.target.value))}
                                                                className="w-full accent-blue-600 h-1 bg-card border border-border rounded-lg"
                                                            />
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>

                        {/* ── Application SLA & Performance Thresholds ─────────────────────────────── */}
                        <div className="pt-8 border-t border-border/50">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                                <div className="flex items-center gap-3">
                                    <div className="p-2 bg-blue-600/10 rounded-lg text-blue-600 dark:text-blue-400 font-bold">
                                        <Activity size={24} />
                                    </div>
                                    <div>
                                        <h2 className="text-lg font-black text-text-primary tracking-tight">Application SLA & Latency Thresholds</h2>
                                        <p className="text-[10px] font-bold text-text-muted tracking-widest mt-0.5 opacity-70">
                                            Configure latency, server TTFB, and error rate triggers for live telemetry and dashboard color grading
                                        </p>
                                    </div>
                                </div>

                                {/* Quick Presets */}
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-[9px] font-black uppercase tracking-widest text-text-muted mr-1">Presets:</span>
                                    <button
                                        type="button"
                                        onClick={() => setTrafficThresholds({ good_latency_ms: 25, degraded_latency_ms: 80, critical_latency_ms: 150, ttfb_warning_ms: 50, error_rate_warning_pct: 1 })}
                                        className="px-2.5 py-1.5 bg-card-secondary hover:bg-card-hover border border-border rounded-lg text-[9.5px] font-black uppercase tracking-wider text-text-primary transition-all flex items-center gap-1 shadow-sm"
                                        title="Strict LAN / Campus preset"
                                    >
                                        🚀 Campus
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setTrafficThresholds({ good_latency_ms: 80, degraded_latency_ms: 200, critical_latency_ms: 350, ttfb_warning_ms: 150, error_rate_warning_pct: 5 })}
                                        className="px-2.5 py-1.5 bg-card-secondary hover:bg-card-hover border border-border rounded-lg text-[9.5px] font-black uppercase tracking-wider text-blue-400 transition-all flex items-center gap-1 shadow-sm"
                                        title="Standard SD-WAN Enterprise preset"
                                    >
                                        🌐 SD-WAN
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setTrafficThresholds({ good_latency_ms: 150, degraded_latency_ms: 350, critical_latency_ms: 600, ttfb_warning_ms: 250, error_rate_warning_pct: 10 })}
                                        className="px-2.5 py-1.5 bg-card-secondary hover:bg-card-hover border border-border rounded-lg text-[9.5px] font-black uppercase tracking-wider text-purple-400 transition-all flex items-center gap-1 shadow-sm"
                                        title="Global / Inter-Cloud WAN preset"
                                    >
                                        🌍 Global
                                    </button>
                                </div>
                            </div>

                            <div className="space-y-6">
                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
                                    {/* Good Latency */}
                                    <div className="space-y-1.5">
                                        <div className="flex items-center gap-1.5 pl-1">
                                            <CheckCircle2 size={12} className="text-emerald-400" />
                                            <label className="text-[9px] font-black text-text-muted uppercase tracking-widest">Optimal Latency</label>
                                        </div>
                                        <div className="relative group">
                                            <input
                                                type="number"
                                                min="1"
                                                max="5000"
                                                value={trafficThresholds.good_latency_ms ?? ''}
                                                onChange={e => {
                                                    const raw = e.target.value;
                                                    setTrafficThresholds(prev => ({ ...prev, good_latency_ms: raw === '' ? ('' as any) : Number(raw) }));
                                                }}
                                                onBlur={() => {
                                                    setTrafficThresholds(prev => {
                                                        const current = Number(prev.good_latency_ms);
                                                        const clamped = isNaN(current) || current <= 0 ? 80 : Math.max(1, Math.min(5000, current));
                                                        return { ...prev, good_latency_ms: clamped };
                                                    });
                                                }}
                                                className="w-full bg-card-secondary border border-border text-text-primary rounded-xl px-3 py-2.5 text-xs font-black outline-none focus:ring-1 focus:ring-emerald-500 transition-all shadow-inner"
                                            />
                                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[9px] font-black text-text-muted opacity-40">MS</span>
                                        </div>
                                    </div>

                                    {/* Degraded Latency */}
                                    <div className="space-y-1.5">
                                        <div className="flex items-center gap-1.5 pl-1">
                                            <AlertCircle size={12} className="text-amber-400" />
                                            <label className="text-[9px] font-black text-text-muted uppercase tracking-widest">Warning Latency</label>
                                        </div>
                                        <div className="relative group">
                                            <input
                                                type="number"
                                                min="1"
                                                max="5000"
                                                value={trafficThresholds.degraded_latency_ms ?? ''}
                                                onChange={e => {
                                                    const raw = e.target.value;
                                                    setTrafficThresholds(prev => ({ ...prev, degraded_latency_ms: raw === '' ? ('' as any) : Number(raw) }));
                                                }}
                                                onBlur={() => {
                                                    setTrafficThresholds(prev => {
                                                        const current = Number(prev.degraded_latency_ms);
                                                        const clamped = isNaN(current) || current <= 0 ? 200 : Math.max(1, Math.min(5000, current));
                                                        return { ...prev, degraded_latency_ms: clamped };
                                                    });
                                                }}
                                                className="w-full bg-card-secondary border border-border text-text-primary rounded-xl px-3 py-2.5 text-xs font-black outline-none focus:ring-1 focus:ring-amber-500 transition-all shadow-inner"
                                            />
                                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[9px] font-black text-text-muted opacity-40">MS</span>
                                        </div>
                                    </div>

                                    {/* Critical Latency */}
                                    <div className="space-y-1.5">
                                        <div className="flex items-center gap-1.5 pl-1">
                                            <Shield size={12} className="text-red-400" />
                                            <label className="text-[9px] font-black text-text-muted uppercase tracking-widest">Critical Latency</label>
                                        </div>
                                        <div className="relative group">
                                            <input
                                                type="number"
                                                min="1"
                                                max="10000"
                                                value={trafficThresholds.critical_latency_ms ?? ''}
                                                onChange={e => {
                                                    const raw = e.target.value;
                                                    setTrafficThresholds(prev => ({ ...prev, critical_latency_ms: raw === '' ? ('' as any) : Number(raw) }));
                                                }}
                                                onBlur={() => {
                                                    setTrafficThresholds(prev => {
                                                        const current = Number(prev.critical_latency_ms);
                                                        const clamped = isNaN(current) || current <= 0 ? 350 : Math.max(1, Math.min(10000, current));
                                                        return { ...prev, critical_latency_ms: clamped };
                                                    });
                                                }}
                                                className="w-full bg-card-secondary border border-border text-text-primary rounded-xl px-3 py-2.5 text-xs font-black outline-none focus:ring-1 focus:ring-red-500 transition-all shadow-inner"
                                            />
                                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[9px] font-black text-text-muted opacity-40">MS</span>
                                        </div>
                                    </div>

                                    {/* TTFB Warning */}
                                    <div className="space-y-1.5">
                                        <div className="flex items-center gap-1.5 pl-1">
                                            <Server size={12} className="text-purple-400" />
                                            <label className="text-[9px] font-black text-text-muted uppercase tracking-widest">TTFB Warning</label>
                                        </div>
                                        <div className="relative group">
                                            <input
                                                type="number"
                                                min="1"
                                                max="10000"
                                                value={trafficThresholds.ttfb_warning_ms ?? ''}
                                                onChange={e => {
                                                    const raw = e.target.value;
                                                    setTrafficThresholds(prev => ({ ...prev, ttfb_warning_ms: raw === '' ? ('' as any) : Number(raw) }));
                                                }}
                                                onBlur={() => {
                                                    setTrafficThresholds(prev => {
                                                        const current = Number(prev.ttfb_warning_ms);
                                                        const clamped = isNaN(current) || current <= 0 ? 150 : Math.max(1, Math.min(10000, current));
                                                        return { ...prev, ttfb_warning_ms: clamped };
                                                    });
                                                }}
                                                className="w-full bg-card-secondary border border-border text-text-primary rounded-xl px-3 py-2.5 text-xs font-black outline-none focus:ring-1 focus:ring-purple-500 transition-all shadow-inner"
                                            />
                                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[9px] font-black text-text-muted opacity-40">MS</span>
                                        </div>
                                    </div>

                                    {/* Error Rate Warning */}
                                    <div className="space-y-1.5">
                                        <div className="flex items-center gap-1.5 pl-1">
                                            <AlertTriangle size={12} className="text-rose-400" />
                                            <label className="text-[9px] font-black text-text-muted uppercase tracking-widest">Error Rate SLA</label>
                                        </div>
                                        <div className="relative group">
                                            <input
                                                type="number"
                                                min="0.1"
                                                max="100"
                                                step="0.5"
                                                value={trafficThresholds.error_rate_warning_pct ?? ''}
                                                onChange={e => {
                                                    const raw = e.target.value;
                                                    setTrafficThresholds(prev => ({ ...prev, error_rate_warning_pct: raw === '' ? ('' as any) : Number(raw) }));
                                                }}
                                                onBlur={() => {
                                                    setTrafficThresholds(prev => {
                                                        const current = Number(prev.error_rate_warning_pct);
                                                        const clamped = isNaN(current) || current <= 0 ? 5 : Math.max(0.1, Math.min(100, current));
                                                        return { ...prev, error_rate_warning_pct: clamped };
                                                    });
                                                }}
                                                className="w-full bg-card-secondary border border-border text-text-primary rounded-xl px-3 py-2.5 text-xs font-black outline-none focus:ring-1 focus:ring-rose-500 transition-all shadow-inner"
                                            />
                                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[9px] font-black text-text-muted opacity-40">%</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Logic Explanation Box */}
                                <div className="p-4 bg-blue-600/5 border border-blue-500/20 rounded-xl space-y-2.5">
                                    <div className="flex items-center gap-2 text-blue-500 dark:text-blue-400">
                                        <Info size={14} />
                                        <span className="text-[10px] font-black uppercase tracking-widest">SLA Trigger Logic</span>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[10px]">
                                        <div className="flex items-center gap-2">
                                            <div className="w-2 h-2 rounded-full bg-emerald-400" />
                                            <span className="font-bold text-text-secondary">Optimal RTT:</span>
                                            <span className="text-text-muted">Round-trip latency &lt; <span className="text-text-primary font-black">{trafficThresholds.good_latency_ms} ms</span> (Green)</span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <div className="w-2 h-2 rounded-full bg-purple-400" />
                                            <span className="font-bold text-text-secondary">Server TTFB:</span>
                                            <span className="text-text-muted">Warning if backend processing &ge; <span className="text-text-primary font-black">{trafficThresholds.ttfb_warning_ms} ms</span></span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <div className="w-2 h-2 rounded-full bg-amber-400" />
                                            <span className="font-bold text-text-secondary">Warning RTT:</span>
                                            <span className="text-text-muted">Round-trip latency between <span className="text-text-primary font-black">{trafficThresholds.good_latency_ms} ms</span> and <span className="text-text-primary font-black">{trafficThresholds.critical_latency_ms} ms</span> (Amber)</span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <div className="w-2 h-2 rounded-full bg-rose-400" />
                                            <span className="font-bold text-text-secondary">Error Rate SLA:</span>
                                            <span className="text-text-muted">Warning if failure rate &ge; <span className="text-text-primary font-black">{trafficThresholds.error_rate_warning_pct}%</span></span>
                                        </div>
                                        <div className="flex items-center gap-2 md:col-span-2">
                                            <div className="w-2 h-2 rounded-full bg-red-400" />
                                            <span className="font-bold text-text-secondary">Critical RTT:</span>
                                            <span className="text-text-muted">Round-trip latency &ge; <span className="text-text-primary font-black">{trafficThresholds.critical_latency_ms} ms</span> (Red badge)</span>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex justify-end pt-2">
                                    <button
                                        type="button"
                                        onClick={saveTrafficThresholds}
                                        disabled={saving}
                                        className="px-8 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-[10px] font-black tracking-[0.2em] transition-all flex items-center gap-2 shadow-lg shadow-blue-900/40 disabled:opacity-50"
                                    >
                                        {saving ? <RefreshCw size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                                        {saving ? 'SAVING...' : 'SAVE SLA THRESHOLDS'}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {activeTab === 'maintenance' && (
                    <div className="bg-card border border-border rounded-2xl p-8 shadow-sm space-y-8">
                        <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-blue-600/10 rounded-lg text-blue-600 dark:text-blue-400 font-bold">
                                    <RefreshCw size={24} className={(upgrading || checkingVersion) ? "animate-spin" : ""} />
                                </div>
                                <div>
                                    <h2 className="text-lg font-black text-text-primary tracking-tight">System Maintenance</h2>
                                    <p className="text-[10px] font-bold text-text-muted tracking-widest mt-0.5 opacity-70">Update system logic and engine</p>
                                </div>
                            </div>
                            <button
                                onClick={checkAllPeersVersions}
                                disabled={checkingVersion || upgrading}
                                title="Bypass cache and check Docker Hub immediately for new versions"
                                className="px-3.5 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider bg-card-secondary hover:bg-card-hover border border-border text-text-muted hover:text-text-primary transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                            >
                                <RefreshCw size={12} className={cn(checkingVersion && "animate-spin text-blue-400")} />
                                {checkingVersion ? 'Checking...' : 'Check New Version'}
                            </button>
                        </div>

                        {status?.dockerReady === false && (
                            <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-2xl flex items-start gap-3 text-amber-500">
                                <AlertTriangle size={20} className="shrink-0 mt-0.5" />
                                <div className="space-y-1">
                                    <h4 className="text-xs font-black tracking-wider uppercase">Docker Socket Not Mounted</h4>
                                    <p className="text-[11px] opacity-90 leading-relaxed text-text-primary">
                                        The Docker socket (<code className="bg-black/30 px-1 py-0.5 rounded font-mono text-[10px]">/var/run/docker.sock</code>) is not mounted into this container. Self-upgrade and stack redeploy are disabled.
                                    </p>
                                    <p className="text-[10px] font-mono opacity-80 text-amber-400">
                                        To enable 1-click self-upgrade, add <code className="bg-black/30 px-1 py-0.5 rounded">- /var/run/docker.sock:/var/run/docker.sock</code> under <code className="bg-black/30 px-1 py-0.5 rounded">volumes:</code> in your docker-compose.yml.
                                    </p>
                                </div>
                            </div>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-4">
                                <div className="flex justify-between items-center p-4 bg-card-secondary/50 rounded-xl border border-border">
                                    <span className="text-[10px] text-text-muted font-black tracking-widest">Current Version</span>
                                    <span className="text-sm font-mono text-blue-600 font-bold">{status?.current}</span>
                                </div>
                                <div className="flex justify-between items-center p-4 bg-card-secondary/50 rounded-xl border border-border">
                                    <span className="text-[10px] text-text-muted font-black tracking-widest">{status?.channel?.startsWith("v3") ? "Latest v3 Build" : status?.channel === "v2" ? "Latest v2 Build" : "Latest Stable"}</span>
                                    <span className="text-sm font-mono text-green-600 font-bold">{status?.latest}</span>
                                </div>
                            </div>

                            <div className="bg-blue-600/5 border border-blue-500/20 rounded-2xl p-6 flex flex-col justify-between gap-4">
                                <p className="text-[11px] font-bold text-text-primary leading-relaxed">
                                    {status?.updateAvailable
                                        ? `A newer build (${status.latest}) is available on Docker Hub and ready to pull.`
                                        : (status?.channel?.startsWith("v3") || status?.channel === "v2")
                                            ? `Your system is currently running the latest development build (${status?.current}) on branch ${status?.channel}.`
                                            : "Your system is currently running the latest stable release of the Stigix platform."}
                                </p>
                                <div className="flex flex-col sm:flex-row gap-3">
                                    <button
                                        onClick={() => handleUpgrade(false)}
                                        disabled={upgrading || !status?.updateAvailable || status?.dockerReady === false}
                                        title={status?.dockerReady === false ? "Docker socket not mounted" : undefined}
                                        className={cn(
                                            "flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-[10px] font-black tracking-[0.2em] transition-all",
                                            (upgrading || !status?.updateAvailable || status?.dockerReady === false)
                                                ? "bg-card-secondary text-text-muted border border-border cursor-not-allowed"
                                                : "bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-900/40"
                                        )}
                                    >
                                        {upgrading ? <RefreshCw className="animate-spin" size={14} /> : (status?.updateAvailable ? <Download size={14} /> : <CheckCircle2 size={14} className="text-green-500" />)}
                                        {upgrading ? 'Upgrading...' : (status?.updateAvailable ? `Update To ${status?.latest || 'Latest'}` : 'Up to Date')}
                                    </button>
                                    <button
                                        onClick={() => handleUpgrade(true)}
                                        disabled={upgrading || status?.dockerReady === false}
                                        title={status?.dockerReady === false ? "Docker socket not mounted" : "Force docker pull of latest image and recreate container even if current version matches"}
                                        className="px-4 py-3 bg-card-secondary hover:bg-card-hover border border-border rounded-xl text-[10px] font-black tracking-widest text-text-muted hover:text-text-primary transition-all flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                        <RefreshCw size={12} className={cn(upgrading && "animate-spin text-blue-400")} />
                                        Force Pull
                                    </button>
                                    <button
                                        onClick={handlePruneImages}
                                        disabled={upgrading || isPruning || status?.dockerReady === false}
                                        title={status?.dockerReady === false ? "Docker socket not mounted" : "Clean up unused and dangling Docker images to reclaim host disk space"}
                                        className="px-4 py-3 bg-card-secondary hover:bg-card-hover border border-border rounded-xl text-[10px] font-black tracking-widest text-text-muted hover:text-text-primary transition-all flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                        <Trash2 size={12} className={cn(isPruning && "animate-spin text-amber-400")} />
                                        {isPruning ? 'Pruning...' : 'Prune Images'}
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Live Local Upgrade Progress Banner if modal is minimized/closed */}
                        {upgrading && !upgradeModal.open && (
                            <div className="p-4 bg-blue-500/10 border border-blue-500/30 rounded-2xl flex items-center justify-between gap-4 animate-in fade-in">
                                <div className="flex items-center gap-3">
                                    <div className="p-2 bg-blue-500/20 text-blue-400 rounded-xl">
                                        <RefreshCw size={16} className="animate-spin" />
                                    </div>
                                    <div>
                                        <p className="text-xs font-black text-blue-300">
                                            Local system upgrade running in background ({upgradeModal.version || status?.latest || 'latest'})
                                        </p>
                                        <p className="text-[11px] font-mono text-text-muted mt-0.5">
                                            {upgradeModal.phase === 'pulling' ? 'Phase 1/4: Pulling Docker image...' :
                                             upgradeModal.phase === 'restarting' ? 'Phase 2/4: Recreating container...' :
                                             upgradeModal.phase === 'reconnecting' ? 'Phase 3/4: Awaiting healthcheck...' :
                                             'Phase 4/4: Finalizing update...'}
                                        </p>
                                    </div>
                                </div>
                                <button
                                    onClick={() => setUpgradeModal(prev => ({ ...prev, open: true }))}
                                    className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-black tracking-wider uppercase transition-all shadow-md cursor-pointer shrink-0"
                                >
                                    View Live Logs →
                                </button>
                            </div>
                        )}

                        {upgrading && upgradeStatus && (
                            <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <span className="text-[10px] font-black tracking-widest text-blue-500 flex items-center gap-2">
                                        <span className="w-2 h-2 rounded-full bg-blue-500 animate-ping" />
                                        Upgrade Monitor ({upgradeStatus.stage?.toUpperCase() || 'RUNNING'})
                                    </span>
                                    <span className="text-[10px] font-mono opacity-50">{upgradeStatus.logs.length} events logged</span>
                                </div>
                                {upgradeStatus.stage === 'restarting' && (
                                    <div className="p-3 bg-blue-500/10 border border-blue-500/30 rounded-xl flex items-center gap-3 text-xs text-blue-300">
                                        <RefreshCw size={14} className="animate-spin text-blue-400 shrink-0" />
                                        <span>Ephemeral updater active. Container recreation in progress — the UI will automatically reconnect once healthy...</span>
                                    </div>
                                )}
                                <div className="bg-background dark:bg-black/20 rounded-2xl border border-border p-4 h-64 overflow-y-auto font-mono text-[10px] text-text-secondary dark:text-text-muted leading-relaxed scrollbar-thin scrollbar-thumb-border shadow-inner">
                                    {upgradeStatus.logs.map((log, i) => (
                                        <div key={i} className="mb-1 opacity-80">{log}</div>
                                    ))}
                                    <div className="animate-pulse inline-block w-1.5 h-3 bg-blue-600 ml-1" />
                                </div>
                            </div>
                        )}

                        {/* Leader-Orchestrated Fleet Nodes Maintenance Card */}
                        {registryStatus?.mode === 'leader' && (
                            <div className="pt-8 border-t border-border/50 space-y-6">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 bg-purple-600/10 rounded-lg text-purple-400 font-bold">
                                            <Users size={24} />
                                        </div>
                                        <div>
                                            <h2 className="text-lg font-black text-text-primary tracking-tight">Fleet Nodes Maintenance</h2>
                                            <p className="text-[10px] font-bold text-text-muted tracking-widest mt-0.5 opacity-70">
                                                Manage and upgrade remote Stigix instances registered with this Leader
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button
                                            onClick={checkAllPeersVersions}
                                            disabled={checkingVersion}
                                            className="px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider bg-card-secondary hover:bg-card-hover border border-border text-text-muted hover:text-text-primary transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                                        >
                                            <RefreshCw size={11} className={cn(checkingVersion && "animate-spin text-purple-400")} />
                                            Check Fleet Updates
                                        </button>
                                        {remoteFleetNodes.length > 0 && (
                                            <button
                                                onClick={handleUpgradeAllRemoteNodes}
                                                disabled={activeUpgradingNodes.length > 0}
                                                className={cn(
                                                    "px-3.5 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 border shadow-sm cursor-pointer",
                                                    activeUpgradingNodes.length > 0
                                                        ? "bg-purple-600/30 border-purple-500/40 text-purple-300 cursor-not-allowed"
                                                        : "bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white border-purple-500/40 shadow-purple-900/40 hover:shadow-purple-700/50"
                                                )}
                                            >
                                                {activeUpgradingNodes.length > 0 ? (
                                                    <>
                                                        <RefreshCw size={11} className="animate-spin text-purple-300" />
                                                        Upgrading Fleet ({activeUpgradingNodes.length}/{remoteFleetNodes.length})...
                                                    </>
                                                ) : (
                                                    <>
                                                        <Zap size={11} className="text-amber-300 fill-amber-300" />
                                                        Upgrade All Remote Nodes ({remoteFleetNodes.length})
                                                    </>
                                                )}
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {/* Floating Live Banner if modal was closed during active upgrade */}
                                {activeUpgradingNodes.length > 0 && !remoteUpgradeModal.open && (
                                    <div className="p-4 bg-purple-500/10 border border-purple-500/30 rounded-2xl flex items-center justify-between gap-4 animate-in fade-in">
                                        <div className="flex items-center gap-3">
                                            <div className="p-2 bg-purple-500/20 text-purple-400 rounded-xl">
                                                <RefreshCw size={16} className="animate-spin" />
                                            </div>
                                            <div>
                                                <p className="text-xs font-black text-purple-300">
                                                    Fleet upgrade in progress: <strong>{activeUpgradingNodes.length} node{activeUpgradingNodes.length > 1 ? 's' : ''}</strong> active
                                                </p>
                                                <div className="flex flex-wrap gap-2 mt-1">
                                                    {activeUpgradingNodes.map(([pId, st]) => (
                                                        <button
                                                            key={pId}
                                                            onClick={() => openTerminalForPeer(pId)}
                                                            className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-purple-950/60 hover:bg-purple-900/80 border border-purple-500/30 text-purple-300 flex items-center gap-1.5 transition-colors cursor-pointer"
                                                        >
                                                            <span>{pId}:</span>
                                                            <span className="text-white">
                                                                {st.phase === 'pulling' ? '1/3 Pulling' : st.phase === 'restarting' ? '2/3 Restarting' : '3/3 Reconnecting'}
                                                            </span>
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                        <button
                                            onClick={() => {
                                                const firstActive = activeUpgradingNodes[0];
                                                if (firstActive) openTerminalForPeer(firstActive[0]);
                                            }}
                                            className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-black tracking-wider uppercase transition-all shadow-md cursor-pointer shrink-0"
                                        >
                                            View Live Terminal →
                                        </button>
                                    </div>
                                )}

                                {!remoteFleetNodes.length ? (
                                    <div className="p-8 text-center bg-card-secondary/20 border border-border rounded-2xl">
                                        <p className="text-xs text-text-muted font-bold">No remote nodes currently registered with this Leader.</p>
                                    </div>
                                ) : (
                                    <div className="overflow-hidden border border-border rounded-2xl bg-card">
                                        <table className="w-full text-left">
                                            <thead>
                                                <tr className="border-b border-border/50 bg-card-secondary/30">
                                                    <th className="py-3 px-5 text-[9px] font-black text-text-muted uppercase tracking-[0.2em]">Node</th>
                                                    <th className="py-3 px-5 text-[9px] font-black text-text-muted uppercase tracking-[0.2em]">IP Address</th>
                                                    <th className="py-3 px-5 text-[9px] font-black text-text-muted uppercase tracking-[0.2em]">Installed Build</th>
                                                    <th className="py-3 px-5 text-[9px] font-black text-text-muted uppercase tracking-[0.2em]">Docker Hub Status</th>
                                                    <th className="py-3 px-5 text-[9px] font-black text-text-muted uppercase tracking-[0.2em] text-right">Action</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {remoteFleetNodes.map((inst: any) => {
                                                    const peerProgress = fleetUpgradingPeers[inst.instance_id];
                                                    const isPeerUpgrading = peerProgress && ['pulling', 'restarting', 'reconnecting'].includes(peerProgress.phase);

                                                    return (
                                                        <tr key={inst.instance_id} className="border-b border-border/20 last:border-0 hover:bg-card-hover/40 transition-colors">
                                                            <td className="py-3.5 px-5 font-black text-xs text-text-primary flex items-center gap-2">
                                                                <Server size={14} className="text-purple-400" />
                                                                {inst.instance_id}
                                                            </td>
                                                            <td className="py-3.5 px-5 font-mono text-[10px] text-text-muted">{inst.ip_private}</td>
                                                            <td className="py-3.5 px-5 font-mono text-xs text-blue-400 font-bold">
                                                                {peerMaintStatus[inst.instance_id]?.current || inst.meta?.version || 'v2'}
                                                            </td>
                                                            <td className="py-3.5 px-5">
                                                                {isPeerUpgrading ? (
                                                                    <span className="inline-flex items-center gap-1.5 text-[9px] font-black text-purple-400 bg-purple-500/10 px-2 py-0.5 rounded-full border border-purple-500/30 animate-pulse">
                                                                        <RefreshCw size={9} className="animate-spin" />
                                                                        Upgrading in background
                                                                    </span>
                                                                ) : peerProgress?.phase === 'complete' ? (
                                                                    <span className="inline-flex items-center gap-1 text-[9px] font-black text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/30">
                                                                        <CheckCircle2 size={10} /> Upgraded to {peerProgress.targetVersion || 'latest'}
                                                                    </span>
                                                                ) : peerProgress?.phase === 'failed' ? (
                                                                    <span className="inline-flex items-center gap-1 text-[9px] font-black text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded-full border border-rose-500/30">
                                                                        <AlertCircle size={10} /> Upgrade failed
                                                                    </span>
                                                                ) : peerMaintStatus[inst.instance_id]?.updateAvailable ? (
                                                                    <span className="inline-flex items-center gap-1.5 text-[9px] font-black text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
                                                                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-ping" />
                                                                        Update: {peerMaintStatus[inst.instance_id]?.latest}
                                                                    </span>
                                                                ) : peerMaintStatus[inst.instance_id]?.current ? (
                                                                    <span className="inline-flex items-center gap-1 text-[9px] font-bold text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                                                                        <CheckCircle2 size={10} /> Up to date
                                                                    </span>
                                                                ) : (
                                                                    <span className="text-[10px] text-text-muted italic">Checking...</span>
                                                                )}
                                                            </td>
                                                            <td className="py-3.5 px-5 text-right">
                                                                {peerMaintStatus[inst.instance_id]?.dockerReady === false ? (
                                                                    <span className="text-[9px] font-bold text-rose-400 bg-rose-500/10 px-2 py-1 rounded border border-rose-500/20">
                                                                        No Docker Sock
                                                                    </span>
                                                                ) : peerProgress?.phase === 'pulling' ? (
                                                                    <button
                                                                        onClick={() => openTerminalForPeer(inst.instance_id)}
                                                                        className="px-3 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-wider bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 border border-purple-500/40 flex items-center gap-1.5 shadow-sm ml-auto cursor-pointer"
                                                                        title="Phase 1: Downloading Docker image layers. Click for live console."
                                                                    >
                                                                        <RefreshCw size={11} className="animate-spin text-purple-400" />
                                                                        1/3 Pulling...
                                                                    </button>
                                                                ) : peerProgress?.phase === 'restarting' ? (
                                                                    <button
                                                                        onClick={() => openTerminalForPeer(inst.instance_id)}
                                                                        className="px-3 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-wider bg-cyan-600/20 hover:bg-cyan-600/30 text-cyan-300 border border-cyan-500/40 flex items-center gap-1.5 shadow-sm ml-auto cursor-pointer"
                                                                        title="Phase 2: Stopping & recreating container. Click for live console."
                                                                    >
                                                                        <Cpu size={11} className="animate-pulse text-cyan-400" />
                                                                        2/3 Restarting...
                                                                    </button>
                                                                ) : peerProgress?.phase === 'reconnecting' ? (
                                                                    <button
                                                                        onClick={() => openTerminalForPeer(inst.instance_id)}
                                                                        className="px-3 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-wider bg-amber-600/20 hover:bg-amber-600/30 text-amber-300 border border-amber-500/40 flex items-center gap-1.5 shadow-sm ml-auto cursor-pointer"
                                                                        title={`Phase 3: Waiting for remote healthcheck (attempt ${peerProgress.reconnectAttempts}). Click for live console.`}
                                                                    >
                                                                        <Radio size={11} className="animate-pulse text-amber-400" />
                                                                        3/3 Reconnecting...
                                                                    </button>
                                                                ) : peerProgress?.phase === 'complete' ? (
                                                                    <button
                                                                        onClick={() => openTerminalForPeer(inst.instance_id)}
                                                                        className="px-3 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-wider bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 flex items-center gap-1.5 shadow-sm ml-auto cursor-pointer"
                                                                        title="Upgrade successful. Click to view terminal logs."
                                                                    >
                                                                        <CheckCircle2 size={11} className="text-emerald-400" />
                                                                        Upgraded!
                                                                    </button>
                                                                ) : peerProgress?.phase === 'failed' ? (
                                                                    <button
                                                                        onClick={() => handleRemotePeerUpgrade(inst.instance_id, inst.ip_private)}
                                                                        className="px-3 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-wider bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-500/40 flex items-center gap-1.5 shadow-sm ml-auto cursor-pointer"
                                                                        title={`Failed: ${peerProgress.error || 'Error'}. Click to retry.`}
                                                                    >
                                                                        <AlertCircle size={11} className="text-rose-400" />
                                                                        Retry Upgrade
                                                                    </button>
                                                                ) : (
                                                                    <button
                                                                        onClick={() => handleRemotePeerUpgrade(inst.instance_id, inst.ip_private)}
                                                                        className={cn(
                                                                            "px-3 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 border shadow-sm ml-auto cursor-pointer",
                                                                            peerMaintStatus[inst.instance_id]?.updateAvailable
                                                                                ? "bg-blue-600 hover:bg-blue-500 text-white border-blue-500/30 shadow-blue-900/30"
                                                                                : "bg-card-secondary hover:bg-card-hover border-border text-text-muted hover:text-text-primary"
                                                                        )}
                                                                    >
                                                                        <Download size={11} />
                                                                        {peerMaintStatus[inst.instance_id]?.updateAvailable ? "Upgrade Node" : "Force Upgrade"}
                                                                    </button>
                                                                )}
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>
                        )}

                        <div className="pt-8 border-t border-border/50">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="bg-card border border-border rounded-2xl p-8 shadow-sm space-y-6">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 bg-amber-600/10 rounded-lg text-amber-600 font-bold">
                                            <Terminal size={24} />
                                        </div>
                                        <div>
                                            <h2 className="text-lg font-black text-text-primary tracking-tight">Service Restart</h2>
                                            <p className="text-[10px] font-bold text-text-muted tracking-widest mt-0.5 opacity-70">Soft reload of internal components</p>
                                        </div>
                                    </div>
                                    <p className="text-xs text-text-muted font-bold italic opacity-60">Memory cleanup and internal state reset. Fast completion.</p>
                                    <button
                                        onClick={() => handleRestart('restart')}
                                        disabled={upgrading}
                                        className="w-full py-4 bg-card-secondary hover:bg-card-hover border border-border rounded-xl text-[10px] font-black tracking-widest transition-all shadow-sm"
                                    >
                                        <RefreshCw size={16} className="inline mr-2" />
                                        Restart Containers
                                    </button>
                                </div>

                                <div className="bg-card border border-border rounded-2xl p-8 shadow-sm space-y-6">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 bg-red-600/10 rounded-lg text-red-600 font-bold">
                                            <Cpu size={24} />
                                        </div>
                                        <div>
                                            <h2 className="text-lg font-black text-text-primary tracking-tight">System Redeploy</h2>
                                            <p className="text-[10px] font-bold text-text-muted tracking-widest mt-0.5 opacity-70">Full stack container recreation</p>
                                        </div>
                                    </div>
                                    <p className="text-xs text-text-muted font-bold italic opacity-60">Applies docker-compose and environment changes. Temporary downtime.</p>
                                    <button
                                        onClick={() => handleRestart('redeploy')}
                                        disabled={upgrading || status?.dockerReady === false}
                                        className="w-full py-4 bg-red-600/10 hover:bg-red-600/20 border border-red-500/30 text-red-600 rounded-xl text-[10px] font-black tracking-widest transition-all shadow-sm"
                                    >
                                        <Power size={16} className="inline mr-2" />
                                        Redepoy Stack
                                    </button>
                                </div>
                            </div>
                        </div>

                        <div className="pt-8 border-t border-border/50">
                            <div className="flex items-center gap-3 mb-8">
                                <div className="p-2 bg-green-600/10 rounded-lg text-green-600 font-bold">
                                    <Database size={24} />
                                </div>
                                <div>
                                    <h2 className="text-lg font-black text-text-primary tracking-tight">Configuration Backup</h2>
                                    <p className="text-[10px] font-bold text-text-muted tracking-widest mt-0.5 opacity-70">Import/Export system state and settings</p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <div className="space-y-4">
                                    <h3 className="text-[11px] font-black tracking-[0.2em] text-text-primary">Export Engine State</h3>
                                    <p className="text-xs text-text-muted font-bold opacity-60">Download a secure JSON bundle containing all your rules and account data.</p>
                                    <button
                                        onClick={async () => {
                                            try {
                                                const res = await apiFetch('/api/admin/config/export', { headers: { 'Authorization': `Bearer ${token}` } });
                                                if (res.ok) {
                                                    const data = await res.json();
                                                    await triggerFileDownload(data, `stigix-backup-${new Date().toISOString().split('T')[0]}.json`, 'application/json');
                                                }
                                            } catch (e) { alert('Export failed'); }
                                        }}
                                        className="px-6 py-3 bg-card-secondary hover:bg-card-hover border border-border rounded-xl text-[10px] font-black tracking-widest transition-all flex items-center gap-2"
                                    >
                                        <Download size={16} />
                                        Download Bundle
                                    </button>
                                </div>

                                <div className="space-y-4">
                                    <h3 className="text-[11px] font-black tracking-[0.2em] text-text-primary">Restore State</h3>
                                    <p className="text-xs text-text-muted font-bold opacity-60">Upload a previously exported bundle to overwrite the current system configuration.</p>
                                    <div className="flex gap-2">
                                        <input
                                            type="file"
                                            id="restore-upload"
                                            className="hidden"
                                            accept=".json"
                                            onChange={async (e) => {
                                                const file = e.target.files?.[0];
                                                if (!file || !confirm('OVERWRITE SYSTEM STATE? This action cannot be undone.')) return;
                                                const reader = new FileReader();
                                                reader.onload = async (ev) => {
                                                    try {
                                                        const bundle = JSON.parse(ev.target?.result as string);
                                                        const res = await apiFetch('/api/admin/config/import', {
                                                            method: 'POST',
                                                            headers: authHeaders,
                                                            body: JSON.stringify({ bundle })
                                                        });
                                                        if (res.ok) {
                                                            showSuccess('Restore success! Reloading...');
                                                            setTimeout(() => window.location.reload(), 2000);
                                                        }
                                                    } catch (err) { alert('Invalid file'); }
                                                };
                                                reader.readAsText(file);
                                            }}
                                        />
                                        <button
                                            onClick={() => document.getElementById('restore-upload')?.click()}
                                            className="px-6 py-3 bg-blue-600/10 hover:bg-blue-600/20 border border-blue-500/20 text-blue-600 rounded-xl text-[10px] font-black tracking-widest transition-all flex items-center gap-2"
                                        >
                                            <Upload size={16} />
                                            Restore Bundle
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {activeTab === 'system' && (
                    <div className="bg-card border border-border rounded-2xl p-8 shadow-sm space-y-10 animate-in fade-in duration-500">

                        {/* ── Sub-navigation Pills for System Info ────────────────── */}
                        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-border">
                            <div className="flex flex-wrap items-center gap-2 p-1.5 bg-card-secondary/60 border border-border/80 rounded-2xl">
                                <button
                                    onClick={() => setSystemSubTab('hardware')}
                                    className={cn(
                                        "flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black tracking-wide transition-all cursor-pointer select-none",
                                        systemSubTab === 'hardware'
                                            ? "bg-purple-600 text-white shadow-lg shadow-purple-900/30"
                                            : "text-text-muted hover:text-text-primary hover:bg-card-hover"
                                    )}
                                >
                                    <Cpu size={14} />
                                    Hardware & Performance
                                </button>
                                <button
                                    onClick={() => setSystemSubTab('persistence')}
                                    className={cn(
                                        "flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black tracking-wide transition-all cursor-pointer select-none",
                                        systemSubTab === 'persistence'
                                            ? "bg-purple-600 text-white shadow-lg shadow-purple-900/30"
                                            : "text-text-muted hover:text-text-primary hover:bg-card-hover"
                                    )}
                                >
                                    <Power size={14} />
                                    State Persistence
                                </button>
                                <button
                                    onClick={() => setSystemSubTab('interfaces')}
                                    className={cn(
                                        "flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black tracking-wide transition-all cursor-pointer select-none",
                                        systemSubTab === 'interfaces'
                                            ? "bg-purple-600 text-white shadow-lg shadow-purple-900/30"
                                            : "text-text-muted hover:text-text-primary hover:bg-card-hover"
                                    )}
                                >
                                    <Network size={14} />
                                    Interfaces & Egress
                                </button>
                                <button
                                    onClick={() => setSystemSubTab('all')}
                                    className={cn(
                                        "flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black tracking-wide transition-all cursor-pointer select-none",
                                        systemSubTab === 'all'
                                            ? "bg-purple-600 text-white shadow-lg shadow-purple-900/30"
                                            : "text-text-muted hover:text-text-primary hover:bg-card-hover"
                                    )}
                                >
                                    <Layers size={14} />
                                    All Sections
                                </button>
                            </div>
                        </div>

                        {/* ── System Version & Quick Upgrade Banner ──────────────── */}
                        <div className="rounded-2xl border border-blue-500/20 bg-gradient-to-r from-blue-900/10 via-card-secondary/40 to-card p-6 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-sm">
                            <div className="flex items-center gap-4">
                                <div className="p-3 bg-blue-600/10 rounded-xl text-blue-500 border border-blue-500/20">
                                    <RefreshCw size={22} className={upgrading ? "animate-spin" : ""} />
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h3 className="text-base font-black text-text-primary tracking-tight">Stigix Engine Version</h3>
                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-blue-500/15 text-blue-400 border border-blue-500/30">
                                            {status?.current || 'v2.1.0'}
                                        </span>
                                    </div>
                                    <p className="text-xs text-text-muted mt-1">
                                        {status?.updateAvailable
                                            ? `New version available: v${status.latest} on Docker Hub / GitHub.`
                                            : `Running latest stable release (${status?.current || 'up to date'}).`}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-3">
                                <button
                                    onClick={() => handleUpgrade(false)}
                                    disabled={upgrading || !status?.updateAvailable}
                                    className={cn(
                                        "px-5 py-2.5 rounded-xl text-xs font-black tracking-wider transition-all flex items-center gap-2 shadow-lg",
                                        (upgrading || !status?.updateAvailable)
                                            ? "bg-card-secondary text-text-muted border border-border cursor-not-allowed opacity-50"
                                            : "bg-blue-600 hover:bg-blue-500 text-white shadow-blue-900/40"
                                    )}
                                >
                                    {upgrading ? <RefreshCw className="animate-spin" size={14} /> : (status?.updateAvailable ? <Download size={14} /> : <CheckCircle2 size={14} className="text-green-500" />)}
                                    {upgrading ? 'Upgrading...' : (status?.updateAvailable ? `Update To ${status?.latest || 'Latest'}` : 'Up to Date')}
                                </button>
                                <button
                                    onClick={() => handleUpgrade(true)}
                                    disabled={upgrading}
                                    title="Force docker pull of latest image and recreate container"
                                    className="px-4 py-2.5 bg-card-secondary hover:bg-card-hover border border-border rounded-xl text-xs font-black tracking-wider text-text-muted hover:text-text-primary transition-all flex items-center gap-1.5"
                                >
                                    <RefreshCw size={12} className={cn(upgrading && "animate-spin text-blue-400")} />
                                    Force Pull
                                </button>
                                <button
                                    onClick={() => setActiveTab('maintenance')}
                                    className="px-4 py-2.5 bg-card-secondary hover:bg-card-hover border border-border rounded-xl text-xs font-black tracking-wider text-text-muted hover:text-text-primary transition-all"
                                >
                                    Manage →
                                </button>
                            </div>
                        </div>

                        {/* ── Startup Behaviour — global, prominent ──────────────── */}
                        {(systemSubTab === 'all' || systemSubTab === 'persistence') && (
                        <div className="rounded-2xl border border-border bg-card-secondary/40 overflow-hidden">
                            {/* Header strip */}
                            <div className="flex items-center gap-3 px-6 py-4 border-b border-border bg-card-secondary/60">
                                <div className="p-2 bg-indigo-500/15 rounded-lg">
                                    <Power size={18} className="text-indigo-400" />
                                </div>
                                <div>
                                    <h2 className="text-sm font-black text-text-primary tracking-tight">State Persistence</h2>
                                    <p className="text-[10px] font-bold text-text-muted tracking-[0.15em] mt-0.5 uppercase">Preserve service state across reboots</p>
                                </div>
                            </div>

                            {/* Grid */}
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-px bg-border">
                                {([
                                    {
                                        key: 'auto_restart_traffic' as const,
                                        label: 'Background Traffic',
                                        desc: 'Resumes its pre-reboot state — running stays running, stopped stays stopped.',
                                        icon: '🌐',
                                        color: 'violet',
                                        hasConfig: true,
                                        noConfigMsg: '',
                                    },
                                    {
                                        key: 'auto_restart_probes' as const,
                                        label: 'Synthetic Probes',
                                        desc: 'DEM probes resume their pre-reboot state automatically.',
                                        icon: '📊',
                                        color: 'cyan',
                                        hasConfig: true,
                                        noConfigMsg: '',
                                    },
                                    {
                                        key: 'auto_restart_custom_tcp' as const,
                                        label: 'Custom TCP Apps',
                                        desc: 'Resumes active listeners and client workloads across reboots.',
                                        icon: '⚡',
                                        color: 'indigo',
                                        hasConfig: true,
                                        noConfigMsg: '',
                                    },
                                    {
                                        key: 'auto_restart_iot' as const,
                                        label: 'IoT Simulation',
                                        desc: 'Only devices that were running before the reboot will resume.',
                                        icon: '📡',
                                        color: 'green',
                                        hasConfig: iotHasConfig,
                                        noConfigMsg: 'Configure IoT devices first',
                                    },
                                    {
                                        key: 'auto_restart_voice' as const,
                                        label: 'Voice / RTP Calls',
                                        desc: 'Resumes calls only if the simulation was active before the reboot.',
                                        icon: '📞',
                                        color: 'blue',
                                        hasConfig: voiceHasConfig,
                                        noConfigMsg: 'Add a Voice server first',
                                    },

                                ] as const).map(({ key, label, desc, icon, color, hasConfig, noConfigMsg }) => {
                                    const active = systemSettings[key];
                                    const isLoading = hasConfig === null;
                                    const isDisabled = savingSystemSettings || isLoading || hasConfig === false;

                                    const accentColor = {
                                        violet: { ring: 'group-hover:border-violet-500/40', dot: 'bg-violet-500', bg: 'bg-violet-500/10 text-violet-400' },
                                        cyan:   { ring: 'group-hover:border-cyan-500/40',   dot: 'bg-cyan-500',   bg: 'bg-cyan-500/10 text-cyan-400'   },
                                        indigo: { ring: 'group-hover:border-indigo-500/40', dot: 'bg-indigo-500', bg: 'bg-indigo-500/10 text-indigo-400' },
                                        green:  { ring: 'group-hover:border-green-500/40',  dot: 'bg-green-500',  bg: 'bg-green-500/10 text-green-400'  },
                                        blue:   { ring: 'group-hover:border-blue-500/40',   dot: 'bg-blue-500',   bg: 'bg-blue-500/10 text-blue-400'   },
                                        amber:  { ring: 'group-hover:border-amber-500/40',  dot: 'bg-amber-500',  bg: 'bg-amber-500/10 text-amber-400'  },
                                    }[color];

                                    return (
                                        <button
                                            key={key}
                                            onClick={() => !isDisabled && saveSystemSetting(key, !active)}
                                            disabled={isDisabled}
                                            className={cn(
                                                'group flex items-start gap-3 p-5 text-left w-full transition-all duration-150 bg-card',
                                                isDisabled
                                                    ? 'opacity-45 cursor-not-allowed'
                                                    : 'cursor-pointer hover:bg-card-secondary/80'
                                            )}
                                        >
                                            {/* Icon */}
                                            <span className="text-xl flex-shrink-0 mt-0.5">{icon}</span>

                                            {/* Text */}
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center justify-between gap-3">
                                                    <span className="text-[13px] font-black text-text-primary">{label}</span>
                                                    {/* Toggle pill */}
                                                    <div className={cn(
                                                        'relative w-9 h-[18px] rounded-full transition-colors duration-200 flex-shrink-0 border',
                                                        isLoading
                                                            ? 'bg-border/50 border-border animate-pulse'
                                                            : active && !isDisabled
                                                                ? cn(accentColor.dot, 'border-transparent')
                                                                : 'bg-border/40 border-border'
                                                    )}>
                                                        <span className={cn(
                                                            'absolute top-[2px] w-[14px] h-[14px] rounded-full bg-white shadow-md transition-transform duration-200',
                                                            active && !isDisabled ? 'translate-x-[18px]' : 'translate-x-[2px]'
                                                        )} />
                                                    </div>
                                                </div>
                                                <p className="text-[11px] text-text-secondary mt-1 leading-relaxed">{desc}</p>
                                                {hasConfig === false && (
                                                    <p className="mt-1.5 text-[10px] font-bold text-amber-400 flex items-center gap-1">
                                                        <span>⚠</span> {noConfigMsg}
                                                    </p>
                                                )}
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Footer note */}
                            <div className="px-6 py-3 border-t border-border bg-card-secondary/30">
                                <p className="text-[9px] font-bold text-text-muted tracking-widest uppercase">
                                    ℹ️ Services resume their pre-reboot state on next restart · Traffic toggle takes effect immediately
                                </p>
                            </div>
                        </div>
                        )}

                        {/* Network Interfaces (Moved from its own tab) */}
                        {(systemSubTab === 'all' || systemSubTab === 'interfaces') && (
                        <div className="space-y-8">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-purple-600/10 rounded-lg text-purple-600 dark:text-purple-400 font-bold">
                                    <Network size={20} />
                                </div>
                                <div>
                                    <h2 className="text-lg font-black text-text-primary tracking-tight">Network Interfaces</h2>
                                    <p className="text-[10px] font-bold text-text-muted tracking-widest mt-1 opacity-70">Physical interfaces for traffic egress</p>
                                </div>
                            </div>

                            <div className="flex flex-col gap-6">
                                <div className="flex gap-4 items-center">
                                    <input
                                        type="text"
                                        placeholder="inject interface name (e.g. eth0)..."
                                        className="flex-1 bg-card-secondary/50 border border-border text-[11px] font-black tracking-widest text-text-primary rounded-xl px-5 py-3 outline-none focus:ring-1 focus:ring-purple-500 transition-all shadow-inner"
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                const val = e.currentTarget.value.trim();
                                                if (val && !interfaces.includes(val)) {
                                                    toggleInterface(val);
                                                    e.currentTarget.value = '';
                                                }
                                            }
                                        }}
                                    />
                                    <button
                                        onClick={(e) => {
                                            const input = e.currentTarget.previousElementSibling as HTMLInputElement;
                                            const val = input.value.trim();
                                            if (val && !interfaces.includes(val)) {
                                                toggleInterface(val);
                                                input.value = '';
                                            }
                                        }}
                                        className="bg-purple-600 hover:bg-purple-500 text-white px-8 py-3 rounded-xl text-[10px] font-black tracking-[0.2em] transition-all flex items-center gap-2 shadow-lg shadow-purple-900/20"
                                    >
                                        <Plus size={16} />
                                        Register
                                    </button>
                                </div>

                                <div className="flex flex-wrap gap-2.5">
                                    {interfaces.filter(p => p.includes('*')).map(wildcardPat => (
                                        <button
                                            key={wildcardPat}
                                            onClick={() => toggleInterface(wildcardPat)}
                                            className="px-4 py-2 rounded-xl text-[10px] font-black border transition-all flex items-center gap-3 tracking-widest shadow-sm bg-cyan-500/10 border-cyan-500/30 text-cyan-400"
                                            title="Active wildcard pattern in interfaces.txt (click to remove)"
                                        >
                                            <div className="w-1.5 h-1.5 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.6)]" />
                                            <span className="font-mono">{wildcardPat}</span>
                                            <span className="opacity-70 text-[9px] uppercase">Wildcard</span>
                                            <CheckCircle2 size={12} />
                                        </button>
                                    ))}
                                    {availableInterfaces.map(iface => {
                                        const isWildcardMatched = interfaces.some(p => p.includes('*') && new RegExp('^' + p.split('*').map((s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$').test(iface));
                                        const isSelected = interfaces.includes(iface) || isWildcardMatched;
                                        return (
                                            <button
                                                key={iface}
                                                onClick={() => toggleInterface(iface)}
                                                className={cn(
                                                    "px-4 py-2 rounded-xl text-[10px] font-black border transition-all flex items-center gap-3 tracking-widest shadow-sm",
                                                    isSelected
                                                        ? "bg-purple-600/10 border-purple-500/30 text-purple-600 dark:text-purple-400"
                                                        : "bg-card-secondary/30 border-border text-text-muted hover:border-text-muted/30"
                                                )}
                                            >
                                                <div className={cn("w-1.5 h-1.5 rounded-full", isSelected ? "bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]" : "bg-text-muted/30")} />
                                                <span>{iface}</span>
                                                {isSelected && systemInfo?.interfaceIps?.[iface] && (
                                                    <span className="opacity-60 font-mono text-[9px]">{systemInfo.interfaceIps[iface]}</span>
                                                )}
                                                {isSelected && <CheckCircle2 size={12} />}
                                            </button>
                                        );
                                    })}
                                </div>

                                <div className="flex items-center justify-between gap-4 p-4 rounded-xl bg-card-secondary/30 border border-border">
                                    <div>
                                        <div className="text-xs font-black text-text-primary">Show Egress Tunnel / Interface Telemetry Badges</div>
                                        <div className="text-[10px] text-text-muted mt-0.5">
                                            Display discreet per-interface badges (e.g. <code className="font-mono text-cyan-400">uesimtun0..N</code>) across SaaS Traffic, Security Test Logs, and Connectivity Probes.
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        role="switch"
                                        aria-checked={showEgressTelemetry}
                                        onClick={() => {
                                            const next = !showEgressTelemetry;
                                            setShowEgressTelemetry(next);
                                            try {
                                                localStorage.setItem('stigix_show_egress_telemetry', next ? 'true' : 'false');
                                            } catch {}
                                            toast.success(`Egress interface telemetry badges ${next ? 'enabled' : 'hidden'}`);
                                        }}
                                        className={cn(
                                            "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none",
                                            showEgressTelemetry ? "bg-cyan-500" : "bg-zinc-600/60 dark:bg-zinc-700"
                                        )}
                                    >
                                        <span className={cn(
                                            "pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out",
                                            showEgressTelemetry ? "translate-x-5" : "translate-x-0"
                                        )} />
                                    </button>
                                </div>
                            </div>
                        </div>
                        )}

                        {/* Cloud Egress Context */}
                        {(systemSubTab === 'all' || systemSubTab === 'interfaces') && latestEgressResult && (
                            <div className="bg-card border border-border rounded-2xl p-6 shadow-sm space-y-4 animate-in slide-in-from-top-4 duration-500 mb-8 overflow-hidden relative group">
                                <div className="absolute top-0 right-0 p-8 opacity-[0.03] group-hover:opacity-[0.07] transition-opacity">
                                    <Globe size={120} />
                                </div>
                                <div className="flex items-center justify-between relative z-10">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-xl bg-blue-600/10 text-blue-500 flex items-center justify-center shadow-inner">
                                            <Globe size={20} />
                                        </div>
                                        <div>
                                            <h3 className="text-sm font-black text-text-primary tracking-tight uppercase">Cloud Egress Context</h3>
                                            <p className="text-[9px] font-bold text-text-muted tracking-widest uppercase opacity-70">Rich Metadata from Cloud Probes</p>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <div className="text-[10px] font-black text-text-muted uppercase tracking-widest mb-1 opacity-60">Last Updated</div>
                                        <div className="text-[10px] font-mono font-bold text-text-primary">
                                            {latestEgressResult.timestamp ? new Date(latestEgressResult.timestamp).toLocaleTimeString() : 'Recent'}
                                        </div>
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 relative z-10">
                                    <div className="bg-card-secondary/40 border border-border/50 rounded-xl p-4 space-y-1">
                                        <div className="text-[8px] font-black text-text-muted uppercase tracking-widest">Public IP</div>
                                        <div className="text-sm font-black text-blue-500 font-mono tracking-tight flex items-center gap-1.5">
                                            {latestEgressResult.data?.country && (
                                                <span className="text-base leading-none" title={latestEgressResult.data.country}>
                                                    {String.fromCodePoint(...[...latestEgressResult.data.country.toUpperCase()].map((c: string) => 0x1F1E6 - 65 + c.charCodeAt(0)))}
                                                </span>
                                            )}
                                            {latestEgressResult.data?.ip || '---'}
                                        </div>
                                    </div>
                                    <div className="bg-card-secondary/40 border border-border/50 rounded-xl p-4 space-y-1">
                                        <div className="text-[8px] font-black text-text-muted uppercase tracking-widest text-center">Location</div>
                                        <div className="text-xs font-bold text-text-primary text-center truncate italic">
                                            {latestEgressResult.data?.city && latestEgressResult.data?.country 
                                                ? `${latestEgressResult.data.city}, ${latestEgressResult.data.country}`
                                                : (latestEgressResult.data?.country || 'Unknown Location')}
                                        </div>
                                    </div>
                                    <div className="bg-card-secondary/40 border border-border/50 rounded-xl p-4 space-y-1">
                                        <div className="text-[8px] font-black text-text-muted uppercase tracking-widest text-right">Provider</div>
                                        <div className="text-[10px] font-bold text-text-primary text-right truncate">
                                            {latestEgressResult.data?.aso || latestEgressResult.data?.asn || '---'}
                                        </div>
                                    </div>
                                    <div className="bg-card-secondary/40 border border-border/50 rounded-xl p-4 space-y-1 flex flex-col justify-center items-center">
                                        <div className="text-[8px] font-black text-text-muted uppercase tracking-widest flex items-center gap-1">
                                            <Zap size={10} className="text-amber-500" /> Latency
                                        </div>
                                        <div className="text-sm font-black text-amber-500 font-mono">
                                            {latestEgressResult.metrics?.total_ms?.toFixed(1) || '0.0'}<span className="text-[9px] ml-0.5">ms</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {(systemSubTab === 'all' || systemSubTab === 'hardware') && (
                        <div className="rounded-2xl border border-border bg-card-secondary/40 overflow-hidden">
                            {/* Header strip */}
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 px-6 py-4 border-b border-border bg-card-secondary/60">
                                <div className="flex items-center gap-3">
                                    <div className="p-2 bg-cyan-500/15 rounded-lg">
                                        <Zap size={18} className="text-cyan-400" />
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <h2 className="text-sm font-black text-text-primary tracking-tight">Data-Plane Engine Runtime & Live Benchmark</h2>
                                            <span className={cn(
                                                "px-2 py-0.5 rounded-full text-[9px] font-mono font-black uppercase tracking-wider border",
                                                engineRuntimeInfo?.active_runtime === 'go'
                                                    ? "bg-cyan-500/15 text-cyan-400 border-cyan-500/30"
                                                    : "bg-amber-500/15 text-amber-400 border-amber-500/30"
                                            )}>
                                                {engineRuntimeInfo?.active_runtime === 'go' ? '⚡ Go Native (stigix-go)' : '🐍 Legacy (Python + Bash)'}
                                            </span>
                                        </div>
                                        <p className="text-[10px] font-bold text-text-muted tracking-[0.15em] mt-0.5 uppercase">
                                            Hot-switch Traffic, Voice RTP, UDP Echo & Convergence engines to compare RAM & CPU live
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2">
                                    <button
                                        onClick={handleCaptureEngineBaseline}
                                        disabled={capturingBaseline}
                                        className="px-3.5 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider bg-card hover:bg-card-hover border border-border text-text-secondary hover:text-text-primary transition-all flex items-center gap-1.5"
                                        title="Snapshot current engine RAM, CPU & process count for side-by-side comparison"
                                    >
                                        <RefreshCw size={12} className={cn(capturingBaseline && "animate-spin text-cyan-400")} />
                                        Capture Baseline
                                    </button>
                                </div>
                            </div>

                            <div className="p-6 space-y-6">
                                {/* Banner shown only if ENABLE_GO_ENGINE=false was explicitly set in .env */}
                                {!engineRuntimeInfo?.feature_flag_enabled && (
                                    <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3.5 flex items-start gap-3">
                                        <AlertTriangle size={18} className="text-amber-400 shrink-0 mt-0.5" />
                                        <div className="text-xs text-text-secondary leading-relaxed">
                                            <span className="font-black text-amber-400 uppercase tracking-wider mr-1.5">Go Engine Disabled via Environment:</span>
                                            The native Go Engine (<code className="px-1.5 py-0.5 bg-card rounded font-mono text-[11px] text-amber-300">stigix-go</code>) is currently disabled because{' '}
                                            <code className="px-1.5 py-0.5 bg-card rounded font-mono text-[11px] text-amber-300">ENABLE_GO_ENGINE=false</code> is set in your <code className="px-1.5 py-0.5 bg-card rounded font-mono text-[11px]">.env</code> file. Remove it or set <code className="px-1.5 py-0.5 bg-card rounded font-mono text-[11px] text-cyan-300">ENABLE_GO_ENGINE=true</code> and restart the container to restore the default Go Engine.
                                        </div>
                                    </div>
                                )}

                                {/* Engine Selector Cards (Go Default first, Legacy Fallback second) */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {/* Go Native Engine Card (Default) */}
                                    <button
                                        onClick={() => engineRuntimeInfo?.feature_flag_enabled && engineRuntimeInfo?.active_runtime !== 'go' && handleSwitchEngineRuntime('go')}
                                        disabled={switchingEngineRuntime || !engineRuntimeInfo?.feature_flag_enabled || !engineRuntimeInfo?.go_binary_available || engineRuntimeInfo?.active_runtime === 'go'}
                                        className={cn(
                                            "text-left p-5 rounded-2xl border transition-all relative overflow-hidden",
                                            engineRuntimeInfo?.active_runtime === 'go'
                                                ? "bg-cyan-500/10 border-cyan-500/40 shadow-sm"
                                                : (!engineRuntimeInfo?.feature_flag_enabled || !engineRuntimeInfo?.go_binary_available)
                                                    ? "bg-card/50 border-border opacity-55 cursor-not-allowed"
                                                    : "bg-card hover:bg-card-secondary/70 border-border cursor-pointer"
                                        )}
                                    >
                                        <div className="flex items-center justify-between mb-2">
                                            <span className="text-xs font-black uppercase tracking-wider text-text-primary flex items-center gap-2">
                                                <span>⚡</span> Go Native Engine (stigix-go)
                                                <span className="px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-wider bg-cyan-500/15 text-cyan-400 border border-cyan-500/30">
                                                    Default
                                                </span>
                                            </span>
                                            {engineRuntimeInfo?.active_runtime === 'go' ? (
                                                <span className="px-2 py-0.5 rounded-md text-[9px] font-black uppercase bg-cyan-400 text-black">Active</span>
                                            ) : !engineRuntimeInfo?.feature_flag_enabled ? (
                                                <span className="px-2 py-0.5 rounded-md text-[9px] font-black uppercase bg-border text-text-muted">Disabled (ENABLE_GO_ENGINE=false)</span>
                                            ) : !engineRuntimeInfo?.go_binary_available ? (
                                                <span className="px-2 py-0.5 rounded-md text-[9px] font-black uppercase bg-red-500/20 text-red-400">Binary Not Built</span>
                                            ) : (
                                                <span className="px-2.5 py-1 rounded-lg text-[9px] font-black uppercase bg-cyan-500/20 border border-cyan-500/40 text-cyan-300">
                                                    {switchingEngineRuntime ? 'Switching...' : 'Switch to Go Engine →'}
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-[11px] text-text-secondary leading-relaxed">
                                            Unifies HTTP/S Traffic (<code className="font-mono text-[10px]">httptrace</code>), Voice RTP, UDP Echo, Target HTTP, Convergence, and L2 IoT Emulation (<code className="font-mono text-[10px]">AF_PACKET</code> DHCP/ARP/LLDP/PAN Security) into a static Go binary using lightweight goroutines (~2 KB/worker).
                                        </p>
                                    </button>

                                    {/* Legacy Python + Bash Card (Fallback) */}
                                    <button
                                        onClick={() => engineRuntimeInfo?.active_runtime !== 'legacy' && handleSwitchEngineRuntime('legacy')}
                                        disabled={switchingEngineRuntime || engineRuntimeInfo?.active_runtime === 'legacy'}
                                        className={cn(
                                            "text-left p-5 rounded-2xl border transition-all relative overflow-hidden",
                                            engineRuntimeInfo?.active_runtime !== 'go'
                                                ? "bg-amber-500/10 border-amber-500/40 shadow-sm"
                                                : "bg-card hover:bg-card-secondary/70 border-border cursor-pointer"
                                        )}
                                    >
                                        <div className="flex items-center justify-between mb-2">
                                            <span className="text-xs font-black uppercase tracking-wider text-text-primary flex items-center gap-2">
                                                <span>🐍</span> Legacy Engine (Python + Bash)
                                                <span className="px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-wider bg-amber-500/15 text-amber-400 border border-amber-500/30">
                                                    Fallback
                                                </span>
                                            </span>
                                            {engineRuntimeInfo?.active_runtime !== 'go' ? (
                                                <span className="px-2 py-0.5 rounded-md text-[9px] font-black uppercase bg-amber-500 text-black">Active</span>
                                            ) : (
                                                <span className="px-2.5 py-1 rounded-lg text-[9px] font-black uppercase bg-card-secondary border border-border text-text-secondary">
                                                    {switchingEngineRuntime ? 'Switching...' : 'Switch to Legacy →'}
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-[11px] text-text-secondary leading-relaxed">
                                            Runs <code className="font-mono text-[10px]">traffic-generator.sh</code> (curl + jq subshells), <code className="font-mono text-[10px]">voice_orchestrator.py</code>, <code className="font-mono text-[10px]">rtp.py</code>, <code className="font-mono text-[10px]">echo_server.py</code>, <code className="font-mono text-[10px]">http_server.py</code>, <code className="font-mono text-[10px]">iot_emulator.py</code> (Scapy), and <code className="font-mono text-[10px]">convergence_orchestrator.py</code> as separate OS processes.
                                        </p>
                                    </button>
                                </div>

                                {/* Side-by-Side Live Telemetry & Benchmark Comparison */}
                                {(() => {
                                    const live = engineRuntimeInfo?.live;
                                    const legacySnap = engineRuntimeInfo?.active_runtime === 'legacy' ? live : engineRuntimeInfo?.snapshots?.legacy;
                                    const goSnap = engineRuntimeInfo?.active_runtime === 'go' ? live : engineRuntimeInfo?.snapshots?.go;
                                    const ramDeltaPct = (legacySnap?.rss_mb > 0 && goSnap?.rss_mb > 0)
                                        ? Math.round(((goSnap.rss_mb - legacySnap.rss_mb) / legacySnap.rss_mb) * 1000) / 10
                                        : null;

                                    return (
                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                            {/* RAM Comparison */}
                                            <div className="bg-card border border-border rounded-xl p-4 space-y-2">
                                                <div className="flex items-center justify-between">
                                                    <span className="text-[10px] font-black uppercase tracking-widest text-text-muted">Engine RAM (RSS)</span>
                                                    {ramDeltaPct !== null && (
                                                        <span className={cn(
                                                            "px-2 py-0.5 rounded text-[10px] font-mono font-black",
                                                            ramDeltaPct < 0 ? "bg-emerald-500/15 text-emerald-400" : "bg-amber-500/15 text-amber-400"
                                                        )}>
                                                            {ramDeltaPct > 0 ? `+${ramDeltaPct}%` : `${ramDeltaPct}%`} RAM
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="grid grid-cols-2 gap-3 pt-1">
                                                    <div className="p-2.5 rounded-lg bg-card-secondary/50 border border-border/60">
                                                        <div className="text-[9px] font-bold text-amber-400 uppercase">🐍 Legacy</div>
                                                        <div className="text-base font-mono font-black text-text-primary mt-0.5">
                                                            {legacySnap ? `${legacySnap.rss_mb.toFixed(1)} MB` : '—'}
                                                        </div>
                                                    </div>
                                                    <div className="p-2.5 rounded-lg bg-card-secondary/50 border border-border/60">
                                                        <div className="text-[9px] font-bold text-cyan-400 uppercase">⚡ Go Native</div>
                                                        <div className="text-base font-mono font-black text-text-primary mt-0.5">
                                                            {goSnap ? `${goSnap.rss_mb.toFixed(1)} MB` : '—'}
                                                        </div>
                                                        {goSnap?.heap_alloc_mb !== undefined && (
                                                            <div className="text-[9px] font-mono text-text-muted">Heap: {goSnap.heap_alloc_mb} MB</div>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>

                                            {/* CPU Comparison */}
                                            <div className="bg-card border border-border rounded-xl p-4 space-y-2">
                                                <div className="flex items-center justify-between">
                                                    <span className="text-[10px] font-black uppercase tracking-widest text-text-muted">Engine CPU Load</span>
                                                    <span className="text-[9px] font-mono text-text-muted">Live Poll (3s)</span>
                                                </div>
                                                <div className="grid grid-cols-2 gap-3 pt-1">
                                                    <div className="p-2.5 rounded-lg bg-card-secondary/50 border border-border/60">
                                                        <div className="text-[9px] font-bold text-amber-400 uppercase">🐍 Legacy</div>
                                                        <div className="text-base font-mono font-black text-text-primary mt-0.5">
                                                            {legacySnap ? `${legacySnap.cpu_pct.toFixed(1)}%` : '—'}
                                                        </div>
                                                    </div>
                                                    <div className="p-2.5 rounded-lg bg-card-secondary/50 border border-border/60">
                                                        <div className="text-[9px] font-bold text-cyan-400 uppercase">⚡ Go Native</div>
                                                        <div className="text-base font-mono font-black text-text-primary mt-0.5">
                                                            {goSnap ? `${goSnap.cpu_pct.toFixed(1)}%` : '—'}
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* OS Processes vs Goroutines */}
                                            <div className="bg-card border border-border rounded-xl p-4 space-y-2">
                                                <div className="flex items-center justify-between">
                                                    <span className="text-[10px] font-black uppercase tracking-widest text-text-muted">Concurrency Model</span>
                                                    {goSnap?.goroutines !== undefined && (
                                                        <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-500/15 text-cyan-400">
                                                            {goSnap.goroutines} goroutines
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="grid grid-cols-2 gap-3 pt-1">
                                                    <div className="p-2.5 rounded-lg bg-card-secondary/50 border border-border/60">
                                                        <div className="text-[9px] font-bold text-amber-400 uppercase">🐍 Legacy Procs</div>
                                                        <div className="text-base font-mono font-black text-text-primary mt-0.5">
                                                            {legacySnap ? `${legacySnap.process_count} procs` : '—'}
                                                        </div>
                                                    </div>
                                                    <div className="p-2.5 rounded-lg bg-card-secondary/50 border border-border/60">
                                                        <div className="text-[9px] font-bold text-cyan-400 uppercase">⚡ Go Daemon</div>
                                                        <div className="text-base font-mono font-black text-text-primary mt-0.5">
                                                            {goSnap ? `${goSnap.process_count} proc` : '—'}
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })()}
                            </div>
                        </div>
                        )}

                        {(systemSubTab === 'all' || systemSubTab === 'hardware') && (
                        <div id="hardware-metrics" className="pt-8 border-t border-border/50">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
                                <div className="flex items-center gap-3">
                                    <div className="p-2 bg-purple-600/10 rounded-lg text-purple-600 dark:text-purple-400 font-bold">
                                        <Server size={24} />
                                    </div>
                                    <div>
                                        <h2 className="text-lg font-black text-text-primary tracking-tight">System Information</h2>
                                        <p className="text-[10px] font-bold text-text-muted tracking-widest mt-0.5 opacity-70">Hardware metrics, diagnostics, and execution context</p>
                                    </div>
                                </div>
                                <button
                                    onClick={handleDownloadTechSupport}
                                    disabled={isGeneratingTechSupport}
                                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/20 active:scale-95 transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                                    title="Generate and download complete sanitized diagnostics and logs bundle"
                                >
                                    {isGeneratingTechSupport ? (
                                        <>
                                            <RefreshCw size={14} className="animate-spin" />
                                            <span>Packaging Tech-Support...</span>
                                        </>
                                    ) : (
                                        <>
                                            <Download size={14} />
                                            <span>Download Tech-Support Bundle</span>
                                        </>
                                    )}
                                </button>
                            </div>

                            {!systemInfo ? (
                                <div className="text-center text-text-muted text-xs font-bold tracking-widest animate-pulse py-12">Gathering system metrics...</div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    {/* Execution Context */}
                                    <div className="bg-card-secondary/30 border border-border rounded-2xl p-6 space-y-4 shadow-sm flex flex-col justify-center items-center h-48">
                                        <div className="text-[10px] font-black text-text-muted uppercase tracking-[0.2em] mb-2">Execution Context</div>
                                        <div className={cn(
                                            "px-6 py-3 rounded-2xl text-sm font-black tracking-widest uppercase border border-border shadow-inner flex items-center gap-3 transition-colors duration-500",
                                            systemInfo.mode === 'Host Mode' ? "bg-amber-500/10 text-amber-500 border-amber-500/30" : "bg-blue-600/10 text-blue-500 border-blue-500/30"
                                        )}>
                                            <Server size={18} />
                                            {systemInfo.mode}
                                        </div>
                                        <div className="text-center text-[10px] text-text-muted mt-2 px-8 leading-relaxed font-bold opacity-60">
                                            {systemInfo.mode === 'Host Mode'
                                                ? 'Containers share the host networking namespace directly. High throughput natively.'
                                                : 'Containers are isolated on an internal bridge network. Standard Docker environment.'}
                                        </div>
                                    </div>

                                    {/* Uptime */}
                                    <div className="bg-card-secondary/30 border border-border rounded-2xl p-6 space-y-6 shadow-sm flex flex-col justify-center h-48">
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-lg bg-violet-500/10 text-violet-500 flex items-center justify-center">
                                                <Clock size={16} />
                                            </div>
                                            <div className="text-[11px] font-black text-text-primary tracking-widest uppercase">System Uptime</div>
                                        </div>
                                        <div className="grid grid-cols-2 gap-4 h-full">
                                            <div className="bg-card p-4 rounded-xl border border-border flex flex-col justify-center">
                                                <div className="text-[9px] font-black text-text-muted tracking-widest uppercase mb-1">Instance</div>
                                                <div className="font-mono text-base font-black text-violet-400">
                                                    {systemInfo.uptime?.process ? formatUptime(systemInfo.uptime.process) : '0s'}
                                                </div>
                                            </div>
                                            <div className="bg-card p-4 rounded-xl border border-border flex flex-col justify-center">
                                                <div className="text-[9px] font-black text-text-muted tracking-widest uppercase mb-1">Host</div>
                                                <div className="font-mono text-base font-black text-indigo-400">
                                                    {systemInfo.uptime?.system ? formatUptime(systemInfo.uptime.system) : '0s'}
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Network I/O */}
                                    <div className="bg-card-secondary/30 border border-border rounded-2xl p-6 space-y-6 shadow-sm flex flex-col justify-center h-48 md:col-span-2">
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-lg bg-green-500/10 text-green-500 flex items-center justify-center">
                                                <Network size={16} />
                                            </div>
                                            <div className="text-[11px] font-black text-text-primary tracking-widest uppercase">Network I/O</div>
                                        </div>
                                        <div className="grid grid-cols-2 gap-4 h-full">
                                            <div className="bg-card p-4 rounded-xl border border-border flex flex-col justify-center">
                                                <div className="text-[9px] font-black text-text-muted tracking-widest uppercase mb-1 flex items-center gap-1.5"><Download size={10} className="text-green-500" /> Received</div>
                                                <div className="font-mono text-lg font-black text-text-primary">{(systemInfo.networkSpeed?.rx || 0).toFixed(2)} <span className="text-[10px] text-text-muted">Mb/s</span></div>
                                            </div>
                                            <div className="bg-card p-4 rounded-xl border border-border flex flex-col justify-center">
                                                <div className="text-[9px] font-black text-text-muted tracking-widest uppercase mb-1 flex items-center gap-1.5"><Upload size={10} className="text-blue-500" /> Transmitted</div>
                                                <div className="font-mono text-lg font-black text-text-primary">{(systemInfo.networkSpeed?.tx || 0).toFixed(2)} <span className="text-[10px] text-text-muted">Mb/s</span></div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* CPU Utilization */}
                                    <div className="bg-card border border-border rounded-2xl p-6 space-y-5 shadow-sm md:col-span-2">
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-3">
                                                <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-500 flex items-center justify-center">
                                                    <Cpu size={16} />
                                                </div>
                                                <div>
                                                    <div className="text-[11px] font-black text-text-primary tracking-widest uppercase">System CPU Utilization</div>
                                                    <div className="text-[9px] font-bold text-text-muted mt-0.5">
                                                        {systemInfo.cpu?.model || 'Host CPU'} • {systemInfo.cpu?.cores || 1} Cores
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="text-right">
                                                <div className={cn(
                                                    "font-mono text-base font-black",
                                                    (systemInfo.cpu?.usagePercent || 0) >= 85 ? "text-rose-400"
                                                        : (systemInfo.cpu?.usagePercent || 0) >= 70 ? "text-amber-400"
                                                            : "text-emerald-400"
                                                )}>
                                                    {(systemInfo.cpu?.usagePercent || 0)}%
                                                </div>
                                                <div className="text-[9px] font-mono text-text-muted">
                                                    Load Avg: {Array.isArray(systemInfo.cpu?.loadAvg) ? systemInfo.cpu.loadAvg.map((l: number) => l.toFixed(2)).join(', ') : '0.00'}
                                                </div>
                                            </div>
                                        </div>
                                        <div className="h-3 w-full bg-card-secondary rounded-full overflow-hidden border border-border">
                                            <div
                                                className={cn(
                                                    "h-full transition-all duration-700",
                                                    (systemInfo.cpu?.usagePercent || 0) >= 85 ? "bg-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.5)]"
                                                        : (systemInfo.cpu?.usagePercent || 0) >= 70 ? "bg-amber-500 shadow-[0_0_10px_rgba(245,158,11,0.5)]"
                                                            : "bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)]"
                                                )}
                                                style={{ width: `${Math.min(100, Math.max(3, systemInfo.cpu?.usagePercent || 0))}%` }}
                                            />
                                        </div>
                                    </div>

                                    {/* Memory */}
                                    <div className="bg-card border border-border rounded-2xl p-6 space-y-5 shadow-sm md:col-span-2">
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-3">
                                                <div className="w-8 h-8 rounded-lg bg-indigo-500/10 text-indigo-500 flex items-center justify-center">
                                                    <Layers size={16} />
                                                </div>
                                                <div>
                                                    <div className="text-[11px] font-black text-text-primary tracking-widest uppercase">System Memory (RAM)</div>
                                                    <div className="text-[9px] font-bold text-text-muted mt-0.5">
                                                        Node Engine: {((systemInfo.processMemory?.rss || 0) / 1024 / 1024).toFixed(0)} MB RSS
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="text-right">
                                                <div className={cn(
                                                    "font-mono text-base font-black",
                                                    (((systemInfo.memory?.used || 0) / (systemInfo.memory?.total || 1)) * 100) >= 85 ? "text-rose-400"
                                                        : (((systemInfo.memory?.used || 0) / (systemInfo.memory?.total || 1)) * 100) >= 75 ? "text-amber-400"
                                                            : "text-indigo-400"
                                                )}>
                                                    {((systemInfo.memory?.used || 0) / 1024 / 1024 / 1024).toFixed(1)} GB / {((systemInfo.memory?.total || 0) / 1024 / 1024 / 1024).toFixed(1)} GB
                                                </div>
                                                <div className="text-[9px] font-mono text-text-muted">
                                                    {Math.round(((systemInfo.memory?.used || 0) / (systemInfo.memory?.total || 1)) * 100)}% Used • Free: {((systemInfo.memory?.free || 0) / 1024 / 1024 / 1024).toFixed(1)} GB
                                                </div>
                                            </div>
                                        </div>
                                        <div className="h-3 w-full bg-card-secondary rounded-full overflow-hidden border border-border">
                                            <div
                                                className={cn(
                                                    "h-full transition-all duration-1000",
                                                    (((systemInfo.memory?.used || 0) / (systemInfo.memory?.total || 1)) * 100) >= 85 ? "bg-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.5)]"
                                                        : (((systemInfo.memory?.used || 0) / (systemInfo.memory?.total || 1)) * 100) >= 75 ? "bg-amber-500 shadow-[0_0_10px_rgba(245,158,11,0.5)]"
                                                            : "bg-indigo-500 shadow-[0_0_10px_rgba(99,102,241,0.5)]"
                                                )}
                                                style={{ width: `${Math.min(100, ((systemInfo.memory?.used || 0) / (systemInfo.memory?.total || 1)) * 100)}%` }}
                                            />
                                        </div>
                                    </div>

                                    {/* Disk */}
                                    <div className="bg-card border border-border rounded-2xl p-6 space-y-5 shadow-sm md:col-span-2">
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-3">
                                                <div className="w-8 h-8 rounded-lg bg-pink-500/10 text-pink-500 flex items-center justify-center">
                                                    <Database size={16} />
                                                </div>
                                                <div className="text-[11px] font-black text-text-primary tracking-widest uppercase">Host Disk Space</div>
                                            </div>
                                            <div className="text-right">
                                                <div className="font-mono text-base font-black text-pink-400">
                                                    {((systemInfo.disk?.used || 0) / 1024 / 1024 / 1024).toFixed(1)} GB / {((systemInfo.disk?.total || 0) / 1024 / 1024 / 1024).toFixed(1)} GB
                                                </div>
                                            </div>
                                        </div>
                                        <div className="h-3 w-full bg-card-secondary rounded-full overflow-hidden border border-border">
                                            <div
                                                className="h-full bg-pink-500 transition-all duration-1000 shadow-[0_0_10px_rgba(236,72,153,0.5)]"
                                                style={{ width: `${systemInfo.disk?.usagePercent || 0}%` }}
                                            />
                                        </div>
                                        <div className="flex justify-between text-[9px] font-black tracking-widest text-text-muted uppercase">
                                            <span>Used: {systemInfo.disk?.usagePercent || 0}%</span>
                                            <span>Free: {((systemInfo.disk?.free || 0) / 1024 / 1024 / 1024).toFixed(1)} GB</span>
                                        </div>
                                    </div>

                                    {/* ── Host Resource Telemetry History (Last 60 Minutes) ────────────────── */}
                                    <div className="bg-card border border-border rounded-2xl p-6 space-y-4 shadow-sm md:col-span-2">
                                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/50">
                                            <div className="flex items-center gap-3">
                                                <div className="w-8 h-8 rounded-lg bg-purple-500/10 text-purple-400 flex items-center justify-center">
                                                    <Activity size={16} />
                                                </div>
                                                <div>
                                                    <div className="flex items-center gap-2">
                                                        <h4 className="text-[11px] font-black text-text-primary tracking-widest uppercase">Host Resource Telemetry History</h4>
                                                        <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                                                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                                            Live 30s
                                                        </span>
                                                    </div>
                                                    <p className="text-[9px] font-bold text-text-muted mt-0.5">
                                                        Rolling in-memory telemetry buffer (Last 60 Minutes • {telemetryData?.history?.length || 0}/120 points • Zero disk I/O)
                                                    </p>
                                                </div>
                                            </div>

                                            {telemetryData?.current && (
                                                <div className="flex items-center gap-2 font-mono text-[10px]">
                                                    <span className="px-2.5 py-1 rounded-lg bg-card-secondary border border-border text-pink-400 font-bold">
                                                        CPU: {telemetryData.current.cpuPercent}%
                                                    </span>
                                                    <span className="px-2.5 py-1 rounded-lg bg-card-secondary border border-border text-indigo-400 font-bold">
                                                        RAM: {telemetryData.current.memPercent}%
                                                    </span>
                                                    <span className="px-2.5 py-1 rounded-lg bg-card-secondary border border-border text-purple-300 font-bold hidden sm:inline-block">
                                                        Node RSS: {Math.round(telemetryData.current.processRssBytes / 1024 / 1024)} MB
                                                    </span>
                                                </div>
                                            )}
                                        </div>

                                        {(!telemetryData?.history || telemetryData.history.length === 0) ? (
                                            <div className="text-center text-text-muted text-xs font-bold py-10 animate-pulse">
                                                Collecting initial system telemetry points...
                                            </div>
                                        ) : (
                                            <div className="w-full h-56 pt-2">
                                                <ResponsiveContainer width="100%" height="100%">
                                                    <AreaChart
                                                        data={telemetryData.history.map((pt: any) => ({
                                                            time: new Date(pt.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
                                                            cpu: pt.cpuPercent,
                                                            ram: pt.memPercent,
                                                            rssMb: Math.round(pt.processRssBytes / 1024 / 1024),
                                                            rawTime: pt.timestamp
                                                        }))}
                                                        margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                                                    >
                                                        <defs>
                                                            <linearGradient id="colorCpuTelemetry" x1="0" y1="0" x2="0" y2="1">
                                                                <stop offset="5%" stopColor="#ec4899" stopOpacity={0.4} />
                                                                <stop offset="95%" stopColor="#ec4899" stopOpacity={0} />
                                                            </linearGradient>
                                                            <linearGradient id="colorRamTelemetry" x1="0" y1="0" x2="0" y2="1">
                                                                <stop offset="5%" stopColor="#6366f1" stopOpacity={0.4} />
                                                                <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                                                            </linearGradient>
                                                        </defs>
                                                        <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-border/40" vertical={false} />
                                                        <XAxis
                                                            dataKey="time"
                                                            stroke="currentColor"
                                                            className="text-text-muted text-[10px]"
                                                            tickLine={false}
                                                            minTickGap={30}
                                                        />
                                                        <YAxis
                                                            domain={[0, 100]}
                                                            stroke="currentColor"
                                                            className="text-text-muted text-[10px]"
                                                            tickLine={false}
                                                            unit="%"
                                                        />
                                                        <ReferenceLine
                                                            y={85}
                                                            stroke="#ef4444"
                                                            strokeDasharray="4 4"
                                                            strokeWidth={1.5}
                                                            label={{ value: 'OOM Risk (85%)', fill: '#ef4444', fontSize: 10, position: 'top' }}
                                                        />
                                                        <ReTooltip
                                                            content={({ active, payload, label }) => {
                                                                if (active && payload && payload.length) {
                                                                    const item = payload[0].payload;
                                                                    return (
                                                                        <div className="bg-card/95 backdrop-blur-md border border-border p-3 rounded-xl shadow-xl text-xs space-y-1 font-mono">
                                                                            <div className="text-[10px] text-text-muted font-bold border-b border-border/50 pb-1 mb-1">
                                                                                {label}
                                                                            </div>
                                                                            <div className="flex items-center justify-between gap-4 text-pink-400">
                                                                                <span>CPU Load:</span>
                                                                                <strong>{item.cpu}%</strong>
                                                                            </div>
                                                                            <div className="flex items-center justify-between gap-4 text-indigo-400">
                                                                                <span>RAM Usage:</span>
                                                                                <strong>{item.ram}%</strong>
                                                                            </div>
                                                                            <div className="flex items-center justify-between gap-4 text-purple-300">
                                                                                <span>Node RSS:</span>
                                                                                <strong>{item.rssMb} MB</strong>
                                                                            </div>
                                                                        </div>
                                                                    );
                                                                }
                                                                return null;
                                                            }}
                                                        />
                                                        <Legend
                                                            verticalAlign="top"
                                                            align="right"
                                                            wrapperStyle={{ fontSize: '10px', paddingBottom: '10px' }}
                                                            iconType="circle"
                                                        />
                                                        <Area
                                                            type="monotone"
                                                            dataKey="cpu"
                                                            name="CPU Load (%)"
                                                            stroke="#ec4899"
                                                            strokeWidth={2}
                                                            fillOpacity={1}
                                                            fill="url(#colorCpuTelemetry)"
                                                        />
                                                        <Area
                                                            type="monotone"
                                                            dataKey="ram"
                                                            name="Memory (RAM %)"
                                                            stroke="#6366f1"
                                                            strokeWidth={2}
                                                            fillOpacity={1}
                                                            fill="url(#colorRamTelemetry)"
                                                        />
                                                    </AreaChart>
                                                </ResponsiveContainer>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* ── IoT Advanced Debug Monitor ─────────────────────────────────────── */}
                            <IoTDebugMonitor token={token} />

                            {/* Live Docker Stats */}
                            <div className="pt-8 border-t border-border/50">
                                <div className="flex items-center gap-3 mb-6">
                                    <div className="p-2 bg-blue-600/10 rounded-lg text-blue-600 dark:text-blue-400 font-bold">
                                        <Database size={20} />
                                    </div>
                                    <div>
                                        <h3 className="text-sm font-black text-text-primary tracking-tight uppercase">Live Docker Containers</h3>
                                        <p className="text-[9px] font-bold text-text-muted tracking-widest mt-0.5 opacity-70">Real-time resource utilization</p>
                                    </div>
                                </div>

                                <div className="overflow-x-auto rounded-xl border border-border">
                                    <table className="w-full text-left text-[10px] border-collapse">
                                        <thead>
                                            <tr className="bg-card-secondary/50 border-b border-border">
                                                <th className="px-4 py-2 font-black uppercase tracking-widest text-text-muted">Name</th>
                                                <th className="px-4 py-2 font-black uppercase tracking-widest text-text-muted">CPU %</th>
                                                <th className="px-4 py-2 font-black uppercase tracking-widest text-text-muted">Mem Usage</th>
                                                <th className="px-4 py-2 font-black uppercase tracking-widest text-text-muted">Mem %</th>
                                                <th className="px-4 py-2 font-black uppercase tracking-widest text-text-muted">Net I/O</th>
                                                <th className="px-4 py-2 font-black uppercase tracking-widest text-text-muted">Block I/O</th>
                                                <th className="px-4 py-2 font-black uppercase tracking-widest text-text-muted">PIDs</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-border/50">
                                            {containerStats.length > 0 ? (
                                                containerStats.map((container, idx) => (
                                                    <tr key={container.ID || idx} className="hover:bg-card-secondary/30 transition-colors">
                                                        <td className="px-4 py-2 font-bold text-text-primary">{container.Name}</td>
                                                        <td className="px-4 py-2 font-mono text-purple-400">{container.CPUPerc}</td>
                                                        <td className="px-4 py-2 font-mono text-text-secondary">{container.MemUsage}</td>
                                                        <td className="px-4 py-2 font-mono text-indigo-400">{container.MemPerc}</td>
                                                        <td className="px-4 py-2 font-mono text-text-secondary">{container.NetIO}</td>
                                                        <td className=" px-4 py-2 font-mono text-text-secondary">{container.BlockIO}</td>
                                                        <td className="px-4 py-2 font-mono text-text-secondary">{container.PIDs}</td>
                                                    </tr>
                                                ))
                                            ) : (
                                                <tr>
                                                    <td colSpan={7} className="px-4 py-12 text-center text-text-muted font-bold tracking-widest opacity-50 uppercase">
                                                         {(containerStats as any)?.error ? (containerStats as any).error : (systemInfo?.mode === 'Host Mode' ? 'No containers visible in Host Mode' : 'No container metrics available')}
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                        )}
                    </div>
                )}
            </div>

            {/* ─── Registry Tab ────────────────────────────────────────────── */}
            {activeTab === 'registry' && (() => {
                const isLeader = registryStatus?.mode === 'leader';
                const isTunnelConnected = !isLeader && !!registryStatus?.tunnel_active;
                const isPeerConnected = Boolean((!isLeader && registryStatus?.registry_url && registryStatus?.registry_url !== registryStatus?.remote_url) || isTunnelConnected);
                const isEnrolledPeer = !isLeader && Boolean(registryStatus?.is_cluster_enrolled || registryStatus?.static_leader_url || isPeerConnected);
                const siteName = registryStatus?.site_name || 'This Instance';
                const detectedIp = registryStatus?.detected_ip || '—';

                return (
                <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-300">

                    {/* ── Hero Header ── */}
                    <div className={cn(
                        "rounded-2xl p-6 border-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4",
                        isLeader
                            ? "bg-purple-600/5 border-purple-500/20"
                            : isEnrolledPeer
                                ? "bg-blue-600/5 border-blue-500/20"
                                : "bg-card border-border"
                    )}>
                        <div className="flex items-center gap-4">
                            <div className={cn(
                                "p-3 rounded-2xl",
                                isLeader
                                    ? "bg-purple-600/15 text-purple-400"
                                    : isEnrolledPeer
                                        ? "bg-blue-600/15 text-blue-400"
                                        : "bg-muted text-text-muted"
                            )}>
                                {isLeader ? <Globe size={28} /> : <Radio size={28} />}
                            </div>
                            <div>
                                <div className="flex items-center gap-2 flex-wrap">
                                    <span className={cn(
                                        "px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border shadow-sm",
                                        isLeader
                                            ? "bg-purple-600/20 text-purple-400 border-purple-500/30"
                                            : isEnrolledPeer
                                                ? "bg-blue-600/20 text-blue-400 border-blue-500/30"
                                                : "bg-muted text-text-muted border-border"
                                    )}>
                                        {isLeader ? '⭐ Leader' : isEnrolledPeer ? '🔵 Enrolled Peer' : '⚡ Standalone'}
                                    </span>
                                    <span className="text-xs font-black text-text-primary tracking-tight">{siteName}</span>
                                    <span className="text-[10px] font-mono text-text-muted opacity-60">· {detectedIp}</span>
                                </div>
                                <p className="text-[10px] text-text-muted mt-1 opacity-70">
                                    {isLeader
                                        ? `Handling registration for ${registryStatus?.peer_count ?? 0} peer${(registryStatus?.peer_count ?? 0) !== 1 ? 's' : ''}. Peers connect directly to this node.`
                                        : isTunnelConnected
                                            ? `Connected to Leader (${registryStatus?.leader_tunnel_info?.siteName || registryStatus?.leader_tunnel_info?.instanceId || 'Leader'}) via secure Fleet WebSocket Tunnel. Real-time telemetry and configuration syncing are active.`
                                            : isPeerConnected
                                                ? `Connected to leader ${registryStatus?.leader_info?.id || registryStatus?.leader_info?.ip || '—'}. Targets are synced automatically.`
                                                : isEnrolledPeer
                                                    ? `Enrolled with Leader (${registryStatus?.enrolled_leader_url || registryStatus?.static_leader_url || '—'}). Waiting for sync heartbeat...`
                                                    : 'Operating independently as a standalone node. Use Manage Node Mode to join a Stigix cluster or promote to Leader.'}
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
                            {isTunnelConnected && (
                                <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 shadow-sm flex items-center gap-1.5" title={registryStatus?.leader_tunnel_info?.direction === 'inbound_leader_dial' ? 'Connected via Inbound Leader Reverse Dial' : 'Connected via Outbound Reverse WebSocket Tunnel (NAT/Firewall Traversal)'}>
                                    <Zap size={11} className="animate-pulse" />
                                    {registryStatus?.leader_tunnel_info?.direction === 'inbound_leader_dial' ? '↘️ INBOUND LEADER DIAL' : '↗️ OUTBOUND WS SYNCED'}
                                </span>
                            )}
                            {!isTunnelConnected && isPeerConnected && (
                                <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest bg-green-500/10 text-green-500 border border-green-500/30 shadow-sm flex items-center gap-1.5">
                                    <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                                    Synced
                                </span>
                            )}
                            {!isLeader && !isPeerConnected && isEnrolledPeer && (
                                <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest bg-amber-500/10 text-amber-500 border border-amber-500/30 shadow-sm flex items-center gap-1.5">
                                    <div className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                                    Reconnecting
                                </span>
                            )}
                            {onOpenNodeRoleModal && (
                                <button
                                    onClick={onOpenNodeRoleModal}
                                    className="px-3.5 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider bg-card hover:bg-card-hover text-text-primary border border-border shadow-sm transition-all flex items-center gap-1.5"
                                >
                                    <Zap size={12} className={isLeader ? "text-purple-400" : isEnrolledPeer ? "text-blue-400" : "text-amber-400"} />
                                    Manage Node Mode
                                </button>
                            )}
                        </div>
                    </div>

                    {/* ════════ LEADER VIEW ════════ */}
                    {isLeader && (
                        <>
                            {/* Mesh Provisioning Publishing Card */}
                            <div className="bg-card border border-border rounded-2xl p-6 shadow-sm space-y-6">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 bg-emerald-600/10 rounded-lg text-emerald-500">
                                            <Layers size={18} />
                                        </div>
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <h3 className="text-sm font-black text-text-primary tracking-tight">Mesh Provisioning</h3>
                                                <span className="px-2 py-0.5 rounded-full text-[9px] font-black tracking-wider bg-blue-500/10 text-blue-400 border border-blue-500/20 flex items-center gap-1">
                                                    <Zap size={10} className="text-blue-400" /> Auto-Sync Active (2.5s)
                                                </span>
                                            </div>
                                            <p className="text-[10px] text-text-muted mt-0.5 opacity-70">Modifications to probes or applications auto-replicate to all connected peers with a 2.5s safety debounce</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button
                                            onClick={() => saveSystemSetting('auto_sync_probes_to_fleet', !(systemSettings.auto_sync_probes_to_fleet !== false))}
                                            disabled={savingSystemSettings}
                                            title="When enabled, any edit to probes or applications is automatically published and synced to all peers after 2.5s"
                                            className={`px-3 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5 border shadow-sm ${
                                                systemSettings.auto_sync_probes_to_fleet !== false
                                                    ? "bg-blue-600/20 text-blue-400 border-blue-500/30 hover:bg-blue-600/30"
                                                    : "bg-card-secondary text-text-muted border-border hover:border-blue-500/30"
                                            }`}
                                        >
                                            <Zap size={11} className={systemSettings.auto_sync_probes_to_fleet !== false ? "text-blue-400" : "text-text-muted"} />
                                            {systemSettings.auto_sync_probes_to_fleet !== false ? 'Auto-Sync: ON' : 'Auto-Sync: OFF'}
                                        </button>
                                        <button
                                            onClick={() => handleToggleProvisioning(!provisioningData?.state?.enabled)}
                                            disabled={provisioningToggling}
                                            className={`px-3 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5 border shadow-sm ${
                                                provisioningData?.state?.enabled
                                                    ? "bg-emerald-600/20 text-emerald-400 border-emerald-500/30 hover:bg-emerald-600/30"
                                                    : "bg-card-secondary text-text-muted border-border hover:border-emerald-500/30"
                                            }`}
                                        >
                                            {provisioningToggling ? <RefreshCw size={10} className="animate-spin" /> : <Power size={10} />}
                                            {provisioningData?.state?.enabled ? 'Mesh Publisher Active' : 'Mesh Publisher Disabled'}
                                        </button>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                    {[
                                        { key: 'applications', label: 'Applications Catalogue', icon: Globe, color: 'emerald', actionLabel: 'Publish Apps', pending: provisioningData?.pending?.applications },
                                        { key: 'connectivity-probes', label: 'Connectivity Probes', icon: Zap, color: 'cyan', actionLabel: 'Publish Probes', pending: provisioningData?.pending?.connectivityProbes },
                                        { key: 'convergence-sla', label: 'Convergence SLA', icon: Activity, color: 'purple', actionLabel: 'Publish SLA', pending: provisioningData?.pending?.convergenceSla },
                                        { key: 'prisma-sase', label: 'Prisma SASE Credentials', icon: Lock, color: 'blue', actionLabel: 'Publish SASE', pending: provisioningData?.pending?.prismaSase },
                                        { key: 'security-config', label: 'Security Policy & Schedules', icon: Shield, color: 'red', actionLabel: 'Publish Security', pending: provisioningData?.pending?.securityConfig },
                                        { key: 'voice-config', label: 'Voice Settings', icon: PhoneCall, color: 'indigo', actionLabel: 'Publish Voice', pending: provisioningData?.pending?.voiceConfig },
                                        { key: 'iot-config', label: 'IoT Simulation', icon: Radio, color: 'amber', actionLabel: 'Publish IoT', pending: provisioningData?.pending?.iotConfig },
                                        { key: 'custom-tcp-apps', label: 'Custom TCP Apps', icon: Server, color: 'teal', actionLabel: 'Publish TCP Apps', pending: provisioningData?.pending?.customTcpApps },
                                        { key: 'xfr-presets', label: 'Speedtest Presets', icon: Gauge, color: 'blue', actionLabel: 'Publish Presets', pending: provisioningData?.pending?.xfrPresets },
                                        { key: 'ca-certificates', label: 'Enterprise CA Certificates', icon: ShieldCheck, color: 'emerald', actionLabel: 'Publish CA Certs', pending: provisioningData?.pending?.caCertificates },
                                        { key: 'cloud-config', label: 'Cloud Probes Credentials', icon: Globe, color: 'sky', actionLabel: 'Publish Cloud', pending: provisioningData?.pending?.cloudConfig },
                                    ].map(b => {
                                        const Icon = b.icon;
                                        const bMeta = provisioningData?.manifest?.bundles?.find((x: any) => x.type === b.key);
                                        const rev = bMeta?.revision || 0;
                                        const cnt = bMeta?.count ?? 0;
                                        const isPublishing = publishingType === b.key;

                                        return (
                                            <div key={b.key} className={cn(
                                                "bg-card-secondary/40 border rounded-xl p-4 flex items-center justify-between gap-3 transition-all",
                                                b.pending ? "border-amber-500/50 bg-amber-500/5" : "border-border/60"
                                            )}>
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex items-center gap-1.5 flex-wrap">
                                                        <Icon size={14} className="text-blue-500" />
                                                        <span className="text-xs font-black text-text-primary truncate">{b.label}</span>
                                                        {b.pending && (
                                                            <span className="px-1.5 py-0.5 rounded text-[7.5px] font-black uppercase tracking-widest bg-amber-500/20 text-amber-400 border border-amber-500/30 animate-pulse">
                                                                ⚠️ Pending
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                                                        <span className="text-[9.5px] font-bold text-text-muted font-mono">
                                                            Rev: <span className="text-emerald-400 font-bold">rev {rev}</span>
                                                            <span className="opacity-50"> ({cnt} items)</span>
                                                        </span>
                                                        {(() => {
                                                            const syncTime = formatSyncTime(bMeta?.updatedAt);
                                                            if (!syncTime) return null;
                                                            return (
                                                                <span className="text-[9px] font-mono text-cyan-400/90 bg-cyan-500/10 px-1.5 py-0.5 rounded border border-cyan-500/20 flex items-center gap-1" title={`Published at ${syncTime.time} (${syncTime.rel})`}>
                                                                    ⏱️ {syncTime.time} <span className="opacity-60">({syncTime.rel})</span>
                                                                </span>
                                                            );
                                                        })()}
                                                    </div>
                                                </div>
                                                <button
                                                    onClick={() => handlePublishBundle(b.key as any)}
                                                    disabled={isPublishing}
                                                    className={cn(
                                                        "px-3 py-2 disabled:opacity-50 text-white rounded-xl text-[9px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5 shadow-sm shrink-0",
                                                        b.pending
                                                            ? "bg-amber-600 hover:bg-amber-500 shadow-amber-900/30 animate-pulse"
                                                            : "bg-blue-600 hover:bg-blue-500"
                                                    )}
                                                >
                                                    {isPublishing ? <RefreshCw className="animate-spin" size={12} /> : <Upload size={12} />}
                                                    {b.actionLabel}
                                                </button>
                                            </div>
                                        );
                                    })}
                                </div>

                                {/* Collapsible Sync Audit History & Diff Log */}
                                <div className="mt-4 border-t border-border/40 pt-4">
                                    <button
                                        onClick={() => setHistoryExpanded(!historyExpanded)}
                                        className="w-full flex items-center justify-between p-2.5 rounded-xl bg-card-secondary/30 hover:bg-card-secondary/60 border border-border/50 text-[10px] font-black uppercase tracking-widest text-text-muted hover:text-text-primary transition-all select-none"
                                    >
                                        <div className="flex items-center gap-2">
                                            <History size={14} className="text-blue-400" />
                                            <span>Sync Audit History & Diff Log</span>
                                            {provisioningData?.state?.history && provisioningData.state.history.length > 0 && (
                                                <span className="px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20 font-mono text-[9px]">
                                                    {provisioningData.state.history.length} entries
                                                </span>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-1">
                                            <span className="text-[9px] opacity-70 font-mono">{historyExpanded ? 'Hide' : 'Expand'}</span>
                                            {historyExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                                        </div>
                                    </button>

                                    {historyExpanded && (
                                        <div className="mt-3 space-y-3 max-h-72 overflow-y-auto pr-1 animate-in slide-in-from-top-2 duration-200">
                                            {(!provisioningData?.state?.history || provisioningData.state.history.length === 0) ? (
                                                <div className="p-4 text-center text-[10px] text-text-muted font-bold opacity-60 bg-card/40 rounded-xl border border-dashed border-border/50">
                                                    No sync revision history recorded yet.
                                                </div>
                                            ) : (
                                                provisioningData.state.history.map((entry: any) => (
                                                    <div key={entry.id} className="p-3 bg-card-secondary/50 border border-border/60 rounded-xl space-y-2 text-[10px]">
                                                        <div className="flex items-center justify-between border-b border-border/30 pb-2">
                                                            <div className="flex items-center gap-2">
                                                                    {(() => {
                                                                    const tagMap: Record<string, { label: string; cls: string }> = {
                                                                        'applications': { label: 'Apps', cls: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' },
                                                                        'connectivity-probes': { label: 'Probes', cls: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20' },
                                                                        'convergence-sla': { label: 'SLA', cls: 'bg-purple-500/10 text-purple-400 border-purple-500/20' },
                                                                        'prisma-sase': { label: 'Prisma SASE', cls: 'bg-blue-500/10 text-blue-400 border-blue-500/20' },
                                                                        'security-config': { label: 'Security', cls: 'bg-red-500/10 text-red-400 border-red-500/20' },
                                                                        'voice-config': { label: 'Voice', cls: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20' },
                                                                        'iot-config': { label: 'IoT', cls: 'bg-amber-500/10 text-amber-400 border-amber-500/20' },
                                                                        'custom-tcp-apps': { label: 'TCP Apps', cls: 'bg-teal-500/10 text-teal-400 border-teal-500/20' },
                                                                        'xfr-presets': { label: 'Speedtest Presets', cls: 'bg-blue-500/10 text-blue-400 border-blue-500/20' },
                                                                        'cloud-config': { label: 'Cloud', cls: 'bg-sky-500/10 text-sky-400 border-sky-500/20' },
                                                                    };
                                                                    const tag = tagMap[entry.type] || { label: entry.type, cls: 'bg-gray-500/10 text-gray-400 border-gray-500/20' };
                                                                    return (
                                                                        <span className={cn("px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-widest border", tag.cls)}>
                                                                            {tag.label} rev {entry.revision}
                                                                        </span>
                                                                    );
                                                                })()}
                                                                <span className="text-[9px] font-mono text-text-muted opacity-70">
                                                                    {new Date(entry.timestamp).toLocaleTimeString()} • {new Date(entry.timestamp).toLocaleDateString()}
                                                                </span>
                                                            </div>
                                                            <div className="flex items-center gap-2 font-mono text-[9px]">
                                                                {entry.summary?.added > 0 && <span className="text-emerald-400 font-bold">+{entry.summary.added} added</span>}
                                                                {entry.summary?.removed > 0 && <span className="text-red-400 font-bold">-{entry.summary.removed} removed</span>}
                                                                {entry.summary?.modified > 0 && <span className="text-amber-400 font-bold">~{entry.summary.modified} modified</span>}
                                                            </div>
                                                        </div>

                                                        {/* Diff items list */}
                                                        <div className="space-y-1 pl-1 pt-1 font-mono text-[9.5px]">
                                                            {(!entry.diff || entry.diff.length === 0) ? (
                                                                <p className="text-text-muted opacity-50 text-[9px]">No items changed in this revision.</p>
                                                            ) : (
                                                                entry.diff.map((item: any, idx: number) => (
                                                                    <div key={idx} className="flex items-center gap-2 leading-relaxed">
                                                                        {item.action === 'added' && (
                                                                            <span className="px-1 py-0.2 bg-emerald-500/10 text-emerald-400 rounded text-[8px] font-black uppercase">
                                                                                + ADDED
                                                                            </span>
                                                                        )}
                                                                        {item.action === 'removed' && (
                                                                            <span className="px-1 py-0.2 bg-red-500/10 text-red-400 rounded text-[8px] font-black uppercase">
                                                                                - REMOVED
                                                                            </span>
                                                                        )}
                                                                        {item.action === 'modified' && (
                                                                            <span className="px-1 py-0.2 bg-amber-500/10 text-amber-400 rounded text-[8px] font-black uppercase">
                                                                                ~ MODIFIED
                                                                            </span>
                                                                        )}
                                                                        <span className="font-bold text-text-primary">{item.name}</span>
                                                                        {item.details && <span className="text-text-muted opacity-75 text-[9px]">({item.details})</span>}
                                                                    </div>
                                                                ))
                                                            )}
                                                        </div>
                                                    </div>
                                                ))
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Primary: Peer Table */}
                            <div className="bg-card border border-border rounded-2xl shadow-sm">
                                <div className="p-5 border-b border-border/50 flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 bg-purple-600/10 rounded-lg text-purple-500">
                                            <Users size={16} />
                                        </div>
                                        <div>
                                            <h3 className="text-sm font-black text-text-primary tracking-tight">Registered Targets</h3>
                                            <p className="text-[9px] text-text-muted mt-0.5 opacity-60">Targets registered with this leader</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button
                                            onClick={checkAllPeersVersions}
                                            className="px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider bg-card-secondary hover:bg-card-hover border border-border text-text-muted hover:text-text-primary transition-all flex items-center gap-1.5"
                                            title="Check Docker Hub updates for all registered nodes"
                                        >
                                            <RefreshCw size={11} />
                                            Check Fleet Updates
                                        </button>
                                        <span className="text-[10px] font-mono font-bold text-text-muted bg-card-secondary px-2.5 py-1 rounded-lg border border-border">
                                            {registryStatus?.local_instances?.length ?? 0} registered
                                        </span>
                                        <button
                                            onClick={() => {
                                                apiFetch('/api/registry/status', { headers: authHeaders }).then(r => r.json()).then(setRegistryStatus);
                                                checkAllPeersVersions();
                                            }}
                                            className="p-2 hover:bg-card-hover rounded-xl text-text-muted transition-all"
                                            title="Refresh"
                                        >
                                            <RefreshCw size={14} />
                                        </button>
                                    </div>
                                </div>

                                <div className="overflow-auto">
                                    {!registryStatus?.local_instances?.length ? (
                                        <div className="py-16 text-center">
                                            <div className="w-12 h-12 mx-auto mb-4 rounded-2xl bg-purple-600/10 text-purple-500 flex items-center justify-center">
                                                <Users size={24} />
                                            </div>
                                            <p className="text-[10px] font-bold text-text-muted tracking-widest opacity-50 uppercase">No targets registered yet</p>
                                            <p className="text-[9px] text-text-muted opacity-40 mt-1">Use the onboard command below to add a remote target</p>
                                        </div>
                                    ) : (
                                        <table className="w-full text-left">
                                            <thead>
                                                <tr className="border-b border-border/50">
                                                    <th className="pb-3 pt-4 px-5 text-[9px] font-black text-text-muted uppercase tracking-[0.2em]">Target</th>
                                                    <th className="pb-3 pt-4 px-5 text-[9px] font-black text-text-muted uppercase tracking-[0.2em]">IP</th>
                                                    <th className="pb-3 pt-4 px-5 text-[9px] font-black text-text-muted uppercase tracking-[0.2em]">Capabilities</th>
                                                    <th className="pb-3 pt-4 px-5 text-[9px] font-black text-text-muted uppercase tracking-[0.2em]">Version</th>
                                                    <th className="pb-3 pt-4 px-5 text-[9px] font-black text-text-muted uppercase tracking-[0.2em] text-right">Last Seen</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {registryStatus.local_instances.map((inst: any) => (
                                                    <tr key={inst.instance_id} className="group hover:bg-card-hover/50 transition-colors border-b border-border/20 last:border-0">
                                                        <td className="py-3.5 px-5">
                                                            <div className="flex items-center gap-2.5">
                                                                <div className="w-7 h-7 rounded-lg bg-purple-600/10 text-purple-400 flex items-center justify-center shrink-0">
                                                                    <Server size={13} />
                                                                </div>
                                                                <span className="text-[11px] font-black text-text-primary">{inst.instance_id}</span>
                                                            </div>
                                                        </td>
                                                        <td className="py-3.5 px-5 font-mono text-[10px] text-text-secondary">{inst.ip_private}</td>
                                                        <td className="py-3.5 px-5">
                                                            <div className="flex gap-1.5 items-center">
                                                                {inst.capabilities?.voice && <div className="w-2 h-2 rounded-full bg-blue-500 shadow-[0_0_6px_rgba(59,130,246,0.5)]" title="Voice" />}
                                                                {inst.capabilities?.xfr && <div className="w-2 h-2 rounded-full bg-cyan-500 shadow-[0_0_6px_rgba(6,182,212,0.5)]" title="Speedtest" />}
                                                                {inst.capabilities?.convergence && <div className="w-2 h-2 rounded-full bg-purple-500 shadow-[0_0_6px_rgba(168,85,247,0.5)]" title="Failover" />}
                                                                {inst.capabilities?.security && <div className="w-2 h-2 rounded-full bg-red-500 shadow-[0_0_6px_rgba(239,68,68,0.5)]" title="Security" />}
                                                            </div>
                                                        </td>
                                                        <td className="py-3.5 px-5">
                                                            <div className="flex flex-col gap-0.5">
                                                                <div className="flex items-center gap-1.5">
                                                                    <span className="font-mono text-[10px] font-bold text-text-primary">
                                                                        {peerMaintStatus[inst.instance_id]?.current || inst.meta?.version || 'v2'}
                                                                    </span>
                                                                    {peerMaintStatus[inst.instance_id]?.loading && (
                                                                        <RefreshCw size={10} className="animate-spin text-text-muted" />
                                                                    )}
                                                                </div>
                                                                {peerMaintStatus[inst.instance_id]?.updateAvailable ? (
                                                                    <button
                                                                        onClick={() => setActiveTab('maintenance')}
                                                                        title="Update available — click to manage in Maintenance & Updates"
                                                                        className="inline-flex items-center gap-1 text-[9px] font-black text-amber-500 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20 hover:bg-amber-500/20 transition-all cursor-pointer w-fit"
                                                                    >
                                                                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                                                                        Update v{peerMaintStatus[inst.instance_id]?.latest} →
                                                                    </button>
                                                                ) : peerMaintStatus[inst.instance_id]?.current ? (
                                                                    <span className="inline-flex items-center gap-1 text-[9px] font-bold text-emerald-500 opacity-80">
                                                                        <CheckCircle2 size={10} /> Up to date
                                                                    </span>
                                                                ) : null}
                                                            </div>
                                                        </td>
                                                        <td className="py-3.5 px-5 text-[10px] text-text-muted font-bold whitespace-nowrap text-right">
                                                            {(() => {
                                                                const fmt = formatTargetTimestamp(inst.last_seen);
                                                                if (!fmt) return <span className="opacity-50">—</span>;
                                                                return (
                                                                    <span className="font-mono text-[9px] bg-card-secondary px-1.5 py-0.5 rounded border border-border/80" title={`Last seen: ${fmt.full}`}>
                                                                        {fmt.relative}
                                                                    </span>
                                                                );
                                                            })()}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    )}
                                </div>
                            </div>
                        </>
                    )}

                    {/* ════════ PEER / STANDALONE VIEW ════════ */}
                    {!isLeader && (
                        <div className="space-y-6">
                            {/* Connection status card */}
                            {(isPeerConnected || isEnrolledPeer) && (
                                <div className="p-4 bg-blue-500/5 border border-blue-500/15 rounded-xl space-y-3">
                                    <div className="flex items-center justify-between gap-4">
                                        <div className="flex items-center gap-3">
                                            <div className="relative">
                                                <Server size={28} className="text-blue-400" />
                                                <div className={cn(
                                                    "absolute -top-1 -right-1 w-3 h-3 rounded-full border-2 border-card shadow",
                                                    isPeerConnected ? "bg-green-500" : "bg-amber-500"
                                                )} />
                                            </div>
                                            <div>
                                                <p className="text-[10px] font-black text-text-muted uppercase tracking-widest">Active Leader Controller</p>
                                                <p className="text-sm font-black text-text-primary">{registryStatus?.leader_info?.id || registryStatus?.leader_tunnel_info?.siteName || 'Cluster Leader'}</p>
                                                <p className="text-[10px] font-mono text-blue-400">
                                                    {registryStatus?.active_leader_endpoint || registryStatus?.enrolled_leader_url || registryStatus?.static_leader_url || registryStatus?.leader_info?.ip || registryStatus?.registry_url || 'Managed via Leader'}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            {onOpenNodeRoleModal && (
                                                <button
                                                    type="button"
                                                    onClick={onOpenNodeRoleModal}
                                                    className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-card hover:bg-card-hover text-blue-400 border border-blue-500/30 transition-all"
                                                    title="Edit or switch Leader Controller URL without unenrolling"
                                                >
                                                    ✎ Switch Endpoint
                                                </button>
                                            )}
                                            <span className={cn(
                                                "text-[9px] font-black uppercase flex items-center gap-1.5 px-2.5 py-1 rounded-full border",
                                                isPeerConnected
                                                    ? "text-green-500 bg-green-500/10 border-green-500/20"
                                                    : "text-amber-500 bg-amber-500/10 border-amber-500/20"
                                            )}>
                                                <div className={cn("w-1.5 h-1.5 rounded-full animate-pulse", isPeerConnected ? "bg-green-500" : "bg-amber-500")} />
                                                {isPeerConnected ? 'Connected' : 'Enrolled'}
                                            </span>
                                        </div>
                                    </div>

                                    {Array.isArray(registryStatus?.candidate_endpoints) && registryStatus.candidate_endpoints.length > 1 && (
                                        <div className="pt-2 border-t border-blue-500/15 flex items-center justify-between gap-2 flex-wrap">
                                            <span className="text-[10px] font-bold text-text-muted uppercase tracking-wider">
                                                Candidate Endpoints (Smart Failover):
                                            </span>
                                            <div className="flex flex-wrap gap-1.5">
                                                {registryStatus.candidate_endpoints.map((ep: string) => {
                                                    const cleanEp = ep.replace(/\/$/, '');
                                                    const activeEp = (registryStatus?.active_leader_endpoint || registryStatus?.enrolled_leader_url || '').replace(/\/$/, '');
                                                    const isActive = cleanEp === activeEp;
                                                    const metric = Array.isArray(registryStatus?.candidate_endpoint_metrics)
                                                        ? registryStatus.candidate_endpoint_metrics.find((m: any) => m.url?.replace(/\/$/, '') === cleanEp)
                                                        : null;
                                                    return (
                                                        <button
                                                            key={cleanEp}
                                                            type="button"
                                                            onClick={() => handleSaveStaticLeader(cleanEp)}
                                                            disabled={saving}
                                                            className={cn(
                                                                "px-2 py-0.5 rounded-md border text-[10px] font-mono flex items-center gap-1.5 transition-all",
                                                                isActive
                                                                    ? "bg-blue-500/15 border-blue-500/40 text-blue-400 font-bold"
                                                                    : "bg-card border-border/70 hover:border-blue-500/40 text-text-secondary"
                                                            )}
                                                            title={isActive ? "Active WebSocket endpoint" : "Click to switch WebSocket connection to this endpoint"}
                                                        >
                                                            <span className={cn("w-1.5 h-1.5 rounded-full", isActive ? "bg-emerald-400" : "bg-text-muted/40")} />
                                                            <span>{cleanEp}</span>
                                                            {(metric?.ewmaRttMs ?? metric?.rttEwmaMs) != null && (
                                                                <span className="text-[9px] text-emerald-400">
                                                                    {metric.ewmaRttMs ?? metric.rttEwmaMs}ms
                                                                </span>
                                                            )}
                                                            {metric?.score != null && (
                                                                <span className="text-[9px] text-text-muted">
                                                                    (score {metric.score})
                                                                </span>
                                                            )}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Mesh Provisioning Status & Opt-In Card */}
                            <div className="bg-card border border-border rounded-2xl p-6 shadow-sm space-y-4">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 bg-purple-600/10 rounded-lg text-purple-500">
                                            <Layers size={18} />
                                        </div>
                                        <div>
                                            <h3 className="text-sm font-black text-text-primary tracking-tight">Mesh Provisioning</h3>
                                            <p className="text-[10px] text-text-muted mt-0.5 opacity-70">Automatically pull shared application catalogues and probes published by your Leader</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        {provisioningData?.state?.enabled && (
                                            <button
                                                onClick={handleSyncNow}
                                                disabled={isSyncingPeer}
                                                className="px-3.5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest bg-blue-600 hover:bg-blue-500 text-white transition-all flex items-center gap-2 shadow-sm"
                                            >
                                                <RefreshCw size={12} className={isSyncingPeer ? "animate-spin" : ""} />
                                                Sync Now
                                            </button>
                                        )}
                                        <button
                                            onClick={() => handleToggleProvisioning(!provisioningData?.state?.enabled)}
                                            disabled={provisioningToggling}
                                            className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 border shadow-sm ${
                                                provisioningData?.state?.enabled
                                                    ? "bg-emerald-600/20 text-emerald-400 border-emerald-500/30 hover:bg-emerald-600/30"
                                                    : "bg-card-secondary text-text-muted border-border hover:border-emerald-500/30"
                                            }`}
                                        >
                                            {provisioningToggling ? <RefreshCw size={12} className="animate-spin" /> : <Power size={12} />}
                                            {provisioningData?.state?.enabled ? 'Mesh Provisioning: ON' : 'Mesh Provisioning: OFF'}
                                        </button>
                                    </div>
                                </div>

                                {provisioningData?.state?.enabled ? (
                                    <>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
                                            {[
                                                { key: 'applications', label: 'Applications Sync', icon: Globe, color: 'emerald' },
                                                { key: 'connectivity-probes', label: 'Probes Sync', icon: Zap, color: 'cyan' },
                                                { key: 'convergence-sla', label: 'SLA Sync', icon: Activity, color: 'purple' },
                                                { key: 'prisma-sase', label: 'Prisma SASE Sync', icon: Lock, color: 'blue' },
                                                { key: 'ca-certificates', label: 'CA Certificates Sync', icon: ShieldCheck, color: 'emerald' },
                                                { key: 'security-config', label: 'Security Sync', icon: Shield, color: 'red' },
                                                { key: 'voice-config', label: 'Voice Sync', icon: PhoneCall, color: 'indigo' },
                                                { key: 'iot-config', label: 'IoT Sync', icon: Radio, color: 'amber' },
                                                { key: 'custom-tcp-apps', label: 'TCP Apps Sync', icon: Server, color: 'teal' },
                                                { key: 'xfr-presets', label: 'Speedtest Presets Sync', icon: Gauge, color: 'blue' },
                                                { key: 'pcap-profiles', label: 'PCAP Replay Sync', icon: FileCode, color: 'purple' },
                                                { key: 'cloud-config', label: 'Cloud Probes Sync', icon: Globe, color: 'sky' },
                                            ].map(b => {
                                                const Icon = b.icon;
                                                const bState = provisioningData?.state?.appliedRevisions?.[b.key];
                                                const rev = bState?.revision || 0;
                                                const status = bState?.status || 'pending';
                                                return (
                                                    <div key={b.key} className="bg-card-secondary/30 border border-border/50 rounded-xl p-3 flex items-center justify-between">
                                                        <div className="flex items-center gap-2">
                                                            <Icon size={14} className="text-blue-500" />
                                                            <span className="text-[10px] font-bold text-text-muted uppercase tracking-wider">{b.label}</span>
                                                        </div>
                                                        <div className="flex flex-col items-end">
                                                            <span className={`font-mono text-[10px] font-bold ${
                                                                status === "applied" ? "text-emerald-400" : status === "failed" ? "text-rose-400" : "text-amber-400"
                                                            }`}>
                                                                rev {rev} ({status})
                                                            </span>
                                                            {(() => {
                                                                const appliedTime = formatSyncTime(bState?.appliedAt);
                                                                if (!appliedTime) return null;
                                                                return (
                                                                    <span className="text-[8.5px] font-mono text-cyan-400/80 flex items-center gap-0.5" title={`Applied at ${appliedTime.time} (${appliedTime.rel})`}>
                                                                        ⏱️ {appliedTime.time} <span className="opacity-60">({appliedTime.rel})</span>
                                                                    </span>
                                                                );
                                                            })()}
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>

                                        {/* Collapsible Sync Audit History & Diff Log */}
                                        <div className="mt-4 border-t border-border/40 pt-4">
                                            <button
                                                onClick={() => setHistoryExpanded(!historyExpanded)}
                                                className="w-full flex items-center justify-between p-2.5 rounded-xl bg-card-secondary/30 hover:bg-card-secondary/60 border border-border/50 text-[10px] font-black uppercase tracking-widest text-text-muted hover:text-text-primary transition-all select-none"
                                            >
                                                <div className="flex items-center gap-2">
                                                    <History size={14} className="text-blue-400" />
                                                    <span>Sync Audit History & Diff Log</span>
                                                    {provisioningData?.state?.history && provisioningData.state.history.length > 0 && (
                                                        <span className="px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20 font-mono text-[9px]">
                                                            {provisioningData.state.history.length} entries
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="flex items-center gap-1">
                                                    <span className="text-[9px] opacity-70 font-mono">{historyExpanded ? 'Hide' : 'Expand'}</span>
                                                    {historyExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                                                </div>
                                            </button>

                                            {historyExpanded && (
                                                <div className="mt-3 space-y-3 max-h-72 overflow-y-auto pr-1 animate-in slide-in-from-top-2 duration-200">
                                                    {(!provisioningData?.state?.history || provisioningData.state.history.length === 0) ? (
                                                        <div className="p-4 text-center text-[10px] text-text-muted font-bold opacity-60 bg-card/40 rounded-xl border border-dashed border-border/50">
                                                            No sync revision history recorded yet.
                                                        </div>
                                                    ) : (
                                                        provisioningData.state.history.map((entry: any) => (
                                                            <div key={entry.id} className="p-3 bg-card-secondary/50 border border-border/60 rounded-xl space-y-2 text-[10px]">
                                                                <div className="flex items-center justify-between border-b border-border/30 pb-2">
                                                                    <div className="flex items-center gap-2">
                                                                        <span className="px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-widest bg-blue-500/10 text-blue-400 border border-blue-500/20">
                                                                            {entry.type === 'applications' ? 'Apps' : entry.type === 'connectivity-probes' ? 'Probes' : entry.type === 'convergence-sla' ? 'SLA' : entry.type === 'prisma-sase' ? 'Prisma SASE' : entry.type === 'security-config' ? 'Security' : entry.type === 'voice-config' ? 'Voice' : entry.type === 'custom-tcp-apps' ? 'TCP Apps' : entry.type === 'xfr-presets' ? 'Speedtest Presets' : entry.type === 'cloud-config' ? 'Cloud' : 'IoT'} rev {entry.revision}
                                                                        </span>
                                                                        <span className="text-[9px] font-mono text-text-muted opacity-70">
                                                                            {new Date(entry.timestamp).toLocaleTimeString()} • {new Date(entry.timestamp).toLocaleDateString()}
                                                                        </span>
                                                                    </div>
                                                                    <div className="flex items-center gap-2 font-mono text-[9px]">
                                                                        {entry.summary?.added > 0 && <span className="text-emerald-400 font-bold">+{entry.summary.added} added</span>}
                                                                        {entry.summary?.removed > 0 && <span className="text-red-400 font-bold">-{entry.summary.removed} removed</span>}
                                                                        {entry.summary?.modified > 0 && <span className="text-amber-400 font-bold">~{entry.summary.modified} modified</span>}
                                                                    </div>
                                                                </div>

                                                                <div className="space-y-1 pl-1 pt-1 font-mono text-[9.5px]">
                                                                    {(!entry.diff || entry.diff.length === 0) ? (
                                                                        <p className="text-text-muted opacity-50 text-[9px]">No items changed in this revision.</p>
                                                                    ) : (
                                                                        entry.diff.map((item: any, idx: number) => (
                                                                            <div key={idx} className="flex items-center gap-2 leading-relaxed">
                                                                                {item.action === 'added' && (
                                                                                    <span className="px-1 py-0.2 bg-emerald-500/10 text-emerald-400 rounded text-[8px] font-black uppercase">
                                                                                        + ADDED
                                                                                    </span>
                                                                                )}
                                                                                {item.action === 'removed' && (
                                                                                    <span className="px-1 py-0.2 bg-red-500/10 text-red-400 rounded text-[8px] font-black uppercase">
                                                                                        - REMOVED
                                                                                    </span>
                                                                                )}
                                                                                {item.action === 'modified' && (
                                                                                    <span className="px-1 py-0.2 bg-amber-500/10 text-amber-400 rounded text-[8px] font-black uppercase">
                                                                                        ~ MODIFIED
                                                                                    </span>
                                                                                )}
                                                                                <span className="font-bold text-text-primary">{item.name}</span>
                                                                                {item.details && <span className="text-text-muted opacity-75 text-[9px]">({item.details})</span>}
                                                                            </div>
                                                                        ))
                                                                    )}
                                                                </div>
                                                            </div>
                                                        ))
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </>
                                ) : (
                                    <div className="p-3 bg-card-secondary/20 border border-border/40 rounded-xl text-[9px] font-bold text-text-muted opacity-60">
                                        Global provisioning is OFF. Your local active configuration is preserved and unmanaged by the Leader. Enable to auto-sync with Leader publications.
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>
                );
            })()}

            {activeTab === 'targets' && (
                <div className="bg-card border border-border rounded-2xl p-8 shadow-sm space-y-8">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-emerald-600/10 rounded-lg text-emerald-600 dark:text-emerald-400">
                                <MapPin size={20} />
                            </div>
                            <div>
                                <h2 className="text-lg font-black text-text-primary tracking-tight">External &amp; Generic Targets</h2>
                                <p className="text-[10px] font-bold text-text-muted tracking-widest mt-1 opacity-70">Passive test endpoints (gateways, DNS, cloud/local servers) — Stigix cluster peers are discovered automatically via Fleet / Add Node</p>
                            </div>
                        </div>
                        <div className="flex gap-2">
                            <button
                                onClick={openAddTargetModal}
                                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 shadow-lg shadow-emerald-900/20"
                            >
                                <Plus size={14} />
                                Add External Target
                            </button>
                            <button
                                onClick={handleExportTargets}
                                className="px-4 py-2 bg-card-secondary hover:bg-card-hover border border-border rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2"
                            >
                                <Download size={14} />
                                Export
                            </button>
                            <input
                                id="import-targets"
                                type="file"
                                className="hidden"
                                accept=".json"
                                onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) {
                                        const reader = new FileReader();
                                        reader.onload = (ev) => handleImportTargets(ev.target?.result as string);
                                        reader.readAsText(file);
                                    }
                                }}
                            />
                            <button
                                onClick={() => document.getElementById('import-targets')?.click()}
                                className="px-4 py-2 bg-card-secondary hover:bg-card-hover border border-border rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2"
                            >
                                <Upload size={14} />
                                Import
                            </button>
                        </div>
                    </div>

                    {/* ── Add / Edit Target Modal ── */}
                    {isTargetModalOpen && (
                        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
                            <div className="bg-card border border-border rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden">
                                {/* Header */}
                                <div className="flex items-center justify-between p-6 border-b border-border/60 bg-card-secondary/20">
                                    <div className="flex items-center gap-3">
                                        <div className={cn("p-2.5 rounded-xl border shadow-sm", editingTargetId ? "bg-amber-500/10 text-amber-500 border-amber-500/20" : "bg-emerald-500/10 text-emerald-500 border-emerald-500/20")}>
                                            {editingTargetId ? <Edit2 size={20} /> : <Plus size={20} />}
                                        </div>
                                        <div>
                                            <h3 className="text-lg font-black text-text-primary tracking-tight">
                                                {editingTargetId ? 'Edit Target' : 'Configure External Target'}
                                            </h3>
                                            <p className="text-text-muted text-[10px] font-bold uppercase tracking-wider">
                                                {editingTargetId ? `MODIFYING ${newTarget.name || 'TARGET'}` : 'DEFINE A PASSIVE ENDPOINT (GATEWAY, DNS, EXTERNAL SERVER)'}
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={cancelEditTarget}
                                        className="p-1.5 text-text-muted hover:text-text-primary rounded-lg hover:bg-card-secondary transition-colors"
                                    >
                                        <X size={18} />
                                    </button>
                                </div>

                                {/* Body */}
                                <div className="p-6 space-y-5">
                                    {/* Clarification banner between Stigix fleet nodes and external targets */}
                                    <div className="flex items-start gap-2.5 text-[11px] bg-sky-500/10 border border-sky-500/20 text-sky-400 rounded-xl p-3">
                                        <Info size={16} className="text-sky-400 shrink-0 mt-0.5" />
                                        <div>
                                            <span className="font-bold text-sky-300">Adding another Stigix node?</span> If this host runs Stigix, use <span className="font-bold text-white underline decoration-sky-400/50">Fleet &rarr; Add Node</span> instead so it establishes an encrypted bi-directional WebSocket tunnel. Use this form for passive targets (Gateways, Public DNS, HTTP/iPerf servers).
                                        </div>
                                    </div>

                                    {/* Warning if IP matches an active fleet peer */}
                                    {(() => {
                                        const cleanHost = newTarget.host?.trim();
                                        const matchedPeer = cleanHost ? peers.find(p => p.ip_private?.trim() === cleanHost || p.instance_id?.trim() === cleanHost) : null;
                                        if (!matchedPeer) return null;
                                        return (
                                            <div className="flex items-start gap-2.5 text-[11px] bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-xl p-3">
                                                <AlertTriangle size={16} className="text-amber-400 shrink-0 mt-0.5" />
                                                <div>
                                                    <span className="font-bold text-amber-300">Note:</span> This IP matches active Fleet Node <span className="font-bold text-white">"{matchedPeer.site || matchedPeer.instance_id}"</span>. Cluster nodes are already probed automatically. Adding it here creates a manual static duplicate.
                                                </div>
                                            </div>
                                        );
                                    })()}

                                    {targetError && (
                                        <div className="flex items-center gap-2 text-red-500 text-[10px] font-bold bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-2.5">
                                            <AlertCircle size={14} />{targetError}
                                        </div>
                                    )}

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div className="space-y-1.5">
                                            <label className="text-[10px] font-black text-text-muted uppercase tracking-widest">Site Name</label>
                                            <input
                                                type="text"
                                                placeholder="DC1, Branch-Paris…"
                                                value={newTarget.name}
                                                onChange={e => setNewTarget({ ...newTarget, name: e.target.value })}
                                                className="w-full bg-card-secondary border border-border text-text-primary rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 text-xs font-bold tracking-wider transition-all shadow-sm"
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <label className="text-[10px] font-black text-text-muted uppercase tracking-widest">Target URL / IP Address</label>
                                            <input
                                                type="text"
                                                placeholder="192.168.1.100 or mysite.com"
                                                value={newTarget.host}
                                                onChange={e => setNewTarget({ ...newTarget, host: e.target.value })}
                                                className="w-full bg-card-secondary border border-border text-text-primary rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 text-xs font-mono font-bold tracking-wider transition-all shadow-sm"
                                            />
                                        </div>
                                    </div>

                                    {/* Capability Toggles */}
                                    <div className="space-y-2">
                                        <label className="text-[10px] font-black text-text-muted uppercase tracking-widest">Capabilities</label>
                                        <div className="flex flex-wrap gap-2">
                                            {CAP_LABELS.map(({ key, label, color }) => (
                                                <button
                                                    key={key}
                                                    type="button"
                                                    onClick={() => setNewTarget(t => ({ ...t, capabilities: { ...t.capabilities, [key]: !t.capabilities[key] } }))}
                                                    className={cn(
                                                        "px-3.5 py-2 rounded-xl text-xs font-black border transition-all shadow-sm flex items-center gap-1.5",
                                                        newTarget.capabilities[key]
                                                            ? `bg-${color}-600/15 text-${color}-500 border-${color}-500/40 ring-1 ring-${color}-500/20`
                                                            : "bg-card-secondary/60 text-text-muted border-border hover:border-text-muted hover:text-text-primary"
                                                    )}
                                                >
                                                    <div className={cn("w-1.5 h-1.5 rounded-full", newTarget.capabilities[key] ? `bg-${color}-500` : "bg-text-muted/40")} />
                                                    {label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Port Overrides (optional) */}
                                    <div className="pt-2 border-t border-border/40">
                                        <button
                                            type="button"
                                            onClick={() => setShowTargetPorts(p => !p)}
                                            className="text-[10px] font-black text-text-muted tracking-widest flex items-center gap-1.5 hover:text-text-primary transition-colors"
                                        >
                                            {showTargetPorts ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                                            PORT OVERRIDES (OPTIONAL)
                                        </button>
                                        {showTargetPorts && (
                                            <div className="mt-3 grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                                                {[
                                                    { key: 'voice', label: 'Voice', placeholder: '6100' },
                                                    { key: 'convergence', label: 'Failover', placeholder: '6200' },
                                                    { key: 'iperf', label: 'Iperf', placeholder: '5201' },
                                                    { key: 'http', label: 'HTTP', placeholder: '8082' },
                                                    { key: 'xfr', label: 'Speedtest', placeholder: '9000' },
                                                ].map(({ key, label, placeholder }) => (
                                                    <div key={key} className="space-y-1">
                                                        <label className="text-[9px] font-black text-text-muted">{label}</label>
                                                        <input
                                                            type="number"
                                                            placeholder={placeholder}
                                                            value={(newTarget.ports as any)?.[key] ?? ''}
                                                            onChange={e => setNewTarget(t => ({
                                                                ...t,
                                                                ports: { ...t.ports, [key]: e.target.value ? parseInt(e.target.value) : undefined }
                                                            }))}
                                                            className="w-full bg-card-secondary border border-border text-text-primary rounded-lg px-2.5 py-1.5 text-[10px] font-mono outline-none focus:ring-1 focus:ring-emerald-500"
                                                        />
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Footer */}
                                <div className="flex items-center justify-end gap-3 p-5 border-t border-border/60 bg-card-secondary/20">
                                    <button
                                        type="button"
                                        onClick={cancelEditTarget}
                                        className="px-5 py-2.5 text-text-muted hover:text-text-primary text-xs font-bold tracking-wider transition-colors"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="button"
                                        onClick={saveTarget}
                                        className={cn(
                                            "px-6 py-2.5 rounded-xl text-xs font-black tracking-wider transition-all flex items-center gap-2 shadow-lg",
                                            editingTargetId
                                                ? "bg-amber-600 hover:bg-amber-500 text-white shadow-amber-900/30"
                                                : "bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-900/30"
                                        )}
                                    >
                                        {editingTargetId ? <><Edit2 size={14} /> Update Target</> : <><Plus size={14} /> Add Target</>}
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                        {/* ── Local Target Service Control (EICAR Security Target) ── */}
                        <div className="bg-card-secondary/30 border border-border rounded-2xl p-5 shadow-inner">
                            <div className="flex items-center justify-between pb-4 border-b border-border/60">
                                <div className="flex items-center gap-2">
                                    <Shield size={14} className="text-emerald-500" />
                                    <h3 className="text-xs font-black text-text-primary uppercase tracking-wider">
                                        Local Node & Services
                                    </h3>
                                </div>
                                <div className="flex items-center gap-2">
                                    {(() => {
                                        const isOffline = targetServiceStatus?.error || !targetServiceStatus;
                                        if (isOffline) return (
                                            <span className="px-2 py-0.5 rounded-full bg-red-500/10 text-red-500 border border-red-500/20 text-[9px] font-black tracking-widest shadow-sm">OFFLINE</span>
                                        );
                                        return (
                                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 text-[9px] font-black tracking-widest shadow-sm">PORT 8082 · ACTIVE</span>
                                        );
                                    })()}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4">
                                {/* ── Left Column: Site Name Inline Editor ── */}
                                <div className="bg-card/60 border border-border rounded-xl p-4 space-y-2 flex flex-col justify-between">
                                    <div>
                                        <div className="flex items-center justify-between mb-1.5">
                                            <span className="text-[9px] font-black text-text-muted tracking-widest uppercase">Local Site Name</span>
                                            {siteNameSaved && (
                                                <span className="flex items-center gap-1 text-[8px] font-black text-emerald-400 uppercase tracking-widest animate-in fade-in duration-300">
                                                    <CheckCircle size={10} /> Saved — heartbeat sent
                                                </span>
                                            )}
                                            {siteNameError && (
                                                <span className="text-[8px] font-black text-red-400 uppercase tracking-widest">{siteNameError}</span>
                                            )}
                                        </div>
                                        <div className="flex gap-2">
                                            <input
                                                id="site-name-edit"
                                                type="text"
                                                value={siteNameEdit}
                                                onChange={(e) => { setSiteNameEdit(e.target.value); setSiteNameError(null); setSiteNameSaved(false); }}
                                                onKeyDown={(e) => e.key === 'Enter' && handleSaveSiteName()}
                                                placeholder="e.g. BR5-Paris"
                                                className="flex-1 bg-card border border-border focus:border-emerald-500/50 rounded-lg px-3 py-1.5 text-xs font-mono transition-all"
                                            />
                                            <button
                                                id="site-name-save"
                                                onClick={handleSaveSiteName}
                                                disabled={siteNameSaving || !siteNameEdit.trim() || siteNameEdit.trim() === registryStatus?.site_name}
                                                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white rounded-lg text-[9px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5 shadow-[0_0_12px_rgba(16,185,129,0.2)]"
                                            >
                                                {siteNameSaving ? <RefreshCw size={10} className="animate-spin" /> : <CheckCircle size={10} />}
                                                Save
                                            </button>
                                        </div>
                                    </div>
                                    <p className="text-[8.5px] text-text-muted opacity-60">Identifies this node across the mesh and Leader.</p>
                                </div>

                                {/* ── Right Column: EICAR Security Target Service ── */}
                                {(() => {
                                    const inbandHost = (() => {
                                        if (interfaces && interfaces.length > 0 && systemInfo?.interfaceIps) {
                                            for (const iface of interfaces) {
                                                const ip = systemInfo.interfaceIps[iface];
                                                if (ip && ip !== '127.0.0.1' && !ip.startsWith('172.17.') && !ip.startsWith('172.18.')) {
                                                    return ip;
                                                }
                                            }
                                        }
                                        if (registryStatus?.detected_ip) {
                                            return registryStatus.detected_ip;
                                        }
                                        if (systemInfo?.interfaceIps) {
                                            for (const [iface, ip] of Object.entries(systemInfo.interfaceIps as Record<string, string>)) {
                                                if (ip && ip !== '127.0.0.1' && !iface.startsWith('docker') && !iface.startsWith('br-') && !iface.startsWith('veth') && !iface.startsWith('lo')) {
                                                    return ip;
                                                }
                                            }
                                        }
                                        return window.location.hostname;
                                    })();

                                    const eicarUrl = `http://${inbandHost}:8082/eicar.com.txt`;

                                    return (
                                        <div className="bg-card/60 border border-border rounded-xl p-4 space-y-2 flex flex-col justify-between">
                                            <div>
                                                <div className="flex items-center justify-between mb-1.5">
                                                    <span className="text-[9px] font-black text-rose-400 tracking-widest uppercase flex items-center gap-1.5">
                                                        <Shield size={10} className="text-rose-400" />
                                                        EICAR Test Service (AV / IPS Target)
                                                    </span>
                                                    <span className="text-[8.5px] font-mono text-emerald-400/80 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">
                                                        Port 8082
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-2 bg-card border border-border/80 rounded-lg px-2.5 py-1.5">
                                                    <span className="text-xs font-mono text-text-primary flex-1 truncate select-all">{eicarUrl}</span>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            navigator.clipboard.writeText(eicarUrl);
                                                            toast.success('EICAR URL copied to clipboard');
                                                        }}
                                                        className="p-1 hover:bg-white/10 text-text-muted hover:text-text-primary rounded transition-colors"
                                                        title="Copy EICAR URL"
                                                    >
                                                        <Copy size={12} />
                                                    </button>
                                                    <a
                                                        href={eicarUrl}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="p-1 hover:bg-emerald-500/10 text-text-muted hover:text-emerald-400 rounded transition-colors"
                                                        title="Open in new tab"
                                                    >
                                                        <ExternalLink size={12} />
                                                    </a>
                                                </div>
                                            </div>
                                            <p className="text-[8.5px] text-text-muted opacity-60">
                                                Dedicated lightweight endpoint serving the standard EICAR anti-virus string for Security test suites.
                                            </p>
                                        </div>
                                    );
                                })()}
                            </div>
                        </div>

                    {/* ── Section Header for Discovered / Remote Targets ── */}
                    <div className="pt-6 border-t border-border/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                            <h3 className="text-xs font-black text-text-primary uppercase tracking-wider flex items-center gap-2">
                                <Radio size={14} className="text-blue-500" />
                                Discovered & Static Targets
                            </h3>
                            <p className="text-[10px] text-text-muted opacity-70 tracking-tight mt-0.5">
                                Target nodes learned dynamically from the Leader or added as static entries.
                            </p>
                        </div>
                        <span className="text-[10px] font-mono font-bold text-text-muted bg-card-secondary px-2.5 py-1 rounded-lg border border-border shrink-0 self-start sm:self-auto">
                            {targets.length} {targets.length === 1 ? 'target' : 'targets'}
                        </span>
                    </div>

                    {/* ── Targets List ── */}
                    <div className="space-y-3">
                        {targets.length === 0 && (
                            <div className="text-center text-text-muted text-[10px] font-bold tracking-widest py-12 border border-dashed border-border rounded-2xl opacity-50">
                                No targets defined yet. Add one above.
                            </div>
                        )}
                        {targets.map(t => {
                            const isSelf = !!(registryStatus?.detected_ip && t.host.toLowerCase().trim() === registryStatus.detected_ip.toLowerCase().trim());
                            const isLeaderTarget = Boolean(
                                t.meta?.is_leader ||
                                (isSelf && registryStatus?.mode === 'leader') ||
                                (registryStatus?.leader_info?.ip && t.host.toLowerCase().trim() === registryStatus.leader_info.ip.toLowerCase().trim()) ||
                                (registryStatus?.leader_info?.site && t.name.toLowerCase().trim() === registryStatus.leader_info.site.toLowerCase().trim())
                            );
                            return (
                            <div
                                key={t.id}
                                className={cn(
                                    "group bg-card border border-border hover:border-emerald-500/30 rounded-xl p-3.5 flex items-center justify-between transition-all shadow-sm",
                                    !t.enabled && "opacity-50"
                                )}
                            >
                                <div className="flex items-center gap-3.5 min-w-0">
                                    <div className={cn(
                                        "w-8 h-8 rounded-lg flex items-center justify-center shrink-0 shadow-inner",
                                        isSelf ? "bg-emerald-600/10 text-emerald-500 border border-emerald-500/20" : "bg-blue-600/10 text-blue-400 border border-blue-500/20"
                                    )}>
                                        {isSelf ? <Globe size={15} /> : <Server size={15} />}
                                    </div>
                                    <div className="min-w-0 space-y-1">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            {targetReachability[t.id] === 'loading' || targetReachability[t.id] === undefined ? (
                                                <div className="w-1.5 h-1.5 rounded-full bg-border animate-pulse shrink-0" title="Checking reachability..." />
                                            ) : targetReachability[t.id] ? (
                                                <div className="relative flex h-2 w-2 items-center justify-center shrink-0" title="Reachable">
                                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" style={{ animationDuration: '3s' }}></span>
                                                    <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.7)]"></span>
                                                </div>
                                            ) : (
                                                <div className="w-1.5 h-1.5 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.7)] shrink-0" title="Unreachable" />
                                            )}
                                            <span className="text-xs font-black text-text-primary tracking-tight">{t.name}</span>

                                            {isLeaderTarget && (
                                                <span
                                                    className="px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-widest bg-indigo-500/15 text-indigo-400 border border-indigo-500/30 flex items-center gap-1 shadow-sm"
                                                    title="Cluster Target Controller (Leader)"
                                                >
                                                    <Shield size={8} className="text-indigo-400" /> Leader
                                                </span>
                                            )}

                                            {/* ── Single Unified Origin Badge ── */}
                                            {isSelf ? (
                                                <span className="px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-widest bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1 shadow-sm" title="Local Stigix Node">
                                                    <Globe size={8} /> Local Node
                                                </span>
                                            ) : t.meta?.registry ? (
                                                (() => {
                                                    const ts = t.meta?.last_seen || t.updated_at || t.created_at;
                                                    const formatted = formatTargetTimestamp(ts);
                                                    return (
                                                        <span 
                                                            className="px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-widest bg-blue-500/10 text-blue-400 border border-blue-500/30 flex items-center gap-1 shadow-sm" 
                                                            title={`Discovered via Target Controller · Last sync: ${formatted?.full || 'N/A'}`}
                                                        >
                                                            <Zap size={8} className="animate-pulse text-blue-400" />
                                                            <span>Learned {formatted ? `· ${formatted.relative}` : ''}</span>
                                                        </span>
                                                    );
                                                })()
                                            ) : (
                                                <span className="px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-widest bg-amber-500/15 text-amber-400 border border-amber-500/30" title="Configured in local static file">
                                                    Static
                                                </span>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-2.5 flex-wrap">
                                            <span className="text-[10px] text-text-muted font-mono tracking-tight font-medium">{t.host}</span>
                                            {targetTestResults[t.id] && (
                                                <span className={cn(
                                                    "text-[9px] font-mono px-1.5 py-0.2 rounded border font-bold",
                                                    targetTestResults[t.id].reachable
                                                        ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                                                        : "bg-red-500/10 text-red-400 border-red-500/20"
                                                )}>
                                                    {targetTestResults[t.id].reachable
                                                        ? `${targetTestResults[t.id].ping?.rtt_ms !== undefined ? `${targetTestResults[t.id].ping.rtt_ms.toFixed(1)}ms` : 'Reachable'}${targetTestResults[t.id].http?.isStigix ? ` • v${targetTestResults[t.id].http.version}` : ''}`
                                                        : 'Unreachable'}
                                                </span>
                                            )}

                                            {/* Compact Services Indicator */}
                                            {(() => {
                                                const activeCaps = CAP_LABELS.filter(c => t.capabilities[c.key]);
                                                const allActive = activeCaps.length === CAP_LABELS.length;
                                                return (
                                                    <div 
                                                        className="flex items-center gap-1.5 bg-card-secondary/60 px-2 py-0.5 rounded border border-border/60" 
                                                        title={`Services: ${activeCaps.map(c => c.label).join(', ')}`}
                                                    >
                                                        <div className="flex items-center gap-1">
                                                            {CAP_LABELS.map(({ key, label, dotClass }) => {
                                                                const isEnabled = !!t.capabilities[key];
                                                                return (
                                                                    <div
                                                                        key={key}
                                                                        className={cn(
                                                                            "w-1.5 h-1.5 rounded-full",
                                                                            isEnabled ? `${dotClass} shadow-[0_0_4px_currentColor]` : "bg-white/10 opacity-30"
                                                                        )}
                                                                        title={`${label}: ${isEnabled ? 'Enabled' : 'Disabled'}`}
                                                                    />
                                                                );
                                                            })}
                                                        </div>
                                                        <span className="text-[8px] font-mono font-bold text-text-muted">
                                                            {allActive ? 'All Services (6)' : `${activeCaps.length}/${CAP_LABELS.length} Services`}
                                                        </span>
                                                    </div>
                                                );
                                            })()}
                                        </div>
                                    </div>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                    <button
                                        onClick={() => handleTestTarget(t)}
                                        disabled={testingTargetId === t.id}
                                        className={cn(
                                            "p-1.5 rounded-lg transition-all",
                                            testingTargetId === t.id
                                                ? "text-amber-400 bg-amber-500/10"
                                                : "text-text-muted hover:text-amber-400 hover:bg-amber-500/10"
                                        )}
                                        title="Test Target Reachability & Services"
                                    >
                                        {testingTargetId === t.id ? <RefreshCw size={13} className="animate-spin" /> : <Activity size={13} />}
                                    </button>
                                    <button
                                        onClick={() => toggleTargetEnabled(t)}
                                        className={cn(
                                            "p-1.5 rounded-lg transition-all",
                                            t.enabled ? "text-emerald-400 hover:bg-emerald-500/10" : "text-text-muted hover:bg-card-hover"
                                        )}
                                        title="Enable/Disable"
                                    >
                                        <Power size={13} />
                                    </button>
                                    <button
                                        onClick={() => startEditTarget(t)}
                                        className="p-1.5 hover:bg-card-hover rounded-lg text-text-muted hover:text-text-primary transition-all"
                                        title="Edit"
                                    >
                                        <Edit2 size={13} />
                                    </button>
                                    <button
                                        onClick={() => deleteTarget(t.id)}
                                        className="p-1.5 hover:bg-red-600/10 rounded-lg text-text-muted hover:text-red-500 transition-all"
                                        title="Delete"
                                    >
                                        <Trash2 size={13} />
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                    </div>
                </div>
                )}

                {activeTab === 'mcp' && (
                    <div className="space-y-6">
                        {/* ── Stigix In-App AI Copilot (BYOK) Card ── */}
                        <div className="bg-card border border-border rounded-2xl p-6 shadow-sm">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                                <div className="flex items-center gap-4">
                                    <div className="p-3 bg-blue-600/10 rounded-xl text-blue-500">
                                        <Bot size={24} />
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-3">
                                            <h2 className="text-lg font-black text-text-primary tracking-tight">Stigix In-App AI Copilot</h2>
                                            <span className={cn(
                                                "px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider border",
                                                copilotProvider === 'vertex'
                                                    ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                                                    : (copilotProvider === 'deepseek'
                                                        ? "bg-indigo-500/10 text-indigo-400 border-indigo-500/20"
                                                        : "bg-blue-500/10 text-blue-400 border-blue-500/20")
                                            )}>
                                                {copilotProvider === 'vertex' ? 'GCP Vertex AI' : (copilotProvider === 'deepseek' ? 'BYOK DeepSeek' : 'BYOK Claude')}
                                            </span>
                                        </div>
                                        <p className="text-[10px] font-bold text-text-muted tracking-widest mt-0.5 opacity-70">
                                            Native Conversational Assistant for SD-WAN & SASE Orchestration
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className={cn(
                                        "flex items-center gap-2 px-3 py-1 rounded-full text-[10px] font-black tracking-widest uppercase border",
                                        copilotConfig?.hasKey 
                                            ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20" 
                                            : "bg-amber-500/10 text-amber-500 border-amber-500/20"
                                    )}>
                                        <div className={cn("w-2 h-2 rounded-full", copilotConfig?.hasKey ? "bg-emerald-500" : "bg-amber-500 animate-pulse")} />
                                        {copilotConfig?.hasKey ? "Key Configured" : "Key Required"}
                                    </span>
                                </div>
                            </div>

                            {/* Provider Selection Tabs */}
                            <div className="flex bg-card-secondary/70 p-1 rounded-xl border border-border mb-4 max-w-xl">
                                <button
                                    type="button"
                                    onClick={async () => {
                                        setCopilotProvider('anthropic');
                                        setCopilotApiKey('');
                                        try {
                                            const res = await apiFetch('/api/copilot/config', {
                                                method: 'POST',
                                                headers: authHeaders,
                                                body: JSON.stringify({ provider: 'anthropic' })
                                            });
                                            if (res.ok) {
                                                const d = await res.json();
                                                setCopilotConfig(d.config || d);
                                                onUpdateCopilotConfig?.();
                                            }
                                        } catch {}
                                    }}
                                    className={cn(
                                        "flex-1 py-1.5 text-xs font-black rounded-lg transition-all",
                                        copilotProvider === 'anthropic'
                                            ? "bg-blue-600 text-white shadow-sm"
                                            : "text-text-muted hover:text-text-primary"
                                    )}
                                >
                                    Anthropic (Claude)
                                </button>
                                <button
                                    type="button"
                                    onClick={async () => {
                                        setCopilotProvider('deepseek');
                                        setCopilotApiKey('');
                                        try {
                                            const res = await apiFetch('/api/copilot/config', {
                                                method: 'POST',
                                                headers: authHeaders,
                                                body: JSON.stringify({ provider: 'deepseek' })
                                            });
                                            if (res.ok) {
                                                const d = await res.json();
                                                setCopilotConfig(d.config || d);
                                                onUpdateCopilotConfig?.();
                                            }
                                        } catch {}
                                    }}
                                    className={cn(
                                        "flex-1 py-1.5 text-xs font-black rounded-lg transition-all",
                                        copilotProvider === 'deepseek'
                                            ? "bg-indigo-600 text-white shadow-sm"
                                            : "text-text-muted hover:text-text-primary"
                                    )}
                                >
                                    DeepSeek (V3 / R1)
                                </button>
                                <button
                                    type="button"
                                    onClick={async () => {
                                        setCopilotProvider('vertex');
                                        try {
                                            const res = await apiFetch('/api/copilot/config', {
                                                method: 'POST',
                                                headers: authHeaders,
                                                body: JSON.stringify({ provider: 'vertex' })
                                            });
                                            if (res.ok) {
                                                const d = await res.json();
                                                setCopilotConfig(d.config || d);
                                                onUpdateCopilotConfig?.();
                                            }
                                        } catch {}
                                    }}
                                    className={cn(
                                        "flex-1 py-1.5 text-xs font-black rounded-lg transition-all",
                                        copilotProvider === 'vertex'
                                            ? "bg-emerald-600 text-white shadow-sm"
                                            : "text-text-muted hover:text-text-primary"
                                    )}
                                >
                                    GCP Vertex AI (Gemini)
                                </button>
                            </div>

                            <div className="space-y-4">
                                {copilotProvider === 'vertex' ? (
                                    <div className="bg-card-secondary/30 border border-border rounded-xl p-4 space-y-3">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <label className="text-xs font-black uppercase tracking-wider text-text-primary">
                                                GCP Vertex AI Project &amp; Credentials
                                            </label>
                                            {copilotConfig?.hasVertexConfig && (
                                                <span className="text-[11px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                                                    Active: {copilotConfig.maskedVertexCredentials || copilotConfig.vertexProjectId}
                                                </span>
                                            )}
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            <div className="space-y-1">
                                                <label className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                                                    GCP Project ID
                                                </label>
                                                <input
                                                    type="text"
                                                    value={vertexProjectId}
                                                    onChange={(e) => setVertexProjectId(e.target.value)}
                                                    placeholder="my-gcp-project-id"
                                                    className="w-full bg-card border border-border focus:border-emerald-500 rounded-xl px-3.5 py-2 text-xs font-mono text-text-primary focus:outline-none shadow-inner"
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                                                    Vertex AI Location
                                                </label>
                                                <input
                                                    type="text"
                                                    value={vertexLocation}
                                                    onChange={(e) => setVertexLocation(e.target.value)}
                                                    placeholder="global (recommended for Gemini 3.8 / 4)"
                                                    className="w-full bg-card border border-border focus:border-emerald-500 rounded-xl px-3.5 py-2 text-xs font-mono text-text-primary focus:outline-none shadow-inner"
                                                />
                                            </div>
                                        </div>

                                        <div className="space-y-1.5">
                                            <div className="flex items-center justify-between gap-2">
                                                <label className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                                                    Credentials (gcloud ADC JSON, Service Account JSON, or Access Token)
                                                </label>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        navigator.clipboard?.writeText('gcloud auth application-default login && pbcopy < ~/.config/gcloud/application_default_credentials.json');
                                                        toast.success('Copied Mac gcloud ADC command to clipboard!');
                                                    }}
                                                    className="text-[10px] font-mono text-emerald-400 hover:text-emerald-300 underline underline-offset-2"
                                                >
                                                    Copy Mac gcloud ADC command
                                                </button>
                                            </div>
                                            <textarea
                                                rows={4}
                                                value={vertexCredentials}
                                                onChange={(e) => setVertexCredentials(e.target.value)}
                                                placeholder={
                                                    copilotConfig?.hasVertexConfig
                                                        ? "Paste new gcloud ADC JSON, Service Account JSON, or `gcloud auth print-access-token` output to replace..."
                                                        : 'Paste ~/.config/gcloud/application_default_credentials.json (recommended), a Service Account JSON key, or a Bearer token (ya29...)'
                                                }
                                                className="w-full bg-card border border-border focus:border-emerald-500 rounded-xl px-3.5 py-2 text-xs font-mono text-text-primary focus:outline-none shadow-inner resize-y"
                                            />
                                        </div>

                                        <div className="flex flex-wrap items-center gap-2">
                                            <button
                                                type="button"
                                                onClick={async () => {
                                                    setIsTestingCopilot(true);
                                                    try {
                                                        const res = await apiFetch('/api/copilot/test-key', {
                                                            method: 'POST',
                                                            headers: authHeaders,
                                                            body: JSON.stringify({
                                                                provider: 'vertex',
                                                                vertexProjectId: vertexProjectId.trim(),
                                                                vertexLocation: vertexLocation.trim() || 'global',
                                                                ...(vertexCredentials.trim() ? { vertexCredentials: vertexCredentials.trim() } : {})
                                                            })
                                                        });
                                                        const d = await res.json();
                                                        if (d.success || d.valid) {
                                                            toast.success(`GCP Vertex AI validated (${d.authType || 'OAuth2'})!`);
                                                        } else {
                                                            toast.error(`Validation failed: ${d.error}`);
                                                        }
                                                    } catch (e: any) {
                                                        toast.error(e.message || 'Test failed');
                                                    } finally {
                                                        setIsTestingCopilot(false);
                                                    }
                                                }}
                                                disabled={(!vertexCredentials.trim() && !copilotConfig?.hasVertexConfig) || isTestingCopilot}
                                                className="px-3 py-2 bg-card-secondary hover:bg-card-hover border border-border text-text-secondary text-xs font-bold rounded-xl transition-all disabled:opacity-50"
                                            >
                                                {isTestingCopilot ? 'Testing...' : 'Test Connection'}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={async () => {
                                                    if (!vertexProjectId.trim() && !vertexCredentials.trim()) return;
                                                    setIsSavingCopilot(true);
                                                    try {
                                                        const bodyPayload: any = {
                                                            provider: 'vertex',
                                                            vertexProjectId: vertexProjectId.trim(),
                                                            vertexLocation: vertexLocation.trim() || 'global',
                                                            ...(vertexCredentials.trim() ? { vertexCredentials: vertexCredentials.trim() } : {})
                                                        };
                                                        if (!(copilotConfig?.defaultModel || '').startsWith('gemini-')) {
                                                            bodyPayload.defaultModel = 'gemini-3.8-flash';
                                                        }
                                                        const res = await apiFetch('/api/copilot/config', {
                                                            method: 'POST',
                                                            headers: authHeaders,
                                                            body: JSON.stringify(bodyPayload)
                                                        });
                                                        if (res.ok) {
                                                            const d = await res.json();
                                                            const cfg = d.config || d;
                                                            setCopilotConfig(cfg);
                                                            if (cfg.vertexProjectId) setVertexProjectId(cfg.vertexProjectId);
                                                            if (cfg.vertexLocation) setVertexLocation(cfg.vertexLocation);
                                                            setVertexCredentials('');
                                                            toast.success('GCP Vertex AI configuration saved!');
                                                            onUpdateCopilotConfig?.();
                                                        } else {
                                                            toast.error('Failed to save Vertex AI config');
                                                        }
                                                    } catch (e: any) {
                                                        toast.error(e.message || 'Error saving Vertex AI config');
                                                    } finally {
                                                        setIsSavingCopilot(false);
                                                    }
                                                }}
                                                disabled={(!vertexProjectId.trim() && !vertexCredentials.trim()) || isSavingCopilot}
                                                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black rounded-xl transition-all shadow-md active:scale-95 disabled:opacity-50"
                                            >
                                                {isSavingCopilot ? 'Saving...' : 'Save Vertex Config'}
                                            </button>
                                            {copilotConfig?.hasVertexConfig && (
                                                <button
                                                    type="button"
                                                    onClick={async () => {
                                                        if (!confirm('Are you sure you want to remove your GCP Vertex AI credentials?')) return;
                                                        try {
                                                            const res = await apiFetch('/api/copilot/config', {
                                                                method: 'POST',
                                                                headers: authHeaders,
                                                                body: JSON.stringify({ vertexCredentials: '', vertexProjectId: '' })
                                                            });
                                                            if (res.ok) {
                                                                const d = await res.json();
                                                                setCopilotConfig(d.config || d);
                                                                setVertexProjectId('');
                                                                setVertexCredentials('');
                                                                toast.success('GCP Vertex AI credentials removed');
                                                                onUpdateCopilotConfig?.();
                                                            }
                                                        } catch {}
                                                    }}
                                                    className="px-3 py-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 text-xs font-bold rounded-xl transition-all"
                                                >
                                                    Remove Credentials
                                                </button>
                                            )}
                                        </div>

                                        <p className="text-[11px] text-text-muted leading-relaxed">
                                            Saved securely in <code className="font-mono text-text-primary">config/ai-config.json</code> (chmod 600). Supports <code className="font-mono text-text-primary">gcloud auth application-default login</code> (auto-refreshes OAuth2 tokens), Service Account JSON, or short-lived <code className="font-mono text-text-primary">gcloud auth print-access-token</code>.
                                        </p>
                                    </div>
                                ) : (
                                <div className="bg-card-secondary/30 border border-border rounded-xl p-4 space-y-3">
                                    <div className="flex items-center justify-between">
                                        <label className="text-xs font-black uppercase tracking-wider text-text-primary">
                                            {copilotProvider === 'deepseek' ? 'DeepSeek API Key' : 'Anthropic API Key'}
                                        </label>
                                        {(copilotProvider === 'deepseek' ? copilotConfig?.hasDeepseekKey : copilotConfig?.keyMasked) && (
                                            <span className="text-[11px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                                                Active: {copilotProvider === 'deepseek' ? copilotConfig?.maskedDeepseekKey : copilotConfig?.keyMasked}
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex flex-col sm:flex-row gap-2">
                                        <input
                                            type="password"
                                            value={copilotApiKey}
                                            onChange={(e) => setCopilotApiKey(e.target.value)}
                                            placeholder={
                                                (copilotProvider === 'deepseek' ? copilotConfig?.hasDeepseekKey : copilotConfig?.keyMasked)
                                                    ? "Enter new key to replace..."
                                                    : (copilotProvider === 'deepseek' ? "sk-..." : "sk-ant-api03-...")
                                            }
                                            className="flex-1 bg-card border border-border focus:border-blue-500 rounded-xl px-4 py-2 text-xs font-mono text-text-primary focus:outline-none shadow-inner"
                                        />
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                if (!copilotApiKey.trim()) return;
                                                setIsTestingCopilot(true);
                                                try {
                                                    const res = await apiFetch('/api/copilot/test-key', {
                                                        method: 'POST',
                                                        headers: authHeaders,
                                                        body: JSON.stringify({
                                                            apiKey: copilotApiKey.trim(),
                                                            provider: copilotProvider
                                                        })
                                                    });
                                                    const d = await res.json();
                                                    if (d.success || d.valid) toast.success(`${copilotProvider === 'deepseek' ? 'DeepSeek' : 'Anthropic'} API Key validated successfully!`);
                                                    else toast.error(`Validation failed: ${d.error}`);
                                                } catch (e: any) {
                                                    toast.error(e.message || 'Test failed');
                                                } finally {
                                                    setIsTestingCopilot(false);
                                                }
                                            }}
                                            disabled={!copilotApiKey.trim() || isTestingCopilot}
                                            className="px-3 py-2 bg-card-secondary hover:bg-card-hover border border-border text-text-secondary text-xs font-bold rounded-xl transition-all disabled:opacity-50"
                                        >
                                            {isTestingCopilot ? 'Testing...' : 'Test Key'}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                if (!copilotApiKey.trim()) return;
                                                setIsSavingCopilot(true);
                                                try {
                                                    const bodyPayload: any = {
                                                        provider: copilotProvider,
                                                        ...(copilotProvider === 'deepseek'
                                                            ? { deepseekApiKey: copilotApiKey.trim() }
                                                            : { apiKey: copilotApiKey.trim() }
                                                        )
                                                    };
                                                    if (copilotProvider === 'deepseek' && (copilotConfig?.defaultModel || '').startsWith('claude-')) {
                                                        bodyPayload.defaultModel = 'deepseek-chat';
                                                    } else if (copilotProvider === 'anthropic' && (copilotConfig?.defaultModel || '').startsWith('deepseek-')) {
                                                        bodyPayload.defaultModel = 'claude-sonnet-4-5-20250929';
                                                    }

                                                    const res = await apiFetch('/api/copilot/config', {
                                                        method: 'POST',
                                                        headers: authHeaders,
                                                        body: JSON.stringify(bodyPayload)
                                                    });
                                                    if (res.ok) {
                                                        const d = await res.json();
                                                        setCopilotConfig(d.config || d);
                                                        setCopilotApiKey('');
                                                        toast.success(`${copilotProvider === 'deepseek' ? 'DeepSeek' : 'Anthropic'} API key saved!`);
                                                        onUpdateCopilotConfig?.();
                                                    } else {
                                                        toast.error('Failed to save API key');
                                                    }
                                                } catch (e: any) {
                                                    toast.error(e.message || 'Error saving key');
                                                } finally {
                                                    setIsSavingCopilot(false);
                                                }
                                            }}
                                            disabled={!copilotApiKey.trim() || isSavingCopilot}
                                            className={cn(
                                                "px-4 py-2 text-white text-xs font-black rounded-xl transition-all shadow-md active:scale-95 disabled:opacity-50",
                                                copilotProvider === 'deepseek' ? "bg-indigo-600 hover:bg-indigo-500" : "bg-blue-600 hover:bg-blue-500"
                                            )}
                                        >
                                            {isSavingCopilot ? 'Saving...' : 'Save Key'}
                                        </button>
                                        {(copilotProvider === 'deepseek' ? copilotConfig?.hasDeepseekKey : copilotConfig?.keyMasked) && (
                                            <button
                                                type="button"
                                                onClick={async () => {
                                                    const name = copilotProvider === 'deepseek' ? 'DeepSeek' : 'Anthropic';
                                                    if (!confirm(`Are you sure you want to remove your ${name} API key?`)) return;
                                                    try {
                                                        const payload = copilotProvider === 'deepseek'
                                                            ? { deepseekApiKey: '' }
                                                            : { apiKey: '' };
                                                        const res = await apiFetch('/api/copilot/config', {
                                                            method: 'POST',
                                                            headers: authHeaders,
                                                            body: JSON.stringify(payload)
                                                        });
                                                        if (res.ok) {
                                                            const d = await res.json();
                                                            setCopilotConfig(d.config || d);
                                                            toast.success(`${name} API key removed`);
                                                            onUpdateCopilotConfig?.();
                                                        }
                                                    } catch {}
                                                }}
                                                className="px-3 py-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 text-xs font-bold rounded-xl transition-all"
                                            >
                                                Remove Key
                                            </button>
                                        )}
                                    </div>
                                    <p className="text-[11px] text-text-muted leading-relaxed">
                                        Saved securely in <code className="font-mono text-text-primary">config/ai-config.json</code> (chmod 600). Direct proxy to {copilotProvider === 'deepseek' ? 'DeepSeek API' : 'Anthropic API'} — zero log sharing or retention.
                                    </p>
                                </div>
                                )}

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="bg-card-secondary/30 border border-border rounded-xl p-4 space-y-2">
                                        <label className="text-xs font-black uppercase tracking-wider text-text-primary">
                                            Default AI Model
                                        </label>
                                        <StigixSelect
                                            value={copilotConfig?.defaultModel || (copilotProvider === 'vertex' ? 'gemini-3.8-flash' : (copilotProvider === 'deepseek' ? 'deepseek-chat' : 'claude-sonnet-4-5-20250929'))}
                                            onChange={async (model) => {
                                                const nextProvider = model.startsWith('gemini-')
                                                    ? 'vertex'
                                                    : (model.startsWith('deepseek-') ? 'deepseek' : 'anthropic');
                                                try {
                                                    const res = await apiFetch('/api/copilot/config', {
                                                        method: 'POST',
                                                        headers: authHeaders,
                                                        body: JSON.stringify({
                                                            defaultModel: model,
                                                            provider: nextProvider
                                                        })
                                                    });
                                                    if (res.ok) {
                                                        const d = await res.json();
                                                        setCopilotConfig(d.config || d);
                                                        setCopilotProvider(nextProvider);
                                                        toast.success(`Default model set to ${model}`);
                                                    }
                                                } catch {}
                                            }}
                                            size="sm"
                                            accent="indigo"
                                            triggerIcon={<Cpu size={14} className="text-indigo-400" />}
                                            groups={[
                                                {
                                                    label: 'Anthropic Claude',
                                                    options: [
                                                        { value: 'claude-sonnet-4-5-20250929', label: 'Claude Sonnet 4.5', badge: 'Recommended' },
                                                        { value: 'claude-haiku-4-5-20251001', label: 'Claude Haiku 4.5', badge: 'Fast' },
                                                        { value: 'claude-sonnet-4-6', label: 'Claude Sonnet 4.6' },
                                                        { value: 'claude-sonnet-5', label: 'Claude Sonnet 5', badge: 'Latest' },
                                                        { value: 'claude-opus-4-5-20251101', label: 'Claude Opus 4.5' },
                                                    ]
                                                },
                                                {
                                                    label: 'DeepSeek',
                                                    options: [
                                                        { value: 'deepseek-chat', label: 'DeepSeek-V3', sublabel: 'Chat + Tools' },
                                                        { value: 'deepseek-reasoner', label: 'DeepSeek-R1', sublabel: 'Reasoner / Thought Chain' },
                                                    ]
                                                },
                                                {
                                                    label: 'GCP Vertex AI (Gemini)',
                                                    options: [
                                                        { value: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash', badge: 'Fast', sublabel: 'Vertex AI • Agentic Tool Calling' },
                                                        { value: 'gemini-4-neon', label: 'Gemini 4 Neon', badge: 'Balanced', sublabel: 'Vertex AI • Next-Gen Gemini 4' },
                                                        { value: 'gemini-4-argon', label: 'Gemini 4 Argon', badge: 'Flagship', sublabel: 'Vertex AI • 1M Unified Context' },
                                                        { value: 'gemini-3.1-pro-preview', label: 'Gemini 3.1 Pro', sublabel: 'Vertex AI • Deep Reasoning' },
                                                    ]
                                                }
                                            ]}
                                        />
                                    </div>

                                    <div className="bg-card-secondary/30 border border-border rounded-xl p-4 flex items-center justify-between">
                                        <div>
                                            <div className="text-xs font-black uppercase tracking-wider text-text-primary">
                                                Destructive Action Safety
                                            </div>
                                            <p className="text-[11px] text-text-muted mt-0.5">
                                                Prompt confirmation before executing chaos / resets
                                            </p>
                                        </div>
                                        <input
                                            type="checkbox"
                                            checked={copilotConfig?.requireConfirmation !== false}
                                            onChange={async (e) => {
                                                const val = e.target.checked;
                                                try {
                                                    const res = await apiFetch('/api/copilot/config', {
                                                        method: 'POST',
                                                        headers: authHeaders,
                                                        body: JSON.stringify({ requireConfirmation: val })
                                                    });
                                                    if (res.ok) {
                                                        const d = await res.json();
                                                        setCopilotConfig(d);
                                                        toast.success('Safety policy updated');
                                                    }
                                                } catch {}
                                            }}
                                            className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                                        />
                                    </div>
                                </div>

                                {/* Custom Guidelines (Directives Système Personnalisées) */}
                                <div className="bg-card-secondary/30 border border-border rounded-xl p-4 space-y-3">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <Sparkles size={15} className="text-amber-400" />
                                            <label className="text-xs font-black uppercase tracking-wider text-text-primary">
                                                Custom Guidelines (Directives Système Personnalisées)
                                            </label>
                                        </div>
                                        <span className="text-[10px] text-text-muted">Injected into System Prompt</span>
                                    </div>
                                    <p className="text-[11px] text-text-muted leading-relaxed">
                                        Cadrez le comportement du Copilot selon vos besoins réseau (ex: conventions de nommage, seuils critiques de latence, format de réponse concis, priorités de sites).
                                    </p>
                                    <textarea
                                        value={customGuidelines}
                                        onChange={(e) => setCustomGuidelines(e.target.value)}
                                        rows={3}
                                        placeholder="Ex: Réponds toujours en français de façon très concise. Alerte dès qu'une latence dépasse 40ms. Considère DC1 comme le site primaire et BR1 comme le site secondaire."
                                        className="w-full bg-card border border-border focus:border-blue-500 rounded-xl p-3 text-xs text-text-primary placeholder:text-text-muted/50 focus:outline-none resize-y custom-scrollbar"
                                    />
                                    <div className="flex justify-end">
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                setIsSavingGuidelines(true);
                                                try {
                                                    const res = await apiFetch('/api/copilot/config', {
                                                        method: 'POST',
                                                        headers: authHeaders,
                                                        body: JSON.stringify({ systemPromptCustom: customGuidelines.trim() })
                                                    });
                                                    if (res.ok) {
                                                        const d = await res.json();
                                                        setCopilotConfig(d.config || d);
                                                        toast.success('Custom guidelines saved successfully!');
                                                        onUpdateCopilotConfig?.();
                                                    } else {
                                                        toast.error('Failed to save guidelines');
                                                    }
                                                } catch (e: any) {
                                                    toast.error(e.message || 'Error saving guidelines');
                                                } finally {
                                                    setIsSavingGuidelines(false);
                                                }
                                            }}
                                            disabled={isSavingGuidelines}
                                            className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl transition-all shadow-md active:scale-95 flex items-center gap-1.5 disabled:opacity-50"
                                        >
                                            <Check size={14} />
                                            {isSavingGuidelines ? 'Saving...' : 'Save Guidelines'}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* ── MCP Server Card ── */}
                        <div className="bg-card border border-border rounded-2xl p-6 shadow-sm">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                                <div className="flex items-center gap-4">
                                    <div className="p-3 bg-amber-500/10 rounded-xl">
                                        <Terminal size={24} className="text-amber-500" />
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-3">
                                            <h2 className="text-lg font-black text-text-primary tracking-tight">Model Context Protocol (External SSE)</h2>
                                            <BetaBadge />
                                        </div>
                                        <p className="text-[10px] font-bold text-text-muted tracking-widest mt-0.5 opacity-70">
                                            External FastMCP Server for Claude Desktop (Port 3100) — Disabled by default (~95 MB RAM saved). Built-in AI Copilot works without this.
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    disabled={isTogglingMcp}
                                    onClick={async () => {
                                        const nextEnabled = !(mcpStatus?.online || mcpStatus?.enabled);
                                        setIsTogglingMcp(true);
                                        try {
                                            const res = await apiFetch('/api/admin/system/mcp-toggle', {
                                                method: 'POST',
                                                headers: { ...authHeaders, 'Content-Type': 'application/json' },
                                                body: JSON.stringify({ enabled: nextEnabled })
                                            });
                                            const data = await res.json();
                                            if (!res.ok) throw new Error(data.error || 'Failed to toggle MCP server');
                                            setMcpStatus(data);
                                            toast.success(data.message || (nextEnabled ? 'External MCP Server enabled' : 'External MCP Server stopped'));
                                        } catch (e: any) {
                                            toast.error(e.message || 'Error toggling MCP server');
                                        } finally {
                                            setIsTogglingMcp(false);
                                        }
                                    }}
                                    className={cn(
                                        "px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 border shrink-0",
                                        (mcpStatus?.online || mcpStatus?.enabled)
                                            ? "bg-red-500/10 hover:bg-red-500/20 text-red-400 border-red-500/25"
                                            : "bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border-emerald-500/30",
                                        isTogglingMcp && "opacity-60 cursor-wait"
                                    )}
                                >
                                    <Power size={13} className={cn(isTogglingMcp && "animate-spin")} />
                                    {isTogglingMcp
                                        ? 'Switching...'
                                        : (mcpStatus?.online || mcpStatus?.enabled)
                                            ? 'Disable MCP Server'
                                            : 'Enable MCP Server'}
                                </button>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
                                <div className="bg-card-secondary/30 border border-border rounded-2xl p-4 flex flex-col items-center justify-center text-center space-y-2">
                                    <div className="text-[8px] font-black text-text-muted uppercase tracking-[0.2em]">Service Status</div>
                                    <div className={cn(
                                        "flex items-center gap-2 px-3 py-1 rounded-full text-[10px] font-black tracking-widest uppercase border",
                                        mcpStatus?.online 
                                            ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20" 
                                            : "bg-slate-500/10 text-slate-400 border-slate-500/20"
                                    )}>
                                        <div className={cn("w-2 h-2 rounded-full", mcpStatus?.online ? "bg-emerald-500 animate-pulse" : "bg-slate-500")} />
                                        {mcpStatus?.online ? "Online (Active)" : "Standby (Disabled)"}
                                    </div>
                                </div>
                                <div className="bg-card-secondary/30 border border-border rounded-2xl p-4 flex flex-col items-center justify-center text-center space-y-2">
                                    <div className="text-[8px] font-black text-text-muted uppercase tracking-[0.2em]">Transport Mode</div>
                                    <div className="text-xs font-black text-text-primary tracking-widest">{mcpStatus?.transport?.toUpperCase() || 'SSE'}</div>
                                </div>
                                <div className="bg-card-secondary/30 border border-border rounded-2xl p-4 flex flex-col items-center justify-center text-center space-y-2">
                                    <div className="text-[8px] font-black text-text-muted uppercase tracking-[0.2em]">Exposed Port</div>
                                    <div className="text-xs font-black text-text-primary tracking-widest">3100</div>
                                </div>
                            </div>

                            <div className="bg-blue-600/5 border border-blue-500/20 rounded-2xl p-6 space-y-4">
                                <div className="flex items-center gap-3 text-blue-500 mb-2">
                                    <Globe size={18} />
                                    <h3 className="text-xs font-black uppercase tracking-widest">Remote Claude Connection</h3>
                                </div>
                                <p className="text-xs text-text-secondary leading-relaxed font-bold opacity-80">
                                    To control this Stigix instance via Claude Desktop on your Mac or PC, add the following to your <code className="bg-blue-500/10 px-1.5 py-0.5 rounded text-blue-400 font-mono">claude_desktop_config.json</code>:
                                </p>
                                <pre className="bg-black/40 border border-white/5 p-4 rounded-xl text-[11px] font-mono text-blue-300 overflow-x-auto shadow-inner">
{`{
  "mcpServers": {
    "stigix-cloud": {
      "command": "npx",
      "args": [
        "-y",
        "@modelcontextprotocol/inspector",
        "http://${window.location.hostname}:3100/sse"
      ]
    }
  }
}`}
                                </pre>
                                <div className="flex items-center gap-2 p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-amber-500">
                                    <AlertCircle size={14} />
                                    <span className="text-[9px] font-black tracking-widest uppercase">Ensure port 3100 is accessible or reachable via SSH tunnel.</span>
                                </div>
                            </div>
                        </div>

                        {/* ── MCP Live Interaction Feed ── */}
                        <div className="bg-card border border-border rounded-2xl p-6 shadow-sm">
                            <div className="flex items-center justify-between mb-5">
                                <h3 className="text-xs font-black uppercase tracking-widest text-text-muted">Live Interactions</h3>
                                <div className="flex items-center gap-3">
                                    {mcpHistory && mcpHistory.stats.totalCalls > 0 && (
                                        <div className="flex items-center gap-4 text-[9px] font-black tracking-widest">
                                            <span className="text-cyan-400">{mcpHistory.stats.totalCalls} CALLS</span>
                                            <span className="text-emerald-400">{mcpHistory.stats.avgDuration}ms AVG</span>
                                            {mcpHistory.stats.errorCount > 0 && (
                                                <span className="text-red-400">{mcpHistory.stats.errorCount} ERRORS</span>
                                            )}
                                        </div>
                                    )}
                                    <div className="flex items-center gap-1.5 px-2 py-1 bg-emerald-500/10 border border-emerald-500/20 rounded-full">
                                        <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                        <span className="text-[8px] font-black text-emerald-400 tracking-widest uppercase">Live</span>
                                    </div>
                                </div>
                            </div>

                            {(!mcpHistory || mcpHistory.entries.length === 0) ? (
                                <div className="flex flex-col items-center justify-center py-12 space-y-3 opacity-40">
                                    <Terminal size={28} className="text-text-muted" />
                                    <p className="text-[10px] font-black text-text-muted tracking-widest uppercase">No interactions yet</p>
                                    <p className="text-[9px] text-text-muted opacity-60">Ask Claude something — calls will appear here in real time</p>
                                </div>
                            ) : (
                                <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                                    {mcpHistory.entries.map((entry: any, i: number) => {
                                        // Category → color mapping
                                        const tool: string = entry.tool || '';
                                        const cat = tool.startsWith('vyos') || tool.includes('vyos') ? 'vyos'
                                            : tool.includes('security') || tool.includes('eicar') || tool.includes('audit') ? 'security'
                                            : tool.includes('traffic') || tool.includes('app') || tool.includes('apps') ? 'traffic'
                                            : tool.includes('dem') || tool.includes('probe') || tool.includes('speedtest') ? 'dem'
                                            : tool.includes('convergence') || tool.includes('conv') ? 'conv'
                                            : tool.includes('fabric') || tool.includes('endpoint') ? 'fabric'
                                            : tool.includes('voice') ? 'voice'
                                            : 'system';

                                        const catStyle: Record<string, { bg: string; text: string; icon: string }> = {
                                            vyos:     { bg: 'bg-purple-500/15 border-purple-500/20', text: 'text-purple-400', icon: '⚙' },
                                            security: { bg: 'bg-red-500/15 border-red-500/20',    text: 'text-red-400',    icon: '🛡' },
                                            traffic:  { bg: 'bg-cyan-500/15 border-cyan-500/20',   text: 'text-cyan-400',   icon: '↕' },
                                            dem:      { bg: 'bg-blue-500/15 border-blue-500/20',   text: 'text-blue-400',   icon: '📡' },
                                            conv:     { bg: 'bg-orange-500/15 border-orange-500/20', text: 'text-orange-400', icon: '⚡' },
                                            fabric:   { bg: 'bg-emerald-500/15 border-emerald-500/20', text: 'text-emerald-400', icon: '🔗' },
                                            voice:    { bg: 'bg-indigo-500/15 border-indigo-500/20', text: 'text-indigo-400', icon: '🎙' },
                                            system:   { bg: 'bg-slate-500/10 border-slate-500/15',  text: 'text-slate-400',  icon: '⊙' },
                                        };
                                        const style = catStyle[cat];
                                        const isError = entry.status === 'error';
                                        const isFirst = i === 0;

                                        // Relative time
                                        const ageMs = Date.now() - new Date(entry.ts).getTime();
                                        const ageStr = ageMs < 5000 ? 'just now'
                                            : ageMs < 60000 ? `${Math.floor(ageMs / 1000)}s ago`
                                            : ageMs < 3600000 ? `${Math.floor(ageMs / 60000)}m ago`
                                            : `${Math.floor(ageMs / 3600000)}h ago`;

                                        // Duration bar width (max 1000ms = 100%)
                                        const barPct = Math.min((entry.duration_ms || 0) / 1000 * 100, 100);
                                        const barColor = (entry.duration_ms || 0) < 300 ? 'bg-emerald-500'
                                            : (entry.duration_ms || 0) < 800 ? 'bg-amber-500' : 'bg-red-500';

                                        return (
                                            <div
                                                key={i}
                                                className={cn(
                                                    'flex items-center gap-3 px-4 py-3 rounded-xl border transition-all',
                                                    isError
                                                        ? 'bg-red-500/5 border-red-500/20'
                                                        : isFirst
                                                            ? 'bg-card-secondary/60 border-border shadow-sm ring-1 ring-white/5'
                                                            : 'bg-card-secondary/20 border-border/50 hover:border-border'
                                                )}
                                            >
                                                {/* Category icon */}
                                                <div className={cn('w-7 h-7 rounded-lg border flex items-center justify-center text-[13px] shrink-0', style.bg)}>
                                                    {style.icon}
                                                </div>

                                                {/* Tool name + duration bar */}
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-center gap-2">
                                                        <span className="font-mono text-[11px] font-black text-text-primary tracking-tight truncate">{tool}</span>
                                                        {isFirst && (
                                                            <span className="px-1.5 py-0.5 rounded text-[7px] font-black uppercase tracking-widest bg-white/5 text-text-muted border border-white/5">new</span>
                                                        )}
                                                    </div>
                                                    {/* Duration mini-bar */}
                                                    <div className="flex items-center gap-2 mt-1.5">
                                                        <span className={cn('text-[9px] font-black tabular-nums shrink-0', isError ? 'text-red-400' : 'text-text-muted')}>
                                                            {entry.duration_ms ?? '—'}ms
                                                        </span>
                                                        <div className="flex-1 h-0.5 bg-white/5 rounded-full overflow-hidden">
                                                            <div
                                                                className={cn('h-full rounded-full transition-all', isError ? 'bg-red-500' : barColor)}
                                                                style={{ width: `${barPct}%` }}
                                                            />
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Agent badge */}
                                                {entry.agent_id && entry.agent_id !== '—' && (
                                                    <div className="flex items-center gap-1.5 px-2 py-1 bg-emerald-500/10 border border-emerald-500/20 rounded-lg shrink-0">
                                                        <div className="w-1 h-1 rounded-full bg-emerald-500" />
                                                        <span className="text-[9px] font-black text-emerald-400 tracking-tight max-w-[80px] truncate">{entry.agent_id}</span>
                                                    </div>
                                                )}

                                                {/* Time + status */}
                                                <div className="flex flex-col items-end gap-1 shrink-0">
                                                    <span className="text-[9px] text-text-muted font-bold whitespace-nowrap">{ageStr}</span>
                                                    {isError ? (
                                                        <span className="text-[8px] font-black text-red-400 uppercase tracking-widest">error</span>
                                                    ) : (
                                                        <span className="text-[8px] font-black text-emerald-500 uppercase tracking-widest">✓ ok</span>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>
                )}

            {/* ─── Prisma SASE API Tab ─────────────────────────────────────── */}
            {activeTab === 'prisma-api' && (
                <div className="bg-card border border-border rounded-2xl p-8 shadow-sm space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-300">
                    <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-blue-600/10 rounded-lg text-blue-600 dark:text-blue-400 font-bold">
                                <Shield size={24} />
                            </div>
                            <div>
                                <h2 className="text-lg font-black text-text-primary tracking-tight">Prisma SASE API Integration</h2>
                                <p className="text-[10px] font-bold text-text-muted tracking-widest mt-0.5 opacity-70">Global credentials for site detection, flow status, and SLS diagnostics</p>
                            </div>
                        </div>
                        {slsConfig && (
                            <div className="flex items-center gap-2 shrink-0">
                                <span className="text-[9px] font-black text-text-muted uppercase tracking-widest">
                                    {slsConfig.enabled ? 'Enabled' : 'Disabled'}
                                </span>
                                <button
                                    onClick={() => setSlsConfig({ ...slsConfig, enabled: !slsConfig.enabled })}
                                    className={cn(
                                        "relative inline-flex h-5 w-9 items-center rounded-full transition-colors focus:outline-none",
                                        slsConfig.enabled ? "bg-blue-600" : "bg-card-hover"
                                    )}
                                >
                                    <span className={cn(
                                        "inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform",
                                        slsConfig.enabled ? "translate-x-4" : "translate-x-0.5"
                                    )} />
                                </button>
                            </div>
                        )}
                    </div>

                    {!slsConfig ? (
                        <div className="text-center text-text-muted text-xs font-bold tracking-widest animate-pulse py-12">Loading SLS Configuration...</div>
                    ) : (
                        <div className="space-y-8">
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                            <div className="space-y-6">
                                <div className="bg-card-secondary/30 border border-border rounded-2xl p-6 space-y-6">

                                    <div className="grid gap-4">
                                        <div className="space-y-2">
                                            <label className="text-[10px] font-extrabold text-text-muted uppercase tracking-widest pl-1">Tenant Service Group ID (TSG ID)</label>
                                            <input
                                                type="text"
                                                placeholder="e.g. 777003"
                                                value={slsConfig.tsg_id}
                                                onChange={e => { setSlsConfig({ ...slsConfig, tsg_id: e.target.value }); setPrismaDirty(true); setPrismaTestResult(null); }}
                                                className="w-full bg-card border border-border rounded-xl px-4 py-3 text-xs font-mono outline-none focus:ring-1 focus:ring-blue-500 transition-all font-black"
                                            />
                                        </div>

                                        <div className="space-y-2">
                                            <label className="text-[10px] font-extrabold text-text-muted uppercase tracking-widest pl-1">Client ID</label>
                                            <input
                                                type="text"
                                                placeholder="Enter OAuth2 Client ID"
                                                value={slsConfig.client_id}
                                                onChange={e => { setSlsConfig({ ...slsConfig, client_id: e.target.value }); setPrismaDirty(true); setPrismaTestResult(null); }}
                                                className="w-full bg-card border border-border rounded-xl px-4 py-3 text-xs font-mono outline-none focus:ring-1 focus:ring-blue-500 transition-all font-black"
                                            />
                                        </div>

                                        <div className="space-y-2">
                                            <label className="text-[10px] font-extrabold text-text-muted uppercase tracking-widest pl-1">Client Secret</label>
                                            <div className="relative">
                                                <input
                                                    type="password"
                                                    placeholder="••••••••••••••••"
                                                    value={slsConfig.client_secret || ''}
                                                    onChange={e => { setSlsConfig({ ...slsConfig, client_secret: e.target.value }); setPrismaDirty(true); setPrismaTestResult(null); }}
                                                    className="w-full bg-card border border-border rounded-xl px-4 py-3 text-xs font-mono outline-none focus:ring-1 focus:ring-blue-500 transition-all pr-10 font-black"
                                                />
                                                <Lock size={14} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-text-muted opacity-40" />
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex gap-4">
                                            <button
                                                onClick={handleTestPrisma}
                                                disabled={isTestingPrisma || !slsConfig.client_id || !slsConfig.tsg_id}
                                                className="flex-1 py-3 bg-card hover:bg-card-hover text-blue-500 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border border-border hover:border-blue-500/30 flex items-center justify-center gap-2 disabled:opacity-50"
                                            >
                                                {isTestingPrisma ? <RefreshCw size={14} className="animate-spin" /> : <Activity size={14} />}
                                                Test Auth
                                            </button>
                                        <button
                                            onClick={async () => {
                                                setSaving(true);
                                                try {
                                                    const res = await apiFetch('/api/security/config', {
                                                        method: 'POST',
                                                        headers: authHeaders,
                                                        body: JSON.stringify({ sls_config: slsConfig })
                                                    });
                                                    if (res.ok) showSuccess('SLS configuration saved');
                                                    else setErrorMsg('Failed to save SLS config');
                                                } catch (err) { setErrorMsg('Network error'); }
                                                finally { setSaving(false); }
                                            }}
                                            disabled={saving}
                                            className="flex-1 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-[10px] font-black tracking-[0.2em] transition-all shadow-lg shadow-blue-900/20 disabled:opacity-50 flex items-center justify-center"
                                        >
                                            {saving ? <RefreshCw className="animate-spin inline mr-2" size={14} /> : 'Save Configuration'}
                                        </button>
                                    </div>
                                    {(prismaDirty || (prismaTestResult && !prismaTestResult.success)) && (
                                        <div className="mt-2 p-3 border rounded-xl text-xs font-bold flex items-center gap-2 bg-amber-500/10 border-amber-500/30 text-amber-500">
                                            <AlertTriangle size={14} />
                                            Credentials have not been validated — click "Test Auth" before saving to confirm they work.
                                        </div>
                                    )}
                                    {prismaTestResult && !prismaDirty && (
                                        <div className={cn(
                                            "mt-2 p-3 border rounded-xl text-xs font-bold flex items-center gap-2",
                                            prismaTestResult.success ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-500" : "bg-red-500/10 border-red-500/30 text-red-500"
                                        )}>
                                            {prismaTestResult.success ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
                                            {prismaTestResult.success ? "Successfully authenticated with Prisma SASE API." : `Authentication Failed: ${prismaTestResult.error}`}
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="space-y-6">
                                <div className="bg-blue-600/5 border border-blue-500/10 rounded-2xl p-6 space-y-4">
                                    <div className="flex items-center gap-2 text-blue-500">
                                        <Shield size={18} />
                                        <h3 className="text-xs font-black uppercase tracking-widest">About Prisma SASE Integration</h3>
                                    </div>
                                    <p className="text-[11px] font-bold text-text-secondary leading-relaxed">
                                        Prisma SASE APIs provide deep integration with your SD-WAN environment, enabling auto-discovery and advanced path analysis.
                                    </p>
                                    <ul className="text-[10px] font-bold text-text-muted space-y-2 pl-4">
                                        <li className="list-disc">Automatically detects the Site on which Stigix is running.</li>
                                        <li className="list-disc">Builds the network topology of Prisma SD-WAN devices.</li>
                                        <li className="list-disc">Checks flow paths for failover convergence tests.</li>
                                        <li className="list-disc">Enables 1-Click extraction of Forward Trust CA for SSL Decryption testing.</li>
                                    </ul>
                                </div>
                            </div>
                        </div>

                        {/* ─── Forward Trust CA & SSL Decryption Section ───────── */}
                        <div className="border-t border-border/60 pt-8 space-y-6">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div className="flex items-center gap-3">
                                    <div className="p-2.5 bg-emerald-500/10 text-emerald-500 rounded-xl border border-emerald-500/20">
                                        <Key size={22} />
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-2.5">
                                            <h3 className="text-base font-black text-text-primary tracking-tight">SSL Decryption & Enterprise CA Certificates</h3>
                                            {certStatus?.installed ? (
                                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                                    Active & Decryption Ready ({certStatus.count})
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-amber-500/10 text-amber-400 border border-amber-500/30">
                                                    No CA Installed
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-[11px] font-bold text-text-muted tracking-wide mt-0.5 opacity-80">
                                            Trust store for Prisma Access Forward Trust CA, enabling security threat testing and synthetic probes through SSL decryption without TLS errors.
                                        </p>
                                    </div>
                                </div>

                                {/* Action Buttons */}
                                <div className="flex items-center gap-2.5 flex-wrap">
                                    <button
                                        onClick={handleFetchPrismaCerts}
                                        disabled={isFetchingCerts || !slsConfig?.client_id || !slsConfig?.tsg_id}
                                        className="px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shadow-md shadow-blue-500/20 disabled:opacity-50 flex items-center gap-2"
                                        title={(!slsConfig?.client_id || !slsConfig?.tsg_id) ? "Configure Prisma SASE credentials first" : "1-Click auto-import Forward Trust CA directly from Prisma API"}
                                    >
                                        {isFetchingCerts ? <RefreshCw size={13} className="animate-spin" /> : <Zap size={13} className="text-yellow-300" />}
                                        {certStatus?.installed ? 'Re-sync CA from Prisma' : 'Auto-Import from Prisma SASE'}
                                    </button>

                                    <button
                                        onClick={() => setShowUploadModal(true)}
                                        className="px-3.5 py-2.5 bg-card hover:bg-card-hover text-text-primary border border-border hover:border-text-muted/40 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2"
                                    >
                                        <Upload size={13} className="text-blue-400" />
                                        Upload / Paste .crt
                                    </button>

                                    {certStatus?.installed && (
                                        <>
                                            <button
                                                onClick={handleDownloadBundle}
                                                className="p-2.5 bg-card hover:bg-card-hover text-text-muted hover:text-text-primary border border-border rounded-xl transition-all"
                                                title="Download CA Bundle (PEM)"
                                            >
                                                <Download size={14} />
                                            </button>
                                            <button
                                                onClick={() => handleDeleteCert()}
                                                className="p-2.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 rounded-xl transition-all"
                                                title="Remove all custom CA certificates"
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        </>
                                    )}
                                </div>
                            </div>

                            {/* Certificates List / Empty State */}
                            {!certStatus?.installed || !certStatus?.certificates || certStatus.certificates.length === 0 ? (
                                <div className="bg-card-secondary/20 border border-border/60 rounded-2xl p-6 text-center space-y-3">
                                    <div className="w-10 h-10 rounded-full bg-blue-500/10 text-blue-400 mx-auto flex items-center justify-center">
                                        <Shield size={20} />
                                    </div>
                                    <div>
                                        <h4 className="text-xs font-black text-text-primary uppercase tracking-wider">No Custom CA Certificates Installed</h4>
                                        <p className="text-[11px] text-text-muted max-w-xl mx-auto mt-1 leading-relaxed">
                                            If your network uses Prisma Access SSL Decryption (Forward Proxy), import your tenant's Forward Trust CA. Stigix will automatically inject it into Node.js and Python engines to validate decrypted threats without TLS handshake errors.
                                        </p>
                                    </div>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {certStatus.certificates.map((cert: any) => (
                                        <div key={cert.id || cert.fingerprint256} className="bg-card-secondary/30 border border-border rounded-2xl p-5 space-y-3 relative group hover:border-blue-500/30 transition-all">
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="flex items-center gap-2.5">
                                                    <div className="p-2 bg-emerald-500/10 text-emerald-400 rounded-lg">
                                                        <Lock size={16} />
                                                    </div>
                                                    <div>
                                                        <h4 className="text-xs font-black text-text-primary tracking-tight truncate max-w-[220px]">
                                                            {cert.name || cert.common_name}
                                                        </h4>
                                                        <div className="flex items-center gap-1.5 mt-0.5">
                                                            <span className="px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20 font-mono text-[9px] font-bold uppercase">
                                                                {cert.algorithm || 'RSA'}
                                                            </span>
                                                            <span className="px-1.5 py-0.5 rounded bg-purple-500/10 text-purple-400 border border-purple-500/20 font-mono text-[9px] font-bold">
                                                                {cert.folder || cert.source}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>
                                                <button
                                                    onClick={() => handleDeleteCert(cert.id)}
                                                    className="opacity-0 group-hover:opacity-100 p-1.5 hover:bg-rose-500/20 text-text-muted hover:text-rose-400 rounded-lg transition-all"
                                                    title="Delete this certificate"
                                                >
                                                    <Trash2 size={13} />
                                                </button>
                                            </div>

                                            <div className="space-y-1.5 pt-1 text-[10px] font-bold">
                                                <div className="flex items-center justify-between text-text-muted">
                                                    <span>Common Name (CN):</span>
                                                    <span className="font-mono text-text-primary truncate max-w-[180px]">{cert.common_name}</span>
                                                </div>
                                                <div className="flex items-center justify-between text-text-muted">
                                                    <span>Issuer:</span>
                                                    <span className="font-mono text-text-secondary truncate max-w-[180px]">{cert.issuer}</span>
                                                </div>
                                                <div className="flex items-center justify-between text-text-muted">
                                                    <span>Valid Until:</span>
                                                    <span className="font-mono text-emerald-400">{cert.valid_to ? new Date(cert.valid_to).toLocaleDateString() : 'N/A'}</span>
                                                </div>
                                            </div>

                                            <div className="pt-2 border-t border-border/40 flex items-center justify-between">
                                                <span className="font-mono text-[9px] text-text-muted truncate max-w-[200px]" title={cert.fingerprint256}>
                                                    SHA256: {cert.fingerprint256?.substring(0, 17)}...
                                                </span>
                                                <button
                                                    onClick={async () => {
                                                        try {
                                                            const res = await apiFetch(`/api/security/certificates/bundle`, { headers: authHeaders });
                                                            const raw = await res.text();
                                                            setViewPemModal({ open: true, name: cert.name || cert.common_name, pem: raw });
                                                        } catch {}
                                                    }}
                                                    className="text-[9px] font-black text-blue-400 hover:text-blue-300 uppercase tracking-wider"
                                                >
                                                    View PEM
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* ─── Prisma Access Remote Networks & Egress Whitelist Section ───────── */}
                        <div className="border-t border-border/60 pt-8 space-y-6">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div className="flex items-center gap-3">
                                    <div className="p-2.5 bg-blue-500/10 text-blue-500 rounded-xl border border-blue-500/20">
                                        <Globe size={22} />
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-2.5">
                                            <h3 className="text-base font-black text-text-primary tracking-tight">Prisma Access Remote Networks & Egress Allowlist</h3>
                                            {remoteNetworksData && remoteNetworksData.total_count > 0 ? (
                                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                                    Active ({remoteNetworksData.total_count} RN · {remoteNetworksData.total_egress_ips} IPs)
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-zinc-500/10 text-text-muted border border-border">
                                                    Not Synced
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-[11px] font-bold text-text-muted tracking-wide mt-0.5 opacity-80">
                                            Public IPsec endpoints and source NAT egress IPs for Remote Networks. Once allocated, these IPs remain stable and can be whitelisted on external firewalls, cloud providers, and on-premises gateways.
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2 flex-wrap">
                                    <button
                                        onClick={handleSyncRemoteNetworks}
                                        disabled={isSyncingNetworks}
                                        className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-all shadow-lg shadow-blue-500/20 disabled:opacity-50 cursor-pointer"
                                    >
                                        <RefreshCw size={14} className={cn(isSyncingNetworks && "animate-spin")} />
                                        {isSyncingNetworks ? 'Syncing...' : 'Sync Remote Networks'}
                                    </button>
                                    <button
                                        onClick={() => setShowExportFormatsModal(true)}
                                        disabled={!remoteNetworksData || remoteNetworksData.total_egress_ips === 0}
                                        className="px-3.5 py-2 bg-card hover:bg-card-hover text-text-primary border border-border rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-all disabled:opacity-40 cursor-pointer"
                                        title="Export firewall formats (CIDRs, iptables, ufw, JSON)"
                                    >
                                        <Download size={14} />
                                        Export Formats
                                    </button>
                                    <button
                                        onClick={() => setShowAddNetworkModal(true)}
                                        className="p-2.5 bg-card hover:bg-card-hover text-text-primary border border-border rounded-xl transition-all cursor-pointer"
                                        title="Add custom or manual remote network entry"
                                    >
                                        <Plus size={14} />
                                    </button>
                                </div>
                            </div>

                            {/* Firewall Inbound Whitelist Banner */}
                            {remoteNetworksData && remoteNetworksData.total_egress_ips > 0 && (
                                <div className="bg-gradient-to-r from-blue-900/20 via-card-secondary/40 to-emerald-950/20 border border-blue-500/30 rounded-2xl p-5 space-y-3">
                                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                                        <div className="flex items-center gap-2.5">
                                            <div className="p-2 bg-blue-500/20 text-blue-400 rounded-lg">
                                                <ShieldCheck size={18} />
                                            </div>
                                            <div>
                                                <h4 className="text-xs font-black text-text-primary uppercase tracking-wider flex items-center gap-2">
                                                    Inbound Firewall Whitelist
                                                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 font-bold">
                                                        {remoteNetworksData.total_egress_ips} IPs ready
                                                    </span>
                                                </h4>
                                                <p className="text-[10px] text-text-muted mt-0.5">
                                                    Paste these CIDRs (/32) directly into cloud firewall inbound rules (e.g. ports 22, 443, 8080) to only allow traffic from your Prisma Access Remote Networks.
                                                </p>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-2 shrink-0">
                                            <button
                                                onClick={() => {
                                                    const cidrText = remoteNetworksData.formats?.cidr_list || remoteNetworksData.formats?.cidrs || remoteNetworksData.export_formats?.cidr_list || (remoteNetworksData.all_egress_ips || []).map((ip: string) => `${ip}/32`).join('\n');
                                                    handleCopyText(cidrText, 'CIDRs (/32)');
                                                }}
                                                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-all shadow-sm cursor-pointer"
                                            >
                                                {copiedFormatKey === 'CIDRs (/32)' ? <Check size={12} /> : <Copy size={12} />}
                                                Copy CIDRs (/32)
                                            </button>
                                            <button
                                                onClick={() => {
                                                    const commaText = remoteNetworksData.formats?.comma_separated || remoteNetworksData.export_formats?.comma_separated || (remoteNetworksData.all_egress_ips || []).join(', ');
                                                    handleCopyText(commaText, 'Comma-Separated IPs');
                                                }}
                                                className="px-3 py-1.5 bg-card hover:bg-card-hover text-text-primary border border-border rounded-lg text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer"
                                            >
                                                {copiedFormatKey === 'Comma-Separated IPs' ? <Check size={12} /> : <Copy size={12} />}
                                                Comma-Separated
                                            </button>
                                        </div>
                                    </div>

                                    {/* Preview Snippet */}
                                    <div className="bg-black/30 border border-border/60 rounded-xl p-3 font-mono text-[11px] text-emerald-400 overflow-x-auto flex items-center justify-between gap-4">
                                        <span className="truncate">
                                            {remoteNetworksData.formats?.comma_separated || remoteNetworksData.export_formats?.comma_separated || (remoteNetworksData.all_egress_ips && remoteNetworksData.all_egress_ips.length > 0 ? remoteNetworksData.all_egress_ips.join(', ') : 'No IPs found')}
                                        </span>
                                        <span className="text-[9px] text-text-muted shrink-0 uppercase tracking-widest font-sans">
                                            {remoteNetworksData.total_egress_ips} Egress · {remoteNetworksData.total_gateway_ips} Gateway
                                        </span>
                                    </div>
                                </div>
                            )}

                            {/* Remote Networks Table / Grid */}
                            {!remoteNetworksData || remoteNetworksData.networks.length === 0 ? (
                                <div className="bg-card-secondary/20 border border-border/60 rounded-2xl p-8 text-center space-y-4">
                                    <div className="w-12 h-12 rounded-full bg-blue-500/10 text-blue-400 mx-auto flex items-center justify-center">
                                        <Globe size={24} />
                                    </div>
                                    <div className="max-w-md mx-auto space-y-1">
                                        <h4 className="text-xs font-black text-text-primary uppercase tracking-wider">No Remote Networks Discovered Yet</h4>
                                        <p className="text-[11px] text-text-muted leading-relaxed">
                                            Click the sync button above to query your Prisma SASE API or extract active Remote Network service endpoints from your live SD-WAN topology.
                                        </p>
                                    </div>
                                    <button
                                        onClick={handleSyncRemoteNetworks}
                                        disabled={isSyncingNetworks}
                                        className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-lg shadow-blue-500/20 transition-all disabled:opacity-50 cursor-pointer"
                                    >
                                        <RefreshCw size={14} className={cn(isSyncingNetworks && "animate-spin")} />
                                        Sync Now
                                    </button>
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    <div className="overflow-x-auto rounded-2xl border border-border">
                                        <table className="w-full text-left border-collapse">
                                            <thead>
                                                <tr className="bg-card-secondary/50 border-b border-border text-[10px] font-black uppercase tracking-wider text-text-muted">
                                                    <th className="py-3 px-4">Remote Network / Region</th>
                                                    <th className="py-3 px-4">Gateway (IPsec)</th>
                                                    <th className="py-3 px-4">Egress / NAT (Whitelist)</th>
                                                    <th className="py-3 px-4">Connected Sites</th>
                                                    <th className="py-3 px-4">Status</th>
                                                    <th className="py-3 px-4">Source</th>
                                                    <th className="py-3 px-4 text-right">Actions</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-border/60 text-xs">
                                                {remoteNetworksData.networks.map((rn: any) => (
                                                    <tr key={rn.id} className="hover:bg-card-secondary/30 transition-colors">
                                                        <td className="py-3 px-4">
                                                            <div className="font-bold text-text-primary flex items-center gap-2">
                                                                <span>{rn.name}</span>
                                                                {rn.region && (
                                                                    <span className="px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20 text-[9px] font-mono">
                                                                        {rn.region}
                                                                    </span>
                                                                )}
                                                            </div>
                                                            {rn.folder && (
                                                                <span className="text-[10px] text-text-muted">{rn.folder}</span>
                                                            )}
                                                        </td>
                                                        <td className="py-3 px-4 font-mono text-[11px]">
                                                            {rn.gateway_ips && rn.gateway_ips.length > 0 ? (
                                                                <div className="flex flex-wrap gap-1.5">
                                                                    {rn.gateway_ips.map((ip: string) => (
                                                                        <button
                                                                            key={ip}
                                                                            onClick={() => handleCopyText(ip, `IP ${ip}`)}
                                                                            title="Click to copy IP"
                                                                            className="px-2 py-0.5 rounded bg-card hover:bg-card-hover border border-border text-text-secondary hover:text-text-primary text-[10px] flex items-center gap-1 transition-all cursor-pointer"
                                                                        >
                                                                            <span>{ip}</span>
                                                                            <Copy size={10} className="opacity-50" />
                                                                        </button>
                                                                    ))}
                                                                </div>
                                                            ) : (
                                                                <span className="text-text-muted italic text-[10px]">None</span>
                                                            )}
                                                        </td>
                                                        <td className="py-3 px-4 font-mono text-[11px]">
                                                            {rn.egress_ips && rn.egress_ips.length > 0 ? (
                                                                <div className="flex flex-wrap gap-1.5">
                                                                    {rn.egress_ips.map((ip: string) => (
                                                                        <button
                                                                            key={ip}
                                                                            onClick={() => handleCopyText(`${ip}/32`, `CIDR ${ip}/32`)}
                                                                            title="Click to copy CIDR (/32)"
                                                                            className="px-2 py-0.5 rounded bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 font-bold text-[10px] flex items-center gap-1 transition-all cursor-pointer"
                                                                        >
                                                                            <span>{ip}</span>
                                                                            <Copy size={10} className="opacity-60" />
                                                                        </button>
                                                                    ))}
                                                                </div>
                                                            ) : (
                                                                <span className="text-text-muted italic text-[10px]">None</span>
                                                            )}
                                                        </td>
                                                        <td className="py-3 px-4 text-[10px]">
                                                            {rn.connected_sites && rn.connected_sites.length > 0 ? (
                                                                <div className="flex flex-wrap gap-1">
                                                                    {rn.connected_sites.map((st: string) => (
                                                                        <span key={st} className="px-1.5 py-0.5 rounded bg-card border border-border text-text-muted font-bold">
                                                                            {st}
                                                                        </span>
                                                                    ))}
                                                                </div>
                                                            ) : (
                                                                <span className="text-text-muted italic">All</span>
                                                            )}
                                                        </td>
                                                        <td className="py-3 px-4">
                                                            <span className={cn(
                                                                "px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider",
                                                                rn.status === 'active' ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30" :
                                                                rn.status === 'degraded' ? "bg-amber-500/10 text-amber-400 border border-amber-500/30" :
                                                                "bg-zinc-500/10 text-text-muted border border-border"
                                                            )}>
                                                                {rn.status}
                                                            </span>
                                                        </td>
                                                        <td className="py-3 px-4">
                                                            <span className="text-[10px] font-mono text-text-muted uppercase">
                                                                {rn.source === 'sdwan_topology' ? 'Topology' : rn.source === 'prisma_sase_api' ? 'Prisma API' : rn.source}
                                                            </span>
                                                        </td>
                                                        <td className="py-3 px-4 text-right">
                                                            <button
                                                                onClick={() => handleDeleteRemoteNetwork(rn.id)}
                                                                className="p-1.5 hover:bg-rose-500/20 text-text-muted hover:text-rose-400 rounded-lg transition-all cursor-pointer"
                                                                title="Delete this Remote Network entry"
                                                            >
                                                                <Trash2 size={13} />
                                                            </button>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>

                                    {remoteNetworksData.last_updated && (
                                        <div className="text-[10px] text-text-muted text-right font-mono">
                                            Last Synced: {new Date(remoteNetworksData.last_updated).toLocaleString()}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                )}
                </div>
            )}

            {/* ─── Upload Manual Certificate Modal ─────────────────────────────── */}
            {showUploadModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-card border border-border rounded-2xl w-full max-w-xl p-6 space-y-6 shadow-2xl animate-in zoom-in-95 duration-200">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-blue-500/10 text-blue-400 rounded-xl">
                                    <Upload size={20} />
                                </div>
                                <div>
                                    <h3 className="text-sm font-black text-text-primary tracking-tight">Upload Enterprise CA Certificate</h3>
                                    <p className="text-[10px] text-text-muted">Paste PEM certificate text or upload a .crt / .pem file</p>
                                </div>
                            </div>
                            <button onClick={() => setShowUploadModal(false)} className="p-1.5 hover:bg-card-hover rounded-lg text-text-muted">
                                <X size={16} />
                            </button>
                        </div>

                        <div className="space-y-4">
                            <div className="space-y-2">
                                <label className="text-[10px] font-extrabold text-text-muted uppercase tracking-widest pl-1">Certificate Name (Optional)</label>
                                <input
                                    type="text"
                                    placeholder="e.g. Prisma-Forward-Trust-CA"
                                    value={uploadCertName}
                                    onChange={e => setUploadCertName(e.target.value)}
                                    className="w-full bg-card-secondary/50 border border-border rounded-xl px-4 py-2.5 text-xs font-mono outline-none focus:ring-1 focus:ring-blue-500"
                                />
                            </div>

                            <div className="space-y-2">
                                <div className="flex items-center justify-between pl-1">
                                    <label className="text-[10px] font-extrabold text-text-muted uppercase tracking-widest">Certificate Content (PEM Format)</label>
                                    <label className="text-[9px] font-black text-blue-400 hover:text-blue-300 uppercase tracking-wider cursor-pointer flex items-center gap-1">
                                        <FileText size={12} />
                                        Choose File (.crt, .pem)
                                        <input
                                            type="file"
                                            accept=".crt,.pem,.cer"
                                            className="hidden"
                                            onChange={e => {
                                                const file = e.target.files?.[0];
                                                if (file) {
                                                    const reader = new FileReader();
                                                    reader.onload = (ev) => {
                                                        const text = ev.target?.result as string;
                                                        if (text) setUploadPem(text);
                                                        if (!uploadCertName) setUploadCertName(file.name.replace(/\.[^/.]+$/, ''));
                                                    };
                                                    reader.readAsText(file);
                                                }
                                            }}
                                        />
                                    </label>
                                </div>
                                <textarea
                                    rows={8}
                                    placeholder="-----BEGIN CERTIFICATE-----&#10;MIIDAjCCAeqgAwIBAgIFAII3n3QwDQYJKoZIhvcNAQELBQAwLzEtMCsGA1UEAxMk...&#10;-----END CERTIFICATE-----"
                                    value={uploadPem}
                                    onChange={e => setUploadPem(e.target.value)}
                                    className="w-full bg-card-secondary/50 border border-border rounded-xl p-4 text-xs font-mono outline-none focus:ring-1 focus:ring-blue-500 text-text-primary resize-none font-medium"
                                />
                            </div>
                        </div>

                        <div className="flex items-center justify-end gap-3 pt-2">
                            <button
                                onClick={() => setShowUploadModal(false)}
                                className="px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest text-text-muted hover:text-text-primary bg-card hover:bg-card-hover border border-border transition-all"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleUploadManualCert}
                                disabled={isUploadingCert || !uploadPem.trim()}
                                className="px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest bg-blue-600 hover:bg-blue-500 text-white transition-all shadow-md shadow-blue-600/20 disabled:opacity-50 flex items-center gap-2"
                            >
                                {isUploadingCert ? <RefreshCw size={13} className="animate-spin" /> : <CheckCircle2 size={13} />}
                                Install Certificate
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ─── View PEM Certificate Modal ──────────────────────────────────── */}
            {viewPemModal.open && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-card border border-border rounded-2xl w-full max-w-xl p-6 space-y-6 shadow-2xl animate-in zoom-in-95 duration-200">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-emerald-500/10 text-emerald-400 rounded-xl">
                                    <Key size={20} />
                                </div>
                                <div>
                                    <h3 className="text-sm font-black text-text-primary tracking-tight">{viewPemModal.name}</h3>
                                    <p className="text-[10px] text-text-muted font-mono">X.509 Certificate (PEM)</p>
                                </div>
                            </div>
                            <button onClick={() => setViewPemModal({ open: false, name: '', pem: '' })} className="p-1.5 hover:bg-card-hover rounded-lg text-text-muted">
                                <X size={16} />
                            </button>
                        </div>

                        <div className="relative">
                            <pre className="w-full bg-card-secondary/70 border border-border rounded-xl p-4 text-[11px] font-mono text-emerald-300 max-h-80 overflow-y-auto select-all whitespace-pre-wrap break-all">
                                {viewPemModal.pem}
                            </pre>
                            <button
                                onClick={() => {
                                    navigator.clipboard.writeText(viewPemModal.pem);
                                    showSuccess('Certificate PEM copied to clipboard');
                                }}
                                className="absolute top-3 right-3 p-2 bg-card/80 hover:bg-card text-text-muted hover:text-text-primary border border-border rounded-lg shadow transition-all flex items-center gap-1 text-[9px] font-bold uppercase"
                            >
                                <Copy size={12} />
                                Copy
                            </button>
                        </div>

                        <div className="flex justify-end">
                            <button
                                onClick={() => setViewPemModal({ open: false, name: '', pem: '' })}
                                className="px-5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest bg-card hover:bg-card-hover text-text-primary border border-border transition-all"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ─── Export Remote Networks Whitelist Formats Modal ────────────────── */}
            {showExportFormatsModal && remoteNetworksData && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-card border border-border rounded-2xl w-full max-w-2xl p-6 space-y-6 shadow-2xl animate-in zoom-in-95 duration-200">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-blue-500/10 text-blue-400 rounded-xl">
                                    <Download size={20} />
                                </div>
                                <div>
                                    <h3 className="text-sm font-black text-text-primary tracking-tight">Export Remote Networks Whitelist</h3>
                                    <p className="text-[10px] text-text-muted">Choose your firewall or cloud platform export syntax</p>
                                </div>
                            </div>
                            <button onClick={() => setShowExportFormatsModal(false)} className="p-1.5 hover:bg-card-hover rounded-lg text-text-muted cursor-pointer">
                                <X size={16} />
                            </button>
                        </div>

                        {/* Format Tabs */}
                        <div className="flex gap-2 border-b border-border/80 pb-2">
                            {[
                                { id: 'cidr', label: 'CIDR List (/32)' },
                                { id: 'comma', label: 'Comma-Separated' },
                                { id: 'iptables', label: 'iptables Rules' },
                                { id: 'ufw', label: 'UFW Rules' },
                                { id: 'json', label: 'JSON Array' }
                            ].map(tab => (
                                <button
                                    key={tab.id}
                                    onClick={() => setSelectedFormatTab(tab.id as any)}
                                    className={cn(
                                        "px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition-all cursor-pointer",
                                        selectedFormatTab === tab.id ? "bg-blue-600 text-white" : "text-text-muted hover:text-text-primary hover:bg-card-hover"
                                    )}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>

                        {/* Content Area */}
                        {(() => {
                            const formats = remoteNetworksData.formats || remoteNetworksData.export_formats || {};
                            const egressIps = remoteNetworksData.all_egress_ips || [];
                            let textContent = '';
                            if (selectedFormatTab === 'cidr') {
                                textContent = formats.cidr_list || formats.cidrs || formats.hetzner_cidrs || egressIps.map((ip: string) => `${ip}/32`).join('\n');
                            } else if (selectedFormatTab === 'comma') {
                                textContent = formats.comma_separated || formats.hetzner_comma_separated || egressIps.join(', ');
                            } else if (selectedFormatTab === 'iptables') {
                                textContent = formats.iptables || egressIps.map((ip: string) => `iptables -A INPUT -s ${ip} -j ACCEPT`).join('\n');
                            } else if (selectedFormatTab === 'ufw') {
                                textContent = formats.ufw || egressIps.map((ip: string) => `ufw allow from ${ip}`).join('\n');
                            } else if (selectedFormatTab === 'json') {
                                textContent = formats.json_array || JSON.stringify(egressIps, null, 2);
                            }

                            return (
                                <div className="relative">
                                    <pre className="w-full bg-card-secondary/70 border border-border rounded-xl p-4 text-[11px] font-mono text-emerald-300 max-h-80 overflow-y-auto select-all whitespace-pre-wrap break-all">
                                        {textContent}
                                    </pre>
                                    <button
                                        onClick={() => handleCopyText(textContent, 'Rules format')}
                                        className="absolute top-3 right-3 p-2 bg-card/80 hover:bg-card text-text-muted hover:text-text-primary border border-border rounded-lg shadow transition-all flex items-center gap-1 text-[9px] font-bold uppercase cursor-pointer"
                                    >
                                        <Copy size={12} />
                                        Copy
                                    </button>
                                </div>
                            );
                        })()}

                        <div className="flex justify-end">
                            <button
                                onClick={() => setShowExportFormatsModal(false)}
                                className="px-5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest bg-card hover:bg-card-hover text-text-primary border border-border transition-all cursor-pointer"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ─── Add Custom Remote Network Modal ──────────────────────────────── */}
            {showAddNetworkModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-card border border-border rounded-2xl w-full max-w-lg p-6 space-y-5 shadow-2xl animate-in zoom-in-95 duration-200">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-blue-500/10 text-blue-400 rounded-xl">
                                    <Plus size={20} />
                                </div>
                                <div>
                                    <h3 className="text-sm font-black text-text-primary tracking-tight">Add Remote Network Entry</h3>
                                    <p className="text-[10px] text-text-muted">Register a custom Remote Network or external Gateway/Egress IP</p>
                                </div>
                            </div>
                            <button onClick={() => setShowAddNetworkModal(false)} className="p-1.5 hover:bg-card-hover rounded-lg text-text-muted cursor-pointer">
                                <X size={16} />
                            </button>
                        </div>

                        <div className="space-y-4">
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black uppercase tracking-wider text-text-muted">Network Name</label>
                                <input
                                    type="text"
                                    placeholder="e.g. Prisma Access France South"
                                    value={newNetworkForm.name}
                                    onChange={e => setNewNetworkForm({ ...newNetworkForm, name: e.target.value })}
                                    className="w-full bg-card-secondary border border-border rounded-xl px-4 py-2.5 text-xs font-bold text-text-primary outline-none focus:border-blue-500"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black uppercase tracking-wider text-text-muted">Region (Optional)</label>
                                <input
                                    type="text"
                                    placeholder="e.g. France South, Ireland, Europe West"
                                    value={newNetworkForm.region}
                                    onChange={e => setNewNetworkForm({ ...newNetworkForm, region: e.target.value })}
                                    className="w-full bg-card-secondary border border-border rounded-xl px-4 py-2.5 text-xs font-bold text-text-primary outline-none focus:border-blue-500"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black uppercase tracking-wider text-text-muted">Egress / Whitelist IPs (comma or line separated)</label>
                                <textarea
                                    rows={2}
                                    placeholder="130.41.124.164, 74.221.137.55"
                                    value={newNetworkForm.egress_ips}
                                    onChange={e => setNewNetworkForm({ ...newNetworkForm, egress_ips: e.target.value })}
                                    className="w-full bg-card-secondary border border-border rounded-xl px-4 py-2.5 text-xs font-mono text-emerald-400 outline-none focus:border-blue-500"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black uppercase tracking-wider text-text-muted">Gateway / IPsec IPs (Optional)</label>
                                <textarea
                                    rows={2}
                                    placeholder="130.41.124.164"
                                    value={newNetworkForm.gateway_ips}
                                    onChange={e => setNewNetworkForm({ ...newNetworkForm, gateway_ips: e.target.value })}
                                    className="w-full bg-card-secondary border border-border rounded-xl px-4 py-2.5 text-xs font-mono text-text-primary outline-none focus:border-blue-500"
                                />
                            </div>
                        </div>

                        <div className="flex justify-end gap-2 pt-2">
                            <button
                                onClick={() => setShowAddNetworkModal(false)}
                                className="px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider bg-card hover:bg-card-hover text-text-muted border border-border cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleAddCustomRemoteNetwork}
                                className="px-5 py-2 rounded-xl text-xs font-black uppercase tracking-wider bg-blue-600 hover:bg-blue-500 text-white font-bold transition-all shadow-md shadow-blue-500/20 cursor-pointer"
                            >
                                Save Network
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {activeTab === 'api-studio' && (
                <div className="pt-2">
                    <ApiStudio token={token} />
                </div>
            )}

            {/* ─── Self-Upgrade Progress & Success Modal ─── */}
            {upgradeModal.open && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-300">
                    <div className={cn(
                        "bg-card/95 border rounded-3xl w-full max-w-2xl shadow-2xl overflow-hidden backdrop-blur-xl transition-all duration-300 scale-in-center",
                        upgradeModal.phase === 'complete' ? "border-emerald-500/40 shadow-emerald-950/40" :
                        upgradeModal.phase === 'failed' ? "border-rose-500/40 shadow-rose-950/40" :
                        upgradeModal.phase === 'reconnecting' ? "border-cyan-500/40 shadow-cyan-950/40" :
                        "border-blue-500/30 shadow-blue-950/30"
                    )}>
                        {/* Header */}
                        <div className="p-6 border-b border-border/80 flex items-center justify-between bg-card-secondary/30">
                            <div className="flex items-center gap-3">
                                <div className={cn(
                                    "p-2.5 rounded-2xl border flex items-center justify-center shadow-inner",
                                    upgradeModal.phase === 'complete' ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30" :
                                    upgradeModal.phase === 'failed' ? "bg-rose-500/10 text-rose-400 border-rose-500/30" :
                                    upgradeModal.phase === 'reconnecting' ? "bg-cyan-500/10 text-cyan-400 border-cyan-500/30" :
                                    "bg-blue-500/10 text-blue-400 border-blue-500/30"
                                )}>
                                    {upgradeModal.phase === 'complete' ? <CheckCircle2 size={24} className="animate-bounce" /> :
                                     upgradeModal.phase === 'failed' ? <AlertCircle size={24} /> :
                                     upgradeModal.phase === 'reconnecting' ? <Radio size={24} className="animate-pulse" /> :
                                     upgradeModal.phase === 'restarting' ? <Cpu size={24} className="animate-pulse" /> :
                                     <RefreshCw size={24} className="animate-spin" />}
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h3 className="text-base font-black text-text-primary tracking-tight">
                                            {upgradeModal.phase === 'complete' ? "Upgrade Successful!" :
                                             upgradeModal.phase === 'failed' ? "Upgrade Failed" :
                                             upgradeModal.phase === 'reconnecting' ? "Reconnecting to Container..." :
                                             upgradeModal.phase === 'restarting' ? "Recreating Stigix Container..." :
                                             "Pulling Stigix Image..."}
                                        </h3>
                                        <span className="px-2 py-0.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-blue-400 font-mono text-[10px] font-bold">
                                            {upgradeModal.version || 'v2'}
                                        </span>
                                    </div>
                                    <p className="text-[11px] font-bold text-text-muted opacity-80 mt-0.5">
                                        {upgradeModal.phase === 'complete' ? "All services verified healthy. Preparing automatic reload..." :
                                         upgradeModal.phase === 'failed' ? "An error occurred during the update process." :
                                         upgradeModal.phase === 'reconnecting' ? `Awaiting healthcheck on port 8080 (attempt #${upgradeModal.reconnectAttempts})...` :
                                         upgradeModal.phase === 'restarting' ? "Ephemeral updater is recreating the container on host..." :
                                         "Downloading layers from Docker Hub..."}
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={() => setUpgradeModal(prev => ({ ...prev, open: false }))}
                                className="p-1.5 text-text-muted hover:text-text-primary rounded-xl hover:bg-card-hover transition-colors cursor-pointer"
                                title="Run in background / Minimize dialog"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        {/* Progress Stepper */}
                        <div className="px-6 py-4 border-b border-border/60 dark:border-border/40 bg-card-secondary/60 dark:bg-black/10">
                            <div className="grid grid-cols-4 gap-2 text-center">
                                {[
                                    { label: '1. Pull Image', active: upgradeModal.phase === 'pulling', done: ['restarting', 'reconnecting', 'complete'].includes(upgradeModal.phase) },
                                    { label: '2. Recreate', active: upgradeModal.phase === 'restarting', done: ['reconnecting', 'complete'].includes(upgradeModal.phase) },
                                    { label: '3. Healthcheck', active: upgradeModal.phase === 'reconnecting', done: upgradeModal.phase === 'complete' },
                                    { label: '4. Ready', active: upgradeModal.phase === 'complete', done: upgradeModal.phase === 'complete' }
                                ].map((step, idx) => (
                                    <div key={idx} className={cn(
                                        "p-2 rounded-xl text-[10px] font-black uppercase tracking-wider border transition-all",
                                        step.done ? "bg-emerald-500/15 dark:bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400" :
                                        step.active ? "bg-blue-500/15 dark:bg-blue-500/10 border-blue-500/40 text-blue-700 dark:text-blue-400 shadow-sm" :
                                        "bg-card dark:bg-card-secondary/20 border-border/70 dark:border-border/40 text-text-muted dark:text-text-muted/60"
                                    )}>
                                        {step.label}
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Terminal Logs & Content */}
                        <div className="p-6 space-y-4">
                            {upgradeModal.phase === 'complete' ? (
                                <div className="p-6 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl text-center space-y-3 animate-in zoom-in-95 duration-200">
                                    <div className="inline-flex p-3 rounded-2xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 mb-1">
                                        <CheckCircle2 size={32} />
                                    </div>
                                    <h4 className="text-base font-black text-emerald-700 dark:text-emerald-400 tracking-tight">
                                        Stigix Updated to {upgradeModal.version || 'Latest'}!
                                    </h4>
                                    <p className="text-xs text-text-primary/90 font-medium max-w-md mx-auto">
                                        The application container was recreated and passed internal healthcheck. Dangling Docker images were pruned from the host.
                                    </p>
                                    <div className="pt-2 flex items-center justify-center gap-2 text-xs font-mono text-emerald-700 dark:text-emerald-300">
                                        <RefreshCw size={14} className="animate-spin" />
                                        <span>Reloading dashboard in <strong className="text-emerald-700 dark:text-emerald-400 font-bold text-sm">{upgradeModal.countdown}</strong> second{upgradeModal.countdown !== 1 ? 's' : ''}...</span>
                                    </div>
                                </div>
                            ) : upgradeModal.phase === 'failed' ? (
                                <div className="p-4 bg-rose-500/10 border border-rose-500/30 rounded-2xl space-y-2">
                                    <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 font-bold text-xs uppercase tracking-wider">
                                        <AlertCircle size={16} />
                                        <span>Upgrade Halted</span>
                                    </div>
                                    <p className="text-xs font-mono text-rose-700 dark:text-rose-300 leading-relaxed">
                                        {upgradeModal.error || 'Unknown error occurred'}
                                    </p>
                                    <p className="text-[11px] text-text-muted">
                                        Your previous running instance was preserved. Check logs below for details.
                                    </p>
                                </div>
                            ) : null}

                            {/* Live Console Output */}
                            <div className="space-y-1.5">
                                <div className="flex justify-between items-center text-[10px] font-mono text-text-muted px-1">
                                    <span>CONSOLE EVENT LOG</span>
                                    <span>{getSessionLogs(upgradeStatus?.logs).length} events</span>
                                </div>
                                <div className="bg-background dark:bg-black/60 border border-border dark:border-border/60 rounded-2xl p-4 h-48 overflow-y-auto font-mono text-[10px] leading-relaxed text-text-secondary dark:text-text-muted scrollbar-thin scrollbar-thumb-border shadow-inner">
                                    {getSessionLogs(upgradeStatus?.logs).length > 0 ? (
                                        getSessionLogs(upgradeStatus?.logs).map((log: string, idx: number) => (
                                            <div key={idx} className="mb-0.5 opacity-90 hover:opacity-100 transition-opacity">
                                                {log}
                                            </div>
                                        ))
                                    ) : (
                                        <div className="opacity-50 italic">Waiting for updater output...</div>
                                    )}
                                    <div className="animate-pulse inline-block w-1.5 h-3 bg-blue-500 ml-1" />
                                </div>
                            </div>
                        </div>

                        {/* Footer Controls */}
                        <div className="p-6 border-t border-border/80 bg-card-secondary/20 flex items-center justify-between">
                            <span className="text-[10px] font-mono text-text-muted">
                                {upgradeModal.phase === 'complete' ? "Auto-refresh active" : "Safe-Abort protected"}
                            </span>
                            <div className="flex gap-3">
                                {upgradeModal.phase === 'complete' ? (
                                    <button
                                        onClick={() => window.location.reload()}
                                        className="px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-950/50 flex items-center gap-2 transition-all cursor-pointer"
                                    >
                                        <RefreshCw size={14} className="animate-spin" />
                                        Reload Dashboard Now
                                    </button>
                                ) : upgradeModal.phase === 'failed' ? (
                                    <button
                                        onClick={() => setUpgradeModal(prev => ({ ...prev, open: false }))}
                                        className="px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider bg-card hover:bg-card-hover border border-border text-text-primary transition-all cursor-pointer"
                                    >
                                        Close
                                    </button>
                                ) : (
                                    <div className="flex items-center gap-3">
                                        <button
                                            type="button"
                                            onClick={() => setUpgradeModal(prev => ({ ...prev, open: false }))}
                                            className="px-4 py-2 rounded-xl text-xs font-bold text-text-muted hover:text-text-primary bg-card hover:bg-card-hover border border-border transition-all cursor-pointer"
                                        >
                                            Run in Background
                                        </button>
                                        <div className="flex items-center gap-2 text-xs font-mono text-blue-400">
                                            <RefreshCw size={12} className="animate-spin" />
                                            <span>Upgrade running safely in background</span>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ─── Remote Peer Upgrade Progress & Success Modal (Leader Orchestrated) ─── */}
            {remoteUpgradeModal.open && (
                <div className="fixed inset-0 z-[210] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-300">
                    <div className={cn(
                        "bg-card/95 border rounded-3xl w-full max-w-2xl shadow-2xl overflow-hidden backdrop-blur-xl transition-all duration-300 scale-in-center",
                        remoteUpgradeModal.phase === 'complete' ? "border-emerald-500/40 shadow-emerald-950/40" :
                        remoteUpgradeModal.phase === 'failed' ? "border-rose-500/40 shadow-rose-950/40" :
                        remoteUpgradeModal.phase === 'reconnecting' ? "border-cyan-500/40 shadow-cyan-950/40" :
                        "border-purple-500/30 shadow-purple-950/30"
                    )}>
                        {/* Header */}
                        <div className="p-6 border-b border-border/80 flex items-center justify-between bg-card-secondary/30">
                            <div className="flex items-center gap-3">
                                <div className={cn(
                                    "p-2.5 rounded-2xl border flex items-center justify-center shadow-inner",
                                    remoteUpgradeModal.phase === 'complete' ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30" :
                                    remoteUpgradeModal.phase === 'failed' ? "bg-rose-500/10 text-rose-400 border-rose-500/30" :
                                    remoteUpgradeModal.phase === 'reconnecting' ? "bg-cyan-500/10 text-cyan-400 border-cyan-500/30" :
                                    remoteUpgradeModal.phase === 'restarting' ? "bg-purple-500/10 text-purple-400 border-purple-500/30" :
                                    "bg-blue-500/10 text-blue-400 border-blue-500/30"
                                )}>
                                    {remoteUpgradeModal.phase === 'complete' ? <CheckCircle2 size={24} className="animate-bounce" /> :
                                     remoteUpgradeModal.phase === 'failed' ? <AlertCircle size={24} /> :
                                     remoteUpgradeModal.phase === 'reconnecting' ? <Radio size={24} className="animate-pulse" /> :
                                     remoteUpgradeModal.phase === 'restarting' ? <Cpu size={24} className="animate-pulse" /> :
                                     <RefreshCw size={24} className="animate-spin" />}
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h3 className="text-base font-black text-text-primary tracking-tight">
                                            {remoteUpgradeModal.phase === 'complete' ? "Remote Node Upgrade Succeeded!" :
                                             remoteUpgradeModal.phase === 'failed' ? "Remote Node Upgrade Failed" :
                                             remoteUpgradeModal.phase === 'reconnecting' ? `Reconnecting to ${remoteUpgradeModal.peerName}...` :
                                             remoteUpgradeModal.phase === 'restarting' ? `Recreating Container on ${remoteUpgradeModal.peerName}...` :
                                             `Pulling Image on ${remoteUpgradeModal.peerName}...`}
                                        </h3>
                                        <span className="px-2 py-0.5 rounded-full bg-purple-500/10 border border-purple-500/20 text-purple-400 font-mono text-[10px] font-bold">
                                            {remoteUpgradeModal.peerName}
                                        </span>
                                    </div>
                                    <p className="text-[11px] font-bold text-text-muted opacity-80 mt-0.5">
                                        {remoteUpgradeModal.phase === 'complete' ? `Target node ${remoteUpgradeModal.peerName} is now healthy and running ${remoteUpgradeModal.version || 'latest'}.` :
                                         remoteUpgradeModal.phase === 'failed' ? "The update process was aborted safely. Running instance remains operational." :
                                         remoteUpgradeModal.phase === 'reconnecting' ? `Waiting for remote healthcheck on port 8080 (ping #${remoteUpgradeModal.reconnectAttempts})...` :
                                         remoteUpgradeModal.phase === 'restarting' ? "Remote ephemeral updater container is recreating the stack..." :
                                         "Remote node is pulling Docker image layers in background..."}
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={handleCloseRemoteUpgradeModal}
                                className="p-1.5 text-text-muted hover:text-text-primary rounded-xl hover:bg-card-hover transition-colors cursor-pointer"
                                title="Close"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        {/* Progress Stepper */}
                        <div className="px-6 py-4 border-b border-border/60 dark:border-border/40 bg-card-secondary/60 dark:bg-black/10">
                            <div className="grid grid-cols-4 gap-2 text-center">
                                {[
                                    { label: '1. Remote Pull', active: remoteUpgradeModal.phase === 'pulling', done: ['restarting', 'reconnecting', 'complete'].includes(remoteUpgradeModal.phase) },
                                    { label: '2. Recreate', active: remoteUpgradeModal.phase === 'restarting', done: ['reconnecting', 'complete'].includes(remoteUpgradeModal.phase) },
                                    { label: '3. Healthcheck', active: remoteUpgradeModal.phase === 'reconnecting', done: remoteUpgradeModal.phase === 'complete' },
                                    { label: '4. Ready', active: remoteUpgradeModal.phase === 'complete', done: remoteUpgradeModal.phase === 'complete' }
                                ].map((step, idx) => (
                                    <div key={idx} className={cn(
                                        "p-2 rounded-xl text-[10px] font-black uppercase tracking-wider border transition-all",
                                        step.done ? "bg-emerald-500/15 dark:bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400" :
                                        step.active ? "bg-purple-500/15 dark:bg-purple-500/10 border-purple-500/40 text-purple-700 dark:text-purple-400 shadow-sm" :
                                        "bg-card dark:bg-card-secondary/20 border-border/70 dark:border-border/40 text-text-muted dark:text-text-muted/60"
                                    )}>
                                        {step.label}
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Content */}
                        <div className="p-6 space-y-4">
                            {remoteUpgradeModal.phase === 'complete' ? (
                                <div className="p-6 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl text-center space-y-3 animate-in zoom-in-95 duration-200">
                                    <div className="inline-flex p-3 rounded-2xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 mb-1">
                                        <CheckCircle2 size={32} />
                                    </div>
                                    <h4 className="text-base font-black text-emerald-700 dark:text-emerald-400 tracking-tight">
                                        {remoteUpgradeModal.peerName} Updated to {remoteUpgradeModal.version || 'Latest'}!
                                    </h4>
                                    <p className="text-xs text-text-primary/90 font-medium max-w-md mx-auto">
                                        The remote node recreated its container and passed internal healthcheck. Mesh tunnels and monitoring probes have automatically re-established.
                                    </p>
                                </div>
                            ) : remoteUpgradeModal.phase === 'failed' ? (
                                <div className="p-4 bg-rose-500/10 border border-rose-500/30 rounded-2xl space-y-2">
                                    <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 font-bold text-xs uppercase tracking-wider">
                                        <AlertCircle size={16} />
                                        <span>Remote Upgrade Error</span>
                                    </div>
                                    <p className="text-xs font-mono text-rose-700 dark:text-rose-300 leading-relaxed">
                                        {remoteUpgradeModal.error || 'Unknown error on remote node'}
                                    </p>
                                </div>
                            ) : null}

                            {/* Live Console Output */}
                            <div className="space-y-1.5">
                                <div className="flex justify-between items-center text-[10px] font-mono text-text-muted px-1">
                                    <span>REMOTE NODE LOG STREAM</span>
                                    <span>{getSessionLogs(remoteUpgradeModal.logs, remoteUpgradeModal.version).length} events</span>
                                </div>
                                <div className="bg-background dark:bg-black/60 border border-border dark:border-border/60 rounded-2xl p-4 h-48 overflow-y-auto font-mono text-[10px] leading-relaxed text-text-secondary dark:text-text-muted scrollbar-thin scrollbar-thumb-border shadow-inner">
                                    {getSessionLogs(remoteUpgradeModal.logs, remoteUpgradeModal.version).length > 0 ? (
                                        getSessionLogs(remoteUpgradeModal.logs).map((log: string, idx: number) => (
                                            <div key={idx} className="mb-0.5 opacity-90 hover:opacity-100 transition-opacity">
                                                {log}
                                            </div>
                                        ))
                                    ) : (
                                        <div className="opacity-50 italic">Connecting to remote updater stream...</div>
                                    )}
                                    <div className="animate-pulse inline-block w-1.5 h-3 bg-purple-500 ml-1" />
                                </div>
                            </div>
                        </div>

                        {/* Footer */}
                        <div className="p-6 border-t border-border/80 bg-card-secondary/20 flex items-center justify-between">
                            <span className="text-[10px] font-mono text-text-muted">
                                Orchestrated from Leader
                            </span>
                            <div className="flex gap-3">
                                <button
                                    onClick={handleCloseRemoteUpgradeModal}
                                    className="px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider bg-card hover:bg-card-hover border border-border text-text-primary transition-all cursor-pointer"
                                >
                                    {remoteUpgradeModal.phase === 'complete' ? "Done" : "Close"}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
            </div>
        );
    }

