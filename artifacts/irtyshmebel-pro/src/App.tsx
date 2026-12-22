import { useMemo, useState } from 'react';
import type { MouseEvent as ReactMouseEvent, ReactNode } from 'react';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import {
  getGetFurnitureDashboardQueryKey,
  getGetFurnitureMaterialsQueryKey,
  getGetFurnitureOrderQueryKey,
  getGetFurnitureOrdersQueryKey,
  getGetFurnitureProductsQueryKey,
  useCreateFurnitureOrder,
  useGetFurnitureDashboard,
  useGetFurnitureMaterials,
  useGetFurnitureOrder,
  useGetFurnitureOrders,
  useGetFurnitureProducts,
  useGetFurnitureProjects,
  useUpdateFurnitureMaterial,
  useUpdateFurnitureOrder,
} from '@workspace/api-client-react';
import type { FurnitureOrder, FurnitureOrderConfiguration, FurnitureOrderStatus, FurnitureProduct } from '@workspace/api-client-react';
import { ArrowDownRight, ArrowLeft, ArrowRight, ArrowUpRight, Check, ChevronDown, CircleAlert, ClipboardList, Clock3, Cuboid, FileText, Layers3, Menu, Minus, Package, Plus, Printer, Ruler, ShoppingBag, SlidersHorizontal, Sofa, Sparkles, X } from 'lucide-react';
import { Link, Route, Switch, Router as WouterRouter } from 'wouter';

const client = new QueryClient({ defaultOptions: { queries: { staleTime: 30000, retry: 1 } } });
const fmt = (n: number) => `${new Intl.NumberFormat('ru-RU').format(n)} ₽`;
const statusNames: Record<FurnitureOrderStatus, string> = { new: 'Новая', measure: 'Замер', workshop: 'В цеху', assembly: 'Монтаж', delivery: 'Доставка', completed: 'Завершён' };
const statusFlow: FurnitureOrderStatus[] = ['new', 'measure', 'workshop', 'assembly', 'delivery', 'completed'];
const catNames: Record<string, string> = { kitchen: 'Кухни', wardrobe: 'Шкафы', hallway: 'Прихожие', dining: 'Столовые', chairs: 'Стулья' };
const materialCategoryNames: Record<string, string> = { board: 'Плиты', facade: 'Фасады', countertop: 'Столешницы', hardware: 'Фурнитура', textile: 'Ткани' };
const materialTextureNames: Record<string, string> = { oak: 'Дуб', cashmere: 'Кашемир', graphite: 'Графит', metal: 'Металл', linen: 'Лён' };
const materialCategoryLabel = (category: string) => materialCategoryNames[category] ?? category;
type CartLine = { product: FurnitureProduct; quantity: number };
type PrintTemplate = 'spec' | 'invoice' | 'contract' | 'workshop';
const appBase = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
function assetUrl(path?: string | null) {
  if (!path) return '';
  if (/^(https?:|data:|blob:)/i.test(path)) return path;
  return `${appBase}/${path.replace(/^\/+/, '')}`;
}

function App() {
  return <QueryClientProvider client={client}><TooltipProvider><WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}><Switch>
    <Route path="/" component={Storefront} />
    <Route path="/crm" component={Workshop} />
    <Route component={NotFound} />
  </Switch></WouterRouter><Toaster /></TooltipProvider></QueryClientProvider>;
}

function Notice({ children, kind = 'error' }: { children: ReactNode; kind?: 'error' | 'success' }) {
  return <div className={`notice ${kind}`} role="status" data-testid={`notice-${kind}`}>{kind === 'error' ? <CircleAlert size={16} /> : <Check size={16} />}{children}</div>;
}

function Storefront() {
  const materialsQ = useGetFurnitureMaterials();
  const productsQ = useGetFurnitureProducts();
  const projectsQ = useGetFurnitureProjects();
  const materials = materialsQ.data ?? [];
  const products = productsQ.data ?? [];
  const projects = projectsQ.data ?? [];
  const [cart, setCart] = useState<CartLine[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkout, setCheckout] = useState(false);
  const [notice, setNotice] = useState('');
  const [chosenMaterials, setChosenMaterials] = useState<number[]>([]);
  const [sampleIds, setSampleIds] = useState<number[]>([]);
  const [materialCategory, setMaterialCategory] = useState('all');
  const [materialSearch, setMaterialSearch] = useState('');
  const [sampleModal, setSampleModal] = useState(false);
  const [productCategory, setProductCategory] = useState('all');
  const [productSearch, setProductSearch] = useState('');
  const [furnitureType, setFurnitureType] = useState<'kitchen' | 'wardrobe'>('kitchen');
  const [layout, setLayout] = useState<FurnitureOrderConfiguration['layout']>('corner');
  const [width, setWidth] = useState(3200);
  const [depth, setDepth] = useState(600);
  const [mezzanine, setMezzanine] = useState(false);
  const [appliances, setAppliances] = useState<string[]>([]);
  const [customer, setCustomer] = useState({ name: '', phone: '', district: 'Центральный', address: '', floor: '1', elevator: true, assembly: true, consent: false });
  const [orderKind, setOrderKind] = useState<'custom' | 'store'>('custom');
  const createOrder = useCreateFurnitureOrder();
  const qc = useQueryClient();
  const configPrice = useMemo(() => {
    const materialCost = chosenMaterials.reduce((sum, id) => {
      const material = materials.find((item) => item.id === id);
      return sum + (material ? Math.round(material.pricePerUnit * 0.2) : 0);
    }, 0);
    const base = furnitureType === 'wardrobe' ? 11.6 : 15.4;
    return Math.round(width * base + depth * 3.2 + (mezzanine ? 18400 : 0) + appliances.length * 12500 + materialCost);
  }, [width, depth, furnitureType, mezzanine, appliances.length, chosenMaterials, materials]);
  const cartSum = cart.reduce((sum, line) => sum + line.product.price * line.quantity, 0);
  const deliveryFee = 3500;
  const floorFee = !customer.elevator ? Math.max(0, Number(customer.floor) - 1) * 450 : 0;
  const assemblyFee = customer.assembly ? 4800 : 0;
  const extras = deliveryFee + floorFee + assemblyFee;
  const shownPrice = (orderKind === 'store' ? cartSum : configPrice) + extras;
  const productFallback = (p: FurnitureProduct, i: number) => assetUrl(p.imageUrl || (i % 2 ? 'oak-sideboard.jpg' : 'kitchen-studio.jpg'));

  const addProduct = (product: FurnitureProduct) => {
    setCart((current) => current.some((line) => line.product.id === product.id)
      ? current.map((line) => line.product.id === product.id ? { ...line, quantity: line.quantity + 1 } : line)
      : [...current, { product, quantity: 1 }]);
    setOrderKind('store');
    setCartOpen(true);
  };
  const placeOrder = () => {
    const productName = orderKind === 'store' ? cart.map((item) => item.product.name).join(', ') : `${furnitureType === 'kitchen' ? 'Кухня' : 'Шкаф'} на заказ · ${width} мм`;
    const config: FurnitureOrderConfiguration = {
      layout: orderKind === 'store' ? 'straight' : layout,
      widthMm: width, depthMm: depth, materialIds: chosenMaterials, appliances: [...appliances, `Доставка ${deliveryFee} ₽`, `Этаж ${customer.floor}`, customer.elevator ? 'Лифт есть' : `Лифта нет (+${floorFee} ₽)`, customer.assembly ? `Сборка ${assemblyFee} ₽` : 'Без сборки'], mezzanine,
    };
    createOrder.mutate({ data: {
      kind: orderKind,
      customerName: customer.name.trim(),
      phone: customer.phone.trim(),
      district: customer.district,
      address: customer.address.trim() ? `${customer.address.trim()}, этаж ${customer.floor}, ${customer.elevator ? 'лифт есть' : 'лифта нет'}` : `Этаж ${customer.floor}, ${customer.elevator ? 'лифт есть' : 'лифта нет'}`,
      productName,
      summary: `${orderKind === 'store' ? `Готовая мебель: ${cart.map((i) => `${i.product.name} × ${i.quantity}`).join(', ')}` : `${furnitureType === 'wardrobe' ? 'Шкафная система' : layout === 'corner' ? 'Угловая кухня' : layout === 'straight' ? 'Прямая кухня' : layout === 'u-shaped' ? 'П-образная кухня' : 'Кухня с островом'} · ${width} × ${depth} мм${mezzanine ? ' · с антресолью' : ''}`} · доставка ${deliveryFee} ₽ · этаж ${customer.floor} · ${customer.elevator ? 'лифт есть' : `без лифта +${floorFee} ₽`} · ${customer.assembly ? `сборка ${assemblyFee} ₽` : 'без сборки'}`,
      totalPrice: shownPrice,
      configuration: config,
      items: orderKind === 'store' ? cart.map(({ product, quantity }) => ({ productId: product.id, name: product.name, quantity, unitPrice: product.price })) : [],
      consent: customer.consent,
    } }, {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getGetFurnitureOrdersQueryKey() });
        qc.invalidateQueries({ queryKey: getGetFurnitureDashboardQueryKey() });
        qc.invalidateQueries({ queryKey: getGetFurnitureProductsQueryKey() });
        setNotice('Заявка отправлена. Скоро свяжемся, чтобы обсудить детали.');
        setCheckout(false); setCartOpen(false); setCart([]);
      },
      onError: () => setNotice('Не удалось отправить заявку. Проверьте данные и попробуйте ещё раз.'),
    });
  };
  const canSubmit = customer.name.trim().length >= 2 && customer.phone.trim().replace(/\D/g, '').length >= 10 && customer.address.trim().length >= 4 && customer.consent && Number(customer.floor) >= 1 && (orderKind === 'custom' || cart.length > 0);

  const submitSampleCase = () => {
    createOrder.mutate({ data: {
      kind: 'custom', customerName: customer.name.trim(), phone: customer.phone.trim(), district: customer.district,
      address: customer.address.trim() || null, productName: 'Кейс образцов материалов',
      summary: `Запрос кейса образцов · материалы: ${sampleIds.map((id) => materials.find((m) => m.id === id)?.name ?? id).join(', ')}`,
      totalPrice: 0, configuration: { layout: 'straight', widthMm: 600, depthMm: 300, materialIds: sampleIds, appliances: ['Запрос образцов'], mezzanine: false },
      items: [], consent: customer.consent,
    } }, {
      onSuccess: () => { qc.invalidateQueries({ queryKey: getGetFurnitureOrdersQueryKey() }); qc.invalidateQueries({ queryKey: getGetFurnitureDashboardQueryKey() }); setSampleModal(false); setNotice('Запрос образцов отправлен в демо-CRM.'); },
      onError: () => setNotice('Не удалось отправить запрос. Проверьте данные и попробуйте ещё раз.'),
    });
  };

  const visibleMaterials = materials.filter((m) => (materialCategory === 'all' || m.category === materialCategory) && `${m.name} ${m.brand} ${m.category}`.toLowerCase().includes(materialSearch.toLowerCase()));
  const productCategories = [...new Set(products.map((p) => p.category))];
  const visibleProducts = products.filter((p) => (productCategory === 'all' || p.category === productCategory) && `${p.name} ${p.description} ${catNames[p.category] ?? p.category}`.toLowerCase().includes(productSearch.toLowerCase()));
  return <main className="studio-grain storefront">
    <div className="prototype-banner"><CircleAlert size={14} /> Демо-прототип · витрина и заявки используют демонстрационные данные</div>
    <header className="topbar">
      <Link href="/" className="brand" data-testid="link-home"><span className="brand-mark"><Sofa size={22} /></span><span>Иртыш<span className="brand-light">мебель</span><small>производство в Омске</small></span></Link>
      <nav className="site-nav"><a href="#configure">На заказ</a><a href="#materials">Материалы</a><a href="#projects">Наши работы</a><a href="#ready">В наличии</a></nav>
      <div className="head-actions"><span className="city-note">Омск · интерфейс-прототип</span><button className="bag-button" onClick={() => setCartOpen(true)} data-testid="button-open-cart"><ShoppingBag size={17} /><span>Корзина</span><b>{cart.reduce((n, x) => n + x.quantity, 0)}</b></button><button className="mobile-menu" aria-label="Открыть навигацию" onClick={() => document.querySelector('.site-nav')?.classList.toggle('nav-open')}><Menu size={20} /></button></div>
    </header>

    <section className="hero">
      <div className="hero-copy rise-in">
        <div className="eyebrow"><span /> Мебель, в которой живут</div>
        <h1>Дом начинается<br />с <em>точных</em> деталей.</h1>
        <p>Продумайте кухню или систему хранения в конфигураторе. Эскиз и расчёт помогут начать разговор о вашем доме.</p>
        <div className="hero-ctas"><a className="button-dark" href="#configure">Собрать свою мебель <ArrowRight size={16} /></a><a className="text-link" href="#ready">Посмотреть каталог <ArrowDownRight size={16} /></a></div>
        <div className="hero-stats"><div><strong>Ваш размер</strong><span>параметры для обсуждения</span></div><div><strong>Ваш выбор</strong><span>материалы и комплектация</span></div><div><strong>Один запрос</strong><span>без обязательств</span></div></div>
      </div>
      <div className="hero-visual"><img src={assetUrl('kitchen-studio.jpg')} alt="Демо-визуализация кухни в натуральном дубе" /><div className="hero-caption"><span>ВИЗУАЛИЗАЦИЯ</span><span>Материалы и свет · Омск</span><ArrowUpRight size={16} /></div><div className="round-seal">Эскиз<br />идеи <span>↗</span></div></div>
    </section>

    <section className="ticker"><span>Конфигуратор для обсуждения</span><i /> <span>Локальные демо-изображения</span><i /> <span>Прототип заказа</span><i /> <span>Омск</span></section>

    <section id="configure" className="section configure-section">
      <div className="section-heading"><div><span className="eyebrow">01 — Ваш проект</span><h2>Соберите мебель<br /><em>под свой ритм.</em></h2></div><p>Предварительный эскиз для обсуждения.<br />Параметры можно изменить при замере.</p></div>
      <div className="config-layout">
        <div className="config-visual">
          <svg className={`plan-drawing ${furnitureType}`} viewBox="0 0 520 390" role="img" aria-label={`Вид сверху: ${furnitureType === 'kitchen' ? `кухня, планировка ${layout}, ширина ${width} миллиметров, глубина ${depth} миллиметров` : `шкаф, ширина ${width} миллиметров, глубина ${depth} миллиметров`}`}>
            <defs><pattern id="planGrain" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M0 3h12M0 9h12" stroke="#714b2c" strokeOpacity=".12" strokeWidth="1" /></pattern><marker id="planArrow" markerWidth="7" markerHeight="7" refX="3.5" refY="3.5" orient="auto-start-reverse"><path d="M0 0L7 3.5 0 7" fill="none" stroke="#825a37" strokeWidth="1" /></marker></defs>
            <rect x="0" y="0" width="520" height="390" fill="transparent" />
            <g className="plan-furniture" fill="url(#planGrain)" stroke="#865a35" strokeWidth="2">
              {furnitureType === 'wardrobe' ? <><rect x="103" y="90" width="314" height="205" rx="2" /><path d="M181 90v205M260 90v205M338 90v205" /><rect x="113" y="100" width="59" height="185" fill="#d5c1a6" /><rect x="191" y="100" width="59" height="185" fill="#c8b397" /><rect x="270" y="100" width="59" height="185" fill="#d5c1a6" /><rect x="348" y="100" width="59" height="185" fill="#c8b397" /><path d="M168 183h6m72 0h6m72 0h6m72 0h6" stroke="#9a5b25" strokeWidth="4" /></> : layout === 'straight' ? <><rect x="91" y="113" width="338" height="136" rx="2" /><path d="M176 113v136M260 113v136M344 113v136M91 219h338" /><rect x="183" y="121" width="69" height="84" fill="#d5c1a6" /><circle cx="306" cy="160" r="25" fill="#b9b0a2" /><circle cx="306" cy="160" r="18" fill="none" /></> : layout === 'u-shaped' ? <><path d="M105 90h310v205H314V171H206v124H105z" /><path d="M183 90v81M260 90v81M337 90v81M105 167h101M314 167h101M105 222h101M314 222h101" /><rect x="216" y="184" width="88" height="58" fill="#e6ded1" strokeDasharray="5 5" /></> : layout === 'island' ? <><rect x="92" y="82" width="336" height="82" rx="2" /><path d="M175 82v82M259 82v82M343 82v82" /><rect x="166" y="214" width="188" height="91" rx="2" /><path d="M260 214v91" /><circle cx="210" cy="249" r="16" fill="#b9b0a2" /><circle cx="309" cy="249" r="16" fill="#b9b0a2" /></> : <><path d="M101 91h313v83H184v123h-83z" /><path d="M180 91v83M260 91v83M340 91v83M101 133h83M101 215h83M101 255h83" /><rect x="196" y="100" width="54" height="65" fill="#d5c1a6" /><circle cx="140" cy="213" r="21" fill="#b9b0a2" /></>}
            </g>
            <g className="plan-measure" fill="none" stroke="#825a37" strokeWidth="1.3"><path d="M92 332h336" markerStart="url(#planArrow)" markerEnd="url(#planArrow)" /><path d="M92 316v25M428 316v25" /><path d="M458 90v205" markerStart="url(#planArrow)" markerEnd="url(#planArrow)" /><path d="M444 90h22M444 295h22" /></g>
            <text x="260" y="353" textAnchor="middle" className="plan-label">{width.toLocaleString('ru-RU')} мм</text><text x="475" y="197" textAnchor="middle" className="plan-label vertical-label" transform="rotate(90 475 197)">{depth} мм</text><text x="260" y="51" textAnchor="middle" className="plan-caption">{furnitureType === 'wardrobe' ? 'ШКАФНАЯ СИСТЕМА' : layout === 'straight' ? 'ПРЯМАЯ КУХНЯ' : layout === 'corner' ? 'УГЛОВАЯ КУХНЯ' : layout === 'u-shaped' ? 'П-ОБРАЗНАЯ КУХНЯ' : 'КУХНЯ С ОСТРОВОМ'}</text>
          </svg>
          <div className="sketch-label"><Ruler size={14} /> План сверху · эскиз не в масштабе</div><div className="config-image-inset"><img src={assetUrl('oak-sideboard.jpg')} alt="Демо-фактура натурального дуба" /><span>Фактура для<br />вдохновения</span></div></div>
        <div className="config-panel">
          <div className="config-type-switch" role="group" aria-label="Тип мебели"><button className={furnitureType === 'kitchen' ? 'active' : ''} onClick={() => { setFurnitureType('kitchen'); if (layout === 'wardrobe') setLayout('corner'); }}>Кухня</button><button className={furnitureType === 'wardrobe' ? 'active' : ''} onClick={() => { setFurnitureType('wardrobe'); setLayout('wardrobe'); }}>Шкаф</button></div>
          <div className="config-step"><span className="step-no">1</span><div><h3>{furnitureType === 'kitchen' ? 'Форма кухни' : 'Система хранения'}</h3><p>Выберите основу проекта</p></div></div>
          {furnitureType === 'kitchen' && <div className="layout-options">{(['straight', 'corner', 'u-shaped', 'island'] as const).map((item) => <button className={`layout-choice ${layout === item ? 'selected' : ''}`} key={item} onClick={() => setLayout(item)} data-testid={`button-layout-${item}`}><span className={`layout-icon ${item}`} /><span>{item === 'straight' ? 'Прямая' : item === 'corner' ? 'Угловая' : item === 'u-shaped' ? 'П-образная' : 'С островом'}</span>{layout === item && <Check size={15} />}</button>)}</div>}
          <div className="config-step"><span className="step-no">2</span><div><h3>Размеры, мм</h3><p>Пока ориентировочно</p></div></div>
          <div className="measure-row"><label>Ширина <span>{width.toLocaleString('ru-RU')} мм</span><input aria-label="Ширина кухни" type="range" min="1800" max="5600" step="100" value={width} onChange={(e) => setWidth(Number(e.target.value))} data-testid="input-kitchen-width" /></label><label>Глубина <span>{depth} мм</span><input aria-label="Глубина кухни" type="range" min="450" max="900" step="50" value={depth} onChange={(e) => setDepth(Number(e.target.value))} data-testid="input-kitchen-depth" /></label></div>
          <div className="config-step"><span className="step-no">3</span><div><h3>Детали и материалы</h3><p>Добавьте нужное к проекту</p></div></div>
          <div className="checks"><label><input type="checkbox" checked={mezzanine} onChange={(e) => setMezzanine(e.target.checked)} /> <span>Антресоль до потолка</span><b>+ по расчёту</b></label>{['Варочная панель', 'Духовой шкаф', 'Вытяжка'].map((item) => <label key={item}><input type="checkbox" checked={appliances.includes(item)} onChange={(e) => setAppliances((a) => e.target.checked ? [...a, item] : a.filter((x) => x !== item))} /><span>{item}</span><b>+12 500 ₽</b></label>)}</div>
          <div className="estimate"><div><span>Ориентир с выбранными услугами</span><strong>{fmt(configPrice + extras)}</strong><small>Включая доставку, этаж и сборку по выбранным условиям</small><small>Расчёт на 12 месяцев: {fmt(Math.ceil((configPrice + extras) / 12))} в месяц. Не является предложением банка.</small></div><button className="button-clay" onClick={() => { setOrderKind('custom'); setCheckout(true); }} data-testid="button-config-order">Обсудить проект <ArrowRight size={16} /></button></div>
          <button className="quote-print-button" onClick={() => window.print()} data-testid="button-print-quote"><Printer size={14} /> Печать предварительной спецификации</button>
        </div>
      </div>
    </section>

    <section id="materials" className="section material-section">
      <div className="section-heading compact"><div><span className="eyebrow">02 — Тактильная библиотека</span><h2>Материалы, которые<br /><em>хочется трогать.</em></h2></div><p>На фабрике подскажем, что лучше подойдёт именно вашему дому.</p></div>
      <div className="material-tools"><label className="material-search"><span className="sr-only">Поиск материала</span><input type="search" placeholder="Найти материал или бренд" value={materialSearch} onChange={(e) => setMaterialSearch(e.target.value)} data-testid="input-material-search" /></label><div className="filter-chips" role="group" aria-label="Категория материалов">{['all', ...new Set(materials.map((m) => m.category))].map((category) => <button key={category} className={materialCategory === category ? 'active' : ''} onClick={() => setMaterialCategory(category)}>{category === 'all' ? 'Все' : materialCategoryLabel(category)}</button>)}</div><button className="sample-case-button" disabled={!sampleIds.length} onClick={() => setSampleModal(true)} data-testid="button-request-samples">Запросить кейс · {sampleIds.length}/5</button></div>
      {materialsQ.isLoading ? <SkeletonGrid count={4} /> : materialsQ.isError ? <Retry message="Не получилось загрузить каталог материалов." onRetry={() => materialsQ.refetch()} /> : visibleMaterials.length ? <div className="swatch-grid">{visibleMaterials.slice(0, 12).map((m, i) => <article className={`swatch-card ${chosenMaterials.includes(m.id) ? 'picked' : ''}`} key={m.id} data-testid={`card-material-${m.id}`}><button className="swatch-main" onClick={() => setChosenMaterials((list) => list.includes(m.id) ? list.filter((id) => id !== m.id) : [...list, m.id])} data-testid={`button-material-${m.id}`} aria-pressed={chosenMaterials.includes(m.id)}><span className={`swatch swatch-${i % 8}`} style={{ backgroundImage: m.texture?.startsWith('/') || m.texture?.startsWith('images/') ? `url(${assetUrl(m.texture)})` : undefined }}>{chosenMaterials.includes(m.id) && <Check size={18} />}</span><span className="swatch-copy"><b>{m.name}</b><small>{m.brand} · {materialCategoryLabel(m.category)}</small></span><span className="swatch-add">{chosenMaterials.includes(m.id) ? 'В проекте' : 'В проект'}</span></button><button className={`sample-add ${sampleIds.includes(m.id) ? 'selected' : ''}`} disabled={!sampleIds.includes(m.id) && sampleIds.length >= 5} onClick={() => setSampleIds((ids) => ids.includes(m.id) ? ids.filter((id) => id !== m.id) : ids.length < 5 ? [...ids, m.id] : ids)} aria-label={`${sampleIds.includes(m.id) ? 'Убрать из' : 'Добавить в'} кейс образцов: ${m.name}`} data-testid={`button-sample-${m.id}`}>{sampleIds.includes(m.id) ? <><Check size={12} /> В образцы</> : <><Plus size={12} /> Образец</>}</button></article>)}</div> : <div className="empty-products"><Layers3 size={22} /><div><b>По этому запросу ничего нет</b><span>Измените фильтр или поиск.</span></div></div>}
      <div className="material-footer"><span>{materials.length ? `${visibleMaterials.length} материалов по фильтру` : 'Подборка материалов-примеров'}</span><button onClick={() => document.getElementById('configure')?.scrollIntoView({ behavior: 'smooth' })}>Добавить выбранные в эскиз <ArrowRight size={15} /></button></div>
    </section>

    <section id="projects" className="project-section">
      <div className="section project-head"><div><span className="eyebrow">03 — Сделано в Омске</span><h2>Уже часть<br /><em>чьего-то дома.</em></h2></div><p>Каждый интерьер — своя история.<br />Вот несколько недавних.</p></div>
      {projectsQ.isLoading ? <div className="project-skeleton" /> : projectsQ.isError ? <Retry message="Не получилось загрузить проекты." onRetry={() => projectsQ.refetch()} light /> : projects.length ? <div className="project-grid">{projects.slice(0, 3).map((p, i) => <article className={`project-card project-${i}`} key={p.id} data-testid={`card-project-${p.id}`}><div className="project-photo"><img src={assetUrl(p.imageUrl || (i === 1 ? 'oak-sideboard.jpg' : 'kitchen-studio.jpg'))} alt={p.title} /><span className="project-count">0{i + 1} / 03</span></div><div className="project-meta"><span>{p.district} · {p.durationDays} дней</span><span>{fmt(p.price)}</span></div><h3>{p.title}</h3><p>{p.description}</p><div className="project-materials">{p.materials?.slice(0, 3).map((m) => <span key={m}>{m}</span>)}</div></article>)}</div> : <div className="project-grid"><article className="project-card project-0"><div className="project-photo"><img src={assetUrl('kitchen-studio.jpg')} alt="Демо-проект кухни у набережной" /><span className="project-count">01 / 03</span></div><div className="project-meta"><span>Центральный · пример срока</span><span>демо-смета</span></div><h3>Тихая геометрия</h3><p>Демо-проект кухни: дуб, мягкий камень и спокойная геометрия.</p><div className="project-materials"><span>Дуб</span><span>Мягкий камень</span></div></article><article className="project-card project-1"><div className="project-photo"><img src={assetUrl('oak-sideboard.jpg')} alt="Демо-проект мебели для гостиной" /><span className="project-count">02 / 03</span></div><div className="project-meta"><span>Кировский · пример срока</span><span>демо-смета</span></div><h3>Тёплая пауза</h3><p>Демо-система хранения для гостиной с мягкими оттенками.</p><div className="project-materials"><span>Шпон</span><span>Терракота</span></div></article><article className="project-card project-2"><div className="project-photo"><img src={assetUrl('kitchen-studio.jpg')} alt="Демо-проект кухни с островом" /><span className="project-count">03 / 03</span></div><div className="project-meta"><span>Октябрьский · пример срока</span><span>демо-смета</span></div><h3>Собраться вместе</h3><p>Демо-план кухни с островом и открытой зоной готовки.</p><div className="project-materials"><span>Ясень</span><span>Керамогранит</span></div></article></div>}
      <div className="project-bottom"><span>Проектируем здесь. Производим здесь. Устанавливаем тоже.</span><a href="#configure">Начать свой проект <ArrowRight size={15} /></a></div>
    </section>

    <section id="ready" className="section ready-section">
      <div className="section-heading compact"><div><span className="eyebrow">04 — Можно забрать</span><h2>Готовая мебель.<br /><em>Без долгого ожидания.</em></h2></div><p>Небольшие серии и предметы со склада. Доставим по Омску.</p></div>
      <div className="catalog-tools"><label className="material-search"><span className="sr-only">Поиск готовой мебели</span><input type="search" placeholder="Найти предмет" value={productSearch} onChange={(e) => setProductSearch(e.target.value)} data-testid="input-product-search" /></label><div className="filter-chips" role="group" aria-label="Категория готовой мебели"><button className={productCategory === 'all' ? 'active' : ''} onClick={() => setProductCategory('all')}>Всё</button>{productCategories.map((category) => <button key={category} className={productCategory === category ? 'active' : ''} onClick={() => setProductCategory(category)}>{catNames[category] ?? category}</button>)}</div></div>
      {productsQ.isLoading ? <SkeletonGrid count={4} /> : productsQ.isError ? <Retry message="Каталог временно недоступен." onRetry={() => productsQ.refetch()} /> : visibleProducts.length ? <div className="product-grid">{visibleProducts.map((p, i) => <article className="product-card" key={p.id} data-testid={`card-product-${p.id}`}><div className="product-image"><img src={productFallback(p, i)} alt={p.name} />{p.badge && <span className="product-badge">{p.badge}</span>}<button aria-label={`Добавить ${p.name} в корзину`} onClick={() => addProduct(p)} data-testid={`button-add-product-${p.id}`}><Plus size={18} /></button></div><div className="product-info"><span>{catNames[p.category] || p.category} · {p.widthMm} мм</span><h3>{p.name}</h3><p>{p.description}</p><div><strong>{fmt(p.price)}</strong><small>{p.stock > 0 ? 'В наличии' : 'Под заказ'}</small></div></div></article>)}</div> : products.length ? <div className="empty-products"><Package size={25} /><div><b>Подходящих предметов нет</b><span>Поменяйте категорию или поисковый запрос.</span></div></div> : <div className="empty-products"><Package size={25} /><div><b>Каталог-пример пока пуст</b><span>Можно собрать предмет под свой размер.</span></div><a href="#configure">Перейти к конфигуратору <ArrowRight size={15} /></a></div>}
    </section>

    <section className="promise-section"><div className="promise-title"><Sparkles size={19} /><span>Мастерская рядом</span></div><h2>Не просто мебель.<br /><em>Понятный процесс.</em></h2><div className="promise-steps"><div><span>01</span><b>Разговор и замер</b><p>Выслушаем, привезём образцы и снимем размеры.</p></div><div><span>02</span><b>Проект и договор</b><p>Согласуем чертёж, материалы, цену и сроки.</p></div><div><span>03</span><b>Производство</b><p>Собираем на фабрике и проверяем каждую деталь.</p></div><div><span>04</span><b>Доставка и монтаж</b><p>Привезём, установим и оставим всё в порядке.</p></div></div><a className="button-light" href="#configure">Расскажите о своей идее <ArrowRight size={16} /></a></section>

    <footer className="footer"><Link href="/" className="brand"><span className="brand-mark"><Sofa size={20} /></span><span>Иртыш<span className="brand-light">мебель</span><small>демо-прототип · Омск</small></span></Link><div className="footer-contact"><span>Контактные данные не подключены</span><small>Интерфейс демонстрирует клиентский путь</small></div><div className="footer-end"><span>Макет для проверки процессов</span><Link href="/crm" data-testid="link-workshop">Открыть демо-CRM <ArrowUpRight size={14} /></Link></div></footer>

    {notice && <div className="toast-note"><Notice kind="success">{notice}</Notice><button aria-label="Закрыть сообщение" onClick={() => setNotice('')}><X size={16} /></button></div>}
    {cartOpen && <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && setCartOpen(false)}><aside className="cart-drawer"><div className="drawer-head"><div><span className="eyebrow">Корзина</span><h2>Ваш выбор <span>({cart.reduce((n, l) => n + l.quantity, 0)})</span></h2></div><button aria-label="Закрыть корзину" onClick={() => setCartOpen(false)}><X /></button></div>{cart.length ? <><div className="cart-lines">{cart.map(({ product, quantity }, i) => <div className="cart-line" key={product.id}><img src={productFallback(product, i)} alt="" /><div><b>{product.name}</b><small>{fmt(product.price)} · {product.stock > 0 ? 'в наличии' : 'под заказ'}</small><div className="quantity"><button onClick={() => setCart((c) => c.map((x) => x.product.id === product.id ? { ...x, quantity: Math.max(1, x.quantity - 1) } : x))}><Minus size={13} /></button><span>{quantity}</span><button onClick={() => setCart((c) => c.map((x) => x.product.id === product.id ? { ...x, quantity: x.quantity + 1 } : x))}><Plus size={13} /></button><button className="remove-line" onClick={() => setCart((c) => c.filter((x) => x.product.id !== product.id))}>Убрать</button></div></div><strong>{fmt(product.price * quantity)}</strong></div>)}</div><div className="drawer-total"><div><span>Мебель</span><b>{fmt(cartSum)}</b></div><div><span>Доставка</span><b>{fmt(deliveryFee)}</b></div><div><span>Сборка</span><b>{customer.assembly ? fmt(assemblyFee) : 'не выбрана'}</b></div><div className="drawer-grand"><span>Предварительная сумма</span><b>{fmt(cartSum + deliveryFee + (customer.assembly ? assemblyFee : 0) + floorFee)}</b></div></div><button className="button-dark full" onClick={() => { setOrderKind('store'); setCheckout(true); setCartOpen(false); }}>Оформить заказ <ArrowRight size={16} /></button></> : <div className="cart-empty"><ShoppingBag size={30} /><b>Пока ничего нет</b><span>Добавьте готовую мебель или соберите свой проект.</span><button className="button-clay" onClick={() => setCartOpen(false)}>Продолжить выбор</button></div>}</aside></div>}
    {checkout && <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && setCheckout(false)}><div className="checkout-modal"><button className="modal-close" onClick={() => setCheckout(false)} aria-label="Закрыть"><X size={19} /></button><span className="eyebrow">{orderKind === 'custom' ? 'Обсудить проект' : 'Оформление заказа'}</span><h2>{orderKind === 'custom' ? 'Давайте познакомимся.' : 'Куда привезти?'}</h2><p>{orderKind === 'custom' ? `${furnitureType === 'kitchen' ? 'Кухня' : 'Шкаф'} около ${width} мм · с доставкой и выбранными услугами` : `${cart.length} позиций · с доставкой и выбранными услугами`}</p><label>Как к вам обращаться<input value={customer.name} onChange={(e) => setCustomer({ ...customer, name: e.target.value })} placeholder="Имя" data-testid="input-customer-name" required /></label><label>Номер телефона<input type="tel" value={customer.phone} onChange={(e) => setCustomer({ ...customer, phone: e.target.value })} placeholder="+7 900 000-00-00" data-testid="input-customer-phone" required /></label><div className="form-split"><label>Район Омска<select value={customer.district} onChange={(e) => setCustomer({ ...customer, district: e.target.value })}>{['Центральный', 'Кировский', 'Ленинский', 'Октябрьский', 'Советский'].map((d) => <option key={d}>{d}</option>)}</select></label><label>Адрес<input value={customer.address} onChange={(e) => setCustomer({ ...customer, address: e.target.value })} placeholder="Улица, дом, квартира" data-testid="input-delivery-address" required /></label></div><div className="form-split"><label>Этаж<input type="number" min="1" max="100" value={customer.floor} onChange={(e) => setCustomer({ ...customer, floor: e.target.value })} data-testid="input-delivery-floor" /></label><label className="choice-check"><input type="checkbox" checked={customer.elevator} onChange={(e) => setCustomer({ ...customer, elevator: e.target.checked })} data-testid="input-elevator" />Есть грузовой лифт</label></div><label className="choice-check"><input type="checkbox" checked={customer.assembly} onChange={(e) => setCustomer({ ...customer, assembly: e.target.checked })} data-testid="input-assembly" />Нужна сборка <span>+ {fmt(assemblyFee)}</span></label><div className="checkout-costs"><div><span>Доставка</span><b>{fmt(deliveryFee)}</b></div><div><span>Подъём на этаж</span><b>{customer.elevator ? 'Без доплаты' : fmt(floorFee)}</b></div><div><span>Сборка</span><b>{customer.assembly ? fmt(assemblyFee) : 'Не выбрана'}</b></div><div className="checkout-total"><span>Итого к обсуждению</span><b>{fmt(shownPrice)}</b></div></div><label className="privacy-check"><input type="checkbox" checked={customer.consent} onChange={(e) => setCustomer({ ...customer, consent: e.target.checked })} data-testid="input-privacy-consent" /><span>Согласен(на) на обработку персональных данных для обратной связи по этой заявке.</span></label>{notice && <Notice>{notice}</Notice>}<button className="button-dark full" disabled={!canSubmit || createOrder.isPending} onClick={placeOrder} data-testid="button-submit-order">{createOrder.isPending ? 'Отправляем заявку…' : 'Отправить заявку'} <ArrowRight size={16} /></button><small className="privacy-note">Это демо-форма. Перед реальным приёмом заявок подключите политику конфиденциальности.</small></div></div>}
    {sampleModal && <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && setSampleModal(false)}><div className="checkout-modal"><button className="modal-close" onClick={() => setSampleModal(false)} aria-label="Закрыть"><X size={19} /></button><span className="eyebrow">Кейс материалов · максимум 5</span><h2>Образцы для дома.</h2><p>В CRM появится запрос с выбранными материалами. Это демо-сценарий.</p><label>Имя<input value={customer.name} onChange={(e) => setCustomer({ ...customer, name: e.target.value })} placeholder="Имя" data-testid="input-sample-name" /></label><label>Телефон<input type="tel" value={customer.phone} onChange={(e) => setCustomer({ ...customer, phone: e.target.value })} placeholder="+7 900 000-00-00" data-testid="input-sample-phone" /></label><label>Район<select value={customer.district} onChange={(e) => setCustomer({ ...customer, district: e.target.value })}>{['Центральный', 'Кировский', 'Ленинский', 'Октябрьский', 'Советский'].map((d) => <option key={d}>{d}</option>)}</select></label><label className="privacy-check"><input type="checkbox" checked={customer.consent} onChange={(e) => setCustomer({ ...customer, consent: e.target.checked })} data-testid="input-sample-consent" /><span>Согласен(на) на обработку данных для ответа на запрос.</span></label><div className="sample-selected">Выбрано: {sampleIds.map((id) => materials.find((m) => m.id === id)?.name).filter(Boolean).join(', ') || 'образцы не выбраны'}</div>{createOrder.isError && <Notice>Не удалось отправить запрос образцов.</Notice>}<button className="button-dark full" disabled={!sampleIds.length || sampleIds.length > 5 || customer.name.trim().length < 2 || customer.phone.replace(/\D/g, '').length < 10 || !customer.consent || createOrder.isPending} onClick={submitSampleCase} data-testid="button-submit-samples">{createOrder.isPending ? 'Отправляем запрос…' : 'Отправить запрос образцов'} <ArrowRight size={16} /></button></div></div>}
    <article className="print-root quote-print-root"><header><b>ИртышМебель · Демо-спецификация</b><span>Предварительный расчёт, не оферта</span></header><h1>Эскиз мебели на заказ</h1><p>Тип: {furnitureType === 'kitchen' ? 'кухня' : 'шкафная система'} · планировка: {layout}</p><p>Габариты: {width} × {depth} мм · антресоль: {mezzanine ? 'да' : 'нет'}</p><p>Материалы: {chosenMaterials.map((id) => materials.find((material) => material.id === id)?.name).filter(Boolean).join(', ') || 'не выбраны'}</p><p>Комплектация: {appliances.join(', ') || 'без дополнительной техники'}</p><h2>Ориентир: {fmt(configPrice + extras)}</h2><p>Расчёт на 12 месяцев: {fmt(Math.ceil((configPrice + extras) / 12))} в месяц. Условия финансирования нужно подтвердить отдельно.</p></article>
  </main>;
}

function SkeletonGrid({ count }: { count: number }) { return <div className="skeleton-grid">{Array.from({ length: count }, (_, i) => <div className="skeleton-card" key={i}><div /><span /><span /></div>)}</div>; }
function Retry({ message, onRetry, light = false }: { message: string; onRetry: () => void; light?: boolean }) { return <div className={`retry-box ${light ? 'light' : ''}`}><CircleAlert size={19} /><span>{message}</span><button onClick={onRetry}>Повторить <ArrowRight size={14} /></button></div>; }

function Workshop() {
  const qc = useQueryClient();
  const [view, setView] = useState<'orders' | 'materials'>('orders');
  const [filter, setFilter] = useState('all');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [materialDraft, setMaterialDraft] = useState<Record<number, { price: string; stock: string }>>({});
  const [savedId, setSavedId] = useState<number | null>(null);
  const [printDoc, setPrintDoc] = useState<PrintTemplate>('spec');
  const dashboardQ = useGetFurnitureDashboard();
  const ordersQ = useGetFurnitureOrders();
  const materialsQ = useGetFurnitureMaterials();
  const selectedQ = useGetFurnitureOrder(selectedId ?? 0, { query: { enabled: !!selectedId, queryKey: getGetFurnitureOrderQueryKey(selectedId ?? 0) } });
  const updateOrder = useUpdateFurnitureOrder();
  const updateMaterial = useUpdateFurnitureMaterial();
  const orders = ordersQ.data ?? [];
  const filtered = filter === 'all' ? orders : orders.filter((o) => o.status === filter);
  const selectedOrder = selectedQ.data;
  const lowStock = materialsQ.data?.filter((m) => m.stock < 12) ?? [];
  const invalidateOrderData = () => {
    qc.invalidateQueries({ queryKey: getGetFurnitureOrdersQueryKey() });
    qc.invalidateQueries({ queryKey: getGetFurnitureDashboardQueryKey() });
    if (selectedId) qc.invalidateQueries({ queryKey: getGetFurnitureOrderQueryKey(selectedId) });
  };
  const moveOrder = (order: FurnitureOrder, status: FurnitureOrderStatus) => updateOrder.mutate({ orderId: order.id, data: { status } }, { onSuccess: invalidateOrderData });
  const saveMaterial = (id: number) => {
    const m = materialsQ.data?.find((item) => item.id === id);
    const draft = materialDraft[id];
    if (!m || !draft) return;
    updateMaterial.mutate({ materialId: id, data: { pricePerUnit: Number(draft.price), stock: Number(draft.stock) } }, {
      onSuccess: () => { qc.invalidateQueries({ queryKey: getGetFurnitureMaterialsQueryKey() }); setSavedId(id); window.setTimeout(() => setSavedId(null), 2200); },
    });
  };
  const updateDraft = (id: number, key: 'price' | 'stock', value: string, current: { pricePerUnit: number; stock: number }) => setMaterialDraft((d) => ({ ...d, [id]: { price: d[id]?.price ?? String(current.pricePerUnit), stock: d[id]?.stock ?? String(current.stock), [key]: value } }));
  const fmtDate = (value: string) => new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' }).format(new Date(value));
  const printOrder = (input?: PrintTemplate | ReactMouseEvent<HTMLButtonElement>) => { const template = typeof input === 'string' ? input : 'spec'; setPrintDoc(template); window.setTimeout(() => window.print(), 80); };

  return <main className="crm-app">
    <aside className="crm-sidebar"><Link href="/" className="brand crm-brand" data-testid="link-customer-site"><span className="brand-mark"><Sofa size={20} /></span><span>Иртыш<span className="brand-light">мебель</span><small>демо · CRM</small></span></Link><div className="crm-workspace"><span className="factory-avatar">ДЕ</span><div><b>Демо-производство</b><small>Омск · синтетические данные</small></div><ChevronDown size={15} /></div><span className="side-label">Демо-пространство</span><button className={`side-link ${view === 'orders' ? 'active' : ''}`} onClick={() => setView('orders')} data-testid="button-crm-orders"><ClipboardList size={18} />Заказы <b>{dashboardQ.data?.newOrders ?? 0}</b></button><button className={`side-link ${view === 'materials' ? 'active' : ''}`} onClick={() => setView('materials')} data-testid="button-crm-materials"><Layers3 size={18} />Материалы <b>{lowStock.length || ''}</b></button><div className="side-divider" /><span className="side-label">Пример смены</span><div className="shift-card"><span className="live-dot" /><b>Статус примера</b><small>Сценарий демонстрационных данных</small><div className="shift-progress"><i /></div><span>Значение не связано с реальным цехом</span></div><div className="sidebar-bottom"><div className="worker-avatar">ДЕ</div><div><b>Демо-сотрудник</b><small>Роль для прототипа</small></div><button title="Свернуть меню"><Menu size={17} /></button></div></aside>
    <section className="crm-main">
      <header className="crm-header"><div className="crumb">Демо-пространство <ArrowRight size={13} /> <b>{view === 'orders' ? 'Заказы' : 'Материалы и цены'}</b></div><div className="crm-header-tools"><span><span className="live-dot" /> Синтетические данные</span><button onClick={() => { ordersQ.refetch(); dashboardQ.refetch(); materialsQ.refetch(); }}>Обновить</button><div className="worker-avatar">ДЕ</div></div></header>
      <div className="crm-demo-warning"><CircleAlert size={16} /><span><b>Демо-CRM:</b> данные синтетические, операции не защищены. Перед любым реальным использованием необходимо добавить аутентификацию и проверку прав доступа.</span></div>
      {view === 'orders' ? <section className="crm-content">
        <div className="crm-title-row"><div><span className="eyebrow">СИНТЕТИЧЕСКИЕ ДАННЫЕ · ДЛЯ ПРОВЕРКИ ПРОЦЕССОВ</span><h1>Панель мастерской</h1><p>Демо-сценарий: заказы, этапы, спецификации и склад.</p></div><Link className="button-clay" href="/" data-testid="link-open-store">Открыть витрину <ArrowUpRight size={16} /></Link></div>
        {dashboardQ.isLoading ? <div className="metric-skeleton">{[1, 2, 3, 4].map((x) => <div key={x} />)}</div> : dashboardQ.isError ? <Retry message="Сводка пока недоступна." onRetry={() => dashboardQ.refetch()} /> : <div className="metric-grid"><Metric label="Всего заказов" value={dashboardQ.data?.totalOrders ?? 0} icon={<ClipboardList size={18} />} accent="clay" hint="в базе фабрики" /><Metric label="Новые заявки" value={dashboardQ.data?.newOrders ?? 0} icon={<Sparkles size={18} />} accent="cream" hint="нужен первый звонок" /><Metric label="В производстве" value={dashboardQ.data?.inProduction ?? 0} icon={<Cuboid size={18} />} accent="sage" hint="цех и монтаж" /><Metric label="Завершено" value={dashboardQ.data?.completedOrders ?? 0} icon={<Check size={18} />} accent="lilac" hint="за всё время" /><div className="revenue-metric"><span>Объём заказов</span><b>{fmt(dashboardQ.data?.totalValue ?? 0)}</b><small><ArrowUpRight size={14} /> по всем этапам</small><div className="sparkbars">{[32, 54, 40, 68, 49, 78, 57, 88, 67, 96, 72, 84].map((n, i) => <i key={i} style={{ height: `${n}%` }} />)}</div></div></div>}
        <div className="work-area"><section className="orders-pane"><div className="pane-title"><div><h2>Лента заказов</h2><span>{filtered.length} {filtered.length === 1 ? 'заказ' : 'заказа'} · обновлено сейчас</span></div><button className="filter-button" onClick={() => setFilter((f) => f === 'all' ? 'new' : f === 'new' ? 'workshop' : 'all')} data-testid="button-filter-orders"><SlidersHorizontal size={15} />{filter === 'all' ? 'Все этапы' : statusNames[filter as FurnitureOrderStatus]}<ChevronDown size={14} /></button></div><div className="stage-pills"><button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>Все <b>{orders.length}</b></button>{statusFlow.map((s) => <button key={s} className={filter === s ? 'active' : ''} onClick={() => setFilter(s)}>{statusNames[s]}{s === 'new' && dashboardQ.data?.newOrders ? <b>{dashboardQ.data.newOrders}</b> : null}</button>)}</div>
          {ordersQ.isLoading ? <div className="orders-loading">{[1, 2, 3].map((x) => <div key={x} />)}</div> : ordersQ.isError ? <Retry message="Не удалось получить заказы." onRetry={() => ordersQ.refetch()} /> : filtered.length ? <div className="kanban-board">{statusFlow.map((stage, stageIndex) => { const cards = filtered.filter((o) => o.status === stage); return <section className={`kanban-column column-${stage}`} key={stage} aria-label={`Этап ${statusNames[stage]}`}><header><span className="kanban-stage-mark" /><b>{statusNames[stage]}</b><small>{cards.length}</small></header>{cards.length ? cards.map((o) => <article className={`kanban-card ${selectedId === o.id ? 'selected' : ''}`} key={o.id} data-testid={`card-order-${o.id}`}><button className="kanban-card-main" onClick={() => setSelectedId(o.id)} data-testid={`open-order-${o.id}`}><span className="kanban-card-top"><b>{o.orderNumber}</b><small>{fmtDate(o.createdAt)}</small></span><strong>{o.customerName}</strong><span className="kanban-product">{o.productName}</span><span className="kanban-card-foot"><span>{o.district} · {o.kind === 'custom' ? 'На заказ' : 'Каталог'}</span><b>{fmt(o.totalPrice)}</b></span><span className="kanban-dimensions">{o.configuration.widthMm} × {o.configuration.depthMm} мм</span></button>{stageIndex < statusFlow.length - 1 && <button className="kanban-next" disabled={updateOrder.isPending} onClick={() => moveOrder(o, statusFlow[stageIndex + 1])} aria-label={`Переместить ${o.orderNumber} на этап ${statusNames[statusFlow[stageIndex + 1]]}`}>Следующий этап <ArrowRight size={12} /></button>}</article>) : <div className="kanban-empty">Заказов пока нет</div>}</section>; })}</div> : <div className="empty-orders"><ClipboardList size={29} /><b>Пока нет заказов на этом этапе</b><span>Новые заявки с витрины появятся здесь.</span><button onClick={() => setFilter('all')}>Показать все этапы</button></div>}
        </section>
        {selectedId && <aside className="order-detail"><div className="detail-top"><span className="eyebrow">Заказ {selectedOrder?.orderNumber ?? '…'}</span><div><button title="Распечатать документы" onClick={printOrder} data-testid="button-print-order"><Printer size={17} /></button><button aria-label="Закрыть детали" onClick={() => setSelectedId(null)}><X size={18} /></button></div></div>{selectedQ.isLoading ? <div className="detail-loading"><i /><i /><i /></div> : selectedQ.isError ? <Retry message="Не удалось загрузить заказ." onRetry={() => selectedQ.refetch()} /> : selectedOrder && <><div className="detail-customer"><span className="detail-avatar">{selectedOrder.customerName.split(' ').map((x) => x[0]).slice(0, 2).join('')}</span><h2>{selectedOrder.customerName}</h2><a href={`tel:${selectedOrder.phone}`}>{selectedOrder.phone}</a><span>{selectedOrder.district}{selectedOrder.address ? ` · ${selectedOrder.address}` : ''}</span></div><div className="detail-price"><span>Сумма проекта</span><b>{fmt(selectedOrder.totalPrice)}</b><small>{selectedOrder.productName}</small></div><div className="detail-section"><div className="detail-section-title"><h3>Этап производства</h3><span>{statusFlow.indexOf(selectedOrder.status) + 1} / 6</span></div><div className="timeline">{statusFlow.map((s, i) => <div className={`timeline-step ${statusFlow.indexOf(selectedOrder.status) >= i ? 'done' : ''}`} key={s}><i>{statusFlow.indexOf(selectedOrder.status) > i ? <Check size={11} /> : i + 1}</i><span>{statusNames[s]}</span></div>)}</div><label className="status-select-label">Изменить этап<select value={selectedOrder.status} disabled={updateOrder.isPending} onChange={(e) => moveOrder(selectedOrder, e.target.value as FurnitureOrderStatus)} data-testid="select-order-status">{statusFlow.map((s) => <option key={s} value={s}>{statusNames[s]}</option>)}</select></label></div><div className="detail-section"><h3>Спецификация</h3><div className="spec-line"><span>Тип / планировка</span><b>{selectedOrder.kind === 'custom' ? 'На заказ' : 'Готовая'} · {selectedOrder.configuration.layout}</b></div><div className="spec-line"><span>Размер</span><b>{selectedOrder.configuration.widthMm} × {selectedOrder.configuration.depthMm} мм</b></div><div className="spec-line"><span>Антресоль</span><b>{selectedOrder.configuration.mezzanine ? 'Да' : 'Нет'}</b></div><div className="spec-line"><span>Материалы</span><b>{selectedOrder.configuration.materialIds.length || 'Не выбраны'}</b></div>{selectedOrder.items.map((item) => <div className="spec-line" key={item.productId}><span>{item.name} × {item.quantity}</span><b>{fmt(item.unitPrice * item.quantity)}</b></div>)}</div><div className="detail-section"><h3>Заметка мастера</h3><textarea defaultValue={selectedOrder.note} placeholder="Добавить заметку к заказу" onBlur={(e) => { if (e.target.value !== selectedOrder.note) updateOrder.mutate({ orderId: selectedOrder.id, data: { status: selectedOrder.status, note: e.target.value } }, { onSuccess: invalidateOrderData }); }} data-testid="input-order-note" /><small className="save-hint">{updateOrder.isPending ? 'Сохраняем…' : 'Сохраняется при выходе из поля'}</small></div><div className="detail-actions"><button className="button-dark full" onClick={printOrder} data-testid="button-print-spec"><FileText size={16} />Печать спецификации</button></div><div className="print-only"><h1>ИртышМебель · Спецификация</h1><p>{selectedOrder.orderNumber} · {selectedOrder.customerName} · {selectedOrder.phone}</p><p>{selectedOrder.productName} · {fmt(selectedOrder.totalPrice)}</p><p>{selectedOrder.summary}</p></div></>}</aside>}
        {!selectedId && <aside className="quick-note"><span className="note-mark">/</span><span className="eyebrow">В фокусе</span><h3>Новая заявка —<br /><em>новая история.</em></h3><p>Откройте заказ, чтобы посмотреть спецификацию, позвонить клиенту или передвинуть его на следующий этап.</p><div className="quick-note-bottom"><Clock3 size={15} />Данные обновляются автоматически</div></aside>}
        </div>
        {selectedOrder && <section className="print-toolbox"><h3>Печать документов</h3><div className="print-tool-buttons"><button onClick={() => printOrder('spec')} data-testid="button-print-spec"><FileText size={14} /> Спецификация</button><button onClick={() => printOrder('invoice')} data-testid="button-print-invoice">Счёт</button><button onClick={() => printOrder('contract')} data-testid="button-print-contract">Договор</button><button onClick={() => printOrder('workshop')} data-testid="button-print-workshop">Заказ-наряд в цех</button></div><article className="print-root"><header><b>ИртышМебель · ДЕМО-ДОКУМЕНТ</b><span>Синтетические данные · не официальный документ</span></header>{printDoc === 'spec' && <><h1>Спецификация заказа</h1><p>Заказ {selectedOrder.orderNumber} · {selectedOrder.createdAt.slice(0, 10)}</p><p>Клиент: {selectedOrder.customerName} · {selectedOrder.phone}</p><p>Адрес: {selectedOrder.address || 'не указан'}, {selectedOrder.district}</p><h2>{selectedOrder.productName}</h2><p>{selectedOrder.summary}</p><p>Размер: {selectedOrder.configuration.widthMm} × {selectedOrder.configuration.depthMm} мм</p><p>Материалы ID: {selectedOrder.configuration.materialIds.join(', ') || 'не выбраны'}</p><h2>Итого: {fmt(selectedOrder.totalPrice)}</h2></>}{printDoc === 'invoice' && <><h1>Счёт · демонстрационный шаблон</h1><p>Счёт № {selectedOrder.orderNumber} · дата {new Date(selectedOrder.createdAt).toLocaleDateString('ru-RU')}</p><p>Плательщик: {selectedOrder.customerName}</p><table><tbody><tr><th>Наименование</th><th>Кол-во</th><th>Стоимость</th></tr>{selectedOrder.items.length ? selectedOrder.items.map((item) => <tr key={item.productId}><td>{item.name}</td><td>{item.quantity}</td><td>{fmt(item.unitPrice * item.quantity)}</td></tr>) : <tr><td>{selectedOrder.productName}</td><td>1</td><td>{fmt(selectedOrder.totalPrice)}</td></tr>}</tbody></table><h2>К оплате: {fmt(selectedOrder.totalPrice)}</h2><p>Демо-счёт: реквизиты не подключены.</p></>}{printDoc === 'contract' && <><h1>Договор · демо-шаблон</h1><p>№ {selectedOrder.orderNumber} · Омск · дата __________________</p><p>Заказчик: {selectedOrder.customerName}, {selectedOrder.phone}. Предмет: «{selectedOrder.productName}» по спецификации.</p><p>Предварительная стоимость: {fmt(selectedOrder.totalPrice)}. Сроки, реквизиты и правовые условия подлежат согласованию.</p><p>Подпись исполнителя __________________ &nbsp;&nbsp; Заказчика __________________</p><p>Макет не имеет юридической силы. Нужна юридическая проверка.</p></>}{printDoc === 'workshop' && <><h1>Заказ-наряд в цех</h1><p>Заказ {selectedOrder.orderNumber} · этап {statusNames[selectedOrder.status]}</p><p>Изделие: {selectedOrder.productName}</p><p>Клиент: {selectedOrder.customerName} · {selectedOrder.phone}</p><p>Адрес: {selectedOrder.address || 'не указан'}, {selectedOrder.district}</p><p>Размер: {selectedOrder.configuration.widthMm} × {selectedOrder.configuration.depthMm} мм · планировка: {selectedOrder.configuration.layout}</p><p>Комплектация: {selectedOrder.configuration.appliances.join(', ') || 'стандартная'}</p><p>Заметка мастера: {selectedOrder.note || '—'}</p><p>Замер __________ Раскрой __________ Сборка __________ Контроль __________</p></>}</article></section>}
        {updateOrder.isError && <Notice>Не удалось сохранить изменения заказа. Попробуйте ещё раз.</Notice>}
        {dashboardQ.data?.lowStockMaterials ? <div className="stock-alert"><CircleAlert size={17} /><div><b>Нужна проверка запасов</b><span>{dashboardQ.data.lowStockMaterials} позиции с низким остатком</span></div><button onClick={() => setView('materials')}>Посмотреть материалы <ArrowRight size={15} /></button></div> : null}
      </section> : <section className="crm-content materials-content"><div className="crm-title-row"><div><span className="eyebrow">Склад и закупки</span><h1>Материалы и цены</h1><p>Актуальные остатки и стоимость единицы для расчётов.</p></div><button className="button-clay" onClick={() => materialsQ.refetch()}><ArrowUpRight size={16} />Обновить список</button></div>{materialsQ.isLoading ? <div className="orders-loading"><div /><div /><div /></div> : materialsQ.isError ? <Retry message="Не удалось загрузить материалы." onRetry={() => materialsQ.refetch()} /> : <><div className="inventory-summary"><div><span>Всего позиций</span><b>{materialsQ.data?.length ?? 0}</b></div><div><span>Ниже запаса</span><b className={lowStock.length ? 'low' : ''}>{lowStock.length}</b></div><div><span>В расчётной базе</span><b>Материалы фабрики</b></div></div><div className="inventory-table"><div className="inventory-head"><span>Материал</span><span>Категория / бренд</span><span>Остаток</span><span>Цена за ед.</span><span>Обновить</span></div>{materialsQ.data?.map((m) => <div className="inventory-row" key={m.id} data-testid={`row-material-${m.id}`}><div className="inventory-name"><span className={`mini-swatch swatch-${m.id % 8}`} /><span><b>{m.name}</b><small>{m.texture} · стойкость {m.durability}</small></span></div><span className="inventory-meta">{m.category}<small>{m.brand}</small></span><label className={`stock-input ${m.stock < 12 ? 'low' : ''}`}><input type="number" min="0" value={materialDraft[m.id]?.stock ?? m.stock} onChange={(e) => updateDraft(m.id, 'stock', e.target.value, m)} aria-label={`Остаток ${m.name}`} data-testid={`input-stock-${m.id}`} /><small>{m.unit}</small></label><label className="price-input"><input type="number" min="0" value={materialDraft[m.id]?.price ?? m.pricePerUnit} onChange={(e) => updateDraft(m.id, 'price', e.target.value, m)} aria-label={`Цена ${m.name}`} data-testid={`input-price-${m.id}`} /><small>₽ / {m.unit}</small></label><button className="save-material" disabled={updateMaterial.isPending} onClick={() => saveMaterial(m.id)} data-testid={`button-save-material-${m.id}`}>{savedId === m.id ? <><Check size={14} /> Сохранено</> : updateMaterial.isPending ? 'Сохраняем…' : 'Сохранить'}</button></div>)}</div>{updateMaterial.isError && <Notice>Не удалось сохранить изменения материала.</Notice>}</>}</section>}
    </section>
  </main>;
}

function Metric({ label, value, icon, accent, hint }: { label: string; value: number; icon: ReactNode; accent: string; hint: string }) { return <div className={`metric-card ${accent}`}><div className="metric-top"><span>{label}</span><i>{icon}</i></div><b>{value}</b><small>{hint}</small><span className="metric-arrow"><ArrowUpRight size={14} /></span></div>; }

function NotFound() { return <div className="not-found"><div className="brand-mark"><Sofa /></div><span className="eyebrow">Страница не найдена</span><h1>Кажется, здесь<br /><em>пока пусто.</em></h1><Link href="/" className="button-dark">Вернуться на главную <ArrowLeft size={16} /></Link></div>; }

export default App;
