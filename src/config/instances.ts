import logoRcm from '../assets/logo-rcm.png';
import logoHub from '../assets/logo-hub.png';

export interface InstanceOption {
  id: 'hub-privacidad' | 'fintech-school';
  name: string;
  badge?: string;
  description: string;
  logo: string;
  redirectUrl: string;
  backendUrl: string;
  freeTrialMonths: number;
}

export const instances: InstanceOption[] = [
  {
    id: 'hub-privacidad',
    name: 'Hub de Privacidad',
    badge: 'Recomendado',
    description: 'Gestión de datos personales, gobernanza y normativas de privacidad.',
    logo: logoHub,
    redirectUrl: import.meta.env.VITE_HUB_APP_URL || 'https://hubprivacidad.almah.ai',
    backendUrl: import.meta.env.VITE_HUB_BACKEND_URL || 'https://hubprivacidad-backend-production.up.railway.app',
    freeTrialMonths: 2,
  },
  {
    id: 'fintech-school',
    name: 'Fintech School',
    badge: 'Comunidad Activa',
    description: 'Regulación financiera, sandbox, open finance y banca digital.',
    logo: logoRcm,
    redirectUrl: import.meta.env.VITE_FINTECH_APP_URL || 'https://fintech.almah.ai',
    backendUrl: import.meta.env.VITE_FINTECH_BACKEND_URL || 'https://almah-fintech-staging.up.railway.app',
    freeTrialMonths: 1,
  },
];

export const presetAvatars = [
  'https://ui-avatars.com/api/?name=Legal+Pro&background=0f172a&color=fff',
  'https://ui-avatars.com/api/?name=Jurista&background=0f766e&color=fff',
  'https://ui-avatars.com/api/?name=Abogado&background=10b981&color=fff',
  'https://ui-avatars.com/api/?name=Consultor&background=4f46e5&color=fff',
];

export const DATA_TREATMENT_VERSION = '2026-10-23-hub-privacidad-v1';

export function findInstanceByQuery(param: string | null): InstanceOption | null {
  if (!param) return null;
  const normalized = param.trim().toLowerCase();
  if (normalized === 'hub' || normalized === 'hub-privacidad' || normalized === 'privacidad') {
    return instances[0];
  }
  if (normalized === 'fintech' || normalized === 'fintech-school') {
    return instances[1];
  }
  return null;
}

export function addMonthsDate(fromDate: Date, months: number): Date {
  const year = fromDate.getFullYear();
  const monthIndex = fromDate.getMonth() + months;
  const targetYear = year + Math.floor(monthIndex / 12);
  const targetMonth = monthIndex % 12;
  const lastDayOfTargetMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
  const clampedDay = Math.min(fromDate.getDate(), lastDayOfTargetMonth);
  const result = new Date(fromDate.getTime());
  result.setFullYear(targetYear, targetMonth, clampedDay);
  return result;
}

export function formatFreeTrialMonths(months: number, capitalize = false): string {
  if (months === 1) {
    return capitalize ? '1 Mes' : '1 mes';
  }
  return capitalize ? `${months} Meses` : `${months} meses`;
}
