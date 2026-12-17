import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import DataTreatmentConsent from '../components/DataTreatmentConsent';
import {
  DATA_TREATMENT_VERSION,
  type InstanceOption,
  findInstanceByQuery,
  instances,
} from '../config/instances';
import {
  fetchWompiMerchantAcceptance,
  generateWompiTransaction,
  getCurrentUser,
  loginUser,
  tokenizeCardWithWompi,
  verifyWompiTransaction,
  type WompiMerchantAcceptance,
} from '../services/paymentApi';

interface HubPlanOption {
  id: 'START' | 'PRO' | 'TEAM' | 'STRATEGIC';
  name: 'START' | 'PRO' | 'TEAM' | 'STRATEGIC';
  tagline: string;
  monthlyPriceNum: number;
  annualPriceNum: number;
  monthlyPrice: string;
  annualPrice: string;
  popular?: boolean;
  features: string[];
}

const hubPlans: HubPlanOption[] = [
  {
    id: 'START',
    name: 'START',
    tagline: 'Ideal para estudiantes y profesionales iniciando en privacidad',
    monthlyPriceNum: 90000,
    annualPriceNum: 900000,
    monthlyPrice: '$90.000 COP',
    annualPrice: '$900.000 COP',
    features: [
      '1 usuario incluido',
      'Acceso al gestor conversacional con IA',
      'Repositorio normativo y doctrina',
      'Búsqueda avanzada por autoridad y sanción',
    ],
  },
  {
    id: 'PRO',
    name: 'PRO',
    tagline: 'Para DPO y consultores independientes',
    monthlyPriceNum: 310000,
    annualPriceNum: 3100000,
    monthlyPrice: '$310.000 COP',
    annualPrice: '$3.100.000 COP',
    popular: true,
    features: [
      '1 usuario incluido',
      'Comunidad privada de DPO y consultores',
      'Webinars exclusivos (4 al año)',
      'Eventos y credencial oficial',
    ],
  },
  {
    id: 'TEAM',
    name: 'TEAM',
    tagline: 'Para consultoras pequeñas y firmas de abogados',
    monthlyPriceNum: 650000,
    annualPriceNum: 6500000,
    monthlyPrice: '$650.000 COP',
    annualPrice: '$6.500.000 COP',
    features: [
      '3 usuarios incluidos (1 titular + 2 invitados)',
      'Acceso completo a herramientas colaborativas',
      'Capacitaciones y webinars incluidos',
      'Soporte especializado para el equipo',
    ],
  },
  {
    id: 'STRATEGIC',
    name: 'STRATEGIC',
    tagline: 'Solución corporativa y acompañamiento estratégico a medida',
    monthlyPriceNum: 2500000,
    annualPriceNum: 25000000,
    monthlyPrice: '$2.500.000 COP',
    annualPrice: '$25.000.000 COP',
    features: [
      'Usuarios ilimitados / equipo corporativo',
      'Consultas IA asistidas y trazables ilimitadas',
      'Sesiones 1:1 mensuales de acompañamiento',
      'Soporte prioritario 24/7 y formación ejecutiva',
    ],
  },
];

const STORAGE_KEY = 'almah_checkout_session';

const OTHER_PAYMENT_FORM_URL = 'https://forms.gle/3hTgvL5vKE3eDWiR6';

const fintechPricingRows = [
  {
    id: 'strategic',
    label: 'Nivel',
    highlight: 'Strategic',
    highlightColor: '#2563eb',
    annualPrice: '13.000.000 COP',
    monthlyPrice: '1.500.000 COP',
    monthlyColor: '#2563eb',
  },
  {
    id: 'clientes-rcm',
    label: 'Clientes Rincón Cárdenas & Moreno',
    highlight: null,
    highlightColor: '#7c3aed',
    annualPrice: '10.000.000 COP',
    monthlyPrice: '1.200.000 COP',
    monthlyColor: '#7c3aed',
  },
];

const fintechStrategicBenefits = [
  'Repositorio experto en normativa, doctrina y sanciones',
  'Consulta conversacional con IA especializada',
  'Búsqueda avanzada por autoridad, tipo de fuente y tipo de sanción',
  'Actualizaciones normativas y criterios relevantes',
  'Capacitaciones y entrenamientos incluidos en la suscripción (2 al año)',
  'Webinars exclusivos (4 al año)',
  'Comunidad privada y consultores',
];

const fintechAdditionalBenefits = [
  'Consulta asistida por IA con respuestas trazables (2 consultas mensuales)',
  'Soporte preferente',
];

interface LoggedUserSession {
  id?: string;
  email: string;
  full_name?: string;
  access_token: string;
  subscription_type?: string | null;
  is_subscribed?: boolean;
  subscription_expires_at?: string | null;
}

const PricingPage = () => {
  const [searchParams] = useSearchParams();

  const handleRedirectToOtherPayments = () => {
    window.location.href = OTHER_PAYMENT_FORM_URL;
  };

  // Paso 1: Instancia
  // Paso 2: Modalidad (Tarjeta de crédito vs Otros medios de pago)
  // Paso 3: Selección de Plan
  // Paso 4: Iniciar Sesión (usuario ya creado) + Pago con Tarjeta
  // Paso 5: Confirmación
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4 | 5>(1);

  // Instancia, Modalidad y Plan
  const [selectedInstance, setSelectedInstance] = useState<InstanceOption>(
    findInstanceByQuery(searchParams.get('comunidad')) || instances[0]
  );
  const [licenseType, setLicenseType] = useState<'PERSONAL' | 'CORPORATE'>('PERSONAL');
  const [selectedPlan, setSelectedPlan] = useState<HubPlanOption>(hubPlans[1]); // PRO
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('annual');

  // Autenticación de usuario existente
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loggedInUser, setLoggedInUser] = useState<LoggedUserSession | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Datos de Tarjeta
  const [cardNumber, setCardNumber] = useState('');
  const [expDate, setExpDate] = useState(''); // MM/AA
  const [cvv, setCvv] = useState('');
  const [cardHolder, setCardHolder] = useState('');
  const [installments, setInstallments] = useState(1);

  // Aceptación Wompi y datos personales
  const [merchantAcceptance, setMerchantAcceptance] = useState<WompiMerchantAcceptance | null>(null);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [acceptedPersonalData, setAcceptedPersonalData] = useState(false);
  const [dataTreatmentAcceptedAt, setDataTreatmentAcceptedAt] = useState<string | null>(null);

  // Estados de proceso y confirmación
  const [isProcessing, setIsProcessing] = useState(false);
  const [isReverifying, setIsReverifying] = useState(false);
  const [processingMessage, setProcessingMessage] = useState('Procesando tu pago de forma segura con Wompi...');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<{
    email: string;
    planName: string;
    cycleLabel: string;
    amount: string;
    reference: string;
    transactionId: string;
    expiresAt?: string | null;
    status: 'APPROVED' | 'PENDING';
  } | null>(null);

  const errorBannerRef = useRef<HTMLDivElement>(null);

  const activePrice = billingCycle === 'annual' ? selectedPlan.annualPrice : selectedPlan.monthlyPrice;
  const activePriceInCents =
    (billingCycle === 'annual' ? selectedPlan.annualPriceNum : selectedPlan.monthlyPriceNum) * 100;
  const cycleLabel = billingCycle === 'annual' ? 'Anual' : 'Mensual';
  const subscriptionDuration: 'ANUAL' | 'MENSUAL' = billingCycle === 'annual' ? 'ANUAL' : 'MENSUAL';

  // Cargar sesión guardada si existe
  useEffect(() => {
    try {
      const fromQuery = findInstanceByQuery(searchParams.get('comunidad'));
      const saved = sessionStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (!fromQuery && parsed.instanceId) {
          const foundInst = instances.find((i) => i.id === parsed.instanceId);
          if (foundInst) setSelectedInstance(foundInst);
        }
        if (parsed.planId) {
          const foundPlan = hubPlans.find((p) => p.id === parsed.planId);
          if (foundPlan) setSelectedPlan(foundPlan);
        }
        if (parsed.billingCycle) setBillingCycle(parsed.billingCycle);
        if (parsed.email) setEmail(parsed.email);
      }
    } catch {
      // Ignorar errores de sessionStorage
    }
  }, [searchParams]);

  // Guardar progreso en sessionStorage
  useEffect(() => {
    try {
      sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          instanceId: selectedInstance.id,
          planId: selectedPlan.id,
          billingCycle,
          email,
        })
      );
    } catch {
      // Ignorar errores de sessionStorage
    }
  }, [selectedInstance, selectedPlan, billingCycle, email]);

  // Cargar tokens de Wompi al llegar al paso 4
  useEffect(() => {
    if (currentStep === 4) {
      fetchWompiMerchantAcceptance()
        .then((tokens) => setMerchantAcceptance(tokens))
        .catch((err) => {
          console.warn('Error cargando aceptación de Wompi:', err);
        });
    }
  }, [currentStep]);

  useEffect(() => {
    if (errorMessage) {
      errorBannerRef.current?.focus();
    }
  }, [errorMessage]);

  const formatCardNumber = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 19);
    return digits.replace(/(\d{4})/g, '$1 ').trim();
  };

  const formatExpiry = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 4);
    if (digits.length >= 3) {
      return `${digits.slice(0, 2)}/${digits.slice(2)}`;
    }
    return digits;
  };

  const formatDateEs = (iso?: string | null) => {
    if (!iso) return null;
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return null;
    return parsed.toLocaleDateString('es-CO', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const isPaidPlanActive = (user: LoggedUserSession | null): boolean => {
    if (!user || !user.is_subscribed) return false;
    const subType = (user.subscription_type || '').toUpperCase();
    if (!['START', 'PRO', 'TEAM', 'STRATEGIC'].includes(subType)) return false;
    if (!user.subscription_expires_at) return true;
    const parsed = new Date(user.subscription_expires_at);
    return !Number.isNaN(parsed.getTime()) && parsed.getTime() > Date.now();
  };

  const handleSelectInstance = (inst: InstanceOption) => {
    if (inst.id !== selectedInstance.id) {
      setLoggedInUser(null);
      setPassword('');
    }
    setSelectedInstance(inst);
    setErrorMessage(null);
    setCurrentStep(2);
  };

  const handleSelectLicenseType = (type: 'PERSONAL' | 'CORPORATE') => {
    setLicenseType(type);
    setErrorMessage(null);
    if (type === 'PERSONAL') {
      setCurrentStep(3);
    }
  };

  const handleSelectPlan = (plan: HubPlanOption) => {
    setSelectedPlan(plan);
    setErrorMessage(null);
    setCurrentStep(4);
  };

  const handleLoginExistingUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!email.trim() || !password) {
      setErrorMessage('Por favor ingresa tu correo y contraseña.');
      return;
    }

    setIsLoggingIn(true);
    try {
      const loginRes = await loginUser(selectedInstance.backendUrl, email.trim(), password);
      let meData: Awaited<ReturnType<typeof getCurrentUser>> | null = null;
      try {
        meData = await getCurrentUser(selectedInstance.backendUrl, loginRes.access_token);
      } catch {
        // Fallback con los datos básicos del login
      }

      const fullNameResolved = meData?.full_name || loginRes.user?.full_name;
      setLoggedInUser({
        id: meData?.id || loginRes.user?.id,
        email: meData?.email || loginRes.email || email.trim(),
        full_name: fullNameResolved,
        access_token: loginRes.access_token,
        subscription_type: meData?.subscription_type || null,
        is_subscribed: meData?.is_subscribed,
        subscription_expires_at: meData?.subscription_expires_at || null,
      });

      if (fullNameResolved && !cardHolder) {
        setCardHolder(fullNameResolved);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al iniciar sesión.';
      setErrorMessage(msg);
    } finally {
      setIsLoggingIn(false);
    }
  };

  // Flujo de pago para usuarios autenticados: Tokenizar -> generate -> verify (polling)
  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!loggedInUser?.access_token) {
      setErrorMessage('Debes iniciar sesión con tu usuario antes de realizar el pago.');
      return;
    }

    const cleanCardNumber = cardNumber.replace(/\s+/g, '');
    const [expMonthRaw, expYearRaw] = expDate.split('/');
    const expMonth = (expMonthRaw || '').trim().padStart(2, '0');
    const expYear = (expYearRaw || '').trim().slice(-2);

    if (!cleanCardNumber || cleanCardNumber.length < 13 || !expMonth || !expYear || !cvv.trim() || !cardHolder.trim()) {
      setErrorMessage('Por favor completa todos los datos de tu tarjeta.');
      return;
    }

    if (!acceptedTerms || !acceptedPersonalData) {
      setErrorMessage(
        'Debes aceptar los términos y condiciones de Almah y Wompi y la autorización para el tratamiento de datos personales.'
      );
      return;
    }

    const consentTimestamp = dataTreatmentAcceptedAt || new Date().toISOString();

    setIsProcessing(true);
    setProcessingMessage('Validando términos del comercio y tokenizando tarjeta con Wompi...');

    try {
      let acceptance = merchantAcceptance;
      if (!acceptance || !acceptance.acceptance_token) {
        acceptance = await fetchWompiMerchantAcceptance();
        setMerchantAcceptance(acceptance);
      }

      const cardToken = await tokenizeCardWithWompi({
        number: cleanCardNumber,
        cvc: cvv.trim(),
        exp_month: expMonth,
        exp_year: expYear,
        card_holder: cardHolder.trim(),
      });

      setProcessingMessage('Generando transacción y realizando cobro en Wompi...');
      const txRes = await generateWompiTransaction(
        selectedInstance.backendUrl,
        loggedInUser.access_token,
        {
          subscription_type: selectedPlan.id,
          subscription_duration: subscriptionDuration,
          amount_in_cents: activePriceInCents,
          currency: 'COP',
          customer_email: loggedInUser.email,
          payment_method_type: 'CARD',
          payment_method_data: {
            type: 'CARD',
            token: cardToken,
            installments: Number(installments) || 1,
          },
          acceptance_token: acceptance.acceptance_token,
          accept_personal_auth: acceptance.accept_personal_auth,
          data_treatment_accepted: true,
          data_treatment_accepted_at: consentTimestamp,
          data_treatment_version: DATA_TREATMENT_VERSION,
        }
      );

      setProcessingMessage('Verificando confirmación del pago y actualizando tu suscripción...');

      let finalStatus: 'PENDING' | 'APPROVED' | 'DECLINED' | 'VOIDED' | 'ERROR' = txRes.status;
      let statusMessage: string | null = null;
      let expiresAtFromVerify: string | null = null;

      for (let attempt = 1; attempt <= 15; attempt++) {
        const verifyRes = await verifyWompiTransaction(
          selectedInstance.backendUrl,
          loggedInUser.access_token,
          txRes.transaction_id,
          txRes.reference
        );
        finalStatus = verifyRes.wompi_status;
        statusMessage = verifyRes.status_message || null;
        if (verifyRes.subscription_expires_at) {
          expiresAtFromVerify = verifyRes.subscription_expires_at;
        }

        if (finalStatus !== 'PENDING') {
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 2500));
      }

      if (finalStatus === 'DECLINED' || finalStatus === 'VOIDED' || finalStatus === 'ERROR') {
        const detailSuffix = statusMessage ? ` (${statusMessage})` : '';
        throw new Error(
          `El pago no fue aprobado (Estado: ${finalStatus})${detailSuffix}. Por favor verifica tu tarjeta o intenta con otra.`
        );
      }

      let finalExpiresAt = expiresAtFromVerify;
      if (finalStatus === 'APPROVED') {
        try {
          const updatedMe = await getCurrentUser(
            selectedInstance.backendUrl,
            loggedInUser.access_token
          );
          if (updatedMe.subscription_expires_at) {
            finalExpiresAt = updatedMe.subscription_expires_at;
          }
        } catch {
          // Best effort
        }
      }

      setSuccessInfo({
        email: loggedInUser.email,
        planName: selectedPlan.name,
        cycleLabel,
        amount: activePrice,
        reference: txRes.reference,
        transactionId: txRes.transaction_id,
        expiresAt: finalExpiresAt,
        status: finalStatus === 'APPROVED' ? 'APPROVED' : 'PENDING',
      });
      setCurrentStep(5);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Ocurrió un error al procesar el pago.';
      setErrorMessage(msg);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleManualReverify = async () => {
    if (!successInfo || !loggedInUser?.access_token) return;
    setIsReverifying(true);
    setErrorMessage(null);
    try {
      const verifyRes = await verifyWompiTransaction(
        selectedInstance.backendUrl,
        loggedInUser.access_token,
        successInfo.transactionId,
        successInfo.reference
      );
      if (verifyRes.wompi_status === 'APPROVED') {
        let finalExpiresAt = verifyRes.subscription_expires_at || successInfo.expiresAt;
        try {
          const updatedMe = await getCurrentUser(
            selectedInstance.backendUrl,
            loggedInUser.access_token
          );
          if (updatedMe.subscription_expires_at) {
            finalExpiresAt = updatedMe.subscription_expires_at;
          }
        } catch {
          // Best effort
        }
        setSuccessInfo({
          ...successInfo,
          status: 'APPROVED',
          expiresAt: finalExpiresAt,
        });
      } else if (
        verifyRes.wompi_status === 'DECLINED' ||
        verifyRes.wompi_status === 'VOIDED' ||
        verifyRes.wompi_status === 'ERROR'
      ) {
        setErrorMessage(
          `La transacción finalizó con estado ${verifyRes.wompi_status}${
            verifyRes.status_message ? ` (${verifyRes.status_message})` : ''
          }. Puedes volver e intentar nuevamente.`
        );
        setCurrentStep(4);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'No se pudo verificar el estado de la transacción.';
      setErrorMessage(msg);
    } finally {
      setIsReverifying(false);
    }
  };

  const handleRedirectToApp = () => {
    sessionStorage.removeItem(STORAGE_KEY);
    window.location.href = selectedInstance.redirectUrl;
  };

  const currentAccountStatusBadge = (() => {
    if (!loggedInUser) return null;
    const rawType = (loggedInUser.subscription_type || '').toUpperCase();
    if (rawType === 'OVERDUE') {
      return { label: 'Estado actual: OVERDUE (vencido)', bg: '#fef2f2', color: '#b91c1c', border: '#fecaca' };
    }
    if (rawType === 'FREE') {
      return { label: 'Estado actual: FREE (período gratuito)', bg: '#ecfdf5', color: '#047857', border: '#a7f3d0' };
    }
    if (isPaidPlanActive(loggedInUser)) {
      return { label: `Plan activo: ${rawType}`, bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe' };
    }
    return null;
  })();

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '10px 12px',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    fontSize: 'max(1rem, 1em)',
    minHeight: '46px',
    boxSizing: 'border-box',
    backgroundColor: '#ffffff',
    color: '#0f172a',
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        paddingTop: 'clamp(90px, 12vw, 130px)',
        paddingBottom: '80px',
        fontFamily: "'Inter', system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
        backgroundColor: '#f8fafc',
        color: '#0f172a',
      }}
    >
      <div style={{ maxWidth: '1160px', margin: '0 auto', padding: '0 16px' }}>
        {/* Stepper Superior */}
        <nav aria-label="Progreso del pago" style={{ marginBottom: '40px' }}>
          <ol
            style={{
              listStyle: 'none',
              padding: 0,
              margin: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '10px',
              flexWrap: 'wrap',
            }}
          >
            {(selectedInstance.id === 'fintech-school' && currentStep === 2
              ? [
                  { num: 1 as const, label: '1. Instancia' },
                  { num: 2 as const, label: '2. Membresía y Contacto' },
                ]
              : [
                  { num: 1 as const, label: '1. Instancia' },
                  { num: 2 as const, label: '2. Modalidad' },
                  { num: 3 as const, label: '3. Plan y Precios' },
                  { num: 4 as const, label: '4. Sesión y Pago' },
                  { num: 5 as const, label: '5. Confirmación' },
                ]
            ).map((s, idx) => {
              const isActive = currentStep === s.num;
              const isCompleted = currentStep > s.num;
              const canClick = s.num < currentStep && !isProcessing && currentStep !== 5;
              return (
                <React.Fragment key={s.num}>
                  {idx > 0 && (
                    <li aria-hidden="true">
                      <div
                        style={{
                          width: '24px',
                          height: '2px',
                          backgroundColor: currentStep >= s.num ? '#00DC94' : '#e2e8f0',
                          transition: 'all 0.3s',
                        }}
                      />
                    </li>
                  )}
                  <li aria-current={isActive ? 'step' : undefined}>
                    <button
                      type="button"
                      disabled={!canClick}
                      onClick={() => {
                        if (canClick) {
                          setCurrentStep(s.num as 1 | 2 | 3 | 4);
                        }
                      }}
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: '4px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        cursor: canClick ? 'pointer' : 'default',
                        opacity: currentStep >= s.num ? 1 : 0.45,
                      }}
                    >
                      <span
                        style={{
                          width: '30px',
                          height: '30px',
                          borderRadius: '50%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 700,
                          fontSize: '13px',
                          backgroundColor: isCompleted ? '#00DC94' : isActive ? '#0f172a' : '#e2e8f0',
                          color: isCompleted ? '#042f2e' : isActive ? '#ffffff' : '#64748b',
                          transition: 'all 0.2s',
                        }}
                      >
                        {isCompleted ? '✓' : s.num}
                      </span>
                      <span
                        style={{
                          fontSize: '14px',
                          fontWeight: isActive ? 700 : 500,
                          color: isActive ? '#0f172a' : '#64748b',
                        }}
                      >
                        {s.label}
                      </span>
                    </button>
                  </li>
                </React.Fragment>
              );
            })}
          </ol>
        </nav>

        {/* ===================== PASO 1: SELECCIONAR INSTANCIA ===================== */}
        {currentStep === 1 && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <div style={{ textAlign: 'center', maxWidth: '640px', marginBottom: '36px' }}>
              <h1
                style={{
                  fontSize: '36px',
                  fontWeight: 800,
                  margin: '0 0 12px',
                  color: '#0f172a',
                  letterSpacing: '-0.02em',
                }}
              >
                Selecciona tu comunidad
              </h1>
              <p style={{ fontSize: '17px', color: '#64748b', lineHeight: 1.5, margin: 0 }}>
                Elige la instancia en la que deseas activar o actualizar tu suscripción con tu usuario ya creado.
              </p>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 340px))',
                gap: '28px',
                justifyContent: 'center',
                width: '100%',
              }}
            >
              {instances.map((inst) => {
                const isSelected = selectedInstance.id === inst.id;
                return (
                  <div
                    key={inst.id}
                    onClick={() => handleSelectInstance(inst)}
                    style={{
                      backgroundColor: '#ffffff',
                      borderRadius: '20px',
                      padding: '48px 32px',
                      border: isSelected ? '3px solid #00DC94' : '2px solid #e2e8f0',
                      boxShadow: isSelected
                        ? '0 16px 36px rgba(0, 220, 148, 0.16)'
                        : '0 6px 18px rgba(0, 0, 0, 0.04)',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      minHeight: '260px',
                      transition: 'all 0.25s ease',
                      position: 'relative',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.transform = 'translateY(-4px)';
                      if (!isSelected) e.currentTarget.style.borderColor = '#94a3b8';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.transform = 'translateY(0)';
                      if (!isSelected) e.currentTarget.style.borderColor = '#e2e8f0';
                    }}
                  >
                    {inst.badge && (
                      <div
                        style={{
                          position: 'absolute',
                          top: '16px',
                          right: '16px',
                          backgroundColor: '#ccfbf1',
                          color: '#0f766e',
                          padding: '4px 10px',
                          borderRadius: '999px',
                          fontSize: '11px',
                          fontWeight: 700,
                        }}
                      >
                        {inst.badge}
                      </div>
                    )}

                    <div
                      style={{
                        height: '110px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: '100%',
                        marginBottom: '20px',
                      }}
                    >
                      <img
                        src={inst.logo}
                        alt={inst.name}
                        style={{ maxHeight: '85px', maxWidth: '85%', objectFit: 'contain' }}
                      />
                    </div>

                    <h3
                      style={{
                        fontSize: '20px',
                        fontWeight: 700,
                        margin: '0 0 8px',
                        color: '#0f172a',
                        textAlign: 'center',
                      }}
                    >
                      {inst.name}
                    </h3>
                    <p style={{ fontSize: '13px', color: '#64748b', textAlign: 'center', margin: 0 }}>
                      {inst.description}
                    </p>

                    <button
                      type="button"
                      style={{
                        marginTop: '20px',
                        backgroundColor: '#00DC94',
                        color: '#042f2e',
                        border: 'none',
                        borderRadius: '10px',
                        padding: '10px 24px',
                        fontSize: '14px',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      Seleccionar →
                    </button>
                  </div>
                );
              })}
            </div>

            <div
              style={{
                marginTop: '32px',
                backgroundColor: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: '14px',
                padding: '14px 20px',
                fontSize: '14px',
                color: '#475569',
                textAlign: 'center',
              }}
            >
              ¿Aún no tienes usuario creado?{' '}
              <Link to="/registro" style={{ color: '#0f766e', fontWeight: 700, textDecoration: 'underline' }}>
                Regístrate gratis sin tarjeta →
              </Link>
            </div>
          </div>
        )}

        {/* ===================== PASO 2: FINTECH SCHOOL (RINCÓN CÁRDENAS & MORENO) ===================== */}
        {currentStep === 2 && selectedInstance.id === 'fintech-school' && (
          <div style={{ maxWidth: '1120px', margin: '0 auto' }}>
            <div style={{ textAlign: 'center', marginBottom: '36px' }}>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '5px 14px',
                  backgroundColor: '#ccfbf1',
                  borderRadius: '20px',
                  color: '#0f766e',
                  fontSize: '12px',
                  fontWeight: 700,
                  marginBottom: '12px',
                  textTransform: 'uppercase',
                }}
              >
                {selectedInstance.name} • Rincón Cárdenas & Moreno
              </div>
              <h1
                style={{
                  fontSize: '34px',
                  fontWeight: 800,
                  margin: '0 0 10px',
                  color: '#0f172a',
                  letterSpacing: '-0.02em',
                }}
              >
                Costo de la membresía
              </h1>
              <p style={{ fontSize: '16px', color: '#64748b', margin: 0 }}>
                Conoce las tarifas oficiales y todos los beneficios incluidos en el Nivel Strategic.
              </p>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
                gap: '28px',
                alignItems: 'stretch',
                marginBottom: '32px',
              }}
            >
              {/* Columna Izquierda: Costo de la membresía + Botón Contáctanos */}
              <div
                style={{
                  backgroundColor: '#ffffff',
                  borderRadius: '24px',
                  padding: '32px',
                  border: '1px solid #e2e8f0',
                  boxShadow: '0 10px 28px rgba(15, 23, 42, 0.05)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '24px',
                }}
              >
                <div>
                  <h2
                    style={{
                      fontSize: '22px',
                      fontWeight: 800,
                      margin: '0 0 20px',
                      color: '#0f172a',
                    }}
                  >
                    Costo de la membresía
                  </h2>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1.35fr 1fr 1fr',
                      gap: '12px',
                      padding: '0 16px 12px',
                      fontSize: '13px',
                      fontWeight: 700,
                      color: '#475569',
                    }}
                  >
                    <span>Membresía</span>
                    <span style={{ textAlign: 'center' }}>Valor anual</span>
                    <span style={{ textAlign: 'center' }}>Valor mensual</span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    {fintechPricingRows.map((row) => (
                      <div
                        key={row.id}
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '1.35fr 1fr 1fr',
                          gap: '12px',
                          alignItems: 'center',
                          backgroundColor: '#f8fafc',
                          border: '1px solid #e2e8f0',
                          borderRadius: '16px',
                          padding: '18px 16px',
                        }}
                      >
                        <div style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a', lineHeight: 1.35 }}>
                          {row.label}{' '}
                          {row.highlight && (
                            <span style={{ color: row.highlightColor }}>{row.highlight}</span>
                          )}
                        </div>
                        <div
                          style={{
                            textAlign: 'center',
                            fontSize: '15px',
                            fontWeight: 800,
                            color: '#0f172a',
                            borderRight: '1px solid #e2e8f0',
                            paddingRight: '8px',
                          }}
                        >
                          {row.annualPrice}
                        </div>
                        <div
                          style={{
                            textAlign: 'center',
                            fontSize: '15px',
                            fontWeight: 800,
                            color: row.monthlyColor,
                          }}
                        >
                          {row.monthlyPrice}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <button
                    type="button"
                    onClick={handleRedirectToOtherPayments}
                    style={{
                      width: '100%',
                      padding: '15px 24px',
                      borderRadius: '12px',
                      border: 'none',
                      backgroundColor: '#00DC94',
                      color: '#042f2e',
                      fontWeight: 800,
                      fontSize: '15px',
                      cursor: 'pointer',
                      boxShadow: '0 4px 14px rgba(0, 220, 148, 0.35)',
                    }}
                  >
                    Contáctanos
                  </button>
                  <p style={{ fontSize: '12px', color: '#64748b', textAlign: 'center', margin: 0 }}>
                    Diligencia el formulario para coordinar tu membresía y medio de pago.
                  </p>
                </div>
              </div>

              {/* Columna Derecha: Beneficios Nivel STRATEGIC */}
              <div
                style={{
                  backgroundColor: '#ffffff',
                  borderRadius: '24px',
                  padding: '32px',
                  border: '1px solid #e2e8f0',
                  boxShadow: '0 10px 28px rgba(15, 23, 42, 0.05)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '20px',
                }}
              >
                <div style={{ borderBottom: '2px solid #e2e8f0', paddingBottom: '14px' }}>
                  <h2
                    style={{
                      fontSize: '24px',
                      fontWeight: 800,
                      margin: 0,
                      color: '#0f172a',
                      letterSpacing: '-0.01em',
                    }}
                  >
                    Nivel{' '}
                    <span
                      style={{
                        background: 'linear-gradient(90deg, #db2777, #2563eb)',
                        WebkitBackgroundClip: 'text',
                        WebkitTextFillColor: 'transparent',
                      }}
                    >
                      STRATEGIC
                    </span>
                  </h2>
                </div>

                <ul
                  style={{
                    listStyle: 'none',
                    padding: 0,
                    margin: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px',
                  }}
                >
                  {fintechStrategicBenefits.map((benefit, idx) => (
                    <li
                      key={idx}
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '10px',
                        fontSize: '14px',
                        color: '#1e293b',
                        lineHeight: 1.45,
                      }}
                    >
                      <span
                        aria-hidden="true"
                        style={{
                          width: '20px',
                          height: '20px',
                          borderRadius: '999px',
                          border: '1.5px solid #a855f7',
                          color: '#a855f7',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '11px',
                          fontWeight: 800,
                          flexShrink: 0,
                          marginTop: '1px',
                        }}
                      >
                        ✓
                      </span>
                      <span>{benefit}</span>
                    </li>
                  ))}
                </ul>

                <div style={{ paddingTop: '6px' }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      marginBottom: '12px',
                    }}
                  >
                    <span style={{ color: '#db2777', fontSize: '15px' }} aria-hidden="true">
                      ★
                    </span>
                    <span
                      style={{
                        fontSize: '13px',
                        fontWeight: 800,
                        letterSpacing: '0.04em',
                        textTransform: 'uppercase',
                        background: 'linear-gradient(90deg, #db2777, #2563eb)',
                        WebkitBackgroundClip: 'text',
                        WebkitTextFillColor: 'transparent',
                      }}
                    >
                      BENEFICIOS ADICIONALES
                    </span>
                    <div
                      style={{
                        flex: 1,
                        height: '1px',
                        borderBottom: '1px dashed #cbd5e1',
                      }}
                    />
                  </div>

                  <div
                    style={{
                      borderRadius: '14px',
                      border: '1px solid #e9d5ff',
                      backgroundColor: '#faf5ff',
                      padding: '16px 18px',
                    }}
                  >
                    <ul
                      style={{
                        listStyle: 'none',
                        padding: 0,
                        margin: 0,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '10px',
                      }}
                    >
                      {fintechAdditionalBenefits.map((benefit, idx) => (
                        <li
                          key={idx}
                          style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '10px',
                            fontSize: '14px',
                            color: '#1e293b',
                            lineHeight: 1.45,
                          }}
                        >
                          <span
                            aria-hidden="true"
                            style={{
                              width: '20px',
                              height: '20px',
                              borderRadius: '999px',
                              border: '1.5px solid #a855f7',
                              color: '#a855f7',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: '11px',
                              fontWeight: 800,
                              flexShrink: 0,
                              marginTop: '1px',
                            }}
                          >
                            ✓
                          </span>
                          <span>{benefit}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
              <button
                type="button"
                onClick={() => setCurrentStep(1)}
                style={{
                  padding: '12px 20px',
                  borderRadius: '10px',
                  border: '1px solid #cbd5e1',
                  backgroundColor: '#ffffff',
                  color: '#334155',
                  fontWeight: 600,
                  fontSize: '14px',
                  cursor: 'pointer',
                }}
              >
                ← Cambiar comunidad / instancia
              </button>
            </div>
          </div>
        )}

        {/* ===================== PASO 2: MODALIDAD DE LICENCIA ===================== */}
        {currentStep === 2 && selectedInstance.id !== 'fintech-school' && (
          <div style={{ maxWidth: '860px', margin: '0 auto' }}>
            <div style={{ textAlign: 'center', marginBottom: '36px' }}>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '5px 14px',
                  backgroundColor: '#ccfbf1',
                  borderRadius: '20px',
                  color: '#0f766e',
                  fontSize: '12px',
                  fontWeight: 700,
                  marginBottom: '12px',
                  textTransform: 'uppercase',
                }}
              >
                {selectedInstance.name}
              </div>
              <h1
                style={{
                  fontSize: '34px',
                  fontWeight: 800,
                  margin: '0 0 10px',
                  color: '#0f172a',
                  letterSpacing: '-0.02em',
                }}
              >
                ¿Qué tipo de suscripción necesitas?
              </h1>
              <p style={{ fontSize: '16px', color: '#64748b', margin: 0 }}>
                Elige si deseas pagar con tarjeta de crédito desde tu cuenta o gestionar una activación para tu empresa o equipo.
              </p>
            </div>

            <div
              style={{
                backgroundColor: '#ecfdf5',
                border: '1px solid #a7f3d0',
                borderRadius: '14px',
                padding: '12px 18px',
                marginBottom: '24px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '10px',
                fontSize: '13px',
                color: '#065f46',
              }}
            >
              <span>
                <strong>Importante:</strong> Para pagar un plan necesitas tener un usuario ya creado en{' '}
                {selectedInstance.name}.
              </span>
              <Link
                to={`/registro?comunidad=${selectedInstance.id}`}
                style={{ color: '#047857', fontWeight: 800, textDecoration: 'underline' }}
              >
                Crear usuario gratis ({selectedInstance.freeTrialMonths === 1 ? '1 mes' : `${selectedInstance.freeTrialMonths} meses`} sin tarjeta) →
              </Link>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
                gap: '24px',
                marginBottom: '40px',
              }}
            >
              {/* Opción 1: Tarjeta de crédito */}
              <div
                onClick={() => handleSelectLicenseType('PERSONAL')}
                style={{
                  backgroundColor: '#ffffff',
                  borderRadius: '20px',
                  padding: '36px 30px',
                  border: licenseType === 'PERSONAL' ? '3px solid #00DC94' : '2px solid #e2e8f0',
                  boxShadow: '0 8px 24px rgba(0, 0, 0, 0.05)',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  position: 'relative',
                  transition: 'all 0.25s',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.transform = 'translateY(-3px)')}
                onMouseLeave={(e) => (e.currentTarget.style.transform = 'translateY(0)')}
              >
                <div
                  style={{
                    position: 'absolute',
                    top: '16px',
                    right: '16px',
                    backgroundColor: '#00DC94',
                    color: '#042f2e',
                    padding: '4px 10px',
                    borderRadius: '999px',
                    fontSize: '11px',
                    fontWeight: 800,
                  }}
                >
                  ACTIVACIÓN INMEDIATA
                </div>

                <div>
                  <h3 style={{ fontSize: '22px', fontWeight: 800, margin: '0 0 10px', color: '#0f172a' }}>
                    Pago con Tarjeta de crédito
                  </h3>
                  <p style={{ fontSize: '14px', color: '#64748b', lineHeight: 1.5, margin: '0 0 18px' }}>
                    Para usuarios con cuenta creada que desean actualizar su suscripción a{' '}
                    <strong>START, PRO, TEAM o STRATEGIC</strong> con pago en línea.
                  </p>
                  <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 24px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <li style={{ fontSize: '13px', color: '#334155', display: 'flex', gap: '8px' }}>
                      <span style={{ color: '#00DC94', fontWeight: 800 }}>✓</span> Inicia sesión con tu usuario existente
                    </li>
                    <li style={{ fontSize: '13px', color: '#334155', display: 'flex', gap: '8px' }}>
                      <span style={{ color: '#00DC94', fontWeight: 800 }}>✓</span> Facturación mensual o anual
                    </li>
                    <li style={{ fontSize: '13px', color: '#334155', display: 'flex', gap: '8px' }}>
                      <span style={{ color: '#00DC94', fontWeight: 800 }}>✓</span> Actualización instantánea de tu cuenta
                    </li>
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSelectLicenseType('PERSONAL');
                  }}
                  style={{
                    width: '100%',
                    padding: '14px',
                    borderRadius: '12px',
                    border: 'none',
                    backgroundColor: '#00DC94',
                    color: '#042f2e',
                    fontWeight: 800,
                    fontSize: '15px',
                    cursor: 'pointer',
                  }}
                >
                  Continuar
                </button>
              </div>

              {/* Opción 2: Otros medios de pago */}
              <div
                onClick={() => handleSelectLicenseType('CORPORATE')}
                style={{
                  backgroundColor: '#ffffff',
                  borderRadius: '20px',
                  padding: '36px 30px',
                  border: licenseType === 'CORPORATE' ? '3px solid #0f172a' : '2px solid #e2e8f0',
                  boxShadow: '0 8px 24px rgba(0, 0, 0, 0.05)',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  position: 'relative',
                  transition: 'all 0.25s',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.transform = 'translateY(-3px)')}
                onMouseLeave={(e) => (e.currentTarget.style.transform = 'translateY(0)')}
              >
                <div
                  style={{
                    position: 'absolute',
                    top: '16px',
                    right: '16px',
                    backgroundColor: '#f1f5f9',
                    color: '#334155',
                    padding: '4px 10px',
                    borderRadius: '999px',
                    fontSize: '11px',
                    fontWeight: 700,
                  }}
                >
                  EQUIPOS Y EMPRESAS
                </div>

                <div>
                  <h3 style={{ fontSize: '22px', fontWeight: 800, margin: '0 0 10px', color: '#0f172a' }}>
                    Otros medios de pago
                  </h3>
                  <p style={{ fontSize: '14px', color: '#64748b', lineHeight: 1.5, margin: '0 0 24px' }}>
                    Planes para equipos, firmas y departamentos legales. Facturación corporativa con soporte por órdenes de compra, múltiples usuarios y acompañamiento a medida.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRedirectToOtherPayments();
                  }}
                  style={{
                    width: '100%',
                    padding: '14px',
                    borderRadius: '12px',
                    border: '1px solid #0f172a',
                    backgroundColor: '#0f172a',
                    color: '#ffffff',
                    fontWeight: 800,
                    fontSize: '15px',
                    cursor: 'pointer',
                  }}
                >
                  Contacta ventas
                </button>
              </div>
            </div>

            {/* SECCIÓN PAGO CORPORATIVO: Precios de todas las suscripciones + Botón Contacta Ventas */}
            {licenseType === 'CORPORATE' && (
              <div
                style={{
                  backgroundColor: '#ffffff',
                  borderRadius: '24px',
                  padding: '36px',
                  border: '1px solid #e2e8f0',
                  boxShadow: '0 12px 30px rgba(0,0,0,0.06)',
                  marginBottom: '30px',
                }}
              >
                <div style={{ textAlign: 'center', maxWidth: '680px', margin: '0 auto 28px' }}>
                  <h2 style={{ fontSize: '26px', fontWeight: 800, margin: '0 0 8px', color: '#0f172a' }}>
                    Planes y Tarifas Corporativas
                  </h2>
                  <p style={{ fontSize: '15px', color: '#64748b', margin: '0 0 20px' }}>
                    Revisa las opciones disponibles y coordina la activación corporativa de tu equipo con un asesor dedicado.
                  </p>

                  <button
                    type="button"
                    onClick={handleRedirectToOtherPayments}
                    style={{
                      padding: '14px 32px',
                      borderRadius: '12px',
                      border: 'none',
                      backgroundColor: '#00DC94',
                      color: '#042f2e',
                      fontSize: '16px',
                      fontWeight: 800,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '10px',
                      boxShadow: '0 6px 18px rgba(0, 220, 148, 0.35)',
                    }}
                  >
                    💬 Contactar a Ventas Corporativas →
                  </button>
                </div>

                {/* Grid con todos los planes y precios */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
                    gap: '16px',
                    marginTop: '28px',
                  }}
                >
                  {hubPlans.map((plan) => (
                    <div
                      key={plan.id}
                      style={{
                        backgroundColor: '#f8fafc',
                        borderRadius: '16px',
                        padding: '24px 20px',
                        border: plan.id === 'STRATEGIC' || plan.id === 'TEAM' ? '2px solid #00DC94' : '1px solid #e2e8f0',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                          <h4 style={{ fontSize: '18px', fontWeight: 800, margin: 0, color: '#0f172a' }}>{plan.name}</h4>
                          {(plan.id === 'STRATEGIC' || plan.id === 'TEAM') && (
                            <span style={{ fontSize: '10px', fontWeight: 800, backgroundColor: '#0f172a', color: '#00DC94', padding: '2px 8px', borderRadius: '6px' }}>
                              EMPRESAS
                            </span>
                          )}
                        </div>
                        <p style={{ fontSize: '12px', color: '#64748b', minHeight: '34px', margin: '0 0 14px' }}>
                          {plan.tagline}
                        </p>
                        <div style={{ marginBottom: '14px', borderBottom: '1px solid #e2e8f0', paddingBottom: '12px' }}>
                          <div style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a' }}>{plan.monthlyPrice}</div>
                          <div style={{ fontSize: '11px', color: '#64748b' }}>Facturación mensual o {plan.annualPrice} anual</div>
                        </div>
                        <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          {plan.features.map((feat, i) => (
                            <li key={i} style={{ fontSize: '12px', color: '#334155', display: 'flex', gap: '6px' }}>
                              <span style={{ color: '#00DC94', fontWeight: 800 }}>✓</span>
                              <span>{feat}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <button
                        type="button"
                        onClick={handleRedirectToOtherPayments}
                        style={{
                          marginTop: '20px',
                          width: '100%',
                          padding: '10px',
                          borderRadius: '8px',
                          border: '1px solid #cbd5e1',
                          backgroundColor: '#ffffff',
                          color: '#0f172a',
                          fontWeight: 700,
                          fontSize: '13px',
                          cursor: 'pointer',
                        }}
                      >
                        Cotizar {plan.name}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
              <button
                type="button"
                onClick={() => setCurrentStep(1)}
                style={{
                  padding: '12px 20px',
                  borderRadius: '10px',
                  border: '1px solid #cbd5e1',
                  backgroundColor: '#ffffff',
                  color: '#334155',
                  fontWeight: 600,
                  fontSize: '14px',
                  cursor: 'pointer',
                }}
              >
                ← Cambiar comunidad / instancia
              </button>
            </div>
          </div>
        )}

        {/* ===================== PASO 3: SELECCIONAR PRECIO ===================== */}
        {currentStep === 3 && (
          <div>
            <div style={{ textAlign: 'center', maxWidth: '780px', margin: '0 auto 32px' }}>
              <h1
                style={{
                  fontSize: '34px',
                  fontWeight: 800,
                  margin: '0 0 24px',
                  color: '#0f172a',
                  letterSpacing: '-0.02em',
                }}
              >
                Selecciona tu plan en {selectedInstance.name}
              </h1>

              {/* Selector Mensual / Anual */}
              <div
                style={{
                  display: 'inline-flex',
                  backgroundColor: '#e2e8f0',
                  padding: '4px',
                  borderRadius: '12px',
                  gap: '4px',
                }}
              >
                <button
                  type="button"
                  onClick={() => setBillingCycle('monthly')}
                  style={{
                    padding: '8px 20px',
                    borderRadius: '8px',
                    border: 'none',
                    fontWeight: 700,
                    fontSize: '14px',
                    cursor: 'pointer',
                    backgroundColor: billingCycle === 'monthly' ? '#ffffff' : 'transparent',
                    color: billingCycle === 'monthly' ? '#0f172a' : '#64748b',
                    boxShadow: billingCycle === 'monthly' ? '0 2px 6px rgba(0,0,0,0.08)' : 'none',
                    transition: 'all 0.2s',
                  }}
                >
                  Mensual
                </button>
                <button
                  type="button"
                  onClick={() => setBillingCycle('annual')}
                  style={{
                    padding: '8px 20px',
                    borderRadius: '8px',
                    border: 'none',
                    fontWeight: 700,
                    fontSize: '14px',
                    cursor: 'pointer',
                    backgroundColor: billingCycle === 'annual' ? '#ffffff' : 'transparent',
                    color: billingCycle === 'annual' ? '#0f172a' : '#64748b',
                    boxShadow: billingCycle === 'annual' ? '0 2px 6px rgba(0,0,0,0.08)' : 'none',
                    transition: 'all 0.2s',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <span>Anual</span>
                  <span
                    style={{
                      backgroundColor: '#00DC94',
                      color: '#042f2e',
                      fontSize: '10px',
                      fontWeight: 800,
                      padding: '2px 6px',
                      borderRadius: '6px',
                    }}
                  >
                    Ahorro
                  </span>
                </button>
              </div>
            </div>

            {/* Grid de Planes */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
                gap: '20px',
                marginBottom: '36px',
              }}
            >
              {hubPlans.map((plan) => {
                const isSelected = selectedPlan.id === plan.id;
                const price = billingCycle === 'annual' ? plan.annualPrice : plan.monthlyPrice;
                const period = billingCycle === 'annual' ? '/ año' : '/ mes';

                return (
                  <div
                    key={plan.id}
                    onClick={() => setSelectedPlan(plan)}
                    style={{
                      backgroundColor: '#ffffff',
                      borderRadius: '18px',
                      padding: '28px 22px',
                      border: isSelected ? '3px solid #00DC94' : '2px solid #e2e8f0',
                      boxShadow: isSelected
                        ? '0 12px 30px rgba(0, 220, 148, 0.18)'
                        : '0 4px 12px rgba(0, 0, 0, 0.03)',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      transition: 'all 0.2s',
                      position: 'relative',
                    }}
                  >
                    {plan.popular && (
                      <div
                        style={{
                          position: 'absolute',
                          top: '-12px',
                          left: '50%',
                          transform: 'translateX(-50%)',
                          backgroundColor: '#00DC94',
                          color: '#042f2e',
                          padding: '3px 12px',
                          borderRadius: '12px',
                          fontSize: '11px',
                          fontWeight: 800,
                          letterSpacing: '0.04em',
                          textTransform: 'uppercase',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        ★ Más Elegido
                      </div>
                    )}

                    <div>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'baseline',
                          marginBottom: '8px',
                          marginTop: '6px',
                        }}
                      >
                        <h3 style={{ fontSize: '20px', fontWeight: 800, margin: 0, color: '#0f172a' }}>
                          {plan.name}
                        </h3>
                      </div>

                      <p
                        style={{
                          fontSize: '13px',
                          color: '#64748b',
                          minHeight: '38px',
                          margin: '0 0 16px',
                          lineHeight: 1.4,
                        }}
                      >
                        {plan.tagline}
                      </p>

                      <div
                        style={{
                          marginBottom: '18px',
                          borderBottom: '1px solid #f1f5f9',
                          paddingBottom: '16px',
                        }}
                      >
                        <div style={{ fontSize: '26px', fontWeight: 800, color: '#0f172a', lineHeight: 1.2 }}>
                          {price}
                        </div>
                        <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 500, marginTop: '2px' }}>
                          Facturación {period}
                        </div>
                      </div>

                      <ul
                        style={{
                          listStyle: 'none',
                          padding: 0,
                          margin: 0,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '10px',
                        }}
                      >
                        {plan.features.map((feat, i) => (
                          <li
                            key={i}
                            style={{
                              fontSize: '13px',
                              color: '#334155',
                              display: 'flex',
                              alignItems: 'flex-start',
                              gap: '8px',
                            }}
                          >
                            <span style={{ color: '#00DC94', fontWeight: 800, fontSize: '14px' }}>✓</span>
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSelectPlan(plan);
                      }}
                      style={{
                        marginTop: '24px',
                        width: '100%',
                        padding: '12px',
                        borderRadius: '10px',
                        border: 'none',
                        backgroundColor: isSelected ? '#00DC94' : '#f1f5f9',
                        color: isSelected ? '#042f2e' : '#334155',
                        fontWeight: 700,
                        fontSize: '14px',
                        cursor: 'pointer',
                        transition: 'all 0.2s',
                      }}
                    >
                      {isSelected ? 'Elegir' : 'Seleccionar'}
                    </button>
                  </div>
                );
              })}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
              <button
                type="button"
                onClick={() => setCurrentStep(2)}
                style={{
                  padding: '12px 20px',
                  borderRadius: '10px',
                  border: '1px solid #cbd5e1',
                  backgroundColor: '#ffffff',
                  color: '#334155',
                  fontWeight: 600,
                  fontSize: '14px',
                  cursor: 'pointer',
                }}
              >
                ← Volver a modalidad
              </button>

              <button
                type="button"
                onClick={() => setCurrentStep(4)}
                style={{
                  padding: '14px 28px',
                  borderRadius: '10px',
                  border: 'none',
                  backgroundColor: '#00DC94',
                  color: '#042f2e',
                  fontWeight: 800,
                  fontSize: '15px',
                  cursor: 'pointer',
                  boxShadow: '0 4px 12px rgba(0, 220, 148, 0.3)',
                }}
              >
                Continuar al pago
              </button>
            </div>

            <div style={{ textAlign: 'center', marginTop: '24px' }}>
              <button
                type="button"
                onClick={handleRedirectToOtherPayments}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#64748b',
                  fontSize: '13px',
                  cursor: 'pointer',
                  textDecoration: 'underline',
                  fontWeight: 500,
                }}
              >
                ¿Buscas otros medios de pago (transferencia, PSE o factura corporativa)? Haz clic aquí
              </button>
            </div>
          </div>
        )}

        {/* ===================== PASO 4: INICIAR SESIÓN (USUARIO EXISTENTE) + PAGO ===================== */}
        {currentStep === 4 && (
          <div style={{ maxWidth: '980px', margin: '0 auto' }}>
            <div style={{ textAlign: 'center', marginBottom: '32px' }}>
              <h1 style={{ fontSize: '32px', fontWeight: 800, margin: '0 0 8px', color: '#0f172a' }}>
                Inicia sesión y realiza tu pago
              </h1>
              <p style={{ fontSize: '15px', color: '#64748b', margin: 0 }}>
                Solo usuarios ya creados en {selectedInstance.name} pueden realizar el pago. Al aprobarse, actualizaremos tu suscripción al plan {selectedPlan.name}.
              </p>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                gap: '24px',
                alignItems: 'start',
              }}
            >
              {/* Columna Izquierda: Login requerido o Formulario de Pago */}
              <div
                style={{
                  backgroundColor: '#ffffff',
                  borderRadius: '20px',
                  padding: '32px',
                  boxShadow: '0 8px 24px rgba(0, 0, 0, 0.05)',
                  border: '1px solid #e2e8f0',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '20px',
                }}
              >
                {errorMessage && (
                  <div
                    ref={errorBannerRef}
                    role="alert"
                    tabIndex={-1}
                    style={{
                      backgroundColor: '#fef2f2',
                      border: '1px solid #fecaca',
                      borderRadius: '12px',
                      padding: '14px 16px',
                      color: '#b91c1c',
                      fontSize: '13px',
                      fontWeight: 600,
                      outline: 'none',
                    }}
                  >
                    ⚠️ {errorMessage}
                  </div>
                )}

                {!loggedInUser ? (
                  <form
                    method="post"
                    onSubmit={handleLoginExistingUser}
                    style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}
                  >
                    <div>
                      <h2 style={{ fontSize: '17px', fontWeight: 800, margin: '0 0 6px', color: '#0f172a' }}>
                        1. Inicia sesión con tu usuario de {selectedInstance.name}
                      </h2>
                      <p style={{ fontSize: '13px', color: '#64748b', margin: 0, lineHeight: 1.5 }}>
                        Para pagar un plan y actualizar tu cuenta debes iniciar sesión primero con tu usuario ya registrado.
                      </p>
                    </div>

                    <div>
                      <label
                        htmlFor="pricing-login-email"
                        style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}
                      >
                        Correo electrónico <span aria-hidden="true">*</span>
                      </label>
                      <input
                        id="pricing-login-email"
                        name="email"
                        type="email"
                        required
                        autoComplete="username"
                        spellCheck={false}
                        autoCorrect="off"
                        autoCapitalize="none"
                        enterKeyHint="next"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="tu@correo.com"
                        style={inputStyle}
                      />
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                        <label
                          htmlFor="pricing-login-password"
                          style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155' }}
                        >
                          Contraseña <span aria-hidden="true">*</span>
                        </label>
                        <button
                          type="button"
                          aria-pressed={showPassword}
                          aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                          onClick={() => setShowPassword((prev) => !prev)}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#0f766e',
                            fontSize: '12px',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          {showPassword ? 'Ocultar' : 'Mostrar'}
                        </button>
                      </div>
                      <input
                        id="pricing-login-password"
                        name="password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoComplete="current-password"
                        enterKeyHint="done"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        style={inputStyle}
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={isLoggingIn}
                      style={{
                        padding: '13px',
                        borderRadius: '10px',
                        border: 'none',
                        backgroundColor: '#0f172a',
                        color: '#ffffff',
                        fontWeight: 700,
                        fontSize: '14px',
                        cursor: isLoggingIn ? 'not-allowed' : 'pointer',
                        marginTop: '4px',
                        minHeight: '48px',
                      }}
                    >
                      {isLoggingIn ? 'Iniciando sesión...' : 'Iniciar sesión para pagar →'}
                    </button>

                    <div
                      style={{
                        borderTop: '1px solid #f1f5f9',
                        paddingTop: '14px',
                        textAlign: 'center',
                        fontSize: '13px',
                        color: '#64748b',
                      }}
                    >
                      ¿Aún no tienes usuario creado?{' '}
                      <Link
                        to={`/registro?comunidad=${selectedInstance.id}`}
                        style={{ color: '#0f766e', fontWeight: 700, textDecoration: 'underline' }}
                      >
                        Crea tu cuenta gratis ({selectedInstance.freeTrialMonths === 1 ? '1 mes' : `${selectedInstance.freeTrialMonths} meses`} sin tarjeta) →
                      </Link>
                    </div>
                  </form>
                ) : (
                  <form
                    method="post"
                    onSubmit={handleSubmitPayment}
                    style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}
                  >
                    {/* Cuenta autenticada */}
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                        <h2 style={{ fontSize: '15px', fontWeight: 800, margin: 0, color: '#0f172a' }}>
                          1. Cuenta autenticada ({selectedInstance.name})
                        </h2>
                        <button
                          type="button"
                          onClick={() => {
                            setLoggedInUser(null);
                            setPassword('');
                            setErrorMessage(null);
                          }}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#0f766e',
                            fontSize: '12px',
                            fontWeight: 700,
                            cursor: 'pointer',
                            textDecoration: 'underline',
                          }}
                        >
                          Cambiar cuenta
                        </button>
                      </div>

                      <div
                        style={{
                          backgroundColor: '#f0fdf4',
                          border: '1px solid #86efac',
                          borderRadius: '10px',
                          padding: '12px 14px',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '6px',
                        }}
                      >
                        <div style={{ fontSize: '12px', color: '#166534', fontWeight: 700 }}>
                          ✓ Sesión iniciada como:
                        </div>
                        <div style={{ fontSize: '14px', color: '#0f172a', fontWeight: 800 }}>
                          {loggedInUser.email} {loggedInUser.full_name ? `(${loggedInUser.full_name})` : ''}
                        </div>
                        {currentAccountStatusBadge && (
                          <span
                            style={{
                              display: 'inline-block',
                              alignSelf: 'flex-start',
                              marginTop: '2px',
                              padding: '3px 10px',
                              borderRadius: '999px',
                              fontSize: '11px',
                              fontWeight: 700,
                              backgroundColor: currentAccountStatusBadge.bg,
                              color: currentAccountStatusBadge.color,
                              border: `1px solid ${currentAccountStatusBadge.border}`,
                            }}
                          >
                            {currentAccountStatusBadge.label}
                          </span>
                        )}
                      </div>

                      {isPaidPlanActive(loggedInUser) && (
                        <div
                          style={{
                            marginTop: '10px',
                            backgroundColor: '#eff6ff',
                            border: '1px solid #bfdbfe',
                            borderRadius: '10px',
                            padding: '10px 12px',
                            fontSize: '12px',
                            color: '#1e40af',
                            fontWeight: 600,
                          }}
                        >
                          Ya cuentas con una suscripción paga vigente ({loggedInUser.subscription_type}). Si deseas mejorar a un plan superior o cambiar a facturación anual, puedes continuar con el pago.
                        </div>
                      )}
                    </div>

                    <div style={{ height: '1px', backgroundColor: '#e2e8f0' }} />

                    {/* Sección 2: Pago con Tarjeta de Crédito/Débito */}
                    <div>
                      <div style={{ marginBottom: '12px' }}>
                        <h2 style={{ fontSize: '15px', fontWeight: 800, margin: 0, color: '#0f172a' }}>
                          2. Datos de tu tarjeta
                        </h2>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        <div>
                          <label
                            htmlFor="cc-number"
                            style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}
                          >
                            Número de tarjeta <span aria-hidden="true">*</span>
                          </label>
                          <input
                            id="cc-number"
                            name="cc-number"
                            type="text"
                            required
                            autoComplete="cc-number"
                            inputMode="numeric"
                            enterKeyHint="next"
                            value={cardNumber}
                            onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                            placeholder="4242 4242 4242 4242"
                            maxLength={19}
                            style={inputStyle}
                          />
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                          <div>
                            <label
                              htmlFor="cc-exp"
                              style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '2px' }}
                            >
                              Vencimiento <span aria-hidden="true">*</span>
                            </label>
                            <span
                              id="cc-exp-hint"
                              style={{ display: 'block', fontSize: '11px', color: '#64748b', marginBottom: '4px' }}
                            >
                              Formato: MM/AA
                            </span>
                            <input
                              id="cc-exp"
                              name="cc-exp"
                              type="text"
                              required
                              autoComplete="cc-exp"
                              inputMode="numeric"
                              aria-describedby="cc-exp-hint"
                              enterKeyHint="next"
                              value={expDate}
                              onChange={(e) => setExpDate(formatExpiry(e.target.value))}
                              placeholder="MM/AA"
                              maxLength={5}
                              style={inputStyle}
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="cc-csc"
                              style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '2px' }}
                            >
                              CVV / CVC <span aria-hidden="true">*</span>
                            </label>
                            <span
                              id="cc-csc-hint"
                              style={{ display: 'block', fontSize: '11px', color: '#64748b', marginBottom: '4px' }}
                            >
                              3 o 4 dígitos
                            </span>
                            <input
                              id="cc-csc"
                              name="cc-csc"
                              type="text"
                              required
                              autoComplete="cc-csc"
                              inputMode="numeric"
                              aria-describedby="cc-csc-hint"
                              enterKeyHint="next"
                              maxLength={4}
                              value={cvv}
                              onChange={(e) => setCvv(e.target.value.replace(/\D/g, ''))}
                              placeholder="123"
                              style={inputStyle}
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="cc-installments"
                              style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '2px' }}
                            >
                              Cuotas
                            </label>
                            <span
                              style={{ display: 'block', fontSize: '11px', color: '#64748b', marginBottom: '4px' }}
                            >
                              Diferido
                            </span>
                            <select
                              id="cc-installments"
                              name="installments"
                              value={installments}
                              onChange={(e) => setInstallments(Number(e.target.value))}
                              style={inputStyle}
                            >
                              {[1, 2, 3, 6, 12].map((n) => (
                                <option key={n} value={n}>
                                  {n} {n === 1 ? 'cuota' : 'cuotas'}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor="cc-name"
                            style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}
                          >
                            Nombre del titular <span aria-hidden="true">*</span>
                          </label>
                          <input
                            id="cc-name"
                            name="cc-name"
                            type="text"
                            required
                            autoComplete="cc-name"
                            enterKeyHint="done"
                            value={cardHolder}
                            onChange={(e) => setCardHolder(e.target.value)}
                            placeholder="Como aparece en la tarjeta"
                            style={inputStyle}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Consentimientos Wompi y Habeas Data */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '12px', color: '#475569' }}>
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                        <input
                          id="pricing-terms"
                          name="accepted_terms"
                          type="checkbox"
                          checked={acceptedTerms}
                          onChange={(e) => setAcceptedTerms(e.target.checked)}
                          style={{ marginTop: '3px', width: '16px', height: '16px', accentColor: '#00DC94', cursor: 'pointer', flexShrink: 0 }}
                        />
                        <label htmlFor="pricing-terms" style={{ cursor: 'pointer', lineHeight: 1.5 }}>
                          Acepto los{' '}
                          <a
                            href="/legal/terminos-y-condiciones.pdf"
                            target="_blank"
                            rel="noreferrer"
                            style={{ color: '#0f766e', fontWeight: 600, textDecoration: 'underline' }}
                          >
                            Términos y Condiciones de Almah
                          </a>{' '}
                          y el{' '}
                          <a
                            href={merchantAcceptance?.terms_permalink || 'https://wompi.com/es/co/reglamento-usuarios-colombia'}
                            target="_blank"
                            rel="noreferrer"
                            style={{ color: '#0f766e', fontWeight: 600, textDecoration: 'underline' }}
                          >
                            reglamento de Wompi
                          </a>{' '}
                          para procesar el pago de mi suscripción.
                        </label>
                      </div>

                      <DataTreatmentConsent
                        accepted={acceptedPersonalData}
                        onChangeAccepted={(acc, ts) => {
                          setAcceptedPersonalData(acc);
                          setDataTreatmentAcceptedAt(ts);
                        }}
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={isProcessing}
                      style={{
                        padding: '15px',
                        borderRadius: '12px',
                        border: 'none',
                        backgroundColor: '#00DC94',
                        color: '#042f2e',
                        fontWeight: 800,
                        fontSize: '15px',
                        cursor: isProcessing ? 'not-allowed' : 'pointer',
                        boxShadow: '0 4px 14px rgba(0, 220, 148, 0.4)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px',
                        opacity: isProcessing ? 0.7 : 1,
                        minHeight: '50px',
                      }}
                    >
                      {isProcessing ? (
                        <>
                          <span
                            aria-hidden="true"
                            style={{
                              width: '18px',
                              height: '18px',
                              border: '2px solid #042f2e',
                              borderTopColor: 'transparent',
                              borderRadius: '50%',
                              animation: 'spin 0.8s linear infinite',
                            }}
                          />
                          <span>{processingMessage}</span>
                        </>
                      ) : (
                        <span>
                          Pagar {activePrice} ({cycleLabel})
                        </span>
                      )}
                    </button>

                    <div style={{ textAlign: 'center', marginTop: '4px' }}>
                      <button
                        type="button"
                        onClick={handleRedirectToOtherPayments}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#64748b',
                          fontSize: '13px',
                          cursor: 'pointer',
                          textDecoration: 'underline',
                          fontWeight: 500,
                        }}
                      >
                        ¿Prefieres pagar por otros medios de pago? Diligencia el formulario aquí
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Resumen Lateral */}
              <div
                style={{
                  backgroundColor: '#ffffff',
                  borderRadius: '20px',
                  padding: '28px',
                  boxShadow: '0 8px 24px rgba(0, 0, 0, 0.05)',
                  border: '1px solid #e2e8f0',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '18px',
                }}
              >
                <h3
                  style={{
                    fontSize: '14px',
                    fontWeight: 700,
                    color: '#64748b',
                    margin: 0,
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                  }}
                >
                  Resumen de la Suscripción
                </h3>

                <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                  <img
                    src={selectedInstance.logo}
                    alt={selectedInstance.name}
                    style={{ height: '42px', objectFit: 'contain' }}
                  />
                  <div>
                    <div style={{ fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>
                      {selectedInstance.name}
                    </div>
                    <div style={{ fontSize: '13px', color: '#0f766e', fontWeight: 600 }}>
                      Plan {selectedPlan.name} • {cycleLabel}
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    borderTop: '1px solid #f1f5f9',
                    borderBottom: '1px solid #f1f5f9',
                    padding: '14px 0',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                    fontSize: '13px',
                    color: '#64748b',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Ciclo de facturación:</span>
                    <strong style={{ color: '#0f172a' }}>{cycleLabel}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Vigencia al activar:</span>
                    <strong style={{ color: '#0f172a' }}>
                      {billingCycle === 'annual' ? '1 año (365 días)' : '30 días'}
                    </strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Total a pagar hoy:</span>
                    <strong style={{ color: '#0f172a', fontSize: '15px' }}>{activePrice}</strong>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setCurrentStep(3)}
                  style={{
                    padding: '10px',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    backgroundColor: '#ffffff',
                    color: '#334155',
                    fontWeight: 600,
                    fontSize: '13px',
                    cursor: 'pointer',
                  }}
                >
                  ← Cambiar de plan
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ===================== PASO 5: CONFIRMACIÓN Y ÉXITO ===================== */}
        {currentStep === 5 && successInfo && (
          <div
            style={{
              maxWidth: '580px',
              margin: '0 auto',
              backgroundColor: '#ffffff',
              borderRadius: '20px',
              padding: '44px 36px',
              boxShadow: '0 15px 35px rgba(0, 0, 0, 0.08)',
              border: '1px solid #e2e8f0',
              textAlign: 'center',
            }}
          >
            <div
              aria-hidden="true"
              style={{
                width: '80px',
                height: '80px',
                borderRadius: '50%',
                backgroundColor: successInfo.status === 'APPROVED' ? '#dcfce7' : '#fef9c3',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 24px',
                color: successInfo.status === 'APPROVED' ? '#16a34a' : '#ca8a04',
                fontSize: '36px',
                fontWeight: 800,
              }}
            >
              {successInfo.status === 'APPROVED' ? '✓' : '⏳'}
            </div>

            <h2 style={{ fontSize: '28px', fontWeight: 800, margin: '0 0 10px', color: '#0f172a' }}>
              {successInfo.status === 'APPROVED'
                ? '¡Pago Aprobado y Suscripción Actualizada!'
                : 'Pago en Proceso de Confirmación'}
            </h2>
            <p style={{ fontSize: '15px', color: '#64748b', margin: '0 0 28px', lineHeight: 1.5 }}>
              {successInfo.status === 'APPROVED' ? (
                <>
                  Tu suscripción al <strong>Plan {successInfo.planName} ({successInfo.cycleLabel})</strong> en{' '}
                  <strong>{selectedInstance.name}</strong> ya quedó activa para la cuenta{' '}
                  <strong>{successInfo.email}</strong>.
                </>
              ) : (
                <>
                  Tu pago para el <strong>Plan {successInfo.planName}</strong> está siendo validado por la entidad financiera. En cuanto se apruebe, actualizaremos la cuenta <strong>{successInfo.email}</strong>.
                </>
              )}
            </p>

            {errorMessage && (
              <div
                role="alert"
                style={{
                  backgroundColor: '#fef2f2',
                  border: '1px solid #fecaca',
                  borderRadius: '12px',
                  padding: '12px 14px',
                  color: '#b91c1c',
                  fontSize: '13px',
                  fontWeight: 600,
                  marginBottom: '20px',
                  textAlign: 'left',
                }}
              >
                ⚠️ {errorMessage}
              </div>
            )}

            <div
              style={{
                backgroundColor: '#f8fafc',
                borderRadius: '12px',
                padding: '20px',
                textAlign: 'left',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
                marginBottom: '28px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', gap: '12px' }}>
                <span style={{ color: '#64748b' }}>Comunidad:</span>
                <span style={{ fontWeight: 700, color: '#0f172a' }}>{selectedInstance.name}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', gap: '12px' }}>
                <span style={{ color: '#64748b' }}>Plan adquirido:</span>
                <span style={{ fontWeight: 700, color: '#0f172a' }}>
                  {successInfo.planName} ({successInfo.cycleLabel})
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', gap: '12px' }}>
                <span style={{ color: '#64748b' }}>Monto pagado:</span>
                <span style={{ fontWeight: 700, color: '#16a34a' }}>{successInfo.amount}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', gap: '12px' }}>
                <span style={{ color: '#64748b' }}>Referencia Wompi:</span>
                <span style={{ fontWeight: 700, color: '#0f172a', fontFamily: 'monospace' }}>
                  {successInfo.reference}
                </span>
              </div>
              {formatDateEs(successInfo.expiresAt) && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', gap: '12px' }}>
                  <span style={{ color: '#64748b' }}>Vigente hasta:</span>
                  <span style={{ fontWeight: 700, color: '#0f172a' }}>
                    {formatDateEs(successInfo.expiresAt)}
                  </span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', gap: '12px' }}>
                <span style={{ color: '#64748b' }}>Cuenta asociada:</span>
                <span style={{ fontWeight: 700, color: '#0f172a' }}>{successInfo.email}</span>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {successInfo.status === 'PENDING' && (
                <button
                  type="button"
                  disabled={isReverifying}
                  onClick={handleManualReverify}
                  style={{
                    width: '100%',
                    padding: '14px',
                    borderRadius: '12px',
                    border: '1px solid #0f172a',
                    backgroundColor: '#0f172a',
                    color: '#ffffff',
                    fontSize: '15px',
                    fontWeight: 700,
                    cursor: isReverifying ? 'not-allowed' : 'pointer',
                  }}
                >
                  {isReverifying ? 'Verificando estado...' : 'Verificar estado del pago'}
                </button>
              )}

              <button
                type="button"
                onClick={handleRedirectToApp}
                style={{
                  width: '100%',
                  padding: '16px',
                  borderRadius: '12px',
                  border: 'none',
                  backgroundColor: '#00DC94',
                  color: '#042f2e',
                  fontSize: '16px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  boxShadow: '0 4px 14px rgba(0, 220, 148, 0.4)',
                }}
              >
                Ingresar a {selectedInstance.name} →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default PricingPage;
