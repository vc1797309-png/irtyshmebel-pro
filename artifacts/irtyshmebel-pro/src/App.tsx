import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import type { MouseEvent as ReactMouseEvent, ReactNode } from 'react';
import { ClerkProvider, SignIn, SignUp, useClerk } from '@clerk/react';
import { publishableKeyFromHost } from '@clerk/react/internal';
import { shadcn } from '@clerk/themes';
import { ruRU } from '@clerk/localizations';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import {
  QueryClient,
  QueryClientProvider,
  useQueryClient,
  getGetFurnitureDashboardQueryKey,
  getGetFurnitureMaterialsQueryKey,
  getGetFurnitureOrderQueryKey,
  getGetFurnitureOrdersQueryKey,
  getGetFurnitureAnalyticsQueryKey,
  getGetFurnitureOrderPartsQueryKey,
  getGetFurnitureCutPlanQueryKey,
  getGetFurnitureMeasurementQueryKey,
  getGetFurnitureProductionQueryKey,
  getGetFurnitureSupplierRequestsQueryKey,
  getGetFurnitureRuntimeQueryKey,
  getGetFurnitureLaborRatesQueryKey,
  getGetFurnitureOrderLaborQueryKey,
  getGetFurnitureAuthSessionQueryKey,
  getGetFurnitureAuditLogQueryKey,
  getTrackFurnitureOrderQueryKey,
  getGetFurnitureProductsQueryKey,
  getGetFurnitureOffcutsQueryKey,
  getGetFurniturePurchaseListQueryKey,
  getGetFurnitureOrderMaterialStatusQueryKey,
  getGetFurnitureInstallationChecklistQueryKey,
  useCreateFurnitureOrder,
  useCreateFurnitureClaim,
  useCreateFurnitureSupplierRequest,
  useCreateFurnitureOffcut,
  useGetFurnitureDashboard,
  useGetFurnitureAnalytics,
  useGetFurnitureMaterials,
  useGetFurnitureOrder,
  useGetFurnitureOrderParts,
  useGetFurnitureCutPlan,
  useGetFurnitureMeasurement,
  useGetFurnitureProduction,
  useGetFurnitureOrders,
  useGetFurnitureProducts,
  useGetFurnitureProjects,
  useGetFurnitureRuntime,
  useGetFurnitureSupplierRequests,
  useGetFurnitureLaborRates,
  useGetFurnitureOrderLabor,
  useGetFurnitureAuthSession,
  useGetFurnitureAuditLog,
  useGetFurnitureOffcuts,
  useGetFurniturePurchaseList,
  useGetFurnitureOrderMaterialStatus,
  useGetFurnitureInstallationChecklist,
  useRequestFurnitureMeasurementPhotoUpload,
  useAttachFurnitureMeasurementPhoto,
  useSaveFurnitureInstallationChecklist,
  useUpdateFurnitureLaborRate,
  useTrackFurnitureOrder,
  useSaveFurnitureOrderParts,
  useSaveFurnitureMeasurement,
  useUpdateFurnitureProduction,
  useUpdateFurnitureMaterial,
  useUpdateFurnitureOrder,
} from '@workspace/api-client-react';
import type { FurnitureOrder, FurnitureOrderConfiguration, FurnitureOrderInputLeadSource, FurnitureOrderStatus, FurnitureProduct, FurniturePart, FurnitureMeasurement, FurnitureProductionStage, FurnitureStaffRole } from '@workspace/api-client-react';
import { ArrowDownRight, ArrowLeft, ArrowRight, ArrowUpRight, Check, ChevronDown, CircleAlert, ClipboardList, Clock3, Cuboid, FileText, Layers3, LogOut, Menu, Minus, Package, Plus, Printer, Ruler, ShoppingBag, SlidersHorizontal, Sofa, Sparkles, X, ChartNoAxesCombined, Scissors, Truck, Wrench, ClipboardCheck, Save, PlusCircle, Search, UserRoundCog, TrendingUp, ShieldCheck } from 'lucide-react';
import { Link, Route, Switch, Router as WouterRouter, useLocation } from 'wouter';
const AnalyticsFinance = lazy(() =>
  import('@/components/AnalyticsFinance').then(({ AnalyticsFinance: component }) => ({
    default: component,
  })),
);

const client = new QueryClient({ defaultOptions: { queries: { staleTime: 30000, retry: 1 } } });
const fmt = (n: number) => `${new Intl.NumberFormat('ru-RU').format(n)} ₽`;
const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');
const clerkPubKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);
const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;
const clerkAppearance = {
  theme: shadcn,
  cssLayerName: 'clerk',
  options: {
    logoPlacement: 'inside' as const,
    logoLinkUrl: basePath || '/',
    logoImageUrl: `${window.location.origin}${basePath}/logo.svg`,
  },
  variables: {
    colorPrimary: '#8a5a36',
    colorForeground: '#29241f',
    colorMutedForeground: '#74695e',
    colorDanger: '#a84432',
    colorBackground: '#fbf8f2',
    colorInput: '#fffefa',
    colorInputForeground: '#29241f',
    colorNeutral: '#51463c',
    fontFamily: 'DM Sans, sans-serif',
    borderRadius: '0.5rem',
  },
  elements: {
    rootBox: 'w-full flex justify-center',
    cardBox: 'bg-[#fbf8f2] rounded-2xl w-[440px] max-w-full overflow-hidden',
    card: '!shadow-none !border-0 !bg-transparent !rounded-none',
    footer: '!shadow-none !border-0 !bg-transparent !rounded-none',
    headerTitle: 'text-[#29241f] font-semibold',
    headerSubtitle: 'text-[#74695e]',
    socialButtonsBlockButtonText: 'text-[#29241f]',
    formFieldLabel: 'text-[#51463c]',
    footerActionLink: 'text-[#8a5a36]',
    footerActionText: 'text-[#74695e]',
    dividerText: 'text-[#74695e]',
    identityPreviewEditButton: 'text-[#8a5a36]',
    formFieldSuccessText: 'text-[#49674f]',
    alertText: 'text-[#29241f]',
    logoBox: 'h-10',
    logoImage: 'h-10 w-auto',
    socialButtonsBlockButton: 'border-[#d6c9b9] bg-[#fffefa]',
    formButtonPrimary: 'bg-[#754b30] hover:bg-[#5e3b26] text-white',
    formFieldInput: 'border-[#d6c9b9] bg-[#fffefa] text-[#29241f]',
    footerAction: 'text-[#74695e]',
    dividerLine: 'bg-[#d6c9b9]',
    alert: 'bg-[#f6ece8] border-[#d7a89b]',
    otpCodeFieldInput: 'border-[#d6c9b9] bg-[#fffefa] text-[#29241f]',
    formFieldRow: 'text-[#29241f]',
    main: 'text-[#29241f]',
  },
};
const clerkLocalization = {
  ...ruRU,
  signIn: {
    ...(ruRU.signIn ?? {}),
    start: {
      ...(ruRU.signIn?.start ?? {}),
      title: 'Вход в ИртышМебель Про',
      titleCombined: 'Вход в ИртышМебель Про',
      subtitle: 'Авторизуйтесь, чтобы открыть рабочее пространство.',
      subtitleCombined: 'Авторизуйтесь, чтобы открыть рабочее пространство.',
    },
  },
  signUp: {
    ...(ruRU.signUp ?? {}),
    start: {
      ...(ruRU.signUp?.start ?? {}),
      title: 'Аккаунт сотрудника',
      titleCombined: 'Аккаунт сотрудника',
      subtitle: 'Доступ к CRM назначает владелец проекта.',
      subtitleCombined: 'Доступ к CRM назначает владелец проекта.',
    },
  },
};
const statusNames: Record<FurnitureOrderStatus, string> = { new: 'Новая', measure: 'Замер', workshop: 'В цеху', assembly: 'Монтаж', delivery: 'Доставка', completed: 'Сдача акта', cancelled: 'Отменён' };
const statusFlow: FurnitureOrderStatus[] = ['new', 'measure', 'workshop', 'assembly', 'delivery', 'completed'];
const catNames: Record<string, string> = { kitchen: 'Кухни', wardrobe: 'Шкафы', hallway: 'Прихожие', dining: 'Столовые', chairs: 'Стулья' };
const materialCategoryNames: Record<string, string> = { board: 'Плиты', facade: 'Фасады', countertop: 'Столешницы', hardware: 'Фурнитура', textile: 'Ткани' };
const MAX_SAMPLE_COUNT = 16;
const materialTextureNames: Record<string, string> = {
  oak: 'Дубовые волокна',
  cashmere: 'Гладкий матовый кашемир',
  graphite: 'Графитовый камень',
  metal: 'Сталь Hettich',
  linen: 'Льняное переплетение',
  'white-basic': 'Матовый белый',
  'agt-anthracite': 'Soft-Touch, антрацит',
  'blum-tandembox': 'Графитовый металлик',
  'oak-halifax': 'Брашированный дуб H1180',
  'oak-veneer': 'Натуральный шпон под маслом',
  'sage-enamel': 'Матовая эмаль шалфей',
  'graphite-glass': 'Тонированное стекло',
  'acrylic-marble': 'Белый мрамор, акрил',
  'concrete-loft': 'Шлифованный бетон',
  'gola-profile': 'Чёрный анодированный алюминий',
  'terracotta-velour': 'Терракотовый велюр',
};
const swatchClassByTexture: Record<string, string> = {
  oak: 'oak',
  cashmere: 'cashmere',
  graphite: 'graphite',
  metal: 'metal',
  linen: 'linen',
  'white-basic': 'white-basic',
  'agt-anthracite': 'agt-anthracite',
  'blum-tandembox': 'blum-tandembox',
  'oak-halifax': 'oak-halifax',
  'oak-veneer': 'oak-veneer',
  'sage-enamel': 'sage-enamel',
  'graphite-glass': 'graphite-glass',
  'acrylic-marble': 'acrylic-marble',
  'concrete-loft': 'concrete-loft',
  'gola-profile': 'gola-profile',
  'terracotta-velour': 'terracotta-velour',
};
const materialDisplayName = (name: string, brand: string) => {
  if (name === 'Рогожка Тихий лен') return 'Рогожка Тихий лён';
  if (name === 'Петли с доводчиком' && brand === 'Hettich') return 'Петли с доводчиком Hettich';
  if (name === 'Выдвижные ящики Blum Tandembox') return 'Ящики Blum Tandembox Antaro';
  return name;
};
const materialSwatchClass = (texture: string, index: number) =>
  `swatch-${swatchClassByTexture[texture] ?? index % 8}`;
const materialCategoryLabel = (category: string) => materialCategoryNames[category] ?? category;
const materialDisplaySubtitle = (name: string, brand: string, category: string) => {
  const displayName = materialDisplayName(name, brand);
  const subtitles: Record<string, string> = {
    'ЛДСП Дуб Канзас': 'Плиты · Lamarty',
    'МДФ Кашемир матовый': 'Фасады · МДФ ПВХ',
    'Компакт-плита Графит': 'Столешницы · HPL 12 мм',
    'Петли с доводчиком Hettich': 'Фурнитура · Hettich',
    'Рогожка Тихий лён': 'Ткани · Мебельная ткань',
    'ЛДСП Egger Белый базовый W908': 'Плиты · Egger 16 мм',
    'Пластик AGT Supramat Антрацит': 'Фасады · Пластик Soft-Touch',
    'Ящики Blum Tandembox Antaro': 'Фурнитура · Blum',
    'ЛДСП Дуб Галифакс натуральный': 'Плиты · Egger H1180',
    'Шпон натурального дуба под маслом': 'Плиты · Натуральный шпон',
    'Эмаль матовая Шалфей (NCS)': 'Фасады · МДФ эмаль',
    'Витрина: Стекло графит в профиле': 'Фасады · Алюминий + стекло',
    'Акриловый камень Белый мрамор': 'Столешницы · Grandex 40 мм',
    'Постформинг Бетон Лофт': 'Столешницы · Влагостойкая 38 мм',
    'Профиль-ручка Gola чёрный матовый': 'Фурнитура · Интегрированный профиль',
    'Велюр антивандальный Терракота': 'Ткани · Велюр для панелей',
  };
  return subtitles[displayName] ?? `${materialCategoryLabel(category)} · ${brand}`;
};
type CartLine = { product: FurnitureProduct; quantity: number };
type PrintTemplate = 'spec' | 'invoice' | 'contract' | 'workshop';
const appBase = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
function assetUrl(path?: string | null) {
  if (!path) return '';
  if (/^(https?:|data:|blob:)/i.test(path)) return path;
  return `${appBase}/${path.replace(/^\/+/, '')}`;
}
function detectFurnitureLeadSource(): FurnitureOrderInputLeadSource {
  const source = new URLSearchParams(window.location.search).get('utm_source')?.toLowerCase() ?? '';
  const referrer = document.referrer.toLowerCase();
  if (source.includes('yandex') || referrer.includes('yandex')) return 'Яндекс.Директ';
  if (source.includes('2gis') || referrer.includes('2gis')) return '2ГИС';
  if (source.includes('avito') || referrer.includes('avito')) return 'Авито';
  if (source.includes('referral') || source.includes('recommend')) return 'Сарафанное радио';
  return 'Сайт';
}

const layoutNames: Record<FurnitureOrderConfiguration['layout'], string> = {
  straight: 'Прямая',
  corner: 'Угловая',
  'u-shaped': 'П-образная',
  island: 'С островом',
  wardrobe: 'Шкафная система',
};

function stripBase(path: string) {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || '/'
    : path;
}

function SignInPage() {
  return <main className="staff-auth-page"><Link href="/" className="staff-auth-home"><span className="brand-mark"><Sofa size={20}/></span>ИртышМебель Про</Link><section><span className="suite-kicker">РАБОЧЕЕ ПРОСТРАНСТВО · ОМСК</span><h1>Вход для команды</h1><p>Доступ к CRM появится после назначения подтверждённому аккаунту роли.</p><SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} /></section></main>;
}

function SignUpPage() {
  return <main className="staff-auth-page"><Link href="/" className="staff-auth-home"><span className="brand-mark"><Sofa size={20}/></span>ИртышМебель Про</Link><section><span className="suite-kicker">РАБОЧЕЕ ПРОСТРАНСТВО · ОМСК</span><h1>Создать аккаунт</h1><p>Новый аккаунт не получает доступ к CRM автоматически. Роль назначает владелец проекта.</p><SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} /></section></main>;
}

function AuthUnavailable() {
  return <StaffAccessMessage title="Вход сотрудников не настроен" description="Публичная витрина продолжает работать. Владелец проекта должен настроить Clerk, прежде чем открывать защищённую CRM." />;
}

function AppSwitch({ clerkConfigured }: { clerkConfigured: boolean }) {
  return <Switch>
    <Route path="/sign-in/*?" component={clerkConfigured ? SignInPage : AuthUnavailable} />
    <Route path="/sign-up/*?" component={clerkConfigured ? SignUpPage : AuthUnavailable} />
    <Route path="/" component={Storefront} />
    <Route path="/crm" component={clerkConfigured ? WorkshopSuite : AuthUnavailable} />
    <Route path="/track" component={PublicTracker} />
    <Route component={NotFound} />
  </Switch>;
}

function AppRoutes() {
  const [, setLocation] = useLocation();
  const routes = <AppSwitch clerkConfigured={Boolean(clerkPubKey)} />;
  return <QueryClientProvider client={client}>
    <TooltipProvider>
      {clerkPubKey ? <ClerkProvider
        publishableKey={clerkPubKey}
        proxyUrl={clerkProxyUrl}
        appearance={clerkAppearance}
        signInUrl={`${basePath}/sign-in`}
        signUpUrl={`${basePath}/sign-up`}
        routerPush={(to) => setLocation(stripBase(to))}
        routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
        localization={clerkLocalization}
      >{routes}</ClerkProvider> : routes}
      <Toaster />
    </TooltipProvider>
  </QueryClientProvider>;
}

function App() {
  return <WouterRouter base={basePath}><AppRoutes /></WouterRouter>;
}

function Notice({ children, kind = 'error' }: { children: ReactNode; kind?: 'error' | 'success' }) {
  return <div className={`notice ${kind}`} role="status" data-testid={`notice-${kind}`}>{kind === 'error' ? <CircleAlert size={16} /> : <Check size={16} />}{children}</div>;
}

declare global {
  interface Window {
    smartCaptcha?: {
      render: (container: HTMLElement, options: { sitekey: string; callback: (token: string) => void }) => string;
      reset: (widgetId?: string) => void;
    };
  }
}

function SmartCaptchaField({ onToken }: { onToken: (token: string) => void }) {
  const container = useRef<HTMLDivElement>(null);
  const siteKey = import.meta.env.VITE_YANDEX_SMARTCAPTCHA_SITE_KEY;
  useEffect(() => {
    if (!siteKey || !container.current) return;
    let disposed = false;
    let widgetId: string | undefined;
    const render = () => {
      if (!disposed && container.current && window.smartCaptcha) {
        widgetId = window.smartCaptcha.render(container.current, {
          sitekey: siteKey,
          callback: onToken,
        });
      }
    };
    const scriptId = 'furniture-yandex-smartcaptcha';
    let script = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (window.smartCaptcha) {
      render();
    } else {
      if (!script) {
        script = document.createElement('script');
        script.id = scriptId;
        script.src = 'https://smartcaptcha.yandexcloud.net/captcha.js?render=onload';
        script.async = true;
        script.defer = true;
        document.head.appendChild(script);
      }
      script.addEventListener('load', render);
    }
    return () => {
      disposed = true;
      script?.removeEventListener('load', render);
      if (widgetId) window.smartCaptcha?.reset(widgetId);
    };
  }, [siteKey, onToken]);
  return siteKey ? <div className="smart-captcha-field" ref={container} aria-label="Проверка от автоматических заявок" /> : null;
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
  const [trackingToken, setTrackingToken] = useState<string | null>(null);
  const [website, setWebsite] = useState('');
  const [captchaToken, setCaptchaToken] = useState('');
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
  const productFallback = (p: FurnitureProduct) => {
    const name = p.name.toLocaleLowerCase('ru-RU');
    if (name.includes('иртыш')) return assetUrl('wardrobe-irtysh.webp');
    if (name.includes('лофт-55')) return assetUrl('hallway-loft55.webp');
    if (name.includes('стол из массива дуба')) return assetUrl('oak-dining-table.webp');
    if (name.includes('стул')) return assetUrl('designer-chairs.webp');
    if (name.includes('комод')) return assetUrl('oak-sideboard.jpg');
    return assetUrl(p.imageUrl || 'kitchen-studio.jpg');
  };
  const projectFallback = (title: string, imageUrl?: string | null) => {
    const name = title.toLocaleLowerCase('ru-RU');
    if (name.includes('зелёная река')) return assetUrl('zelena-reka-wardrobe.webp');
    if (name.includes('нефтяниках')) return assetUrl('neftyaniki-hallway.webp');
    return assetUrl(imageUrl || 'kitchen-studio.jpg');
  };
  const quoteMaterials = chosenMaterials.length
    ? chosenMaterials.map((id) => materials.find((material) => material.id === id)).filter((material): material is NonNullable<typeof material> => Boolean(material))
    : ['board', 'facade', 'countertop', 'hardware']
      .map((category) => materials.find((material) => material.category === category))
      .filter((material): material is NonNullable<typeof material> => Boolean(material));
  const cabinetAndFacadeEstimate = Math.round(configPrice * 0.58);
  const countertopEstimate = Math.round(configPrice * 0.18);
  const hardwareEstimate = configPrice - cabinetAndFacadeEstimate - countertopEstimate;
  const localDeliveryAndInstall = extras;
  const quoteTotal = configPrice + localDeliveryAndInstall;
  const quoteLayout = furnitureType === 'wardrobe' ? 'Шкафная система' : layoutNames[layout];
  const printQuote = () => {
    document.body.classList.add('quote-print-mode');
    window.addEventListener('afterprint', () => document.body.classList.remove('quote-print-mode'), { once: true });
    window.setTimeout(() => window.print(), 60);
  };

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
      widthMm: width, depthMm: depth, materialIds: chosenMaterials, appliances, mezzanine,
    };
    createOrder.mutate({ data: {
      kind: orderKind,
      customerName: customer.name.trim(),
      phone: customer.phone.trim(),
      district: customer.district,
      address: customer.address.trim() ? `${customer.address.trim()}, этаж ${customer.floor}, ${customer.elevator ? 'лифт есть' : 'лифта нет'}` : `Этаж ${customer.floor}, ${customer.elevator ? 'лифт есть' : 'лифта нет'}`,
      productName,
      summary: `${orderKind === 'store' ? `Готовая мебель: ${cart.map((i) => `${i.product.name} × ${i.quantity}`).join(', ')}` : `${furnitureType === 'wardrobe' ? 'Шкафная система' : layout === 'corner' ? 'Угловая кухня' : layout === 'straight' ? 'Прямая кухня' : layout === 'u-shaped' ? 'П-образная кухня' : 'Кухня с островом'} · ${width} × ${depth} мм${mezzanine ? ' · с антресолью' : ''}`} · доставка ${deliveryFee} ₽ · этаж ${customer.floor} · ${customer.elevator ? 'лифт есть' : `без лифта +${floorFee} ₽`} · ${customer.assembly ? `сборка ${assemblyFee} ₽` : 'без сборки'}`,
      leadSource: detectFurnitureLeadSource(),
      requestType: 'quote',
      pricingOptions: { floor: Number(customer.floor), hasElevator: customer.elevator, assembly: customer.assembly },
      configuration: config,
      items: orderKind === 'store' ? cart.map(({ product, quantity }) => ({ productId: product.id, name: product.name, quantity, unitPrice: product.price })) : [],
      consent: customer.consent,
      companyWebsite: website,
      captchaToken: captchaToken || undefined,
    } }, {
      onSuccess: (created) => {
        qc.invalidateQueries({ queryKey: getGetFurnitureOrdersQueryKey() });
        qc.invalidateQueries({ queryKey: getGetFurnitureDashboardQueryKey() });
        qc.invalidateQueries({ queryKey: getGetFurnitureProductsQueryKey() });
        qc.invalidateQueries({ queryKey: getGetFurnitureAnalyticsQueryKey() });
        setTrackingToken(created.trackingToken ?? null);
        setCaptchaToken('');
        setNotice(created.notificationStatus === 'disabled'
          ? 'Заявка сохранена. Telegram-уведомления не настроены; заказ остался в CRM.'
          : created.notificationStatus === 'failed'
            ? 'Заявка сохранена, но Telegram-уведомление не доставлено. Заказ доступен в CRM.'
            : 'Заявка отправлена. Скоро свяжемся, чтобы обсудить детали.');
        setCheckout(false); setCartOpen(false); setCart([]);
      },
      onError: () => setNotice('Не удалось отправить заявку. Проверьте данные и попробуйте ещё раз.'),
    });
  };
  const canSubmit = customer.name.trim().length >= 2 && customer.phone.trim().replace(/\D/g, '').length >= 10 && customer.address.trim().length >= 4 && customer.consent && Number(customer.floor) >= 1 && (orderKind === 'custom' || cart.length > 0);

  const submitSampleCase = () => {
    createOrder.mutate({ data: {
      kind: 'custom', requestType: 'samples', customerName: customer.name.trim(), phone: customer.phone.trim(), district: customer.district,
      address: customer.address.trim() || null, productName: 'Кейс образцов материалов',
      summary: `Запрос кейса образцов · материалы: ${sampleIds.map((id) => { const material = materials.find((entry) => entry.id === id); return material ? materialDisplayName(material.name, material.brand) : id; }).join(', ')}`,
      pricingOptions: { floor: 1, hasElevator: true, assembly: false },
      configuration: { layout: 'straight', widthMm: 600, depthMm: 300, materialIds: sampleIds, appliances: [], mezzanine: false },
      items: [], consent: customer.consent, companyWebsite: website, captchaToken: captchaToken || undefined,
    } }, {
      onSuccess: (created) => { qc.invalidateQueries({ queryKey: getGetFurnitureOrdersQueryKey() }); qc.invalidateQueries({ queryKey: getGetFurnitureDashboardQueryKey() }); qc.invalidateQueries({ queryKey: getGetFurnitureAnalyticsQueryKey() }); setTrackingToken(created.trackingToken ?? null); setCaptchaToken(''); setSampleModal(false); setNotice('Запрос образцов отправлен.'); },
      onError: () => setNotice('Не удалось отправить запрос. Проверьте данные и попробуйте ещё раз.'),
    });
  };

  const visibleMaterials = materials.filter((m) => (materialCategory === 'all' || m.category === materialCategory) && `${materialDisplayName(m.name, m.brand)} ${m.brand} ${m.category}`.toLowerCase().includes(materialSearch.toLowerCase()));
  const productCategories = [...new Set(products.map((p) => p.category))];
  const visibleProducts = products.filter((p) => (productCategory === 'all' || p.category === productCategory) && `${p.name} ${p.description} ${catNames[p.category] ?? p.category}`.toLowerCase().includes(productSearch.toLowerCase()));
  return <main className="studio-grain storefront">
    <div className="prototype-banner"><CircleAlert size={14} /> Демо-прототип · витрина и заявки используют демонстрационные данные</div>
    <label className="honeypot" aria-hidden="true">Website<input name="companyWebsite" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} /></label>
    {(checkout || sampleModal) && <SmartCaptchaField onToken={setCaptchaToken} />}
    <header className="topbar">
      <Link href="/" className="brand" data-testid="link-home"><span className="brand-mark"><Sofa size={22} /></span><span>Иртыш<span className="brand-light">мебель</span><small>производство в Омске</small></span></Link>
      <nav className="site-nav"><a href="#configure">На заказ</a><a href="#materials">Материалы</a><a href="#projects">Наши работы</a><a href="#ready">В наличии</a></nav>
      <div className="head-actions"><Link href="/track" className="track-entry" data-testid="link-track-order">Статус заказа</Link><span className="city-note">Омск · интерфейс-прототип</span><button className="bag-button" onClick={() => setCartOpen(true)} data-testid="button-open-cart"><ShoppingBag size={17} /><span>Корзина</span><b>{cart.reduce((n, x) => n + x.quantity, 0)}</b></button><button className="mobile-menu" aria-label="Открыть навигацию" onClick={() => document.querySelector('.site-nav')?.classList.toggle('nav-open')}><Menu size={20} /></button></div>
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
          <button className="quote-print-button" onClick={printQuote} data-testid="button-print-quote"><Printer size={14} /> Скачать PDF-спецификацию и эскиз</button>
        </div>
      </div>
    </section>

    <section id="materials" className="section material-section">
      <div className="section-heading compact"><div><span className="eyebrow">02 — Тактильная библиотека</span><h2>Материалы, которые<br /><em>хочется трогать.</em></h2></div><p>На фабрике подскажем, что лучше подойдёт именно вашему дому.</p></div>
      <div className="material-tools"><label className="material-search"><span className="sr-only">Поиск материала</span><input type="search" placeholder="Найти материал или бренд" value={materialSearch} onChange={(e) => setMaterialSearch(e.target.value)} data-testid="input-material-search" /></label><div className="filter-chips" role="group" aria-label="Категория материалов">{['all', ...new Set(materials.map((m) => m.category))].map((category) => <button key={category} className={materialCategory === category ? 'active' : ''} onClick={() => setMaterialCategory(category)}>{category === 'all' ? 'Все' : materialCategoryLabel(category)}</button>)}</div><button className="sample-case-button" disabled={!sampleIds.length} onClick={() => setSampleModal(true)} data-testid="button-request-samples">Запросить кейс · {sampleIds.length}/{MAX_SAMPLE_COUNT}</button></div>
      {materialsQ.isLoading ? <SkeletonGrid count={16} /> : materialsQ.isError ? <Retry message="Не получилось загрузить каталог материалов." onRetry={() => materialsQ.refetch()} /> : visibleMaterials.length ? (
        <div className="swatch-grid">
          {visibleMaterials.slice(0, 16).map((m, i) => {
            const selected = chosenMaterials.includes(m.id);
            const sampleSelected = sampleIds.includes(m.id);
            const swatchClass = materialSwatchClass(m.texture, i);
            const hardwareIcon = m.texture === 'metal' || m.texture === 'blum-tandembox' || m.texture === 'gola-profile';
            return <article className={`swatch-card ${selected ? 'picked' : ''}`} key={m.id} data-testid={`card-material-${m.id}`}>
              <button className="swatch-main" onClick={() => setChosenMaterials((list) => list.includes(m.id) ? list.filter((id) => id !== m.id) : [...list, m.id])} data-testid={`button-material-${m.id}`} aria-pressed={selected}>
                <span className={`swatch ${swatchClass}`} title={materialTextureNames[m.texture] ?? materialCategoryLabel(m.category)} style={{ backgroundImage: m.texture?.startsWith('/') || m.texture?.startsWith('images/') ? `url(${assetUrl(m.texture)})` : undefined }}>
                  {hardwareIcon && <svg className="material-hardware-icon" viewBox="0 0 48 48" aria-hidden="true">
                    {m.texture === 'metal' ? <>
                      <rect x="13" y="8" width="22" height="32" rx="3" />
                      <path d="M19 12v24M29 12v24M19 19h10M19 29h10M11 14h4M11 34h4M33 14h4M33 34h4" />
                      <circle cx="17" cy="14" r="1.3" /><circle cx="31" cy="34" r="1.3" />
                    </> : m.texture === 'gola-profile' ? <>
                      <path d="M7 12h34v8H15v5h18v8H7z" />
                      <path d="M15 20v5M15 25h18M10 35h28" />
                    </> : <>
                      <rect x="8" y="12" width="32" height="25" rx="3" />
                      <path d="M12 16h24v7H12zM12 26h24v7H12zM6 17v15M42 17v15M17 19h3M28 29h3" />
                    </>}
                  </svg>}
                  {selected && <Check className="swatch-selected-mark" size={17} />}
                </span>
                <span className="swatch-copy"><b>{materialDisplayName(m.name, m.brand)}</b><small>{materialDisplaySubtitle(m.name, m.brand, m.category)}</small></span>
                <span className="swatch-add">{selected ? 'В проекте' : 'В проект'}</span>
              </button>
              <button className={`sample-add ${sampleSelected ? 'selected' : ''}`} disabled={!sampleSelected && sampleIds.length >= MAX_SAMPLE_COUNT} onClick={() => setSampleIds((ids) => ids.includes(m.id) ? ids.filter((id) => id !== m.id) : ids.length < MAX_SAMPLE_COUNT ? [...ids, m.id] : ids)} aria-label={`${sampleSelected ? 'Убрать из' : 'Добавить в'} кейс образцов: ${materialDisplayName(m.name, m.brand)}`} data-testid={`button-sample-${m.id}`}>
                {sampleSelected ? <><Check size={12} /> В образцы</> : <><Plus size={12} /> Образец</>}
              </button>
            </article>;
          })}
        </div>
      ) : <div className="empty-products"><Layers3 size={22} /><div><b>По этому запросу ничего нет</b><span>Измените фильтр или поиск.</span></div></div>}
      <div className="material-footer"><span>{materials.length ? `${visibleMaterials.length} материалов по фильтру` : 'Подборка материалов-примеров'}</span><button onClick={() => document.getElementById('configure')?.scrollIntoView({ behavior: 'smooth' })}>Добавить выбранные в эскиз <ArrowRight size={15} /></button></div>
    </section>

    <section id="projects" className="project-section">
      <div className="section project-head"><div><span className="eyebrow">03 — Сделано в Омске</span><h2>Уже часть<br /><em>чьего-то дома.</em></h2></div><p>Каждый интерьер — своя история.<br />Вот несколько недавних.</p></div>
      {projectsQ.isLoading ? <div className="project-skeleton" /> : projectsQ.isError ? <Retry message="Не получилось загрузить проекты." onRetry={() => projectsQ.refetch()} light /> : projects.length ? <div className="project-grid">{projects.slice(0, 3).map((p, i) => <article className={`project-card project-${i}`} key={p.id} data-testid={`card-project-${p.id}`}><div className="project-photo"><img src={projectFallback(p.title, p.imageUrl)} alt={p.title} /><span className="project-count">0{i + 1} / 03</span></div><div className="project-meta"><span>{p.district} · {p.durationDays} дней</span><span>{fmt(p.price)}</span></div><h3>{p.title}</h3><p>{p.description}</p><div className="project-materials">{p.materials?.slice(0, 3).map((m) => <span key={m}>{m}</span>)}</div></article>)}</div> : <div className="project-grid"><article className="project-card project-0"><div className="project-photo"><img src={assetUrl('kitchen-studio.jpg')} alt="Демо-проект кухни у набережной" /><span className="project-count">01 / 03</span></div><div className="project-meta"><span>Центральный · пример срока</span><span>демо-смета</span></div><h3>Тихая геометрия</h3><p>Демо-проект кухни: дуб, мягкий камень и спокойная геометрия.</p><div className="project-materials"><span>Дуб</span><span>Мягкий камень</span></div></article><article className="project-card project-1"><div className="project-photo"><img src={assetUrl('oak-sideboard.jpg')} alt="Демо-проект мебели для гостиной" /><span className="project-count">02 / 03</span></div><div className="project-meta"><span>Кировский · пример срока</span><span>демо-смета</span></div><h3>Тёплая пауза</h3><p>Демо-система хранения для гостиной с мягкими оттенками.</p><div className="project-materials"><span>Шпон</span><span>Терракота</span></div></article><article className="project-card project-2"><div className="project-photo"><img src={assetUrl('kitchen-studio.jpg')} alt="Демо-проект кухни с островом" /><span className="project-count">03 / 03</span></div><div className="project-meta"><span>Октябрьский · пример срока</span><span>демо-смета</span></div><h3>Собраться вместе</h3><p>Демо-план кухни с островом и открытой зоной готовки.</p><div className="project-materials"><span>Ясень</span><span>Керамогранит</span></div></article></div>}
      <div className="project-bottom"><span>Проектируем здесь. Производим здесь. Устанавливаем тоже.</span><a href="#configure">Начать свой проект <ArrowRight size={15} /></a></div>
    </section>

    <section id="ready" className="section ready-section">
      <div className="section-heading compact"><div><span className="eyebrow">04 — Можно забрать</span><h2>Готовая мебель.<br /><em>Без долгого ожидания.</em></h2></div><p>Небольшие серии и предметы со склада. Доставим по Омску.</p></div>
      <div className="catalog-tools"><label className="material-search"><span className="sr-only">Поиск готовой мебели</span><input type="search" placeholder="Найти предмет" value={productSearch} onChange={(e) => setProductSearch(e.target.value)} data-testid="input-product-search" /></label><div className="filter-chips" role="group" aria-label="Категория готовой мебели"><button className={productCategory === 'all' ? 'active' : ''} onClick={() => setProductCategory('all')}>Всё</button>{productCategories.map((category) => <button key={category} className={productCategory === category ? 'active' : ''} onClick={() => setProductCategory(category)}>{catNames[category] ?? category}</button>)}</div></div>
      {productsQ.isLoading ? <SkeletonGrid count={6} /> : productsQ.isError ? <Retry message="Каталог временно недоступен." onRetry={() => productsQ.refetch()} /> : visibleProducts.length ? <div className="product-grid">{visibleProducts.map((p) => <article className="product-card" key={p.id} data-testid={`card-product-${p.id}`}><div className="product-image"><img src={productFallback(p)} alt={p.name} />{p.badge && <span className="product-badge">{p.badge}</span>}<button aria-label={`Добавить ${p.name} в корзину`} onClick={() => addProduct(p)} data-testid={`button-add-product-${p.id}`}><Plus size={18} /></button></div><div className="product-info"><span>{catNames[p.category] || p.category} · {p.widthMm} мм</span><h3>{p.name}</h3><p>{p.description}</p><div><strong>{fmt(p.price)}</strong><small>{p.stock > 0 ? 'В наличии' : 'Под заказ'}</small></div></div></article>)}</div> : products.length ? <div className="empty-products"><Package size={25} /><div><b>Подходящих предметов нет</b><span>Поменяйте категорию или поисковый запрос.</span></div></div> : <div className="empty-products"><Package size={25} /><div><b>Каталог-пример пока пуст</b><span>Можно собрать предмет под свой размер.</span></div><a href="#configure">Перейти к конфигуратору <ArrowRight size={15} /></a></div>}
    </section>

    <section className="promise-section"><div className="promise-title"><Sparkles size={19} /><span>Мастерская рядом</span></div><h2>Не просто мебель.<br /><em>Понятный процесс.</em></h2><div className="promise-steps"><div><span>01</span><b>Разговор и замер</b><p>Выслушаем, привезём образцы и снимем размеры.</p></div><div><span>02</span><b>Проект и договор</b><p>Согласуем чертёж, материалы, цену и сроки.</p></div><div><span>03</span><b>Производство</b><p>Собираем на фабрике и проверяем каждую деталь.</p></div><div><span>04</span><b>Доставка и монтаж</b><p>Привезём, установим и оставим всё в порядке.</p></div></div><a className="button-light" href="#configure">Расскажите о своей идее <ArrowRight size={16} /></a></section>

    <footer className="footer"><Link href="/" className="brand"><span className="brand-mark"><Sofa size={20} /></span><span>Иртыш<span className="brand-light">мебель</span><small>демо-прототип · Омск</small></span></Link><div className="footer-contact"><span>г. Омск, ул. 10 лет Октября, 182 (цех и шоурум)</span><a href="tel:+73812000055">+7 (3812) 00-00-55</a><small>Ежедневно 09:00–20:00</small></div><div className="footer-end"><span>Демо-проект для портфолио developer-omsk.ru</span><Link href="/crm" data-testid="link-workshop">Открыть демо-CRM <ArrowUpRight size={14} /></Link></div></footer>

    {notice && <div className="toast-note"><div><Notice kind="success">{notice}</Notice>{trackingToken && <Link className="tracking-toast-link" href={`/track?token=${encodeURIComponent(trackingToken)}`}>Открыть защищённую ссылку отслеживания <ArrowRight size={14}/></Link>}</div><button aria-label="Закрыть сообщение" onClick={() => { setNotice(''); setTrackingToken(null); }}><X size={16} /></button></div>}
    {cartOpen && <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && setCartOpen(false)}><aside className="cart-drawer"><div className="drawer-head"><div><span className="eyebrow">Корзина</span><h2>Ваш выбор <span>({cart.reduce((n, l) => n + l.quantity, 0)})</span></h2></div><button aria-label="Закрыть корзину" onClick={() => setCartOpen(false)}><X /></button></div>{cart.length ? <><div className="cart-lines">{cart.map(({ product, quantity }) => <div className="cart-line" key={product.id}><img src={productFallback(product)} alt="" /><div><b>{product.name}</b><small>{fmt(product.price)} · {product.stock > 0 ? 'в наличии' : 'под заказ'}</small><div className="quantity"><button onClick={() => setCart((c) => c.map((x) => x.product.id === product.id ? { ...x, quantity: Math.max(1, x.quantity - 1) } : x))}><Minus size={13} /></button><span>{quantity}</span><button onClick={() => setCart((c) => c.map((x) => x.product.id === product.id ? { ...x, quantity: x.quantity + 1 } : x))}><Plus size={13} /></button><button className="remove-line" onClick={() => setCart((c) => c.filter((x) => x.product.id !== product.id))}>Убрать</button></div></div><strong>{fmt(product.price * quantity)}</strong></div>)}</div><div className="drawer-total"><div><span>Мебель</span><b>{fmt(cartSum)}</b></div><div><span>Доставка</span><b>{fmt(deliveryFee)}</b></div><div><span>Сборка</span><b>{customer.assembly ? fmt(assemblyFee) : 'не выбрана'}</b></div><div className="drawer-grand"><span>Предварительная сумма</span><b>{fmt(cartSum + deliveryFee + (customer.assembly ? assemblyFee : 0) + floorFee)}</b></div></div><button className="button-dark full" onClick={() => { setOrderKind('store'); setCheckout(true); setCartOpen(false); }}>Оформить заказ <ArrowRight size={16} /></button></> : <div className="cart-empty"><ShoppingBag size={30} /><b>Пока ничего нет</b><span>Добавьте готовую мебель или соберите свой проект.</span><button className="button-clay" onClick={() => setCartOpen(false)}>Продолжить выбор</button></div>}</aside></div>}
    {checkout && <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && setCheckout(false)}><div className="checkout-modal"><button className="modal-close" onClick={() => setCheckout(false)} aria-label="Закрыть"><X size={19} /></button><span className="eyebrow">{orderKind === 'custom' ? 'Обсудить проект' : 'Оформление заказа'}</span><h2>{orderKind === 'custom' ? 'Давайте познакомимся.' : 'Куда привезти?'}</h2><p>{orderKind === 'custom' ? `${furnitureType === 'kitchen' ? 'Кухня' : 'Шкаф'} около ${width} мм · с доставкой и выбранными услугами` : `${cart.length} позиций · с доставкой и выбранными услугами`}</p><label>Как к вам обращаться<input value={customer.name} onChange={(e) => setCustomer({ ...customer, name: e.target.value })} placeholder="Имя" data-testid="input-customer-name" required /></label><label>Номер телефона<input type="tel" value={customer.phone} onChange={(e) => setCustomer({ ...customer, phone: e.target.value })} placeholder="+7 900 000-00-00" data-testid="input-customer-phone" required /></label><div className="form-split"><label>Район Омска<select value={customer.district} onChange={(e) => setCustomer({ ...customer, district: e.target.value })}>{['Центральный', 'Кировский', 'Ленинский', 'Октябрьский', 'Советский'].map((d) => <option key={d}>{d}</option>)}</select></label><label>Адрес<input value={customer.address} onChange={(e) => setCustomer({ ...customer, address: e.target.value })} placeholder="Улица, дом, квартира" data-testid="input-delivery-address" required /></label></div><div className="form-split"><label>Этаж<input type="number" min="1" max="100" value={customer.floor} onChange={(e) => setCustomer({ ...customer, floor: e.target.value })} data-testid="input-delivery-floor" /></label><label className="choice-check"><input type="checkbox" checked={customer.elevator} onChange={(e) => setCustomer({ ...customer, elevator: e.target.checked })} data-testid="input-elevator" />Есть грузовой лифт</label></div><label className="choice-check"><input type="checkbox" checked={customer.assembly} onChange={(e) => setCustomer({ ...customer, assembly: e.target.checked })} data-testid="input-assembly" />Нужна сборка <span>+ {fmt(assemblyFee)}</span></label><div className="checkout-costs"><div><span>Доставка</span><b>{fmt(deliveryFee)}</b></div><div><span>Подъём на этаж</span><b>{customer.elevator ? 'Без доплаты' : fmt(floorFee)}</b></div><div><span>Сборка</span><b>{customer.assembly ? fmt(assemblyFee) : 'Не выбрана'}</b></div><div className="checkout-total"><span>Итого к обсуждению</span><b>{fmt(shownPrice)}</b></div></div><label className="privacy-check"><input type="checkbox" checked={customer.consent} onChange={(e) => setCustomer({ ...customer, consent: e.target.checked })} data-testid="input-privacy-consent" /><span>Согласен(на) на обработку персональных данных для обратной связи по этой заявке.</span></label>{notice && <Notice>{notice}</Notice>}<button className="button-dark full" disabled={!canSubmit || createOrder.isPending} onClick={placeOrder} data-testid="button-submit-order">{createOrder.isPending ? 'Отправляем заявку…' : 'Отправить заявку'} <ArrowRight size={16} /></button><small className="privacy-note">Это демо-форма. Перед реальным приёмом заявок подключите политику конфиденциальности.</small></div></div>}
    {sampleModal && <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && setSampleModal(false)}><div className="checkout-modal"><button className="modal-close" onClick={() => setSampleModal(false)} aria-label="Закрыть"><X size={19} /></button><span className="eyebrow">Кейс материалов · максимум {MAX_SAMPLE_COUNT}</span><h2>Образцы для дома.</h2><p>В CRM появится запрос с выбранными материалами. Это демо-сценарий.</p><label>Имя<input value={customer.name} onChange={(e) => setCustomer({ ...customer, name: e.target.value })} placeholder="Имя" data-testid="input-sample-name" /></label><label>Телефон<input type="tel" value={customer.phone} onChange={(e) => setCustomer({ ...customer, phone: e.target.value })} placeholder="+7 900 000-00-00" data-testid="input-sample-phone" /></label><label>Район<select value={customer.district} onChange={(e) => setCustomer({ ...customer, district: e.target.value })}>{['Центральный', 'Кировский', 'Ленинский', 'Октябрьский', 'Советский'].map((d) => <option key={d}>{d}</option>)}</select></label><label className="privacy-check"><input type="checkbox" checked={customer.consent} onChange={(e) => setCustomer({ ...customer, consent: e.target.checked })} data-testid="input-sample-consent" /><span>Согласен(на) на обработку данных для ответа на запрос.</span></label><div className="sample-selected">Выбрано: {sampleIds.map((id) => { const material = materials.find((entry) => entry.id === id); return material ? materialDisplayName(material.name, material.brand) : null; }).filter(Boolean).join(', ') || 'образцы не выбраны'}</div>{createOrder.isError && <Notice>Не удалось отправить запрос образцов.</Notice>}<button className="button-dark full" disabled={!sampleIds.length || sampleIds.length > MAX_SAMPLE_COUNT || customer.name.trim().length < 2 || customer.phone.replace(/\D/g, '').length < 10 || !customer.consent || createOrder.isPending} onClick={submitSampleCase} data-testid="button-submit-samples">{createOrder.isPending ? 'Отправляем запрос…' : 'Отправить запрос образцов'} <ArrowRight size={16} /></button></div></div>}
    <article className="print-root quote-print-root" aria-label="Печатная спецификация проекта">
      <header><b>ИртышМебель · Предварительная спецификация</b><span>Расчёт для обсуждения · не оферта</span></header>
      <h1>Эскиз мебели на заказ</h1>
      <div className="quote-print-summary">
        <p><b>Изделие</b>{furnitureType === 'kitchen' ? 'Кухня' : 'Шкафная система'} · {quoteLayout}</p>
        <p><b>Габариты</b>{width.toLocaleString('ru-RU')} × {depth.toLocaleString('ru-RU')} мм{mezzanine ? ' · антресоль' : ''}</p>
        <p><b>Материалы</b>{quoteMaterials.length ? quoteMaterials.map((material) => material.name).join(' · ') : 'Подборка материалов будет уточнена при замере'}</p>
        <p><b>Комплектация</b>{appliances.length ? appliances.join(', ') : 'Базовая комплектация'}</p>
      </div>
      <section className="quote-print-sketch">
        <h2>Схема проекта · вид сверху</h2>
        <svg viewBox="0 0 640 250" role="img" aria-label={`${quoteLayout}, размеры ${width} на ${depth} миллиметров`}>
          <defs><marker id="quote-arrow" markerWidth="7" markerHeight="7" refX="3.5" refY="3.5" orient="auto-start-reverse"><path d="M0 0L7 3.5 0 7" fill="none" stroke="#815e3c" strokeWidth="1"/></marker></defs>
          <g fill="#e8dfd0" stroke="#815e3c" strokeWidth="3">
            {furnitureType === 'wardrobe' ? <><rect x="170" y="66" width="300" height="115"/><path d="M270 66v115M370 66v115"/></> :
              layout === 'straight' ? <><rect x="170" y="88" width="300" height="70"/><path d="M270 88v70M370 88v70"/></> :
              layout === 'u-shaped' ? <><path d="M170 55h300v125h-72V125h-156v55h-72z"/><path d="M270 55v70M370 55v70"/></> :
              layout === 'island' ? <><rect x="170" y="52" width="300" height="57"/><rect x="250" y="137" width="140" height="55"/></> :
              <><path d="M170 55h300v70H242v55h-72z"/><path d="M270 55v70M370 55v70"/></>}
          </g>
          <g fill="none" stroke="#815e3c" strokeWidth="1.5">
            <path d="M170 210h300" markerStart="url(#quote-arrow)" markerEnd="url(#quote-arrow)"/>
            <path d="M170 194v23M470 194v23"/>
            <path d="M510 55v125" markerStart="url(#quote-arrow)" markerEnd="url(#quote-arrow)"/>
            <path d="M490 55h25M490 180h25"/>
          </g>
          <text x="320" y="232" textAnchor="middle">{width.toLocaleString('ru-RU')} мм</text>
          <text x="535" y="120" textAnchor="middle" transform="rotate(90 535 120)">{depth.toLocaleString('ru-RU')} мм</text>
          <text x="320" y="31" textAnchor="middle">{quoteLayout.toLocaleUpperCase('ru-RU')}</text>
        </svg>
        <small>Схема условная, не в масштабе. Точные размеры подтверждаются после замера.</small>
      </section>
      <section className="quote-print-costs">
        <h2>Предварительная смета</h2>
        <table><tbody>
          <tr><td>Корпус и фасады</td><td>{fmt(cabinetAndFacadeEstimate)}</td></tr>
          <tr><td>Столешница</td><td>{fmt(countertopEstimate)}</td></tr>
          <tr><td>Фурнитура</td><td>{fmt(hardwareEstimate)}</td></tr>
          <tr><td>Доставка и монтаж в Омске</td><td>{fmt(localDeliveryAndInstall)}</td></tr>
          <tr className="quote-print-total"><th>Предварительный итог</th><th>{fmt(quoteTotal)}</th></tr>
        </tbody></table>
      </section>
      <section className="quote-print-payments">
        <h2>Этапы оплаты</h2>
        <div><p><b>1 · Предоплата</b><strong>50% · {fmt(Math.round(quoteTotal * 0.5))}</strong></p><p><b>2 · Перед отгрузкой</b><strong>40% · {fmt(Math.round(quoteTotal * 0.4))}</strong></p><p><b>3 · После монтажа</b><strong>10% · {fmt(quoteTotal - Math.round(quoteTotal * 0.5) - Math.round(quoteTotal * 0.4))}</strong></p></div>
      </section>
      <footer>Смета предварительная. Материалы, состав работ, сроки и график оплаты подтверждаются в договоре после замера.</footer>
    </article>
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
    qc.invalidateQueries({ queryKey: getGetFurnitureAnalyticsQueryKey() });
    if (selectedId) qc.invalidateQueries({ queryKey: getGetFurnitureOrderQueryKey(selectedId) });
  };
  const moveOrder = (order: FurnitureOrder, status: FurnitureOrderStatus) => updateOrder.mutate({ orderId: order.id, data: { status } }, { onSuccess: invalidateOrderData });
  const saveMaterial = (id: number) => {
    const m = materialsQ.data?.find((item) => item.id === id);
    const draft = materialDraft[id];
    if (!m || !draft) return;
    updateMaterial.mutate({ materialId: id, data: { pricePerUnit: Number(draft.price), stock: Number(draft.stock) } }, {
      onSuccess: () => { qc.invalidateQueries({ queryKey: getGetFurnitureMaterialsQueryKey() }); qc.invalidateQueries({ queryKey: getGetFurnitureAnalyticsQueryKey() }); setSavedId(id); window.setTimeout(() => setSavedId(null), 2200); },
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
      </section> : <section className="crm-content materials-content"><div className="crm-title-row"><div><span className="eyebrow">Склад и закупки</span><h1>Материалы и цены</h1><p>Актуальные остатки и стоимость единицы для расчётов.</p></div><button className="button-clay" onClick={() => materialsQ.refetch()}><ArrowUpRight size={16} />Обновить список</button></div>{materialsQ.isLoading ? <div className="orders-loading"><div /><div /><div /></div> : materialsQ.isError ? <Retry message="Не удалось загрузить материалы." onRetry={() => materialsQ.refetch()} /> : <><div className="inventory-summary"><div><span>Всего позиций</span><b>{materialsQ.data?.length ?? 0}</b></div><div><span>Ниже запаса</span><b className={lowStock.length ? 'low' : ''}>{lowStock.length}</b></div><div><span>В расчётной базе</span><b>Материалы фабрики</b></div></div><div className="inventory-table"><div className="inventory-head"><span>Материал</span><span>Категория / бренд</span><span>Остаток</span><span>Цена за ед.</span><span>Обновить</span></div>{materialsQ.data?.map((m) => <div className="inventory-row" key={m.id} data-testid={`row-material-${m.id}`}><div className="inventory-name"><span className={`mini-swatch ${materialSwatchClass(m.texture, m.id)}`} /><span><b>{materialDisplayName(m.name, m.brand)}</b><small>{materialTextureNames[m.texture] ?? m.texture} · стойкость {m.durability}</small></span></div><span className="inventory-meta">{materialCategoryLabel(m.category)}<small>{m.brand}</small></span><label className={`stock-input ${m.stock < 12 ? 'low' : ''}`}><input type="number" min="0" value={materialDraft[m.id]?.stock ?? m.stock} onChange={(e) => updateDraft(m.id, 'stock', e.target.value, m)} aria-label={`Остаток ${m.name}`} data-testid={`input-stock-${m.id}`} /><small>{m.unit}</small></label><label className="price-input"><input type="number" min="0" value={materialDraft[m.id]?.price ?? m.pricePerUnit} onChange={(e) => updateDraft(m.id, 'price', e.target.value, m)} aria-label={`Цена ${m.name}`} data-testid={`input-price-${m.id}`} /><small>₽ / {m.unit}</small></label><button className="save-material" disabled={updateMaterial.isPending} onClick={() => saveMaterial(m.id)} data-testid={`button-save-material-${m.id}`}>{savedId === m.id ? <><Check size={14} /> Сохранено</> : updateMaterial.isPending ? 'Сохраняем…' : 'Сохранить'}</button></div>)}</div>{updateMaterial.isError && <Notice>Не удалось сохранить изменения материала.</Notice>}</>}</section>}
    </section>
  </main>;
}

function WorkshopSuite() {
  const sessionQ = useGetFurnitureAuthSession({
    query: { queryKey: getGetFurnitureAuthSessionQueryKey() },
  });
  if (sessionQ.isLoading) {
    return <main className="staff-access-page"><div className="staff-access-card"><span className="staff-access-mark"><ShieldCheck size={22}/></span><h1>Проверяем доступ</h1><p>Подождите, загружается рабочая сессия.</p></div></main>;
  }
  if (sessionQ.isError) {
    return <StaffAccessMessage title="Не удалось проверить вход" description="CRM не открылась. Попробуйте обновить страницу или вернуться к витрине." />;
  }
  if (!sessionQ.data) {
    return <StaffAccessMessage title="Сеанс не найден" description="Обновите страницу и попробуйте войти снова." />;
  }
  const session = sessionQ.data;
  if (session.publicDemo) {
    return <StaffAccessMessage title="CRM закрыта в публичном демо" description="Витрина, конструктор и форма заявки доступны всем. Для просмотра производственных данных войдите в рабочую версию с назначенной ролью." />;
  }
  if (!session.authenticated) {
    return <StaffAccessMessage title="Вход для команды" description="Рабочие заказы, цены и данные клиентов видны только сотрудникам мебельной мастерской." action={<Link className="button-dark" href="/sign-in">Войти в аккаунт <ArrowRight size={15}/></Link>} />;
  }
  if (!session.role) {
    return <StaffAccessMessage title="Роль ещё не назначена" description="Попросите владельца добавить подтверждённый адрес вашей учётной записи в список сотрудников проекта." action={<Link className="text-link" href="/">Вернуться на витрину <ArrowRight size={15}/></Link>} />;
  }
  return <WorkshopSuiteWorkspace role={session.role} />;
}

function StaffAccessMessage({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return <main className="staff-access-page"><Link href="/" className="staff-auth-home"><span className="brand-mark"><Sofa size={20}/></span>ИртышМебель Про</Link><section className="staff-access-card"><span className="staff-access-mark"><ShieldCheck size={22}/></span><span className="suite-kicker">ЗАЩИЩЁННОЕ РАБОЧЕЕ ПРОСТРАНСТВО</span><h1>{title}</h1><p>{description}</p>{action}<Link className="staff-access-back" href="/">На публичную витрину</Link></section></main>;
}

function WorkshopSuiteWorkspace({ role }: { role: FurnitureStaffRole }) {
  const qc = useQueryClient();
  const { signOut } = useClerk();
  const roleName = role === 'owner' ? 'Владелец' : role === 'manager' ? 'Менеджер / замерщик' : 'Технолог';
  const canManageOrders = role === 'owner' || role === 'manager';
  const canOperateWorkshop = role === 'owner' || role === 'technologist';
  const [section, setSection] = useState<'overview' | 'analytics' | 'orders' | 'cutting' | 'stock' | 'claims' | 'documents' | 'audit'>('overview');
  const [analyticsPeriod, setAnalyticsPeriod] = useState<'current-month' | 'quarter' | 'year'>('current-month');
  const [orderId, setOrderId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [parts, setParts] = useState<FurniturePart[]>([]);
  const [activeSheet, setActiveSheet] = useState(1);
  const [selectedPartId, setSelectedPartId] = useState<string | null>(null);
  const [measurement, setMeasurement] = useState<FurnitureMeasurement | null>(null);
  const [claim, setClaim] = useState({ partName: '', reason: '', estimatedLoss: 0, responsibleMaster: '' });
  const [supplierDraft, setSupplierDraft] = useState({ materialId: '', quantity: '1', note: '' });
  const [offcutDraft, setOffcutDraft] = useState({ materialId: '', widthMm: '400', heightMm: '300' });
  const [flash, setFlash] = useState('');
  const [docKind, setDocKind] = useState<'contract' | 'invoice' | 'route' | 'act'>('contract');
  const ordersQ = useGetFurnitureOrders();
  const materialsQ = useGetFurnitureMaterials();
  const runtimeQ = useGetFurnitureRuntime({ query: { queryKey: getGetFurnitureRuntimeQueryKey() } });
  const analyticsQ = useGetFurnitureAnalytics({ period: analyticsPeriod }, { query: { enabled: role === 'owner', queryKey: getGetFurnitureAnalyticsQueryKey({ period: analyticsPeriod }), staleTime: 5 * 60 * 1000, refetchOnWindowFocus: false } });
  const suppliersQ = useGetFurnitureSupplierRequests({ query: { enabled: role === 'owner' || role === 'manager', queryKey: getGetFurnitureSupplierRequestsQueryKey() } });
  const offcutsQ = useGetFurnitureOffcuts({ query: { enabled: section === 'stock', queryKey: getGetFurnitureOffcutsQueryKey() } });
  const purchaseListQ = useGetFurniturePurchaseList({ query: { enabled: section === 'stock' && (role === 'owner' || role === 'manager'), queryKey: getGetFurniturePurchaseListQueryKey() } });
  const laborRatesQ = useGetFurnitureLaborRates({ query: { enabled: role === 'owner', queryKey: getGetFurnitureLaborRatesQueryKey() } });
  const auditQ = useGetFurnitureAuditLog({ query: { enabled: role === 'owner', queryKey: getGetFurnitureAuditLogQueryKey() } });
  const activeId = orderId ?? ordersQ.data?.[0]?.id ?? 0;
  const orderQ = useGetFurnitureOrder(activeId, { query: { enabled: !!activeId, queryKey: getGetFurnitureOrderQueryKey(activeId) } });
  const partsQ = useGetFurnitureOrderParts(activeId, { query: { enabled: !!activeId, queryKey: getGetFurnitureOrderPartsQueryKey(activeId) } });
  const cutPlanQ = useGetFurnitureCutPlan(activeId, { query: { enabled: !!activeId && canOperateWorkshop, queryKey: getGetFurnitureCutPlanQueryKey(activeId) } });
  const measurementQ = useGetFurnitureMeasurement(activeId, { query: { enabled: !!activeId, queryKey: getGetFurnitureMeasurementQueryKey(activeId) } });
  const installationChecklistQ = useGetFurnitureInstallationChecklist(activeId, { query: { enabled: !!activeId, queryKey: getGetFurnitureInstallationChecklistQueryKey(activeId) } });
  const productionQ = useGetFurnitureProduction(activeId, { query: { enabled: !!activeId, queryKey: getGetFurnitureProductionQueryKey(activeId) } });
  const materialStatusQ = useGetFurnitureOrderMaterialStatus(activeId, { query: { enabled: !!activeId && section !== 'overview', queryKey: getGetFurnitureOrderMaterialStatusQueryKey(activeId) } });
  const laborQ = useGetFurnitureOrderLabor(activeId, { query: { enabled: !!activeId && role === 'owner', queryKey: getGetFurnitureOrderLaborQueryKey(activeId) } });
  const updateLaborRate = useUpdateFurnitureLaborRate();
  const updateProduction = useUpdateFurnitureProduction();
  const saveParts = useSaveFurnitureOrderParts();
  const saveMeasurement = useSaveFurnitureMeasurement();
  const requestMeasurementPhoto = useRequestFurnitureMeasurementPhotoUpload();
  const attachMeasurementPhoto = useAttachFurnitureMeasurementPhoto();
  const saveInstallationChecklist = useSaveFurnitureInstallationChecklist();
  const [measurementPhotoError, setMeasurementPhotoError] = useState('');
  const createClaim = useCreateFurnitureClaim();
  const createSupplier = useCreateFurnitureSupplierRequest();
  const createOffcut = useCreateFurnitureOffcut();
  const updateMaterial = useUpdateFurnitureMaterial();
  const updateOrder = useUpdateFurnitureOrder();
  const orders = ordersQ.data ?? [];
  const materials = materialsQ.data ?? [];
  const order = orderQ.data;
  const analytics = analyticsQ.data;
  const filteredOrders = orders.filter((o) => `${o.orderNumber} ${o.productName} ${o.customerName}`.toLowerCase().includes(search.toLowerCase()));
  const stageLabels: Record<FurnitureProductionStage, string> = { measure_project: 'Замер и проект', materials: 'Материалы', cutting: 'Раскрой', assembly_check: 'Сборка и контроль', delivery_install: 'Доставка и монтаж' };
  const stageFlow: FurnitureProductionStage[] = ['measure_project', 'materials', 'cutting', 'assembly_check', 'delivery_install'];
  const fmtDateShort = (d?: string | null) => d ? new Date(d).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Не назначена';
  const notify = (text: string) => { setFlash(text); window.setTimeout(() => setFlash(''), 3000); };
  const saveStage = (stage: FurnitureProductionStage) => {
    if (!activeId) return;
    updateProduction.mutate({ orderId: activeId, data: { productionStage: stage } }, { onSuccess: (result) => { qc.invalidateQueries({ queryKey: getGetFurnitureProductionQueryKey(activeId) }); qc.invalidateQueries({ queryKey: getGetFurnitureOrdersQueryKey() }); qc.invalidateQueries({ queryKey: getGetFurnitureMaterialsQueryKey() }); qc.invalidateQueries({ queryKey: getGetFurnitureOffcutsQueryKey() }); qc.invalidateQueries({ queryKey: getGetFurniturePurchaseListQueryKey() }); qc.invalidateQueries({ queryKey: getGetFurnitureAnalyticsQueryKey() }); notify(result.notificationStatus === 'disabled' ? 'Этап сохранён. Telegram-уведомления не настроены.' : result.notificationStatus === 'failed' ? 'Этап сохранён, но Telegram-уведомление не доставлено.' : 'Этап производства и уведомление сохранены.'); } });
  };
  const saveCutParts = () => saveParts.mutate({ orderId: activeId, data: { parts: currentParts } }, { onSuccess: () => { setParts([]); setActiveSheet(1); qc.invalidateQueries({ queryKey: getGetFurnitureOrderPartsQueryKey(activeId) }); qc.invalidateQueries({ queryKey: getGetFurnitureCutPlanQueryKey(activeId) }); qc.invalidateQueries({ queryKey: getGetFurnitureOffcutsQueryKey() }); notify('Карта деталей и резерв обрезков сохранены.'); } });
  const saveMeasure = () => { if (!measurement) return; saveMeasurement.mutate({ orderId: activeId, data: measurement }, { onSuccess: () => { qc.invalidateQueries({ queryKey: getGetFurnitureMeasurementQueryKey(activeId) }); notify('Чек-лист замера сохранён.'); } }); };
  const uploadMeasurementPhotos = async (files: FileList | null) => {
    if (!files || !activeId) return;
    setMeasurementPhotoError('');
    try {
      for (const file of Array.from(files)) {
        if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 10 * 1024 * 1024) {
          throw new Error('Выберите JPG, PNG или WebP размером до 10 МБ.');
        }
        const upload = await requestMeasurementPhoto.mutateAsync({
          orderId: activeId,
          data: { name: file.name, size: file.size, contentType: file.type },
        });
        const uploaded = await fetch(upload.uploadURL, {
          method: 'PUT',
          headers: { 'Content-Type': file.type },
          body: file,
        });
        if (!uploaded.ok) throw new Error('Хранилище отклонило файл. Попробуйте загрузить его ещё раз.');
        await attachMeasurementPhoto.mutateAsync({
          orderId: activeId,
          data: { objectPath: upload.objectPath },
        });
      }
      await qc.invalidateQueries({ queryKey: getGetFurnitureMeasurementQueryKey(activeId) });
      notify('Фотографии замера загружены и привязаны к заказу.');
    } catch (error) {
      setMeasurementPhotoError(error instanceof Error ? error.message : 'Не удалось загрузить фотографии.');
    }
  };
  const toggleInstallChecklist = (itemId: string, checked: boolean) => {
    if (!activeId || !installationChecklistQ.data) return;
    saveInstallationChecklist.mutate({
      orderId: activeId,
      data: {
        items: installationChecklistQ.data.items.map((item) =>
          item.id === itemId ? { ...item, checked } : item,
        ),
      },
    }, {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getGetFurnitureInstallationChecklistQueryKey(activeId) });
        notify('Чек-лист приёмки сохранён.');
      },
      onError: () => notify('Не удалось сохранить чек-лист приёмки.'),
    });
  };
  const addPart = () => setParts((p) => [...(p.length ? p : (partsQ.data ?? order?.parts ?? [])), { id: `part-${Date.now()}`, name: 'Новая деталь', widthMm: 400, heightMm: 600, quantity: 1, edgeMm: 0.4, grainDirection: 'vertical', canRotate: true }]);
  const currentParts = parts.length ? parts : (partsQ.data ?? order?.parts ?? []);
  const sheetArea = 2800 * 2070;
  const totalPartArea = currentParts.reduce((sum, p) => sum + p.widthMm * p.heightMm * p.quantity, 0);
  const sheetCount = cutPlanQ.data?.sheetCount ?? Math.max(1, Math.ceil(totalPartArea / sheetArea));
  const utilization = cutPlanQ.data?.utilizationPercent ?? Math.min(100, totalPartArea / (sheetCount * sheetArea) * 100);
  const waste = cutPlanQ.data?.wasteAreaMm2 ?? sheetCount * sheetArea - totalPartArea;
  const displayedSheet = Math.min(activeSheet, Math.max(sheetCount, 1));
  const sheetPlacements = (cutPlanQ.data?.placements ?? []).filter((placement) => placement.sheet === displayedSheet);
  const toggleMeasure = (key: keyof FurnitureMeasurement, value: boolean) => setMeasurement((m) => m ? { ...m, [key]: value } : m);
  const selectedMeasurement = measurement ?? measurementQ.data ?? order?.measurement ?? null;
  const activeProduction = productionQ.data ?? (order ? { orderId: order.id, productionStage: order.productionStage, plannedInstallDate: order.plannedInstallDate, prepaymentAmount: order.prepaymentAmount, balanceAmount: order.totalPrice - order.prepaymentAmount, technicianComment: order.technicianComment } : null);
  const updatePart = (id: string, key: keyof FurniturePart, value: string | number | boolean) => setParts((current) => (current.length ? current : [...(partsQ.data ?? order?.parts ?? [])]).map((p) => p.id === id ? { ...p, [key]: value } : p));
  const nextPrint = (kind: 'contract' | 'invoice' | 'route' | 'act') => {
    if (!order) return;
    setDocKind(kind);
    window.setTimeout(() => window.print(), 60);
  };
  const lowMaterials = materials.filter((m) => m.freeStock < m.minimumStock);
  const saveSupplier = () => {
    const materialId = Number(supplierDraft.materialId);
    if (!materialId || Number(supplierDraft.quantity) <= 0) return;
    createSupplier.mutate({ data: { materialId, quantity: Number(supplierDraft.quantity), note: supplierDraft.note } }, { onSuccess: () => { qc.invalidateQueries({ queryKey: getGetFurnitureSupplierRequestsQueryKey() }); qc.invalidateQueries({ queryKey: getGetFurnitureAnalyticsQueryKey() }); setSupplierDraft({ materialId: '', quantity: '1', note: '' }); notify('Черновик запроса сохранён. Поставщику не отправляли.'); } });
  };
  const registerOffcut = () => {
    const materialId = Number(offcutDraft.materialId);
    const widthMm = Number(offcutDraft.widthMm);
    const heightMm = Number(offcutDraft.heightMm);
    if (!materialId || widthMm < 1 || heightMm < 1) return;
    createOffcut.mutate({ data: { materialId, widthMm, heightMm } }, { onSuccess: () => {
      qc.invalidateQueries({ queryKey: getGetFurnitureOffcutsQueryKey() });
      setOffcutDraft((draft) => ({ ...draft, widthMm: '400', heightMm: '300' }));
      notify('Обрезок добавлен на склад.');
    } });
  };
  const cancelOrder = () => {
    if (!activeId || !window.confirm('Отменить заказ в демо-CRM? Зарезервированный материал будет возвращён в свободный остаток.')) return;
    updateOrder.mutate({ orderId: activeId, data: { status: 'cancelled', note: 'Заказ отменён в демонстрационном режиме.' } }, {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getGetFurnitureOrderQueryKey(activeId) });
        qc.invalidateQueries({ queryKey: getGetFurnitureOrdersQueryKey() });
        qc.invalidateQueries({ queryKey: getGetFurnitureMaterialsQueryKey() });
        qc.invalidateQueries({ queryKey: getGetFurnitureDashboardQueryKey() });
        qc.invalidateQueries({ queryKey: getGetFurnitureAnalyticsQueryKey() });
        notify('Заказ отменён, резерв снят.');
      },
    });
  };
  const navItems = [
    ['overview', 'Обзор', ChartNoAxesCombined],
    ['analytics', 'Аналитика и финансы', TrendingUp],
    ['orders', 'Заказы и этапы', ClipboardList],
    ['cutting', 'Раскрой деталей', Scissors],
    ['stock', 'Склад и закупки', Package],
    ['claims', 'Рекламации', CircleAlert],
    ['documents', 'Документы', FileText],
    ['audit', 'Журнал действий', ShieldCheck],
  ] as const;
  const visibleNavItems = navItems.filter(([key]) =>
    (key !== 'analytics' && key !== 'audit' || role === 'owner') &&
    (key !== 'cutting' || canOperateWorkshop),
  );
  const sectionTitles: Record<typeof section, string> = {
    overview: 'Пульс производства',
    analytics: 'Аналитика и финансы',
    orders: 'Заказы в работе',
    cutting: 'Карта раскроя',
    stock: 'Материалы и поставки',
    claims: 'Срочные рекламации',
    documents: 'Печать и документы',
    audit: 'Журнал действий',
  };

  return <main className="factory-suite">
    <aside className="suite-sidebar">
      <Link href="/" className="brand crm-brand" data-testid="link-customer-site"><span className="brand-mark"><Sofa size={20} /></span><span>Иртыш<span className="brand-light">мебель</span><small>цех · CRM</small></span></Link>
      <div className="suite-workshop-badge"><span>ОМ</span><div><b>Производство</b><small>Омск · демо-контур</small></div></div>
      <span className="suite-nav-label">Рабочие разделы</span>
      {visibleNavItems.map(([key, label, Icon]) => <button key={key} className={`suite-nav ${section === key ? 'active' : ''}`} onClick={() => setSection(key)} data-testid={`nav-${key}`}><Icon size={17}/>{label}{key === 'claims' && orders.reduce((n,o) => n + o.claims.filter(c => c.status === 'open').length, 0) > 0 && <b>{orders.reduce((n,o) => n + o.claims.filter(c => c.status === 'open').length, 0)}</b>}</button>)}
      <div className="suite-sidebar-foot"><ShieldCheck size={15}/><span>Защищённая сессия.<br/>Права проверяются сервером.</span></div>
    </aside>
    <section className="suite-main">
      <header className="suite-header"><div><span className="suite-crumb">Мастерская <ArrowRight size={13}/> {sectionTitles[section]}</span><h1>{sectionTitles[section]}</h1></div><div className="suite-session-tools"><span className="suite-role-badge"><ShieldCheck size={15}/>{roleName}</span><button type="button" onClick={() => void signOut({ redirectUrl: basePath || '/' })} data-testid="button-staff-signout"><LogOut size={15}/>Выйти</button></div></header>
      <div className="suite-role-note"><b>{roleName}</b><span>Сервер применяет права этой роли при каждом запросе.</span></div>
      {runtimeQ.data?.persistent === false && <div className="suite-memory-warning"><CircleAlert size={16}/><span><b>Хранение в памяти процесса.</b> Изменения могут исчезнуть после перезапуска сервера и не сохраняются постоянно.</span></div>}
      {runtimeQ.isError && <div className="suite-memory-warning"><CircleAlert size={16}/><span>Не удалось проверить режим хранения. Считайте данные временными и демонстрационными.</span></div>}
      {flash && <div className="suite-toast" role="status"><Check size={16}/>{flash}</div>}
      {(ordersQ.isLoading || materialsQ.isLoading) && <div className="suite-skeleton"><i/><i/><i/><i/></div>}
      {(ordersQ.isError || materialsQ.isError) && <Retry message="Не удалось загрузить рабочие данные." onRetry={() => { ordersQ.refetch(); materialsQ.refetch(); }}/>}
      {section === 'analytics' && <div className="suite-content suite-analytics-content"><Suspense fallback={<div className="suite-skeleton" role="status" aria-label="Загрузка аналитики"><i/><i/><i/></div>}><AnalyticsFinance
        data={analytics}
        period={analyticsPeriod}
        onPeriodChange={setAnalyticsPeriod}
        loading={analyticsQ.isLoading || analyticsQ.isFetching}
        error={analyticsQ.isError}
        updatedAt={analyticsQ.dataUpdatedAt}
        onRefresh={() => { void analyticsQ.refetch(); }}
        onRetry={() => { void analyticsQ.refetch(); }}
        onSupplierDraft={(materialId, quantity) => {
          setSupplierDraft({ materialId: String(materialId), quantity: String(Math.max(1, quantity)), note: 'Черновик по прогнозу нехватки на 14 дней.' });
          setSection('stock');
          notify('Позиция перенесена в форму черновика закупки.');
        }}
      /></Suspense></div>}
      {section === 'audit' && <div className="suite-content"><section className="suite-card"><div className="suite-card-head"><div><span className="suite-kicker">Доступно владельцу</span><h2>Последние изменения в рабочем контуре</h2></div><ShieldCheck size={18}/></div>{auditQ.isLoading ? <div className="suite-loading-bars"><i/><i/></div> : auditQ.isError ? <Retry message="Не удалось загрузить журнал действий." onRetry={() => void auditQ.refetch()} /> : auditQ.data?.length ? <div className="suite-audit-list">{auditQ.data.map((entry) => <article key={entry.id}><span className="suite-audit-role">{entry.actorRole === 'owner' ? 'Владелец' : entry.actorRole === 'manager' ? 'Менеджер' : 'Технолог'}</span><b>{entry.action} · {entry.resource}</b><small>{entry.resourceId ? `Запись ${entry.resourceId} · ` : ''}{new Date(entry.createdAt).toLocaleString('ru-RU')} · сотрудник …{entry.actorId.slice(-6)}</small></article>)}</div> : <div className="suite-empty">Изменений пока нет. Успешные действия сотрудников появятся здесь.</div>}</section></div>}
      {section === 'overview' && <div className="suite-content">
        <div className="suite-kpis">{[
          ['Заказов в работе', orders.filter(o => o.status !== 'completed').length, 'от заявки до монтажа'],
          ['Выручка за месяц', analytics ? fmt(analytics.monthlyRevenue) : '—', 'по закрытым операциям'],
          ['Средняя маржа', analytics ? `${analytics.averageMarginPercent.toFixed(1)}%` : '—', 'расчётная по заказам'],
          ['Загрузка раскроя', analytics ? `${analytics.cuttingLoadPercent.toFixed(1)}%` : '—', 'план цеха']
        ].map(([label,value,hint],i) => <article className={`suite-kpi tone-${i}`} key={String(label)}><span>{label}</span><b>{value}</b><small>{hint}</small></article>)}</div>
        <div className="suite-overview-grid"><section className="suite-card"><div className="suite-card-head"><div><span className="suite-kicker">Поток заказов</span><h2>Сейчас в производстве</h2></div><button onClick={() => setSection('orders')}>Все заказы <ArrowRight size={14}/></button></div><div className="suite-order-list">{orders.filter(o => o.status !== 'completed').slice(0,5).map(o => <button key={o.id} className="suite-order-line" onClick={() => {setOrderId(o.id);setSection('orders')}}><span><b>{o.orderNumber}</b><small>{o.productName}</small></span><span className="suite-stage-pill">{stageLabels[o.productionStage]}</span><strong>{fmt(o.totalPrice)}</strong></button>)}{!orders.length && <div className="suite-empty">Здесь появятся заказы после загрузки данных.</div>}</div></section>
          <section className="suite-card suite-cut-card"><div className="suite-card-head"><div><span className="suite-kicker">Складской сигнал</span><h2>Запас под контролем</h2></div><Package size={18}/></div><div className="stock-headline"><strong>{lowMaterials.length}</strong><span>позиций ниже минимума</span></div><div className="stock-alert-list">{lowMaterials.slice(0,4).map(m=><div key={m.id}><span>{m.name}</span><b>{m.stock} {m.unit}<small> минимум {m.minimumStock}</small></b></div>)}{!lowMaterials.length && <p>Критичных остатков не найдено.</p>}</div><button className="suite-action" onClick={() => setSection('stock')}>Открыть склад <ArrowRight size={14}/></button></section></div>
        {role === 'owner' && analytics && <section className="suite-card suite-costs"><div className="suite-card-head"><div><span className="suite-kicker">Экономика заказов</span><h2>Себестоимость и маржа</h2></div><span className="suite-small-tag">Синтетическая аналитика</span></div><div className="suite-cost-table"><div className="suite-cost-row suite-table-head"><span>Заказ</span><span>Материалы</span><span>Фурнитура</span><span>Работы</span><span>Маржа</span></div>{analytics.orderCosts.map(c=><div className="suite-cost-row" key={c.orderId}><span><b>{c.orderNumber}</b></span><span>{fmt(c.materials)}</span><span>{fmt(c.hardware)}</span><span>{fmt(c.piecework)}</span><strong>{c.marginPercent.toFixed(1)}%</strong></div>)}</div><div className="suite-reserved-value">Зарезервировано на складе <b>{fmt(analytics.reservedStockValue)}</b></div></section>}
      </div>}
      {section === 'orders' && <div className="suite-content">
        <div className="suite-list-toolbar"><label><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Найти заказ, изделие или клиента"/></label><span>{filteredOrders.length} заказов</span></div>
         <div className="suite-order-workarea"><section className="suite-card suite-orders-list">{filteredOrders.map(o=><button key={o.id} className={`suite-order-select ${activeId===o.id?'chosen':''}`} onClick={()=>{setOrderId(o.id);setParts([]);setMeasurement(null);setActiveSheet(1);setSelectedPartId(null)}}><span><b>{o.orderNumber}</b><small>{o.productName}</small></span><span className={`stage-tag ${o.status}`}>{o.status === 'completed'?'Завершён':o.status === 'cancelled'?'Отменён':o.status === 'new'?'Новая':stageLabels[o.productionStage]}</span><strong>{fmt(o.totalPrice)}</strong></button>)}</section>
        {order && <section className="suite-card suite-order-editor"><div className="suite-card-head"><div><span className="suite-kicker">{order.orderNumber} · {order.district}</span><h2>{order.productName}</h2><p>{order.summary}</p></div><button className="suite-icon-button" onClick={()=>nextPrint('contract')} title="Печать договора"><Printer size={17}/></button></div>
          <div className="suite-stage-flow">{stageFlow.map((s,i)=><button key={s} className={`${activeProduction?.productionStage === s ? 'current' : stageFlow.indexOf(activeProduction?.productionStage ?? 'measure_project') > i ? 'done' : ''}`} onClick={()=>saveStage(s)}><i>{stageFlow.indexOf(activeProduction?.productionStage ?? 'measure_project')>i?<Check size={12}/>:String(i+1).padStart(2,'0')}</i><span>{stageLabels[s]}</span></button>)}</div>
          <div className="suite-fields-row"><label>Плановый монтаж<input type="date" value={activeProduction?.plannedInstallDate?.slice(0,10) ?? ''} onChange={e=>updateProduction.mutate({orderId:activeId,data:{plannedInstallDate:e.target.value || null}},{onSuccess:()=>{qc.invalidateQueries({queryKey:getGetFurnitureProductionQueryKey(activeId)});notify('Дата монтажа обновлена.')}})}/></label><div className="suite-payment"><span>Предоплата / остаток</span><b>{fmt(activeProduction?.prepaymentAmount ?? 0)} <small>/</small> {fmt(activeProduction?.balanceAmount ?? order.totalPrice - (activeProduction?.prepaymentAmount ?? 0))}</b><small>Показатели для учёта · без приёма оплаты</small></div></div>
          <label className="suite-wide-field">Комментарий технолога, безопасный для трекера<textarea defaultValue={activeProduction?.technicianComment ?? ''} placeholder="Только производственная информация без контактов и адреса" onBlur={e=>updateProduction.mutate({orderId:activeId,data:{technicianComment:e.target.value}},{onSuccess:()=>{qc.invalidateQueries({queryKey:getGetFurnitureProductionQueryKey(activeId)});notify('Комментарий сохранён.')}})}/></label>
           <div className="suite-inline-actions"><button onClick={()=>setSection('cutting')}><Scissors size={15}/>Карта раскроя</button><button onClick={()=>setSection('documents')}><FileText size={15}/>Документы</button><button onClick={()=>setSection('claims')}><CircleAlert size={15}/>Рекламация</button>{order.status !== 'completed' && order.status !== 'cancelled' && <button className="suite-cancel-order" onClick={cancelOrder} disabled={updateOrder.isPending}>Отменить демо-заказ</button>}{order.status === 'cancelled' && <span className="suite-cancelled-tag">Заказ отменён · резерв снят</span>}</div>
        </section>}
        {!order && !ordersQ.isLoading && <div className="suite-empty">Нет доступных заказов. Заказ можно создать через публичную витрину.</div>}</div>
        {order && selectedMeasurement && <section className="suite-card suite-measurement"><div className="suite-card-head"><div><span className="suite-kicker">Выезд и объект</span><h2>Чек-лист замера</h2><p>Сохраните проверки и фотографии помещения в карточке заказа.</p></div><button className="suite-save" disabled={saveMeasurement.isPending} onClick={saveMeasure}><Save size={14}/>Сохранить</button></div><div className="suite-check-grid">{([['corners90','Углы 90°'],['gasRiser','Газовый стояк'],['waterOutlets','Выводы воды'],['ventilation','Вентиляция'],['freightElevator','Грузовой лифт']] as const).map(([key,label])=><label key={key}><input type="checkbox" checked={measurement?.[key] ?? selectedMeasurement[key]} onChange={e=>setMeasurement(m=>({...selectedMeasurement,...m,[key]:e.target.checked}))}/>{label}</label>)}<label>Материал стен<select value={measurement?.wallMaterial ?? selectedMeasurement.wallMaterial} onChange={e=>setMeasurement(m=>({...selectedMeasurement,...m,wallMaterial:e.target.value as FurnitureMeasurement['wallMaterial']}))}><option value="">Не указан</option><option value="concrete">Бетон</option><option value="brick">Кирпич</option><option value="drywall">Гипсокартон</option><option value="other">Другое</option></select></label><label>Этаж<input type="number" min="1" value={measurement?.floor ?? selectedMeasurement.floor ?? ''} onChange={e=>setMeasurement(m=>({...selectedMeasurement,...m,floor:e.target.value ? Number(e.target.value) : null}))}/></label></div><textarea className="suite-measure-notes" value={measurement?.notes ?? selectedMeasurement.notes} onChange={e=>setMeasurement(m=>({...selectedMeasurement,...m,notes:e.target.value}))} placeholder="Заметки к замеру"/><div className="suite-photo-upload"><div><b>Фотографии замера</b><small>Приватное хранилище · JPG, PNG или WebP · до 10 МБ</small></div><label className="suite-small-button">{requestMeasurementPhoto.isPending || attachMeasurementPhoto.isPending ? 'Загрузка…' : 'Снять или выбрать фото'}<input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" multiple disabled={requestMeasurementPhoto.isPending || attachMeasurementPhoto.isPending} onChange={e=>{void uploadMeasurementPhotos(e.currentTarget.files);e.currentTarget.value='';}} /></label></div>{measurementPhotoError && <p className="suite-photo-error" role="alert">{measurementPhotoError}</p>}<div className="suite-photo-grid">{(selectedMeasurement.photos ?? []).map((path)=>{const photoId=path.split('/').at(-1);return photoId?<img key={path} src={`${basePath}/api/furniture/orders/${activeId}/measurement/photos/${photoId}`} alt={`Фотография замера заказа ${order.orderNumber}`} loading="lazy"/>:null;})}</div></section>}
        {order && <section className="suite-card suite-measurement"><div className="suite-card-head"><div><span className="suite-kicker">После монтажа</span><h2>Приёмка изделия</h2><p>Менеджер видит выполнение каждого пункта; технолог и владелец могут отмечать этапы.</p></div><span className="suite-small-tag">{installationChecklistQ.data?.items.filter((item)=>item.checked).length ?? 0} / {installationChecklistQ.data?.items.length ?? 0}</span></div>{installationChecklistQ.isError ? <Retry message="Не удалось загрузить чек-лист приёмки." onRetry={()=>void installationChecklistQ.refetch()}/> : <div className="suite-install-checklist">{(installationChecklistQ.data?.items ?? []).map((item)=><label key={item.id}><input type="checkbox" checked={item.checked} disabled={!canOperateWorkshop || saveInstallationChecklist.isPending} onChange={(event)=>toggleInstallChecklist(item.id,event.target.checked)}/><span>{item.label}</span>{item.checkedAt&&<small>{new Date(item.checkedAt).toLocaleDateString('ru-RU')}</small>}</label>)}{installationChecklistQ.isLoading&&<span>Загружаем список…</span>}</div>}{saveInstallationChecklist.isError&&<p className="suite-photo-error" role="alert">Изменения не сохранены. Повторите попытку.</p>}</section>}
        {order && <section className="suite-card suite-measurement"><div className="suite-card-head"><div><span className="suite-kicker">Работы и начисления</span><h2>Труд по этапам и мастерам</h2></div><Wrench size={18}/></div>{laborQ.isLoading || laborRatesQ.isLoading ? <div className="suite-loading-bars"><i/><i/></div> : <><div className="suite-labor-table"><div className="suite-labor-row suite-table-head"><span>Этап</span><span>Мастер</span><span>Объём</span><span>Тариф</span><span>Сумма</span></div>{(laborQ.data ?? order.labor).map(line=><div className="suite-labor-row" key={line.id}><span>{line.stage === 'measurement' ? 'Замер и проект' : line.stage === 'cutting' ? 'Раскрой' : line.stage === 'edging' ? 'Кромление' : line.stage === 'assembly' ? 'Сборка' : 'Монтаж'}</span><b>{line.master}</b><span>{line.quantity}</span><span>{fmt(line.ratePerUnit)}</span><strong>{fmt(line.amount)}</strong></div>)}</div><div className="suite-rate-edit"><b>Ставки по умолчанию</b>{(laborRatesQ.data ?? []).map(rate=><div key={`${rate.stage}-${rate.master}`}><span>{rate.stage === 'measurement' ? 'Замер и проект' : rate.stage === 'cutting' ? 'Раскрой' : rate.stage === 'edging' ? 'Кромление' : rate.stage === 'assembly' ? 'Сборка' : 'Монтаж'} · {rate.unit}</span><input type="text" aria-label={`Мастер ${rate.stage}`} defaultValue={rate.master} onBlur={e=>{if(e.target.value.trim()!==rate.master) updateLaborRate.mutate({stage:rate.stage,data:{master:e.target.value.trim()}},{onSuccess:()=>{qc.invalidateQueries({queryKey:getGetFurnitureLaborRatesQueryKey()});notify('Ставка мастера обновлена.')}})}}/><input type="number" aria-label={`Тариф ${rate.stage}`} defaultValue={rate.ratePerUnit} onBlur={e=>{if(Number(e.target.value)!==rate.ratePerUnit) updateLaborRate.mutate({stage:rate.stage,data:{ratePerUnit:Number(e.target.value)}},{onSuccess:()=>{qc.invalidateQueries({queryKey:getGetFurnitureLaborRatesQueryKey()});notify('Тариф обновлён.')}})}}/><b>{fmt(rate.ratePerUnit)} / {rate.unit}</b></div>)}</div></>}</section>}
      </div>}
      {section === 'cutting' && <div className="suite-content">
         <div className="suite-cut-heading"><div><span className="suite-kicker">Формат листа · 2800 × 2070 мм</span><h2>{order ? `${order.orderNumber} · ${order.productName}` : 'Выберите заказ для редактирования карты'}</h2><p>Редактор деталей и предварительный просмотр размещения на листе.</p></div><div className="suite-inline-actions"><a className="suite-small-button" href={activeId ? `/api/furniture/orders/${activeId}/parts.csv` : undefined}>CSV-спецификация</a><button className="suite-small-button" disabled={!activeId} onClick={()=>window.open(`/api/furniture/orders/${activeId}/labels`, '_blank', 'noopener,noreferrer')}><Printer size={14}/>Этикетки</button><button className="suite-primary" onClick={addPart} disabled={!activeId}><Plus size={15}/>Добавить деталь</button></div></div>
        <div className="suite-cut-summary"><div><span>Листов</span><b>{currentParts.length ? sheetCount : 0}</b></div><div><span>Использование листа</span><b>{currentParts.length ? `${utilization.toFixed(1)}%` : '—'}</b></div><div><span>Отходы</span><b>{currentParts.length ? `${(waste/1e6).toFixed(2)} м²` : '—'}</b></div><div><span>КИМ</span><b>{currentParts.length ? `${utilization.toFixed(1)}%` : '—'}</b></div></div>
        <div className="suite-cut-layout"><section className="suite-card suite-parts-card"><div className="suite-card-head"><div><span className="suite-kicker">Спецификация деталей</span><h2>{currentParts.length} позиций</h2></div><button className="suite-save" onClick={saveCutParts} disabled={saveParts.isPending}><Save size={14}/>Сохранить карту</button></div>
          {partsQ.isLoading ? <div className="suite-loading-bars"><i/><i/><i/></div> : currentParts.length ? <><p className="mobile-table-scroll-hint">Прокрутите таблицу вправо →</p><div className="suite-parts-table"><div className="suite-part-row suite-table-head"><span>Название</span><span>Размер, мм</span><span>Кол.</span><span>Кромка</span><span>Текстура</span><span>Поворот</span></div>{currentParts.map(p=><div className="suite-part-row" key={p.id}><input aria-label="Название детали" value={p.name} onChange={e=>updatePart(p.id,'name',e.target.value)}/><div><input aria-label="Ширина детали" type="number" min="1" max="2800" value={p.widthMm} onChange={e=>updatePart(p.id,'widthMm',Number(e.target.value))}/><span>×</span><input aria-label="Высота детали" type="number" min="1" max="2070" value={p.heightMm} onChange={e=>updatePart(p.id,'heightMm',Number(e.target.value))}/></div><input aria-label="Количество" type="number" min="1" value={p.quantity} onChange={e=>updatePart(p.id,'quantity',Number(e.target.value))}/><select aria-label="Кромка" value={p.edgeMm} onChange={e=>updatePart(p.id,'edgeMm',Number(e.target.value))}><option value="0">Без</option><option value="0.4">0,4 мм</option><option value="2">2 мм</option></select><select aria-label="Направление волокон" value={p.grainDirection} onChange={e=>updatePart(p.id,'grainDirection',e.target.value)}><option value="vertical">Вертикально</option><option value="horizontal">Горизонтально</option><option value="none">Без направления</option></select><input type="checkbox" checked={p.canRotate} onChange={e=>updatePart(p.id,'canRotate',e.target.checked)} aria-label="Разрешить поворот"/></div>)}</div></> : <div className="suite-empty">Для этого заказа пока нет деталей. Добавьте первую позицию.</div>}
        </section><section className="suite-card suite-sheet-card">
          <div className="suite-card-head"><div><span className="suite-kicker">Карта оптимизации</span><h2>Лист {displayedSheet} из {sheetCount}</h2></div><span className="suite-small-tag">{utilization.toFixed(1)}% КИМ</span></div>
          <div className="sheet-pagination"><button type="button" onClick={() => setActiveSheet((sheet) => Math.max(1, sheet - 1))} disabled={displayedSheet <= 1}>Предыдущий</button><span>Показан реальный раскрой из 2800 × 2070 мм</span><button type="button" onClick={() => setActiveSheet((sheet) => Math.min(sheetCount, sheet + 1))} disabled={displayedSheet >= sheetCount}>Следующий</button></div>
          <div className="sheet-visual"><div className="sheet-mm-label top">2800 мм</div><div className="sheet-mm-label side">2070 мм</div>
            <svg viewBox="0 0 280 207" role="img" aria-label={`Карта раскроя, лист ${displayedSheet} из ${sheetCount}`}>
              <rect x="0.5" y="0.5" width="279" height="206" fill="#f6f1e7" stroke="#9caa9a"/>
              {sheetPlacements.map((placement) => {
                const partId = placement.partId.replace(/-\d+$/, "");
                const colorIndex = currentParts.findIndex((part) => part.id === partId);
                const x = placement.x / 10;
                const y = placement.y / 10;
                const width = placement.widthMm / 10;
                const height = placement.heightMm / 10;
                const isSelected = selectedPartId === partId;
                const part = currentParts.find((item) => item.id === partId);
                const edgeColor = part?.edgeMm === 2 ? "#a44e38" : part?.edgeMm === 0.4 ? "#b08b37" : null;
                return <g key={placement.partId} role="button" tabIndex={0} aria-label={`${placement.name}, ${placement.widthMm} на ${placement.heightMm} мм${placement.rotated ? ', поворот' : ''}`} onClick={() => setSelectedPartId(partId)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') setSelectedPartId(partId); }}>
                  <title>{placement.name} — {placement.widthMm}×{placement.heightMm} мм{part?.edgeMm ? ` · кромка ${part.edgeMm} мм` : ""}</title>
                  <rect x={x} y={y} width={width} height={height} rx="1" fill={colorIndex % 3 === 0 ? '#d8c5a6' : colorIndex % 3 === 1 ? '#bec8b6' : '#dfc1ae'} stroke={isSelected ? '#9c5539' : '#766a5d'} strokeWidth={isSelected ? '2' : '.7'}/>
                  {edgeColor && <rect x={x + 0.8} y={y + 0.8} width={Math.max(0, width - 1.6)} height={Math.max(0, height - 1.6)} fill="none" stroke={edgeColor} strokeWidth="1.1" pointerEvents="none"/>}
                  {width > 25 && height > 13 && <text x={x + 2} y={y + 5} fontSize="2.9" fill="#423b32" pointerEvents="none"><tspan x={x + 2} textLength={Math.min(width - 4, 28)} lengthAdjust="spacingAndGlyphs">{placement.name.slice(0, 16)}</tspan><tspan x={x + 2} dy="4.2" fontSize="2.6" textLength={Math.min(width - 4, 28)} lengthAdjust="spacingAndGlyphs">{placement.widthMm}×{placement.heightMm} мм</tspan></text>}
                </g>;
              })}
            </svg>
          </div>
          <div className="suite-edge-legend" aria-label="Условные обозначения кромки"><span><i className="edge-pvc"/>Кромка ПВХ 2 мм</span><span><i className="edge-thin"/>Кромка 0.4 мм</span></div>
          <p className="sheet-note">{parts.length ? 'Изменения ещё не сохранены. Сохраните карту деталей, чтобы пересчитать раскладку.' : `${sheetPlacements.length} деталей на листе · отходы по карте: ${(waste / 1e6).toFixed(2)} м²`}</p>
           {(cutPlanQ.data?.offcutPlacements?.length ?? 0) > 0 && <div className="offcut-plan-summary"><b>Подходящие обрезки пойдут первыми</b>{cutPlanQ.data?.offcutPlacements.map((placement)=><span key={placement.partId}>{placement.name} · {placement.widthMm}×{placement.heightMm} мм · обрезок #{placement.offcutId}</span>)}</div>}
        </section></div>
      </div>}
      {section === 'stock' && <div className="suite-content"><div className="suite-stock-summary"><article><span>Позиции</span><b>{materials.length}</b></article><article><span>Ниже минимума</span><b className="warn">{lowMaterials.length}</b></article><article><span>Зарезервированная стоимость</span><b>{analytics ? fmt(analytics.reservedStockValue) : '—'}</b></article></div><section className="suite-card"><div className="suite-card-head"><div><span className="suite-kicker">Доступно для производства</span><h2>Остатки материалов</h2></div></div><div className="suite-inventory-table"><div className="suite-inventory-row suite-table-head"><span>Материал</span><span>На руках</span><span>Резерв</span><span>Свободно</span><span>Минимум</span><span>Действие</span></div>{materials.map(m=><div className="suite-inventory-row" key={m.id}><span><b>{materialDisplayName(m.name,m.brand)}</b><small>{materialDisplaySubtitle(m.name,m.brand,m.category)}</small></span><b>{m.stock} {m.unit}</b><span>{m.reservedStock} {m.unit}</span><strong>{m.freeStock} {m.unit}</strong><span className={m.freeStock<m.minimumStock?'warn':''}>{m.minimumStock} {m.unit}</span><button className="suite-small-button" onClick={()=>setSupplierDraft(s=>({...s,materialId:String(m.id),quantity:String(Math.max(1,m.minimumStock-m.freeStock))}))}>Запросить</button></div>)}</div></section>
        <section className="suite-card"><div className="suite-card-head"><div><span className="suite-kicker">Планирование закупки</span><h2>Позиции с дефицитом</h2></div><span>{purchaseListQ.data?.length ?? 0} материалов</span></div>{purchaseListQ.data?.length ? purchaseListQ.data.map((need)=><div className="supplier-request" key={need.materialId}><span><b>{need.materialName}</b><small>{need.category} · заказы: {need.orderNumbers.join(', ')}</small></span><strong>Купить {need.quantity} {need.unit}</strong><button className="suite-small-button" onClick={()=>setSupplierDraft({materialId:String(need.materialId),quantity:String(need.quantity),note:`Дефицит по заказам: ${need.orderNumbers.join(', ')}`})}>В черновик</button></div>) : <p className="suite-empty">По активным заказам дефицита нет.</p>}</section>
        {order && <section className="suite-card"><div className="suite-card-head"><div><span className="suite-kicker">Наличие по выбранному заказу</span><h2>Материалы в заказе</h2></div></div>{materialStatusQ.data?.length ? materialStatusQ.data.map((row)=><div className="supplier-request" key={row.materialId}><span><b>{row.materialName}</b><small>{row.state === 'reserved' ? 'Зарезервировано' : row.state === 'to_purchase' ? `Требуется закупка · дефицит ${row.shortage ?? 0} ${row.unit}` : 'На складе'} · свободно {row.freeStock} {row.unit}</small></span><strong>{row.quantity} {row.unit}</strong></div>) : <p className="suite-empty">В конфигурации заказа нет материалов.</p>}</section>}
        <section className="suite-card"><div className="suite-card-head"><div><span className="suite-kicker">Повторное использование материала</span><h2>Деловые обрезки</h2></div><span>{offcutsQ.data?.filter((item)=>item.state==='available').length ?? 0} свободно</span></div><div className="supplier-fields"><label>Материал<select value={offcutDraft.materialId} onChange={e=>setOffcutDraft({...offcutDraft,materialId:e.target.value})}><option value="">Выберите материал</option>{materials.filter((material)=>material.category==='board').map((material)=><option key={material.id} value={material.id}>{material.name}</option>)}</select></label><label>Ширина, мм<input type="number" min="1" max="2800" value={offcutDraft.widthMm} onChange={e=>setOffcutDraft({...offcutDraft,widthMm:e.target.value})}/></label><label>Высота, мм<input type="number" min="1" max="2070" value={offcutDraft.heightMm} onChange={e=>setOffcutDraft({...offcutDraft,heightMm:e.target.value})}/></label><button className="suite-primary" disabled={!offcutDraft.materialId||createOffcut.isPending} onClick={registerOffcut}><Plus size={14}/>Добавить обрезок</button></div>{offcutsQ.data?.length ? offcutsQ.data.map((offcut)=><div className="supplier-request" key={offcut.id}><span><b>{offcut.materialName}</b><small>#{offcut.id} · {offcut.state==='available'?'Свободен':offcut.state==='reserved'?`Зарезервирован за заказом ${offcut.reservedOrderId}`:'Израсходован'}</small></span><strong>{offcut.widthMm} × {offcut.heightMm} мм</strong></div>) : <p className="suite-empty">Обрезков пока нет.</p>}</section>
        <div className="suite-stock-bottom"><section className="suite-card supplier-create"><div className="suite-card-head"><div><span className="suite-kicker">Только черновик</span><h2>Запрос поставщику</h2></div></div><label>Материал<select value={supplierDraft.materialId} onChange={e=>setSupplierDraft({...supplierDraft,materialId:e.target.value})}><option value="">Выберите материал</option>{materials.map(m=><option value={m.id} key={m.id}>{materialDisplayName(m.name,m.brand)}</option>)}</select></label><div className="supplier-fields"><label>Количество<input type="number" min="1" value={supplierDraft.quantity} onChange={e=>setSupplierDraft({...supplierDraft,quantity:e.target.value})}/></label><label>Примечание<input value={supplierDraft.note} onChange={e=>setSupplierDraft({...supplierDraft,note:e.target.value})} placeholder="Например: ближайшая поставка"/></label></div><button className="suite-primary" onClick={saveSupplier} disabled={!supplierDraft.materialId||createSupplier.isPending}><Save size={14}/>Сохранить черновик</button><p>Ничего не отправляется по почте или поставщику.</p></section><section className="suite-card"><div className="suite-card-head"><div><span className="suite-kicker">Очередь</span><h2>Черновики запросов</h2></div></div>{suppliersQ.data?.length ? suppliersQ.data.map(r=><div className="supplier-request" key={r.id}><span><b>{r.materialName}</b><small>{r.createdAt.slice(0,10)} · {r.state}</small></span><strong>{r.quantity}</strong></div>) : <div className="suite-empty">Сохранённых черновиков пока нет.</div>}</section></div>
      </div>}
      {section === 'claims' && <div className="suite-content"><div className="suite-claim-grid"><section className="suite-card"><div className="suite-card-head"><div><span className="suite-kicker">Контроль качества</span><h2>Открытые рекламации</h2></div><CircleAlert size={18}/></div>{orders.flatMap(o=>o.claims.filter(c=>c.status==='open').map(c=>({o,c}))).length ? orders.flatMap(o=>o.claims.filter(c=>c.status==='open').map(c=>({o,c}))).map(({o,c})=><article className="suite-claim" key={c.id}><span className="claim-priority">ОТКРЫТА</span><b>{c.partName}</b><p>{c.reason}</p><small>{o.orderNumber} · {o.productName} · {c.createdAt.slice(0,10)}</small><button onClick={()=>{setOrderId(o.id);setSection('orders')}}>Открыть заказ <ArrowRight size={13}/></button></article>) : <div className="suite-empty">Открытых рекламаций нет. Хорошая смена.</div>}</section>
        <section className="suite-card"><div className="suite-card-head"><div><span className="suite-kicker">Новая запись</span><h2>Зафиксировать проблему</h2></div></div><label>Заказ<select value={orderId ?? ''} onChange={e=>setOrderId(Number(e.target.value))}><option value="">Выберите заказ</option>{orders.map(o=><option key={o.id} value={o.id}>{o.orderNumber} · {o.productName}</option>)}</select></label><label>Деталь / узел<input value={claim.partName} onChange={e=>setClaim({...claim,partName:e.target.value})} placeholder="Фасад 02"/></label><label>Описание<textarea value={claim.reason} onChange={e=>setClaim({...claim,reason:e.target.value})} placeholder="Что требуется исправить?"/></label><label>Оценка потерь, ₽<input type="number" min="0" step="100" value={claim.estimatedLoss} onChange={e=>setClaim({...claim,estimatedLoss:Number(e.target.value)})} data-testid="input-claim-estimated-loss"/></label><label>Ответственный<select value={claim.responsibleMaster} onChange={e=>setClaim({...claim,responsibleMaster:e.target.value})} data-testid="select-claim-responsible"><option value="">Не указан</option>{[...new Set((laborRatesQ.data ?? []).map(rate=>rate.master))].map(master=><option key={master} value={master}>{master}</option>)}</select></label><button className="suite-primary" disabled={!orderId||claim.partName.trim().length<1||claim.reason.trim().length<4||createClaim.isPending} onClick={()=>createClaim.mutate({orderId:orderId!,data:claim},{onSuccess:()=>{qc.invalidateQueries({queryKey:getGetFurnitureOrderQueryKey(orderId!)});qc.invalidateQueries({queryKey:getGetFurnitureOrdersQueryKey()});qc.invalidateQueries({queryKey:getGetFurnitureAnalyticsQueryKey()});setClaim({partName:'',reason:'',estimatedLoss:0,responsibleMaster:''});notify('Рекламация добавлена в заказ.')}})}><PlusCircle size={14}/>Добавить рекламацию</button></section></div></div>}
      {section === 'documents' && <div className="suite-content"><div className="suite-doc-layout"><section className="suite-card"><div className="suite-card-head"><div><span className="suite-kicker">Печать</span><h2>Комплект производственных документов</h2><p>Шаблоны с демонстрационными реквизитами и без реального платежа.</p></div><Printer size={19}/></div><label className="doc-order-select">Заказ для печати<select value={orderId ?? ''} onChange={e=>setOrderId(Number(e.target.value))}><option value="">Выберите заказ</option>{orders.map(o=><option key={o.id} value={o.id}>{o.orderNumber} · {o.productName}</option>)}</select></label><div className="suite-doc-buttons"><button onClick={()=>nextPrint('contract')} disabled={!order}><FileText size={17}/><span><b>Договор + спецификация</b><small>Состав, стоимость и подписи</small></span><Printer size={15}/></button><button onClick={()=>nextPrint('invoice')} disabled={!order}><ClipboardCheck size={17}/><span><b>Счёт на предоплату 50%</b><small>Демо-счёт · без оплаты</small></span><Printer size={15}/></button><button onClick={()=>nextPrint('route')} disabled={!order}><Wrench size={17}/><span><b>Маршрутный лист цеха</b><small>Операции, мастер, контроль</small></span><Printer size={15}/></button><button onClick={()=>nextPrint('act')} disabled={!order}><Check size={17}/><span><b>Акт приёмки</b><small>Демо-шаблон передачи изделия</small></span><Printer size={15}/></button></div></section><aside className="suite-doc-warning"><CircleAlert size={21}/><b>Только макеты</b><p>Нет реальных реквизитов, QR-кода оплаты, платёжной ссылки или юридической силы. Любой QR и данные документа должны быть явно помечены как демонстрационные.</p><span>Для печати используйте системный диалог браузера.</span></aside></div>
        {order && <article className="suite-print"><header><b>ИртышМебель Про · ДЕМО-ДОКУМЕНТ</b><span>Синтетические данные · не оферта · без юридической силы</span></header><h1 className="suite-print-title">{docKind === 'contract' ? 'Договор и спецификация' : docKind === 'invoice' ? 'Счёт на предоплату 50%' : docKind === 'route' ? 'Маршрутный лист цеха' : 'Акт приёмки'}</h1><p>Заказ {order.orderNumber} · {order.productName}</p>{docKind === 'route' ? <><p>Этап производства: {activeProduction ? stageLabels[activeProduction.productionStage] : stageLabels[order.productionStage]}</p><p>Плановый монтаж: {fmtDateShort(activeProduction?.plannedInstallDate)}</p><p>Замер и проект __________ Раскрой __________ Кромление __________</p><p>Сборка __________ Контроль __________ Установка __________</p>{(laborQ.data ?? order.labor).map(line=><p key={line.id}>{line.stage} · {line.master} · {line.quantity} · {fmt(line.amount)}</p>)}</> : docKind === 'act' ? <><p>Изделие передано заказчику в демонстрационном сценарии.</p><p>Комплектность: {order.summary}</p><p>Замечания: __________________________________________________</p><p>Заказчик __________ Исполнитель __________ Дата __________</p></> : <><p>{order.summary}</p><table><tbody><tr><th>Описание</th><th>Размер / кол-во</th><th>Сумма</th></tr>{(order.parts?.length ? order.parts : [{id:'whole',name:order.productName,widthMm:order.configuration.widthMm,heightMm:order.configuration.depthMm,quantity:1}]).map((part)=><tr key={part.id}><td>{part.name}</td><td>{part.widthMm} × {part.heightMm} мм · {part.quantity}</td><td>{fmt(order.totalPrice/Math.max(1,order.parts?.length??1))}</td></tr>)}</tbody></table>{docKind === 'contract' && <><h2>Схема изделия · размеры в мм</h2><svg className="suite-print-sketch" viewBox="0 0 600 160" role="img" aria-label={`Схема изделия ${order.configuration.widthMm} на ${order.configuration.depthMm} миллиметров`}><rect x="100" y="30" width="400" height="70" rx="3" fill="#e8e0d2" stroke="#4d5b50" strokeWidth="3"/><line x1="100" y1="125" x2="500" y2="125" stroke="#9a6241" strokeWidth="2"/><path d="M100 118v14M500 118v14" stroke="#9a6241" strokeWidth="2"/><text x="300" y="148" textAnchor="middle">{order.configuration.widthMm} мм · ширина</text><text x="300" y="72" textAnchor="middle">{order.productName}</text><text x="525" y="72">{order.configuration.depthMm} мм глубина</text></svg><h2>График оплаты · демонстрационный</h2><table><tbody><tr><th>Этап</th><th>Доля</th><th>Сумма</th></tr><tr><td>Предоплата</td><td>50%</td><td>{fmt(Math.round(order.totalPrice*.5))}</td></tr><tr><td>Перед отгрузкой</td><td>40%</td><td>{fmt(Math.round(order.totalPrice*.4))}</td></tr><tr><td>После монтажа</td><td>10%</td><td>{fmt(order.totalPrice-Math.round(order.totalPrice*.5)-Math.round(order.totalPrice*.4))}</td></tr></tbody></table><p>Материалы: {order.configuration.materialIds.map((id)=>materials.find((material)=>material.id===id)?.name).filter(Boolean).join(', ') || 'не выбраны'}.</p></>}{docKind === 'invoice' ? <><h2 className="suite-print-amount">К оплате по демонстрационному счёту: {fmt(order.totalPrice * .5)} (50%)</h2><p>Демо-реквизиты отсутствуют. Не переводите деньги. QR-оплата недоступна.</p></> : <><h2>Стоимость по спецификации: {fmt(order.totalPrice)}</h2><p>Подписи / отметки: __________________________________________________</p></>}</>}<footer>Макет документа — не имеет юридической силы. Все данные синтетические.</footer></article>}
      </div>}
    </section>
  </main>;
}

function PublicTracker() {
  const initialToken = new URLSearchParams(window.location.search).get('token') ?? '';
  const authQ = useGetFurnitureAuthSession({ query: { queryKey: getGetFurnitureAuthSessionQueryKey() } });
  const [entry, setEntry] = useState(initialToken);
  const [queryValue, setQueryValue] = useState(initialToken);
  const [submitted, setSubmitted] = useState(Boolean(initialToken));
  const isDemo = authQ.data?.publicDemo ?? false;
  const usesToken = !isDemo || queryValue.length >= 32;
  const trackParams = usesToken ? { token: queryValue } : { contractNumber: queryValue };
  const trackQ = useTrackFurnitureOrder(trackParams, { query: { enabled: submitted && !!queryValue, queryKey: getTrackFurnitureOrderQueryKey(trackParams) } });
  const labels: Record<FurnitureProductionStage, string> = { measure_project: 'Замер и проект', materials: 'Подготовка материалов', cutting: 'Раскрой деталей', assembly_check: 'Сборка и контроль', delivery_install: 'Доставка и установка' };
  const stages: FurnitureProductionStage[] = ['measure_project','materials','cutting','assembly_check','delivery_install'];
  const submit = (e: React.FormEvent) => { e.preventDefault(); if (!entry.trim()) return; setQueryValue(entry.trim()); setSubmitted(true); };
  const chooseDemo = (number: string) => { setEntry(number); setQueryValue(number); setSubmitted(true); };
  const order = trackQ.data;
  return <main className="track-page"><header className="track-header"><Link href="/" className="brand"><span className="brand-mark"><Sofa size={20}/></span><span>Иртыш<span className="brand-light">мебель</span><small>производство в Омске</small></span></Link><Link href="/" className="track-home">Витрина <ArrowUpRight size={15}/></Link></header><section className="track-hero"><span className="suite-kicker">КЛИЕНТСКИЙ ТРЕКЕР · ОМСК</span><h1>Ваш заказ.<br/><em>На каждом этапе.</em></h1><p>Введите номер договора или заказа, чтобы увидеть статус производства и запланированный монтаж.</p><form className="track-lookup" onSubmit={submit}><label htmlFor="track-number">Номер заказа или договора</label><div><input id="track-number" value={entry} onChange={e=>setEntry(e.target.value)} placeholder="Например, ИМ-2026-041" autoComplete="off"/><button type="submit" disabled={!entry.trim()||trackQ.isFetching}>Проверить <ArrowRight size={15}/></button></div></form><div className="track-demo-numbers"><span>Демо-договоры для проверки</span>{['ИМ-2026-041','ИМ-2026-042','ИМ-2026-043'].map(number=><button type="button" key={number} onClick={()=>chooseDemo(number)}>{number}</button>)}</div></section>
    {trackQ.isFetching && <section className="track-result"><div className="track-skeleton"/><div className="track-skeleton short"/></section>}
    {trackQ.isError && submitted && <section className="track-error"><CircleAlert size={18}/><div><b>Не удалось найти заказ</b><p>Проверьте номер и попробуйте ещё раз. Здесь отображаются только статусы, без личных данных.</p></div><button onClick={()=>trackQ.refetch()}>Повторить</button></section>}
    {order && <section className="track-result"><div className="track-result-head"><div><span className="suite-kicker">{order.orderNumber} · {order.status === 'completed' ? 'Сдача акта' : 'Заказ в работе'}</span><h2>{order.productName}</h2><p>{order.summary}</p></div><div className="track-updated">Обновлено<br/><b>{new Date(order.updatedAt).toLocaleDateString('ru-RU')}</b></div></div><div className="track-timeline">{stages.map((s,i)=>{const current=stages.indexOf(order.productionStage);return <div className={`track-step ${i<current?'done':''} ${i===current?'active':''}`} key={s}><span className="track-step-dot">{i<current?<Check size={14}/>:String(i+1).padStart(2,'0')}</span><b>{labels[s]}</b><small>{i<current?'Завершено':i===current?'В работе':'Далее'}</small></div>})}</div><div className="track-detail-grid"><article><span>Плановый монтаж</span><b>{order.plannedInstallDate ? new Date(order.plannedInstallDate).toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'}) : 'Дату согласуем отдельно'}</b><small>Омск · адрес не отображается</small></article><article><span>Стоимость заказа</span><b>{fmt(order.totalPrice)}</b><small>Сумма по заказу</small></article><article><span>Предоплата</span><b>{fmt(order.prepaymentAmount)}</b><small>Учётная сумма</small></article><article><span>Остаток</span><b>{fmt(order.balanceAmount)}</b><small>Без онлайн-оплаты</small></article></div>{order.technicianComment && <aside className="track-comment"><span>Сообщение о ходе работ</span><p>{order.technicianComment}</p></aside>}<div className="track-privacy"><Check size={15}/>Трекер не показывает имя, телефон и адрес клиента.</div></section>}
    {!order && !trackQ.isFetching && !trackQ.isError && <section className="track-empty"><div className="track-empty-mark"><Ruler size={24}/></div><b>Заказ ещё не найден</b><p>Статус появится после ввода корректного номера заказа или договора.</p></section>}
    <footer className="track-footer">ИртышМебель Про <span>Проектируем и производим в Омске</span></footer>
  </main>;
}

function Metric({ label, value, icon, accent, hint }: { label: string; value: number; icon: ReactNode; accent: string; hint: string }) { return <div className={`metric-card ${accent}`}><div className="metric-top"><span>{label}</span><i>{icon}</i></div><b>{value}</b><small>{hint}</small><span className="metric-arrow"><ArrowUpRight size={14} /></span></div>; }

function NotFound() { return <div className="not-found"><div className="brand-mark"><Sofa /></div><span className="eyebrow">Страница не найдена</span><h1>Кажется, здесь<br /><em>пока пусто.</em></h1><Link href="/" className="button-dark">Вернуться на главную <ArrowLeft size={16} /></Link></div>; }

export default App;
