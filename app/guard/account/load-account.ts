import type { AiAllowance } from "./PlanControls";
import type { GuardAccountRelease } from "../../../shared/guard-cloud-release";

type BodeeGuardDevice = {
  id: string;
  deviceRole?: "parent" | "child";
  computerName: string;
  platform: string;
  appVersion: string;
  lastSeenAt: string;
  revokedAt: string | null;
  releaseChannel?: "beta" | "stable";
};

type BodeeGuardAccount = {
  releaseOperator?: boolean;
  billingMode: "stripe" | "complimentary";
  entitlementStatus: "inactive" | "trial" | "active" | "grace";
  releaseChannel: "beta" | "stable";
  release?: GuardAccountRelease | null;
  deviceLimits?: { parent: number; child: number };
  familyPlan?: {canChange:boolean; canBoost?:boolean};
  familySetup?: { parentPasswordSet: boolean; hasChildren: boolean; atComputerStep: boolean };
  aiAllowance?: AiAllowance|null;
  enrollment?: {
    customerLaunchOpen: boolean;
    betaInvited: boolean;
    canChooseBeta: boolean;
    canStartTrial: boolean;
    canRetryTrial?: boolean;
    canSubscribe: boolean;
    reason: string | null;
  };
  trialOffer?: { minimumDays: number; endsAt: string; extendedForLaunch: boolean; paidLaunchAt: string; timeZone: string };
  trialEndsAt: string | null;
  graceEndsAt: string | null;
  currentPeriodEndsAt: string | null;
  cancelAtPeriodEnd: boolean;
  hasBillingAccount: boolean;
  trialEligible: boolean | null;
  billing: {
    available: boolean;
    trialEligible: boolean;
    plan: {
      name: string;
      amount: number;
      currency: string;
      interval: string;
      intervalCount: number;
    } | null;
    subscription: {
      status: string;
      trialEndsAt: string | null;
      currentPeriodEndsAt: string | null;
      cancelAtPeriodEnd: boolean;
    } | null;
    paymentMethod: {
      brand: string;
      last4: string;
      expMonth: number | null;
      expYear: number | null;
    } | null;
    invoices: Array<{
      number: string | null;
      status: string;
      amountPaid: number;
      amountDue: number;
      currency: string;
      createdAt: string | null;
      hostedInvoiceUrl: string | null;
      invoicePdfUrl: string | null;
    }>;
  } | null;
  devices: BodeeGuardDevice[];
};

export async function loadBodeeGuardAccount(token: string): Promise<BodeeGuardAccount | null> {
  const apiBase = process.env.BODEEGUARD_COMMERCIAL_API_URL?.replace(/\/$/, "");
  if (!apiBase) return null;
  try {
    const response = await fetch(`${apiBase}/v1/account`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store", redirect: "error",
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) return null;
    return await response.json() as BodeeGuardAccount;
  } catch {
    return null;
  }
}
