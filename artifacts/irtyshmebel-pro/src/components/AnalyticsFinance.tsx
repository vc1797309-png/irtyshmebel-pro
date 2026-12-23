import { useEffect, useRef, useState } from 'react';
import type { FurnitureAnalytics } from '@workspace/api-client-react';
import './analytics-finance.css';
import {
  Bar, BarChart, CartesianGrid, Legend, Line, LineChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import {
  AlertTriangle, ArrowDownRight, ArrowUpRight, BriefcaseBusiness, Check,
  ChevronDown, Download, Moon, Printer, RefreshCw, Sun, TrendingUp,
} from 'lucide-react';

type Period = 'current-month' | 'quarter' | 'year';
type Props = {
  data?: FurnitureAnalytics;
  period: Period;
  onPeriodChange: (period: Period) => void;
  loading: boolean;
  error: boolean;
  updatedAt: number;
  onRefresh: () => void;
  onRetry: () => void;
  onSupplierDraft: (materialId: number, quantity: number) => void;
};

const money = (value: number) => `${new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 }).format(value)} ₽`;
const number = (value: number) => new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 }).format(value);
const chartPalette = ['#506d5a', '#bd8057', '#8297a0', '#c7ad71', '#9a796b', '#a5b59c'];
const periodLabels: Record<Period, string> = { 'current-month': 'Месяц', quarter: 'Квартал', year: 'Год' };

type CsvRow = Record<string, string | number | undefined>;

function exportCsv(filename: string, rows: CsvRow[]) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const quote = (value: string | number | undefined) => `"${String(value ?? '').replaceAll('"', '""')}"`;
  const csv = `\uFEFF${[headers.map(quote).join(';'), ...rows.map((row) => headers.map((key) => quote(row[key])).join(';'))].join('\r\n')}`;
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function DownloadButton({ rows, filename, label }: { rows: CsvRow[]; filename: string; label: string }) {
  return <button className="af-export" disabled={!rows.length} onClick={() => exportCsv(filename, rows)} aria-label={`Экспорт CSV: ${label}`} data-testid={`export-${filename.replace('.csv', '')}`}><Download size={14} /><span>CSV</span></button>;
}

function CardHeading({ eyebrow, title, rows, filename }: { eyebrow: string; title: string; rows: CsvRow[]; filename: string }) {
  return <div className="af-card-heading"><div><span className="af-eyebrow">{eyebrow}</span><h2>{title}</h2></div><DownloadButton rows={rows} filename={filename} label={title} /></div>;
}

function EmptyChart() {
  return <div className="af-empty" data-testid="analytics-chart-empty"><span>Данных для этого периода пока нет</span></div>;
}

function SkeletonCard({ tall = false }: { tall?: boolean }) {
  return <div className={`af-skeleton-card ${tall ? 'tall' : ''}`} aria-label="Загрузка аналитики"><i /><i /><i /></div>;
}

export function AnalyticsFinance({ data, period, onPeriodChange, loading, error, updatedAt, onRefresh, onRetry, onSupplierDraft }: Props) {
  const [view, setView] = useState<'owner' | 'workshop'>('owner');
  const [dark, setDark] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [intervalMs, setIntervalMs] = useState(5 * 60 * 1000);
  const [refreshMenu, setRefreshMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const onRefreshRef = useRef(onRefresh);
  onRefreshRef.current = onRefresh;
  const refreshing = loading;
  const owner = view === 'owner';
  const chartInk = dark ? '#c9cec5' : '#69736a';
  const chartGrid = dark ? 'rgba(230,235,225,.12)' : '#e6e8df';
  const chartTooltip = dark ? '#29342e' : '#fffefa';

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = window.setInterval(() => onRefreshRef.current(), Math.max(intervalMs, 5 * 60 * 1000));
    return () => window.clearInterval(timer);
  }, [autoRefresh, intervalMs]);

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setRefreshMenu(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const kpis = data?.kpis;
  const trend = data?.monthlyTrend ?? [];
  const products = data?.productMix ?? [];
  const funnel = data?.funnel ?? [];
  const sources = data?.leadSources ?? [];
  const centers = data?.workCenters ?? [];
  const payroll = data?.payroll ?? [];
  const claims = data?.claimReasons ?? [];
  const abc = data?.abcMaterials ?? [];
  const forecast = data?.stockForecast ?? [];
  const lastRefresh = updatedAt ? new Date(updatedAt).toLocaleString('ru-RU', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Ещё не обновлялось';
  const allEmpty = !loading && (!data || (!trend.length && !products.length && !funnel.length && !sources.length && !centers.length && !payroll.length && !claims.length && !abc.length && !forecast.length));
  const currencyTick = (value: number) => new Intl.NumberFormat('ru-RU', { notation: 'compact', maximumFractionDigits: 1 }).format(value);
  const tooltipStyle = { background: chartTooltip, border: `1px solid ${chartGrid}`, borderRadius: 2, color: dark ? '#f3f1e9' : '#2b3931', fontSize: 12 };
  const kpiCards = owner && kpis ? [
    { label: 'Выручка', value: money(kpis.revenue), change: kpis.revenueChangePercent, note: 'к прошлому периоду', unavailableNote: 'нет данных за прошлый период', testId: 'kpi-revenue' },
    { label: 'Дебиторская задолженность', value: money(kpis.receivables), note: 'оценка на период', testId: 'kpi-receivables' },
    { label: 'Чистая прибыль', value: money(kpis.netProfit), change: kpis.profitChangePercent, note: 'к прошлому периоду', unavailableNote: 'нет данных за прошлый период', testId: 'kpi-net-profit' },
    { label: 'Маржинальность', value: `${number(kpis.marginPercent)}%`, note: 'расчётная оценка', testId: 'kpi-margin' },
    { label: 'Средний заказ', value: money(kpis.averageOrder), note: 'оценка по заказам', testId: 'kpi-average-order' },
    { label: 'Цикл заказа', value: kpis.averageCycleDays ? `${number(kpis.averageCycleDays)} дн.` : '—', note: kpis.averageCycleDays ? 'средняя длительность' : 'нет завершённых заказов', testId: 'kpi-cycle-days' },
    { label: 'Потери от брака', value: money(kpis.defectLoss), detail: `${number(kpis.defectLossPercent)}% от выручки`, note: 'расчётная оценка', testId: 'kpi-defect-loss' },
  ] : [];

  return <div className={`analytics-finance ${dark ? 'af-dark' : ''}`} data-testid="analytics-finance">
    <div className="af-topline">
      <div className="af-intro"><div className="af-title-line"><span className="af-mark"><TrendingUp size={18} /></span><div><span className="af-eyebrow">ПАНЕЛЬ УПРАВЛЕНИЯ · ОМСК</span><h1>Аналитика и финансы</h1></div></div>
        <p>Показатели производства, заказов и затрат — в одном рабочем срезе.</p>
        <div className="af-disclaimer" data-testid="analytics-demo-disclaimer"><AlertTriangle size={15} /><span><b>Оценочные данные.</b> Синтетический демонстрационный контур; не бухгалтерская и не налоговая отчётность.</span></div>
        <div className="af-sources" data-testid="analytics-data-sources"><span>Источник данных</span><b>База CRM</b><b>Демо-набор</b></div>
        <span className="af-last-refresh" data-testid="analytics-last-refresh">Обновлено: {lastRefresh}</span>
      </div>
      <div className="af-toolbar print:hidden">
        <div className="af-role-toggle" role="group" aria-label="Демонстрационный вид">
          <button className={owner ? 'selected' : ''} onClick={() => setView('owner')} data-testid="button-view-owner">Собственник</button>
          <button className={!owner ? 'selected' : ''} onClick={() => setView('workshop')} data-testid="button-view-workshop">Начальник цеха</button>
        </div>
        <div className="af-actions">
          <div className="af-refresh-wrap" ref={menuRef}>
            <div className="af-split-refresh">
              <button onClick={onRefresh} disabled={refreshing} data-testid="button-analytics-refresh"><RefreshCw size={14} className={refreshing ? 'af-spin' : ''} />Обновить</button>
              <button aria-label="Настройки автообновления" onClick={() => setRefreshMenu((open) => !open)} data-testid="button-refresh-menu"><ChevronDown size={14} /></button>
            </div>
            {refreshMenu && <div className="af-refresh-menu" data-testid="refresh-options">
              <label className="af-auto-toggle"><span><b>Автообновление</b><small>Отключено по умолчанию</small></span><input type="checkbox" checked={autoRefresh} onChange={(event) => setAutoRefresh(event.target.checked)} data-testid="toggle-auto-refresh" /></label>
              <span className="af-menu-caption">Интервал · минимум 5 минут</span>
              {[['5 минут', 5 * 60 * 1000], ['15 минут', 15 * 60 * 1000], ['1 час', 60 * 60 * 1000], ['24 часа', 24 * 60 * 60 * 1000]].map(([label, ms]) => <button className="af-interval" key={String(ms)} onClick={() => { setIntervalMs(Number(ms)); setRefreshMenu(false); }} data-testid={`refresh-interval-${ms}`}>{label}{intervalMs === ms && <Check size={14} />}</button>)}
            </div>}
          </div>
          <button className="af-icon-action" onClick={() => window.print()} aria-label="Печать или сохранить PDF" title="Печать / PDF" data-testid="button-analytics-pdf"><Printer size={15} /></button>
          <button className="af-icon-action" onClick={() => setDark((value) => !value)} aria-label={dark ? 'Светлая тема' : 'Тёмная тема'} title="Переключить тему" data-testid="button-analytics-theme">{dark ? <Sun size={15} /> : <Moon size={15} />}</button>
        </div>
      </div>
    </div>

    <div className="af-controls">
      <div className="af-period-select"><span>Период данных</span><div role="group" aria-label="Период данных">{(['current-month', 'quarter', 'year'] as Period[]).map((item) => <button key={item} className={period === item ? 'active' : ''} onClick={() => onPeriodChange(item)} data-testid={`button-period-${item}`}>{periodLabels[item]}</button>)}</div></div>
      <span className="af-demo-state" data-testid="analytics-demo-state"><i />{data?.demoData ? 'Демо-данные' : 'Синтетический контур'}</span>
      {!owner && <span className="af-view-note" data-testid="workshop-view-note">Финансовые KPI скрыты в демонстрационном виде.</span>}
    </div>

    {error ? <div className="af-query-state af-error" role="alert" data-testid="analytics-error"><AlertTriangle size={22} /><div><b>Не удалось загрузить аналитику</b><p>Проверьте соединение и повторите запрос. Данные не подменяются примерами.</p></div><button onClick={onRetry} data-testid="button-analytics-retry">Повторить</button></div>
      : allEmpty ? <div className="af-query-state af-empty-page" data-testid="analytics-empty"><BriefcaseBusiness size={25} /><b>За выбранный период аналитики пока нет</b><p>После появления данных показатели отобразятся здесь. Клиентские значения не генерируются.</p></div>
        : <>
          {owner && <section className="af-kpi-grid" aria-label="Оценочные финансовые показатели">
            {loading ? Array.from({ length: 7 }, (_, index) => <SkeletonCard key={index} />) : kpiCards.map((card, index) => <article className={`af-kpi af-kpi-${index}`} key={card.testId} data-testid={card.testId}><span>{card.label}</span><b>{card.value}</b>{card.change != null && <small className={card.change >= 0 ? 'positive' : 'negative'}>{card.change >= 0 ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}{card.change >= 0 ? '+' : ''}{number(card.change)}% <em>{card.note}</em></small>}{card.detail && <small className="af-kpi-detail">{card.detail}</small>}{card.change == null && !card.detail && <small>{card.unavailableNote ?? card.note}</small>}</article>)}
          </section>}
          {loading ? <div className="af-grid"><SkeletonCard tall /><SkeletonCard tall /></div> : <div className="af-grid af-grid-main">
            {owner && <section className="af-card af-trend-card" data-testid="chart-monthly-trend"><CardHeading eyebrow="01 · Динамика" title="Выручка, себестоимость и прибыль" rows={trend.map((row) => ({ Месяц: row.month, Выручка: row.revenue, Себестоимость: row.cost, Прибыль: row.profit }))} filename="analytics-six-month-trend.csv" />
              {trend.length ? <ResponsiveContainer width="100%" height={280}><LineChart data={trend} margin={{ top: 10, right: 12, bottom: 0, left: 2 }}><CartesianGrid stroke={chartGrid} strokeDasharray="3 5" vertical={false} /><XAxis dataKey="month" tick={{ fontSize: 11, fill: chartInk }} stroke={chartGrid} axisLine={false} tickLine={false} /><YAxis tickFormatter={currencyTick} tick={{ fontSize: 11, fill: chartInk }} stroke={chartGrid} axisLine={false} tickLine={false} width={46} /><Tooltip formatter={(value: number) => money(value)} contentStyle={tooltipStyle} /><Legend wrapperStyle={{ fontSize: 11, color: chartInk, paddingTop: 9 }} /><Line dataKey="revenue" name="Выручка" stroke={chartPalette[0]} strokeWidth={2.5} dot={false} isAnimationActive={false} /><Line dataKey="cost" name="Себестоимость" stroke={chartPalette[1]} strokeWidth={2} dot={false} isAnimationActive={false} /><Line dataKey="profit" name="Прибыль" stroke={chartPalette[2]} strokeWidth={2} dot={false} isAnimationActive={false} /></LineChart></ResponsiveContainer> : <EmptyChart />}
            </section>}
            {owner && <section className="af-card" data-testid="chart-product-mix"><CardHeading eyebrow="02 · Структура" title="Категории продукции" rows={products.map((row) => ({ Категория: row.category, Выручка: row.revenue, Доля: row.sharePercent, СреднийЧек: row.averageCheck }))} filename="analytics-product-categories.csv" />
              {products.length ? <ResponsiveContainer width="100%" height={280}><BarChart data={products} layout="vertical" margin={{ top: 2, right: 12, bottom: 0, left: 2 }}><CartesianGrid stroke={chartGrid} strokeDasharray="3 5" horizontal={false} /><XAxis type="number" tickFormatter={currencyTick} tick={{ fontSize: 10, fill: chartInk }} stroke={chartGrid} axisLine={false} tickLine={false} /><YAxis type="category" dataKey="category" width={92} tick={{ fontSize: 11, fill: chartInk }} stroke={chartGrid} axisLine={false} tickLine={false} /><Tooltip formatter={(value: number) => money(value)} contentStyle={tooltipStyle} cursor={{ fill: chartGrid }} /><Bar dataKey="revenue" name="Выручка" fill={chartPalette[0]} fillOpacity={0.88} radius={[0, 3, 3, 0]} isAnimationActive={false} /></BarChart></ResponsiveContainer> : <EmptyChart />}
              {products.length > 0 && <div className="af-category-foot">{products.map((item, i) => <span key={item.category}><i style={{ background: chartPalette[i % chartPalette.length] }} />{item.category} · {number(item.sharePercent)}% · средний чек {money(item.averageCheck)}</span>)}</div>}
            </section>}
            <section className="af-card" data-testid="chart-order-funnel"><CardHeading eyebrow="03 · Продажи" title="Воронка заказов" rows={funnel.map((row) => ({ Этап: row.stage, Количество: row.count, КонверсияПроц: row.conversionPercent }))} filename="analytics-order-funnel.csv" />
              {funnel.length ? <div className="af-funnel-list">{funnel.map((step, i) => <div className="af-funnel-row" key={step.stage} data-testid={`funnel-stage-${i}`}><span className="af-funnel-index">0{i + 1}</span><div className="af-funnel-copy"><b>{step.stage}</b><div className="af-track"><i style={{ width: `${Math.min(100, Math.max(0, step.conversionPercent || 0))}%`, background: chartPalette[i % chartPalette.length] }} /></div></div><strong data-testid={`funnel-count-${i}`}>{number(step.count)}</strong><small>{number(step.conversionPercent)}%</small></div>)}</div> : <EmptyChart />}
            </section>
            <section className="af-card" data-testid="chart-lead-sources"><CardHeading eyebrow="04 · Каналы" title="Источники заявок" rows={sources.map((row) => ({ Источник: row.source, Заявки: row.count }))} filename="analytics-lead-sources.csv" />
              {sources.length ? <ResponsiveContainer width="100%" height={250}><BarChart data={sources} layout="vertical" margin={{ top: 4, right: 14, bottom: 0, left: 8 }}><CartesianGrid stroke={chartGrid} strokeDasharray="3 5" horizontal={false} /><XAxis type="number" tick={{ fontSize: 10, fill: chartInk }} stroke={chartGrid} axisLine={false} tickLine={false} /><YAxis type="category" dataKey="source" width={118} tick={{ fontSize: 10, fill: chartInk }} tickMargin={6} stroke={chartGrid} axisLine={false} tickLine={false} /><Tooltip contentStyle={tooltipStyle} cursor={{ fill: chartGrid }} /><Bar dataKey="count" name="Заявки" fill={chartPalette[2]} fillOpacity={0.88} radius={[0, 3, 3, 0]} isAnimationActive={false} /></BarChart></ResponsiveContainer> : <EmptyChart />}
            </section>
          </div>}

          {loading ? <div className="af-grid"><SkeletonCard tall /><SkeletonCard tall /></div> : <div className="af-grid af-grid-operations">
            <section className="af-card" data-testid="chart-work-centers"><CardHeading eyebrow="05 · Цех" title="Загрузка участков" rows={centers.map((row) => ({ Участок: row.name, ЗагрузкаПроц: row.loadPercent, АктивныеЗаказы: row.activeJobs }))} filename="analytics-work-centers.csv" />
              {centers.length ? <div className="af-center-list">{centers.map((center, i) => <div className="af-center-row" key={center.name} data-testid={`work-center-${i}`}><span className="af-center-count">{String(i + 1).padStart(2, '0')}</span><div className="af-center-main"><div><b>{center.name}</b><small>{number(center.activeJobs)} активных заказов</small></div><strong data-testid={`work-center-load-${i}`}>{number(center.loadPercent)}%</strong><div className="af-track"><i style={{ width: `${Math.min(100, Math.max(0, center.loadPercent))}%`, background: center.loadPercent > 90 ? '#b66e4d' : chartPalette[0] }} /></div></div></div>)}</div> : <EmptyChart />}
            </section>
            <section className="af-card af-payroll" data-testid="chart-payroll-table"><CardHeading eyebrow="06 · Начисления" title="Фонд оплаты труда" rows={payroll.map((row) => ({ Сотрудник: row.employee, Роль: row.role, ЗакрытоЗаказов: row.closedOrders, ЗакрытоЛистов: row.closedSheets, СдельнаяОплата: row.piecework, ПремияЗаКачество: row.qualityBonus, УдержанияЗаБрак: row.defectDeductions, Итого: row.totalPay }))} filename="analytics-payroll.csv" />
              {payroll.length ? <><p className="af-mobile-table-hint">Прокрутите таблицу вправо →</p><div className="af-table-wrap"><table className="af-table"><thead><tr><th>Сотрудник</th><th>Заказы</th><th>Листы</th><th>Сдельная</th><th>Премия</th><th>Удержания</th><th>Итого</th></tr></thead><tbody>{payroll.map((row, i) => <tr key={`${row.employee}-${i}`} data-testid={`payroll-row-${i}`}><td><b>{row.employee}</b><small>{row.role}</small></td><td>{number(row.closedOrders)}</td><td>{number(row.closedSheets)}</td><td>{money(row.piecework)}</td><td>{money(row.qualityBonus)}</td><td className="af-deduction">{money(row.defectDeductions)}</td><td><strong data-testid={`payroll-total-${i}`}>{money(row.totalPay)}</strong></td></tr>)}</tbody></table></div></> : <EmptyChart />}
            </section>
          </div>}

          {loading ? <div className="af-grid"><SkeletonCard tall /><SkeletonCard tall /></div> : <div className="af-grid af-grid-last">
            <section className="af-card" data-testid="chart-claim-reasons"><CardHeading eyebrow="07 · Качество" title="Причины рекламаций" rows={claims.map((row) => owner ? ({ Причина: row.reason, Количество: row.count, Потери: row.loss }) : ({ Причина: row.reason, Количество: row.count }))} filename="analytics-claim-reasons.csv" />
              {claims.length ? <ResponsiveContainer width="100%" height={250}><BarChart data={claims} margin={{ top: 4, right: 8, bottom: 5, left: 2 }}><CartesianGrid stroke={chartGrid} strokeDasharray="3 5" vertical={false} /><XAxis dataKey="reason" interval={0} angle={-18} textAnchor="end" height={54} tick={{ fontSize: 10, fill: chartInk }} stroke={chartGrid} axisLine={false} tickLine={false} /><YAxis allowDecimals={false} tick={{ fontSize: 10, fill: chartInk }} stroke={chartGrid} axisLine={false} tickLine={false} /><Tooltip formatter={(value: number, name: string) => [owner && name === 'Потери' ? money(value) : number(value), name]} contentStyle={tooltipStyle} /><Bar dataKey="count" name="Рекламации" fill={chartPalette[1]} radius={[3, 3, 0, 0]} isAnimationActive={false} />{owner && <Bar dataKey="loss" name="Потери" fill={chartPalette[4]} radius={[3, 3, 0, 0]} isAnimationActive={false} />}</BarChart></ResponsiveContainer> : <EmptyChart />}
            </section>
            <section className="af-card" data-testid="chart-abc-materials"><CardHeading eyebrow="08 · Материалы" title="ABC-структура и ликвидность" rows={abc.map((row) => owner ? ({ Материал: row.name, Бренд: row.brand, Класс: row.abcClass, Оборачиваемость: row.turnover, МаржинальностьПроц: row.marginPercent, Ликвидность: row.liquidity }) : ({ Материал: row.name, Бренд: row.brand, Класс: row.abcClass, Ликвидность: row.liquidity }))} filename="analytics-abc-materials.csv" />
               {abc.length ? <><p className="af-mobile-table-hint">Прокрутите таблицу вправо →</p><div className="af-table-wrap"><table className="af-table af-material-table"><thead><tr><th>Материал</th><th>ABC</th>{owner && <><th>Оборот</th><th>Маржа заказов</th></>}<th>Ликвидность</th></tr></thead><tbody>{abc.map((item, i) => <tr key={item.materialId} data-testid={`abc-material-${item.materialId}`}><td><b>{item.name}</b><small>{item.brand}</small></td><td><span className={`af-abc-badge abc-${item.abcClass.toLowerCase()}`}>{item.abcClass}</span></td>{owner && <><td>{money(item.turnover)}</td><td>{number(item.marginPercent)}%</td></>}<td><span className={`af-liquidity ${item.liquidity}`}>{item.liquidity === 'shortage' ? 'Дефицит' : item.liquidity === 'excess' ? 'Избыток' : 'Норма'}</span></td></tr>)}</tbody></table></div></> : <EmptyChart />}
              {owner && data && <div className="af-reserved-value" data-testid="analytics-reserved-stock-value"><span>Стоимость резервов на складе</span><b>{money(data.reservedStockValue)}</b></div>}
            </section>
            <section className="af-card af-forecast-card" data-testid="chart-stock-forecast"><CardHeading eyebrow="09 · Планирование" title="Риск нехватки · 14 дней" rows={forecast.map((row) => ({ Материал: row.name, ЕдИзм: row.unit, Потребность: row.needed, Доступно: row.available, Дефицит: row.shortage }))} filename="analytics-stock-forecast-14-days.csv" />
              {forecast.length ? <div className="af-forecast-list">{forecast.map((item, i) => <article className="af-forecast-row" key={item.materialId} data-testid={`stock-forecast-${item.materialId}`}><div className="af-forecast-name"><span className={item.shortage > 0 ? 'shortage' : ''}>{item.shortage > 0 ? '!' : '—'}</span><div><b>{item.name}</b><small>Остаток {number(item.available)} {item.unit} · потребность {number(item.needed)} {item.unit}</small></div></div><div className="af-forecast-action">{item.shortage > 0 ? <><strong data-testid={`forecast-shortage-${item.materialId}`}>−{number(item.shortage)} {item.unit}</strong><button onClick={() => onSupplierDraft(item.materialId, item.shortage)} data-testid={`button-create-supplier-draft-${item.materialId}`}>В черновик заказа <ArrowUpRight size={13} /></button></> : <span className="af-stock-ok">Запаса достаточно</span>}</div></article>)}</div> : <EmptyChart />}
              <p className="af-forecast-footnote">Оценка потребности на 14 дней. Кнопка только создаёт черновик в «Склад и закупки»; поставщику ничего не отправляется.</p>
            </section>
          </div>}
        </>}
    <footer className="af-footer"><span><AlertTriangle size={13} />Все динамические значения — оценочные. Не использовать для бухгалтерского учёта.</span><span>Источник: analytics API · {periodLabels[period].toLowerCase()}</span></footer>
  </div>;
}
