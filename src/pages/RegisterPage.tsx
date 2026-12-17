import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import DataTreatmentConsent from '../components/DataTreatmentConsent';
import {
  DATA_TREATMENT_VERSION,
  type InstanceOption,
  addMonthsDate,
  findInstanceByQuery,
  formatFreeTrialMonths,
  instances,
  presetAvatars,
} from '../config/instances';
import { signupUser } from '../services/paymentApi';

const RegisterPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const preselectedInstance = findInstanceByQuery(searchParams.get('comunidad'));

  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(preselectedInstance ? 2 : 1);
  const [selectedInstance, setSelectedInstance] = useState<InstanceOption>(
    preselectedInstance || instances[0]
  );

  // Datos de la cuenta (sin tarjeta)
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Consentimientos
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [acceptedPersonalData, setAcceptedPersonalData] = useState(false);
  const [dataTreatmentAcceptedAt, setDataTreatmentAcceptedAt] = useState<string | null>(null);

  // Estado del proceso
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [registrationResult, setRegistrationResult] = useState<{
    email: string;
    startedAt: string;
    expiresAt: string;
    pendingVerification: boolean;
  } | null>(null);

  const stepHeadingRef = useRef<HTMLHeadingElement>(null);
  const errorBannerRef = useRef<HTMLDivElement>(null);
  const hasNavigatedRef = useRef(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    if (hasNavigatedRef.current) {
      stepHeadingRef.current?.focus();
    }
  }, [currentStep]);

  useEffect(() => {
    if (errorMessage) {
      errorBannerRef.current?.focus();
    }
  }, [errorMessage]);

  const formatDateEs = (isoOrDate: string | Date) => {
    const parsed = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
    if (Number.isNaN(parsed.getTime())) return '—';
    return parsed.toLocaleDateString('es-CO', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const today = new Date();
  const trialMonths = selectedInstance.freeTrialMonths;
  const trialPeriodLabel = formatFreeTrialMonths(trialMonths);
  const trialPeriodTitle = formatFreeTrialMonths(trialMonths, true);
  const estimatedTrialEnd = addMonthsDate(today, trialMonths);

  const handleSelectInstance = (inst: InstanceOption) => {
    hasNavigatedRef.current = true;
    setSelectedInstance(inst);
    setErrorMessage(null);
    setCurrentStep(2);
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const cleanFullName = fullName.trim();
    const cleanUsername = username.trim();
    const cleanEmail = email.trim();

    if (!cleanFullName || !cleanUsername) {
      setErrorMessage('Por favor ingresa tu nombre completo y un nombre de usuario.');
      return;
    }

    if (!cleanEmail) {
      setErrorMessage('Por favor ingresa un correo electrónico válido.');
      return;
    }

    if (!password || password.length < 8) {
      setErrorMessage('La contraseña debe tener al menos 8 caracteres.');
      return;
    }

    if (!acceptedTerms || !acceptedPersonalData) {
      setErrorMessage(
        'Debes aceptar los Términos y Condiciones y autorizar el tratamiento de datos personales para crear tu cuenta.'
      );
      return;
    }

    const consentTimestamp = dataTreatmentAcceptedAt || new Date().toISOString();
    setIsSubmitting(true);

    try {
      const res = await signupUser(selectedInstance.backendUrl, {
        email: cleanEmail,
        password,
        options: {
          data: {
            full_name: cleanFullName,
            username: cleanUsername,
            avatar_url: presetAvatars[0],
            data_treatment_accepted: true,
            data_treatment_accepted_at: consentTimestamp,
            data_treatment_version: DATA_TREATMENT_VERSION,
          },
        },
      });

      const startedAt = res.subscription_started_at || new Date().toISOString();
      const expiresAt =
        res.subscription_expires_at ||
        addMonthsDate(new Date(startedAt), selectedInstance.freeTrialMonths).toISOString();

      hasNavigatedRef.current = true;
      setRegistrationResult({
        email: res.email || cleanEmail,
        startedAt,
        expiresAt,
        pendingVerification: res.status === 'pending_verification',
      });
      setCurrentStep(3);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'No se pudo completar el registro.';
      setErrorMessage(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoToPlatform = () => {
    window.location.href = selectedInstance.redirectUrl;
  };

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '12px 14px',
    borderRadius: '10px',
    border: '1px solid #cbd5e1',
    fontSize: 'max(1rem, 1em)',
    minHeight: '48px',
    boxSizing: 'border-box',
    backgroundColor: '#ffffff',
    color: '#0f172a',
  };

  const labelStyle: React.CSSProperties = {
    display: 'block',
    fontSize: '13px',
    fontWeight: 700,
    color: '#1e293b',
    marginBottom: '6px',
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
      <div style={{ maxWidth: '1060px', margin: '0 auto', padding: '0 16px' }}>
        {/* Stepper accesible */}
        <nav aria-label="Progreso del registro" style={{ marginBottom: '36px' }}>
          <ol
            style={{
              listStyle: 'none',
              padding: 0,
              margin: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '12px',
              flexWrap: 'wrap',
            }}
          >
            {[
              { num: 1 as const, label: '1. Comunidad' },
              { num: 2 as const, label: '2. Crear cuenta' },
              { num: 3 as const, label: '3. Acceso activado' },
            ].map((s, idx) => {
              const isActive = currentStep === s.num;
              const isCompleted = currentStep > s.num;
              return (
                <React.Fragment key={s.num}>
                  {idx > 0 && (
                    <li aria-hidden="true">
                      <div
                        style={{
                          width: '28px',
                          height: '2px',
                          backgroundColor: currentStep >= s.num ? '#00DC94' : '#e2e8f0',
                        }}
                      />
                    </li>
                  )}
                  <li aria-current={isActive ? 'step' : undefined}>
                    <button
                      type="button"
                      disabled={!(s.num < currentStep && !isSubmitting && currentStep !== 3)}
                      onClick={() => {
                        if (s.num < currentStep && !isSubmitting && currentStep !== 3) {
                          hasNavigatedRef.current = true;
                          setCurrentStep(s.num);
                        }
                      }}
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: '4px 6px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        cursor:
                          s.num < currentStep && !isSubmitting && currentStep !== 3
                            ? 'pointer'
                            : 'default',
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
                          backgroundColor: isCompleted
                            ? '#00DC94'
                            : isActive
                            ? '#0f172a'
                            : '#e2e8f0',
                          color: isCompleted ? '#042f2e' : isActive ? '#ffffff' : '#64748b',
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

        {/* ===================== PASO 1: SELECCIONAR COMUNIDAD ===================== */}
        {currentStep === 1 && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <div style={{ textAlign: 'center', maxWidth: '680px', marginBottom: '36px' }}>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  backgroundColor: '#ccfbf1',
                  color: '#0f766e',
                  padding: '6px 14px',
                  borderRadius: '999px',
                  fontSize: '12px',
                  fontWeight: 800,
                  marginBottom: '14px',
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                }}
              >
                Acceso gratis • Sin tarjeta de crédito
              </div>
              <h1
                ref={stepHeadingRef}
                tabIndex={-1}
                style={{
                  fontSize: 'clamp(28px, 4vw, 38px)',
                  fontWeight: 800,
                  margin: '0 0 12px',
                  color: '#0f172a',
                  letterSpacing: '-0.02em',
                  outline: 'none',
                }}
              >
                Elige tu comunidad para comenzar gratis
              </h1>
              <p style={{ fontSize: '17px', color: '#64748b', lineHeight: 1.5, margin: 0 }}>
                Crea tu usuario en segundos y disfruta un período de acceso gratuito (estado{' '}
                <strong>FREE</strong>), sin registrar tarjeta ni medios de pago.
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
                    style={{
                      backgroundColor: '#ffffff',
                      borderRadius: '20px',
                      padding: '44px 30px',
                      border: isSelected ? '3px solid #00DC94' : '2px solid #e2e8f0',
                      boxShadow: isSelected
                        ? '0 16px 36px rgba(0, 220, 148, 0.16)'
                        : '0 6px 18px rgba(0, 0, 0, 0.04)',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      minHeight: '260px',
                      position: 'relative',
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
                        height: '100px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: '100%',
                        marginBottom: '18px',
                      }}
                    >
                      <img
                        src={inst.logo}
                        alt={inst.name}
                        style={{ maxHeight: '80px', maxWidth: '85%', objectFit: 'contain' }}
                      />
                    </div>

                    <div style={{ textAlign: 'center' }}>
                      <h2
                        style={{
                          fontSize: '20px',
                          fontWeight: 700,
                          margin: '0 0 8px',
                          color: '#0f172a',
                        }}
                      >
                        {inst.name}
                      </h2>
                      <p style={{ fontSize: '13px', color: '#64748b', margin: 0, lineHeight: 1.5 }}>
                        {inst.description}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSelectInstance(inst)}
                      style={{
                        marginTop: '24px',
                        width: '100%',
                        backgroundColor: '#00DC94',
                        color: '#042f2e',
                        border: 'none',
                        borderRadius: '10px',
                        padding: '12px 24px',
                        fontSize: '14px',
                        fontWeight: 800,
                        cursor: 'pointer',
                      }}
                    >
                      Unirme a {inst.name} →
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ===================== PASO 2: CREAR CUENTA (SIN TARJETA) ===================== */}
        {currentStep === 2 && (
          <div style={{ maxWidth: '980px', margin: '0 auto' }}>
            <div style={{ textAlign: 'center', marginBottom: '32px' }}>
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
                {selectedInstance.name} • {trialPeriodLabel} gratis sin tarjeta
              </div>
              <h1
                ref={stepHeadingRef}
                tabIndex={-1}
                style={{
                  fontSize: 'clamp(26px, 3.5vw, 34px)',
                  fontWeight: 800,
                  margin: '0 0 8px',
                  color: '#0f172a',
                  outline: 'none',
                }}
              >
                Crea tu usuario en Almah
              </h1>
              <p style={{ fontSize: '15px', color: '#64748b', margin: 0 }}>
                Regístrate hoy y obtén acceso inmediato en estado <strong>FREE</strong> durante{' '}
                {trialPeriodLabel} {trialMonths === 1 ? 'completo' : 'completos'}.
              </p>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
                gap: '24px',
                alignItems: 'start',
              }}
            >
              <form
                method="post"
                onSubmit={handleSignup}
                aria-labelledby="reg-form-heading"
                style={{
                  backgroundColor: '#ffffff',
                  borderRadius: '20px',
                  padding: '32px',
                  boxShadow: '0 8px 24px rgba(0, 0, 0, 0.05)',
                  border: '1px solid #e2e8f0',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '18px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                  <h2 id="reg-form-heading" style={{ fontSize: '18px', fontWeight: 800, margin: 0, color: '#0f172a' }}>
                    Datos de tu cuenta
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      hasNavigatedRef.current = true;
                      setErrorMessage(null);
                      setCurrentStep(1);
                    }}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#0f766e',
                      fontSize: '12px',
                      fontWeight: 700,
                      textDecoration: 'underline',
                      cursor: 'pointer',
                    }}
                  >
                    Cambiar comunidad
                  </button>
                </div>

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

                <div>
                  <label htmlFor="reg-fullname" style={labelStyle}>
                    Nombre completo <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id="reg-fullname"
                    name="full_name"
                    type="text"
                    required
                    autoComplete="name"
                    enterKeyHint="next"
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    placeholder="Juan Pérez"
                    style={inputStyle}
                  />
                </div>

                <div>
                  <label htmlFor="reg-username" style={labelStyle}>
                    Nombre de usuario <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id="reg-username"
                    name="username"
                    type="text"
                    required
                    autoComplete="username"
                    spellCheck={false}
                    autoCorrect="off"
                    autoCapitalize="none"
                    enterKeyHint="next"
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    placeholder="juan_legal"
                    style={inputStyle}
                  />
                </div>

                <div>
                  <label htmlFor="reg-email" style={labelStyle}>
                    Correo electrónico <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id="reg-email"
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    spellCheck={false}
                    autoCorrect="off"
                    autoCapitalize="none"
                    enterKeyHint="next"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    placeholder="tu@correo.com"
                    style={inputStyle}
                  />
                </div>

                <div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: '6px',
                    }}
                  >
                    <label htmlFor="reg-password" style={{ ...labelStyle, marginBottom: 0 }}>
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
                        padding: '2px 4px',
                      }}
                    >
                      {showPassword ? 'Ocultar' : 'Mostrar'}
                    </button>
                  </div>
                  <span
                    id="reg-password-hint"
                    style={{ display: 'block', fontSize: '12px', color: '#64748b', marginBottom: '6px' }}
                  >
                    Mínimo 8 caracteres.
                  </span>
                  <input
                    id="reg-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    enterKeyHint="done"
                    aria-describedby="reg-password-hint"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    placeholder="••••••••"
                    style={inputStyle}
                  />
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '12px', color: '#475569' }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                    <input
                      id="reg-terms"
                      name="accepted_terms"
                      type="checkbox"
                      checked={acceptedTerms}
                      onChange={(e) => setAcceptedTerms(e.target.checked)}
                      style={{
                        marginTop: '3px',
                        width: '16px',
                        height: '16px',
                        accentColor: '#00DC94',
                        cursor: 'pointer',
                        flexShrink: 0,
                      }}
                    />
                    <label htmlFor="reg-terms" style={{ cursor: 'pointer', lineHeight: 1.5 }}>
                      Acepto los{' '}
                      <a
                        href="/legal/terminos-y-condiciones.pdf"
                        target="_blank"
                        rel="noreferrer"
                        style={{ color: '#0f766e', fontWeight: 700, textDecoration: 'underline' }}
                      >
                        Términos y Condiciones de Almah
                      </a>
                      .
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
                  disabled={isSubmitting}
                  style={{
                    padding: '15px 18px',
                    borderRadius: '12px',
                    border: 'none',
                    backgroundColor: '#00DC94',
                    color: '#042f2e',
                    fontWeight: 800,
                    fontSize: '15px',
                    cursor: isSubmitting ? 'not-allowed' : 'pointer',
                    boxShadow: '0 4px 14px rgba(0, 220, 148, 0.4)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '10px',
                    opacity: isSubmitting ? 0.75 : 1,
                    minHeight: '50px',
                  }}
                >
                  {isSubmitting ? (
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
                      <span>Creando cuenta y activando {trialPeriodLabel} gratis...</span>
                    </>
                  ) : (
                    <span>Crear cuenta y activar {trialPeriodLabel} gratis</span>
                  )}
                </button>
              </form>

              {/* Resumen lateral */}
              <aside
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
                <h2
                  style={{
                    fontSize: '13px',
                    fontWeight: 700,
                    color: '#64748b',
                    margin: 0,
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                  }}
                >
                  Resumen de tu Acceso Gratuito
                </h2>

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
                    <div style={{ fontSize: '13px', color: '#0f766e', fontWeight: 700 }}>
                      Estado inicial: FREE ({trialPeriodLabel})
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
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                    <span>Tarjeta requerida:</span>
                    <strong style={{ color: '#16a34a' }}>No requerida</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                    <span>Cobro hoy:</span>
                    <strong style={{ color: '#16a34a', fontSize: '15px' }}>$0 COP</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                    <span>Fecha de inicio:</span>
                    <strong style={{ color: '#0f172a' }}>{formatDateEs(today)}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                    <span>Acceso FREE hasta:</span>
                    <strong style={{ color: '#0f172a' }}>{formatDateEs(estimatedTrialEnd)}</strong>
                  </div>
                </div>

                <p style={{ margin: 0, fontSize: '12.5px', lineHeight: 1.55, color: '#475569' }}>
                  Al cumplirse {trialMonths === 1 ? 'el mes' : `los ${trialMonths} meses`} desde la fecha de registro, tu cuenta pasará de estado{' '}
                  <strong>FREE</strong> a <strong>OVERDUE</strong> y se restringirá el acceso a la
                  plataforma hasta que adquieras una suscripción con tu usuario en Precios.
                </p>

                <div
                  style={{
                    backgroundColor: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderRadius: '12px',
                    padding: '14px',
                    fontSize: '13px',
                    color: '#334155',
                  }}
                >
                  ¿Ya tienes una cuenta y deseas suscribirte a un plan?{' '}
                  <Link
                    to={`/precios?comunidad=${selectedInstance.id}`}
                    style={{ color: '#0f766e', fontWeight: 700, textDecoration: 'underline' }}
                  >
                    Ir a Precios →
                  </Link>
                </div>
              </aside>
            </div>
          </div>
        )}

        {/* ===================== PASO 3: CONFIRMACIÓN ===================== */}
        {currentStep === 3 && registrationResult && (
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
                backgroundColor: '#dcfce7',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 24px',
                color: '#16a34a',
                fontSize: '36px',
                fontWeight: 800,
              }}
            >
              ✓
            </div>

            <h1
              ref={stepHeadingRef}
              tabIndex={-1}
              style={{ fontSize: '28px', fontWeight: 800, margin: '0 0 10px', color: '#0f172a', outline: 'none' }}
            >
              ¡Cuenta Creada con {trialPeriodTitle} Gratis!
            </h1>
            <p style={{ fontSize: '15px', color: '#64748b', margin: '0 0 26px', lineHeight: 1.55 }}>
              Tu usuario <strong>{registrationResult.email}</strong> ya está registrado en{' '}
              <strong>{selectedInstance.name}</strong> con estado <strong>FREE</strong> sin necesidad de
              tarjeta.
            </p>

            {registrationResult.pendingVerification && (
              <div
                style={{
                  backgroundColor: '#f0fdf4',
                  border: '1px solid #86efac',
                  borderRadius: '12px',
                  padding: '14px',
                  marginBottom: '20px',
                  color: '#166534',
                  fontSize: '13px',
                  textAlign: 'left',
                }}
              >
                ✉️ Te enviamos un correo de verificación. Revisa tu bandeja de entrada para confirmar tu
                cuenta antes de iniciar sesión.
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
                <span style={{ color: '#64748b' }}>Estado de suscripción:</span>
                <span style={{ fontWeight: 700, color: '#16a34a' }}>FREE ({trialPeriodLabel} gratis)</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', gap: '12px' }}>
                <span style={{ color: '#64748b' }}>Fecha de registro:</span>
                <span style={{ fontWeight: 700, color: '#0f172a' }}>
                  {formatDateEs(registrationResult.startedAt)}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', gap: '12px' }}>
                <span style={{ color: '#64748b' }}>Acceso gratuito hasta:</span>
                <span style={{ fontWeight: 700, color: '#0f172a' }}>
                  {formatDateEs(registrationResult.expiresAt)}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', gap: '12px' }}>
                <span style={{ color: '#64748b' }}>Cuenta asociada:</span>
                <span style={{ fontWeight: 700, color: '#0f172a' }}>{registrationResult.email}</span>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <button
                type="button"
                onClick={handleGoToPlatform}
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
                  boxShadow: '0 4px 14px rgba(0, 220, 148, 0.4)',
                }}
              >
                Ingresar a {selectedInstance.name} →
              </button>

              <Link
                to={`/precios?comunidad=${selectedInstance.id}`}
                style={{
                  fontSize: '13px',
                  fontWeight: 600,
                  color: '#475569',
                  textDecoration: 'underline',
                  padding: '6px',
                }}
              >
                Ver planes pagos en Precios
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default RegisterPage;
