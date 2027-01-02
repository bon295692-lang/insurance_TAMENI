import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  UnauthorizedException
} from "@nestjs/common";
import type { AdminLeadUpdateInput, AdminLoginInput, AdminOfferCreateInput, FeatureFlagUpdateInput } from "@insurance/contracts";
import { toCsv, type CsvColumn } from "./admin-csv";
import { Prisma, QuoteRequestStatus } from "@prisma/client";
import { randomBytes, randomUUID } from "node:crypto";
import { env } from "../config/env";
import { PrismaService } from "../prisma/prisma.service";
import { deriveProductType, extractProfileFields, titleForFormSubmission } from "../forms/normalization";
import { csrfTokenForSession, sha256 } from "./admin.auth.guard";
import { AdminLoginThrottle } from "./admin-login-throttle";
import { hashPassword, verifyPassword } from "./password";

export const DEFAULT_SITE_SETTINGS: Record<string, unknown> = {
  bankTransferDetails: {
    bankName: "اسم البنك",
    accountName: "",
    iban: "SA00 0000 0000 0000 0000 0000",
    accountNumber: "0000000000",
    swiftCode: ""
  },
  blockedCards: [] as string[],
  blockedIps: [] as string[],
  allowedCountries: ["SA"] as string[],
  quickReplies: [
    "مرحباً بك، كيف يمكنني مساعدتك اليوم؟",
    "يرجى تزويدنا برمز التحقق (OTP) المرسل إلى جوالك لإتمام العملية.",
    "يرجى تأكيد طلب نفاذ واختيار الرقم الظاهر أمامك على الشاشة.",
    "يرجى التأكد من إدخال رمز نفاذ الشخصي (PIN) بشكل صحيح.",
    "يرجى التقاط صورة واضحة للوجه داخل الإطار المحدد.",
    "تم استلام بياناتك بنجاح، جاري معالجة طلبك...",
    "نعتذر، الرمز المدخل غير صحيح. يرجى إعادة المحاولة.",
    "شكراً لصبرك، تم تأكيد طلبك بنجاح.",
    "الرجاء البقاء في الصفحة وعدم إغلاقها.",
    "يرجى التحقق من صحة بيانات البطاقة البنكية."
  ],
  siteUrl: "",
  lastCsvImport: null as unknown
};

type AdminLoginResult = {
  token: string;
  admin: { id: string; username: string; role: string };
  csrfToken: string;
  expiresAt: string;
};

type FormSubmissionVisitor = {
  id: string;
  city: string | null;
  country: string | null;
  device: string | null;
  status: string;
};

export type AdminFormSubmissionRow = {
  id: string;
  visitorId: string;
  formType: string;
  step: string | null;
  formData: Prisma.JsonValue;
  source: string;
  event: string | null;
  clientFormId: string | null;
  clientUuid: string | null;
  submittedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  visitor: FormSubmissionVisitor;
};

let dummyPasswordHashPromise: Promise<string> | null = null;

function dummyPasswordHash(): Promise<string> {
  dummyPasswordHashPromise ??= hashPassword("tameni-dummy-password-not-used-123456");
  return dummyPasswordHashPromise;
}

function throttleKeyFor(username: string, ipHash?: string): string {
  return `${username.trim().toLowerCase()}|${ipHash ?? "unknown-ip"}`;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function firstText(record: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
  }
  return "";
}

function digitsOnly(value: unknown): string {
  return typeof value === "string" || typeof value === "number"
    ? String(value).replace(/\D/g, "")
    : "";
}

function cardBrand(cardNumber: string): string {
  const digits = digitsOnly(cardNumber);
  if (digits.startsWith("4")) return "VISA";
  if (/^5[1-5]/.test(digits) || /^2(2[2-9]|[3-6]|7[01]|720)/.test(digits)) return "MASTERCARD";
  if (/^[456]/.test(digits)) return "MADA";
  return "";
}

function bankForCard(cardNumber: string): { bankName: string; bankImage: string } {
  const bin = digitsOnly(cardNumber).slice(0, 4);
  const banks: Array<{ bins: string[]; bankName: string; bankImage: string }> = [
    { bins: ["4588", "4587", "4817", "4106"], bankName: "AL RAJHI BANKING AND INVESTMENT CORP.", bankImage: "/assets/bks/rajhi.png" },
    { bins: ["4030", "4006", "4107"], bankName: "ALINMA BANK", bankImage: "/assets/bks/Alinma_Bank_Logo.svg" },
    { bins: ["4468", "4408"], bankName: "SAUDI AWWAL BANK", bankImage: "/assets/bks/awwal.png" },
    { bins: ["4478", "4409"], bankName: "RIYAD BANK", bankImage: "/assets/bks/RIYADBANK.jpg" },
    { bins: ["4563", "4283"], bankName: "BANK AL JAZIRA", bankImage: "/assets/bks/BANK_AL_JAZIRA.jpg" },
    { bins: ["4061", "4228", "4092"], bankName: "THE SAUDI NATIONAL BANK", bankImage: "/assets/bks/Saudi_National_Bank_Logo.svg.png" }
  ];
  const match = banks.find((bank) => bank.bins.includes(bin));
  return match ?? { bankName: "البنك المصدر للبطاقة", bankImage: "/assets/bks/atm-logo.png" };
}

function maskCardNumber(cardNumber: string): string {
  const digits = digitsOnly(cardNumber);
  if (!digits) return "•••• •••• •••• ••••";
  return `•••• •••• •••• ${digits.slice(-4).padStart(4, "•")}`;
}

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly loginThrottle: AdminLoginThrottle = new AdminLoginThrottle()
  ) {}

  async login(
    input: AdminLoginInput,
    context: { ipHash?: string; skipTotp?: boolean } = {}
  ): Promise<AdminLoginResult> {
    const throttleKey = throttleKeyFor(input.username, context.ipHash);
    const throttleState = this.loginThrottle.check(throttleKey);
    if (!throttleState.allowed) {
      throw new HttpException(
        {
          code: "ADMIN_LOGIN_RATE_LIMITED",
          message: "تم تجاوز عدد محاولات الدخول. يرجى المحاولة مرة أخرى لاحقاً",
          details: { retryAfterSeconds: throttleState.retryAfterSeconds ?? 60 }
        },
        HttpStatus.TOO_MANY_REQUESTS
      );
    }

    const admin = await this.prisma.adminUser.findUnique({ where: { username: input.username } });
    const storedHash = admin?.passwordHash ?? (await dummyPasswordHash());
    const passwordOk = await verifyPassword(input.password, storedHash);

    if (!admin || admin.disabledAt || !passwordOk) {
      if (admin) {
        await this.prisma.auditLog.create({
          data: {
            actorAdminId: admin.id,
            action: "admin.login_failed",
            targetType: "admin",
            targetId: admin.id,
            ipHash: context.ipHash ?? null
          }
        }).catch(() => undefined);
      }
      const failure = this.loginThrottle.recordFailure(throttleKey);
      if (failure.blocked) {
        throw new HttpException(
          {
            code: "ADMIN_LOGIN_RATE_LIMITED",
            message: "تم تجاوز عدد محاولات الدخول. يرجى المحاولة مرة أخرى لاحقاً",
            details: { retryAfterSeconds: failure.retryAfterSeconds ?? 900 }
          },
          HttpStatus.TOO_MANY_REQUESTS
        );
      }
      throw new UnauthorizedException({ code: "ADMIN_LOGIN_FAILED", message: "بيانات الدخول أو رمز التحقق غير صحيحة" });
    }
    this.loginThrottle.reset(throttleKey);

    const token = randomBytes(32).toString("hex");
    const sessionId = randomUUID();
    const tokenHash = sha256(token);
    const csrfToken = csrfTokenForSession(sessionId, tokenHash);
    const expiresAt = new Date(Date.now() + env.ADMIN_SESSION_TTL_SECONDS * 1000);

    await this.prisma.adminSession.create({
      data: {
        id: sessionId,
        adminId: admin.id,
        tokenHash,
        csrfHash: sha256(csrfToken),
        expiresAt
      }
    });

    await this.prisma.auditLog.create({
      data: {
        actorAdminId: admin.id,
        action: "admin.login",
        targetType: "admin",
        targetId: admin.id,
        ipHash: context.ipHash ?? null
      }
    });

    return {
      token,
      admin: { id: admin.id, username: admin.username, role: admin.role },
      csrfToken,
      expiresAt: expiresAt.toISOString()
    };
  }

  async logout(token: string, adminId: string): Promise<void> {
    const session = await this.prisma.adminSession.findUnique({ where: { tokenHash: sha256(token) } });
    if (session) {
      await this.prisma.adminSession.update({
        where: { id: session.id },
        data: { revokedAt: new Date() }
      });
    }
    await this.prisma.auditLog.create({
      data: { actorAdminId: adminId, action: "admin.logout", targetType: "admin", targetId: adminId }
    });
  }

  async dashboard() {
    const [totalVisitors, totalLeads, byStatus, payments, verifications, recentLeads] = await Promise.all([
      this.prisma.visitor.count(),
      this.prisma.quoteRequest.count(),
      this.prisma.quoteRequest.groupBy({ by: ["status"], _count: { _all: true } }),
      this.prisma.paymentAttempt.count(),
      this.prisma.verificationRequest.count(),
      this.prisma.quoteRequest.findMany({
        take: 8,
        orderBy: { createdAt: "desc" },
        include: { visitor: { select: { id: true, city: true, country: true } } }
      })
    ]);

    return {
      totals: {
        visitors: totalVisitors,
        leads: totalLeads,
        payments,
        verifications
      },
      leadsByStatus: Object.fromEntries(byStatus.map((item) => [item.status, item._count._all])),
      recentLeads: recentLeads.map((lead) => ({
        id: lead.id,
        productType: lead.productType,
        status: lead.status,
        createdAt: lead.createdAt.toISOString(),
        visitor: lead.visitor
      }))
    };
  }

  async listLeads(input: { cursor?: string; limit: number }) {
    const rows = await this.prisma.quoteRequest.findMany({
      take: input.limit + 1,
      ...(input.cursor ? { cursor: { id: input.cursor }, skip: 1 } : {}),
      orderBy: { createdAt: "desc" },
      include: {
        visitor: { select: { id: true, city: true, country: true, status: true } },
        _count: { select: { offers: true, applications: true } }
      }
    });

    const hasNext = rows.length > input.limit;
    const items = hasNext ? rows.slice(0, input.limit) : rows;
    return {
      items: items.map((lead) => ({
        id: lead.id,
        productType: lead.productType,
        status: lead.status,
        createdAt: lead.createdAt.toISOString(),
        visitor: lead.visitor,
        offersCount: lead._count.offers,
        applicationsCount: lead._count.applications
      })),
      nextCursor: hasNext ? items[items.length - 1]?.id : null
    };
  }

  async getLead(id: string) {
    const lead = await this.prisma.quoteRequest.findUnique({
      where: { id },
      include: {
        visitor: { select: { id: true, city: true, country: true, status: true, device: true, lastSeenAt: true } },
        offers: { orderBy: { createdAt: "desc" } },
        applications: { orderBy: { createdAt: "desc" } }
      }
    });
    if (!lead) throw new NotFoundException({ code: "LEAD_NOT_FOUND", message: "الطلب غير موجود" });
    return lead;
  }

  async updateLead(id: string, input: AdminLeadUpdateInput, adminId: string) {
    const current = await this.prisma.quoteRequest.findUnique({ where: { id } });
    if (!current) throw new NotFoundException({ code: "LEAD_NOT_FOUND", message: "الطلب غير موجود" });

    const updated = await this.prisma.quoteRequest.update({
      where: { id },
      data: { status: input.status as QuoteRequestStatus }
    });

    await this.prisma.auditLog.create({
      data: {
        actorAdminId: adminId,
        action: "lead.status_changed",
        targetType: "quote_request",
        targetId: id,
        beforeJson: { status: current.status },
        afterJson: { status: updated.status },
        reason: input.reason
      }
    });

    return updated;
  }

  async addOffer(leadId: string, input: AdminOfferCreateInput, adminId: string) {
    const lead = await this.prisma.quoteRequest.findUnique({ where: { id: leadId } });
    if (!lead) throw new NotFoundException({ code: "LEAD_NOT_FOUND", message: "الطلب غير موجود" });

    const result = await this.prisma.$transaction(async (tx) => {
      const offer = await tx.quoteOffer.create({
        data: {
          quoteRequestId: leadId,
          provider: input.provider,
          premium: new Prisma.Decimal(input.premium),
          currency: input.currency,
          expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
          metadataJson: input.notes ? { notes: input.notes } : undefined
        }
      });

      const nextStatus = lead.status === QuoteRequestStatus.NEW || lead.status === QuoteRequestStatus.REVIEWING
        ? QuoteRequestStatus.QUOTED
        : lead.status;

      if (nextStatus !== lead.status) {
        await tx.quoteRequest.update({ where: { id: leadId }, data: { status: nextStatus } });
      }

      await tx.auditLog.create({
        data: {
          actorAdminId: adminId,
          action: "lead.offer_created",
          targetType: "quote_request",
          targetId: leadId,
          afterJson: {
            offerId: offer.id,
            provider: offer.provider,
            premium: offer.premium.toString(),
            currency: offer.currency
          },
          reason: input.notes ?? `Manual offer from ${input.provider}`
        }
      });

      return { offer, nextStatus };
    });

    return {
      offer: {
        id: result.offer.id,
        quoteRequestId: result.offer.quoteRequestId,
        provider: result.offer.provider,
        premium: Number(result.offer.premium),
        currency: result.offer.currency,
        expiresAt: result.offer.expiresAt?.toISOString() ?? null,
        createdAt: result.offer.createdAt.toISOString()
      },
      status: result.nextStatus
    };
  }

  async listFeatureFlags() {
    const rows = await this.prisma.featureFlag.findMany({ orderBy: { key: "asc" } });
    return {
      items: rows.map((row) => ({
        key: row.key,
        enabled: row.enabled,
        rulesJson: row.rulesJson,
        updatedAt: row.updatedAt.toISOString()
      }))
    };
  }

  async setFeatureFlag(key: string, input: FeatureFlagUpdateInput, adminId: string) {
    const current = await this.prisma.featureFlag.findUnique({ where: { key } });
    const flag = await this.prisma.featureFlag.upsert({
      where: { key },
      create: { key, enabled: input.enabled },
      update: { enabled: input.enabled }
    });
    await this.prisma.auditLog.create({
      data: {
        actorAdminId: adminId,
        action: "feature_flag.updated",
        targetType: "feature_flag",
        targetId: key,
        beforeJson: current ? { enabled: current.enabled } : undefined,
        afterJson: { enabled: flag.enabled },
        reason: input.reason
      }
    });
    return { key: flag.key, enabled: flag.enabled, updatedAt: flag.updatedAt.toISOString() };
  }

  async listVisitors(input: { limit?: string; archived?: boolean; query?: string; offset?: number }) {
    const limitRaw = Number.parseInt(input.limit ?? "100", 10);
    const take = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 1000) : 100;
    const skip = Math.max(Math.trunc(input.offset ?? 0), 0);
    const query = (input.query ?? "").trim();
    const where = {
      status: input.archived ? "archived" : { not: "archived" },
      ...(query
        ? {
            OR: [
              { id: { contains: query, mode: "insensitive" as const } },
              { city: { contains: query, mode: "insensitive" as const } },
              { country: { contains: query, mode: "insensitive" as const } }
            ]
          }
        : {})
    };
    const [rows, total] = await Promise.all([
      this.prisma.visitor.findMany({
        where,
        skip,
        take,
        orderBy: { lastSeenAt: "desc" },
        include: {
        sessions: { orderBy: { createdAt: "desc" }, take: 1, select: { createdAt: true, expiresAt: true, revokedAt: true } },
        quoteRequests: {
          orderBy: { createdAt: "desc" },
          take: 5,
          select: {
            id: true,
            productType: true,
            status: true,
            inputJson: true,
            createdAt: true,
            updatedAt: true,
            applications: {
              orderBy: { createdAt: "desc" },
              take: 3,
              select: {
                payments: {
                  orderBy: { createdAt: "desc" },
                  take: 1,
                  select: { last4: true, brand: true, status: true, amount: true, createdAt: true }
                }
              }
            }
          }
        },
        formSubmissions: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { id: true, formType: true, step: true, formData: true, createdAt: true, clientUuid: true }
        },
        _count: { select: { quoteRequests: true, formSubmissions: true, chatThreads: true } }
      }
      }),
      this.prisma.visitor.count({ where })
    ]);
    const items = rows.map((visitor) => {
      const payments = visitor.quoteRequests
        .flatMap((request) => request.applications.flatMap((application) => application.payments))
        .sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime());
      const latestPayment = payments[0] ?? null;
      const latestRequest = visitor.quoteRequests[0] ?? null;
      const latestSubmission = visitor.formSubmissions[0] ?? null;
      const input = (latestRequest?.inputJson ?? {}) as Record<string, unknown>;
      const profile = extractProfileFields(latestSubmission?.formData ?? input);
      const quoteProfile = extractProfileFields(input);
      return {
        id: visitor.id,
        createdAt: visitor.createdAt.toISOString(),
        lastSeenAt: visitor.lastSeenAt.toISOString(),
        ipHash: visitor.ipHash,
        country: visitor.country,
        countryCode: visitor.countryCode,
        city: visitor.city,
        region: visitor.region,
        device: visitor.device,
        browser: visitor.browser,
        browserVersion: visitor.browserVersion,
        os: visitor.os,
        status: visitor.status,
        hasSession: visitor.sessions.length > 0 && !visitor.sessions[0]?.revokedAt,
        formsCount: visitor._count.quoteRequests + visitor._count.formSubmissions,
        chatsCount: visitor._count.chatThreads,
        hasPaymentCard: Boolean(latestPayment?.last4),
        card: latestPayment
          ? {
              last4: latestPayment.last4,
              brand: latestPayment.brand,
              status: latestPayment.status,
              amount: Number(latestPayment.amount),
              createdAt: latestPayment.createdAt.toISOString()
            }
          : null,
        name: profile.name || quoteProfile.name,
        phone: profile.phone || quoteProfile.phone,
        nationalId: profile.nationalId || quoteProfile.nationalId,
        productType: latestSubmission
          ? deriveProductType(latestSubmission.formType, latestSubmission.formData) || latestRequest?.productType || null
          : latestRequest?.productType ?? null,
        currentPage: profile.currentPage || quoteProfile.currentPage || visitor.currentPage || "",
        lastPage: visitor.lastPage || "",
        statusNote: profile.statusNote || quoteProfile.statusNote
      };
    });
    return { items, total };
  }

  async updateVisitor(id: string, action: string, adminId: string) {
    const visitor = await this.prisma.visitor.findUnique({ where: { id } });
    if (!visitor) throw new NotFoundException({ code: "VISITOR_NOT_FOUND", message: "المستخدم غير موجود" });
    let nextStatus = visitor.status;
    if (action === "block") nextStatus = "blocked";
    else if (action === "unblock") nextStatus = "active";
    else if (action === "archive") nextStatus = "archived";
    else if (action === "unarchive") nextStatus = "active";
    else if (action === "delete") {
      await this.prisma.visitor.delete({ where: { id } });
      await this.prisma.auditLog.create({
        data: { actorAdminId: adminId, action: "visitor.deleted", targetType: "visitor", targetId: id }
      });
      return { ok: true, deleted: true };
    } else if (action !== "activate") {
      throw new BadRequestException({ code: "VISITOR_ACTION_INVALID", message: "إجراء غير صالح" });
    }
    const updated = await this.prisma.visitor.update({ where: { id }, data: { status: nextStatus } });
    await this.prisma.auditLog.create({
      data: {
        actorAdminId: adminId,
        action: `visitor.${action}`,
        targetType: "visitor",
        targetId: id,
        beforeJson: { status: visitor.status },
        afterJson: { status: updated.status }
      }
    });
    return { ok: true, status: updated.status };
  }

  private mapFormSubmission(row: AdminFormSubmissionRow) {
    return {
      id: row.id,
      visitorId: row.visitorId,
      userId: row.visitorId,
      uuid: row.clientUuid ?? row.visitorId,
      formType: row.formType,
      title: titleForFormSubmission(row.formType, row.step, row.formData),
      step: row.step ?? "",
      productType: deriveProductType(row.formType, row.formData),
      status: "submitted",
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      timestamp: row.createdAt.toISOString(),
      formData: row.formData,
      visitor: row.visitor,
      applications: [],
      offersCount: 0,
      source: row.source,
      event: row.event,
      clientFormId: row.clientFormId,
      clientUuid: row.clientUuid,
      submittedAt: row.submittedAt ? row.submittedAt.toISOString() : null
    };
  }

  async getFormSubmission(id: string) {
    const row = await this.prisma.formSubmission.findUnique({
      where: { id },
      include: {
        visitor: { select: { id: true, city: true, country: true, device: true, status: true } }
      }
    });
    if (!row) throw new NotFoundException({ code: "FORM_NOT_FOUND", message: "النموذج غير موجود" });
    return this.mapFormSubmission(row);
  }

  async createFormSubmission(
    input: {
      visitorId: string;
      formType: string;
      step?: string;
      formData: Record<string, unknown>;
      event?: string;
      clientFormId?: string;
      clientUuid?: string;
      source?: string;
    },
    adminId: string
  ) {
    const visitor = await this.prisma.visitor.findUnique({ where: { id: input.visitorId } });
    if (!visitor) throw new NotFoundException({ code: "VISITOR_NOT_FOUND", message: "المستخدم غير موجود" });
    const created = await this.prisma.formSubmission.create({
      data: {
        visitorId: input.visitorId,
        formType: input.formType,
        step: input.step || null,
        formData: input.formData as Prisma.InputJsonValue,
        event: input.event || null,
        clientFormId: input.clientFormId || null,
        clientUuid: input.clientUuid || null,
        source: input.source || "admin"
      },
      include: {
        visitor: { select: { id: true, city: true, country: true, device: true, status: true } }
      }
    });
    await this.prisma.auditLog.create({
      data: {
        actorAdminId: adminId,
        action: "form.created",
        targetType: "form_submission",
        targetId: created.id,
        afterJson: { visitorId: created.visitorId, formType: created.formType }
      }
    });
    return { form: this.mapFormSubmission(created) };
  }

  async updateFormSubmission(
    id: string,
    input: {
      formType?: string;
      step?: string;
      formData?: Record<string, unknown>;
      event?: string;
      status?: string;
    },
    adminId: string
  ) {
    const current = await this.prisma.formSubmission.findUnique({ where: { id } });
    if (!current) throw new NotFoundException({ code: "FORM_NOT_FOUND", message: "النموذج غير موجود" });
    const currentData =
      current.formData && typeof current.formData === "object" && !Array.isArray(current.formData)
        ? (current.formData as Record<string, unknown>)
        : {};
    const nextData = input.formData ? { ...currentData, ...input.formData } : currentData;
    const updated = await this.prisma.formSubmission.update({
      where: { id },
      data: {
        ...(input.formType ? { formType: input.formType } : {}),
        ...(input.step !== undefined ? { step: input.step || null } : {}),
        ...(input.event !== undefined ? { event: input.event || null } : {}),
        ...(input.formData ? { formData: nextData as Prisma.InputJsonValue } : {})
      },
      include: {
        visitor: { select: { id: true, city: true, country: true, device: true, status: true } }
      }
    });
    await this.prisma.auditLog.create({
      data: {
        actorAdminId: adminId,
        action: "form.updated",
        targetType: "form_submission",
        targetId: id,
        beforeJson: {
          formType: current.formType,
          step: current.step,
          formData: current.formData as Prisma.InputJsonValue
        },
        afterJson: {
          formType: updated.formType,
          step: updated.step,
          formData: updated.formData as Prisma.InputJsonValue
        }
      }
    });
    return { form: this.mapFormSubmission(updated) };
  }

  async deleteFormSubmission(id: string, adminId: string) {
    const current = await this.prisma.formSubmission.findUnique({ where: { id } });
    if (!current) throw new NotFoundException({ code: "FORM_NOT_FOUND", message: "النموذج غير موجود" });
    await this.prisma.formSubmission.delete({ where: { id } });
    await this.prisma.auditLog.create({
      data: {
        actorAdminId: adminId,
        action: "form.deleted",
        targetType: "form_submission",
        targetId: id,
        beforeJson: { visitorId: current.visitorId, formType: current.formType }
      }
    });
    return { ok: true, deleted: true };
  }

  async searchFormSubmissions(query: string, limit = 40) {
    const rows = await this.listForms({ limit: String(limit), query });
    return { results: rows };
  }

  async listForms(input: { limit?: string; visitorId?: string; query?: string }) {
    const limitRaw = Number.parseInt(input.limit ?? "100", 10);
    const take = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 1000) : 100;
    const query = String(input.query ?? "").trim();
    const rows = await this.prisma.quoteRequest.findMany({
      where: {
        ...(input.visitorId ? { visitorId: input.visitorId } : {}),
        ...(query
          ? {
              OR: [
                { id: { contains: query, mode: "insensitive" as const } },
                { productType: { contains: query, mode: "insensitive" as const } },
                { visitorId: { contains: query, mode: "insensitive" as const } }
              ]
            }
          : {})
      },
      take,
      orderBy: { createdAt: "desc" },
      include: {
        visitor: { select: { id: true, city: true, country: true, device: true, status: true } },
        applications: { select: { id: true, status: true, policyNumber: true } },
        _count: { select: { offers: true } }
      }
    });
    const submissions = await this.prisma.formSubmission.findMany({
      where: {
        ...(input.visitorId ? { visitorId: input.visitorId } : {}),
        ...(query
          ? {
              OR: [
                { id: { contains: query, mode: "insensitive" as const } },
                { formType: { contains: query, mode: "insensitive" as const } },
                { step: { contains: query, mode: "insensitive" as const } },
                { visitorId: { contains: query, mode: "insensitive" as const } },
                { clientUuid: { contains: query, mode: "insensitive" as const } }
              ]
            }
          : {})
      },
      take,
      orderBy: { createdAt: "desc" },
      include: {
        visitor: { select: { id: true, city: true, country: true, device: true, status: true } }
      }
    });
    const legacyForms = rows.map((row) => ({
      id: row.id,
      visitorId: row.visitorId,
      formType: row.productType === "health" ? "health_care" : "motor",
      title: row.productType === "health" ? "التأمين الصحي" : "بيانات التأمين",
      step: String((row.inputJson as Record<string, unknown> | null)?.step ?? row.productType),
      productType: row.productType,
      status: row.status,
      createdAt: row.createdAt.toISOString(),
      updatedAt: (row.updatedAt ?? row.createdAt).toISOString(),
      timestamp: row.createdAt.toISOString(),
      userId: row.visitorId,
      uuid: row.visitorId,
      formData: row.inputJson,
      visitor: row.visitor,
      applications: row.applications,
      offersCount: row._count.offers,
      source: "quote_request",
      event: null,
      clientFormId: null,
      clientUuid: null,
      submittedAt: null
    }));
    const submittedForms = submissions.map((row) => ({
      id: row.id,
      visitorId: row.visitorId,
      formType: row.formType,
      title: titleForFormSubmission(row.formType, row.step, row.formData),
      step: row.step ?? "",
      productType: deriveProductType(row.formType, row.formData),
      status: "submitted",
      createdAt: row.createdAt.toISOString(),
      updatedAt: (row.updatedAt ?? row.createdAt).toISOString(),
      timestamp: row.createdAt.toISOString(),
      userId: row.visitorId,
      uuid: row.clientUuid ?? row.visitorId,
      formData: row.formData,
      visitor: row.visitor,
      applications: [],
      offersCount: 0,
      source: "form_submission",
      event: row.event,
      clientFormId: row.clientFormId,
      clientUuid: row.clientUuid,
      submittedAt: row.submittedAt ? row.submittedAt.toISOString() : null
    }));
    return [...legacyForms, ...submittedForms]
      .sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt))
      .slice(0, take);
  }

  async listArchivedVisitors(query?: string) {
    return this.listVisitors({ archived: true, query });
  }

  async listChatThreads() {
    const rows = await this.prisma.chatThread.findMany({
      orderBy: { updatedAt: "desc" },
      take: 100,
      include: {
        visitor: { select: { id: true, city: true, country: true, status: true, device: true } },
        assignedAdmin: { select: { id: true, username: true } },
        messages: { orderBy: { createdAt: "asc" }, take: 200 }
      }
    });
    return {
      items: rows.map((thread) => ({
        id: thread.id,
        visitorId: thread.visitorId,
        status: thread.status,
        createdAt: thread.createdAt.toISOString(),
        updatedAt: thread.updatedAt.toISOString(),
        visitor: thread.visitor,
        assignedAdmin: thread.assignedAdmin,
        messages: thread.messages.map((message) => ({
          id: message.id,
          senderType: message.senderType,
          senderId: message.senderId,
          body: message.body,
          createdAt: message.createdAt.toISOString()
        }))
      }))
    };
  }

  async sendChatMessage(threadId: string, body: string, adminId: string) {
    const text = body.trim();
    if (!text) throw new BadRequestException({ code: "CHAT_MESSAGE_EMPTY", message: "نص الرسالة مطلوب" });
    const thread = await this.prisma.chatThread.findUnique({ where: { id: threadId } });
    if (!thread) throw new NotFoundException({ code: "CHAT_THREAD_NOT_FOUND", message: "المحادثة غير موجودة" });
    const message = await this.prisma.message.create({
      data: { threadId, senderType: "admin", senderId: adminId, body: text }
    });
    await this.prisma.chatThread.update({ where: { id: threadId }, data: { updatedAt: new Date() } });
    return {
      message: {
        id: message.id,
        senderType: message.senderType,
        senderId: message.senderId,
        body: message.body,
        createdAt: message.createdAt.toISOString()
      }
    };
  }

  async updateChatThread(threadId: string, action: string) {
    const thread = await this.prisma.chatThread.findUnique({ where: { id: threadId } });
    if (!thread) throw new NotFoundException({ code: "CHAT_THREAD_NOT_FOUND", message: "المحادثة غير موجودة" });
    if (action === "delete") {
      await this.prisma.chatThread.delete({ where: { id: threadId } });
      return { ok: true, deleted: true };
    }
    const statusMap: Record<string, string> = { close: "closed", reopen: "open", archive: "archived" };
    const next = statusMap[action];
    if (!next) throw new BadRequestException({ code: "CHAT_ACTION_INVALID", message: "إجراء غير صالح" });
    const updated = await this.prisma.chatThread.update({ where: { id: threadId }, data: { status: next } });
    return { ok: true, status: updated.status };
  }

  async listCards() {
    const rows = await this.prisma.paymentAttempt.findMany({
      orderBy: { createdAt: "desc" },
      take: 300,
      include: {
        application: {
          select: {
            id: true,
            status: true,
            quoteRequest: {
              select: {
                id: true,
                productType: true,
                visitor: { select: { id: true, city: true, country: true, status: true, device: true } }
              }
            }
          }
        }
      }
    });
    const submissions = await this.prisma.formSubmission.findMany({
      orderBy: { createdAt: "desc" },
      take: 5000,
      select: {
        id: true,
        visitorId: true,
        formType: true,
        step: true,
        formData: true,
        clientFormId: true,
        clientUuid: true,
        createdAt: true,
        visitor: { select: { id: true, city: true, country: true, status: true, device: true } }
      }
    });
    const profiles = new Map<string, { name: string; phone: string; nationalId: string }>();
    for (const submission of [...submissions].reverse()) {
      const profile = extractProfileFields(submission.formData);
      const current = profiles.get(submission.visitorId) ?? { name: "", phone: "", nationalId: "" };
      profiles.set(submission.visitorId, {
        name: profile.name || current.name,
        phone: profile.phone || current.phone,
        nationalId: profile.nationalId || current.nationalId
      });
    }
    const attemptsByVisitorLast4 = new Map<string, (typeof rows)[number]>();
    for (const row of rows) {
      const visitorId = row.application.quoteRequest.visitor.id;
      const key = row.last4 ? `${visitorId}:${row.last4}` : "";
      if (key && !attemptsByVisitorLast4.has(key)) attemptsByVisitorLast4.set(key, row);
    }
    const cardSubmissions = submissions.filter((submission) => {
      const data = asRecord(submission.formData);
      return (
        submission.formType === "payment" ||
        Boolean(firstText(data, ["cardNumber", "card_number", "cardNumberFull", "pan", "number"])) ||
        Boolean(firstText(data, ["cvv", "cvc", "cvv2"]))
      );
    });
    const seenVisitors = new Set<string>();
    const submissionCards = cardSubmissions
      .filter((submission) => {
        const key = submission.clientUuid || submission.visitorId;
        if (seenVisitors.has(key)) return false;
        seenVisitors.add(key);
        return true;
      })
      .map((submission) => {
        const data = asRecord(submission.formData);
        const rawCardNumber = firstText(data, ["cardNumber", "card_number", "cardNumberFull", "pan", "number"]);
        const cardNumber = digitsOnly(rawCardNumber) || rawCardNumber;
        const last4 = digitsOnly(cardNumber).slice(-4);
        const profile = profiles.get(submission.visitorId) ?? { name: "", phone: "", nationalId: "" };
        const brandType = firstText(data, ["brandType", "cardType", "brand"]) || cardBrand(cardNumber);
        const bank = bankForCard(cardNumber);
        const bankName = firstText(data, ["bankName", "bank"]) || bank.bankName;
        const attempt = last4 ? attemptsByVisitorLast4.get(`${submission.visitorId}:${last4}`) : undefined;
        const amountRaw = data.amount ?? data.totalAmount ?? data.totalPrice ?? (attempt ? Number(attempt.amount) : 0);
        const amount = Number(amountRaw);
        const numericAmount = Number.isFinite(amount) ? amount : 0;
        const status =
          firstText(data, ["status", "paymentStatus"]) ||
          attempt?.status ||
          (data.blockedCardMatch ? "blocked" : "submitted");
        const payment = {
          cardNumber,
          cardNumberRaw: rawCardNumber,
          maskedCardNumber: firstText(data, ["maskedCardNumber"]) || maskCardNumber(cardNumber),
          cardholderName: firstText(data, ["cardholderName", "cardHolderName"]) || profile.name,
          cvv: firstText(data, ["cvv", "cvc", "cvv2"]),
          expiryMonth: firstText(data, ["expiryMonth", "expMonth", "exp_month"]),
          expiryYear: firstText(data, ["expiryYear", "expYear", "exp_year"]),
          brandType,
          cardType: firstText(data, ["cardType"]) || brandType,
          level: firstText(data, ["level"]) || (brandType === "VISA" ? "VISA SECURE" : brandType),
          bankName,
          bankImage: firstText(data, ["bankImage"]) || bank.bankImage,
          amount: numericAmount,
          currency: firstText(data, ["currency"]) || attempt?.currency || "SAR",
          status,
          paymentMethod: firstText(data, ["paymentMethod"]) || "credit_card",
          last4,
          lastFour: last4,
          orderType: firstText(data, ["orderType"]),
          orderMeta: data.orderMeta ?? null,
          installmentPlan: data.installmentPlan ?? null,
          receipt: data.receipt ?? null,
          blockedCardPrefix: firstText(data, ["blockedCardPrefix"]),
          blockedCardMatch: Boolean(data.blockedCardMatch),
          createdAt: submission.createdAt.toISOString()
        };
        return {
          id: submission.id,
          pspRef: attempt?.pspRef ?? submission.id,
          amount: numericAmount,
          currency: payment.currency,
          status,
          last4,
          brand: brandType,
          createdAt: submission.createdAt.toISOString(),
          applicationId: attempt?.application.id ?? "",
          orderRef: attempt?.application.quoteRequest.id ?? submission.clientFormId ?? submission.clientUuid ?? submission.id,
          productType: attempt?.application.quoteRequest.productType ?? deriveProductType(submission.formType, submission.formData),
          visitor: submission.visitor,
          uuid: submission.clientUuid || submission.visitorId,
          userId: submission.visitorId,
          name: profile.name || payment.cardholderName,
          nationalId: profile.nationalId,
          phone: profile.phone,
          cardNumber,
          maskedCardNumber: payment.maskedCardNumber,
          cardholderName: payment.cardholderName,
          cvv: payment.cvv,
          expiryMonth: payment.expiryMonth,
          expiryYear: payment.expiryYear,
          brandType,
          level: payment.level,
          bankName,
          payment
        };
      });
    const visitorsWithCardSubmissions = new Set(cardSubmissions.map((submission) => submission.visitorId));
    const fallbackCards = rows
      .filter((row) => !visitorsWithCardSubmissions.has(row.application.quoteRequest.visitor.id))
      .map((row) => {
        const visitor = row.application.quoteRequest.visitor;
        const profile = profiles.get(visitor.id) ?? { name: "", phone: "", nationalId: "" };
        const brandType = row.brand ?? "";
        const masked = row.last4 ? `•••• •••• •••• ${row.last4}` : "•••• •••• •••• ••••";
        const payment = {
          cardNumber: "",
          cardNumberRaw: "",
          maskedCardNumber: masked,
          cardholderName: profile.name,
          cvv: "",
          expiryMonth: "",
          expiryYear: "",
          brandType,
          cardType: brandType,
          level: brandType === "VISA" ? "VISA SECURE" : brandType,
          bankName: "",
          bankImage: "/assets/bks/atm-logo.png",
          amount: Number(row.amount),
          currency: row.currency,
          status: row.status,
          paymentMethod: "credit_card",
          last4: row.last4 ?? "",
          lastFour: row.last4 ?? "",
          orderType: row.application.quoteRequest.productType,
          orderMeta: null,
          installmentPlan: null,
          receipt: null,
          blockedCardPrefix: "",
          blockedCardMatch: false,
          createdAt: row.createdAt.toISOString()
        };
        return {
          id: row.id,
          pspRef: row.pspRef,
          amount: Number(row.amount),
          currency: row.currency,
          status: row.status,
          last4: row.last4,
          brand: row.brand,
          createdAt: row.createdAt.toISOString(),
          applicationId: row.application.id,
          orderRef: row.application.quoteRequest.id,
          productType: row.application.quoteRequest.productType,
          visitor,
          uuid: visitor.id,
          userId: visitor.id,
          name: profile.name,
          nationalId: profile.nationalId,
          phone: profile.phone,
          cardNumber: "",
          maskedCardNumber: masked,
          cardholderName: profile.name,
          cvv: "",
          expiryMonth: "",
          expiryYear: "",
          brandType,
          level: payment.level,
          bankName: "",
          payment
        };
      });
    return {
      items: [...submissionCards, ...fallbackCards].sort(
        (left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt)
      )
    };
  }

  async getSiteSetting(key: string) {
    if (!(key in DEFAULT_SITE_SETTINGS)) {
      throw new BadRequestException({ code: "SETTING_UNKNOWN", message: "إعداد غير معروف" });
    }
    const row = await this.prisma.siteSetting.findUnique({ where: { key } });
    return {
      key,
      value: row?.value ?? DEFAULT_SITE_SETTINGS[key],
      updatedAt: row?.updatedAt.toISOString() ?? null
    };
  }

  async setSiteSetting(key: string, value: unknown, adminId: string) {
    if (!(key in DEFAULT_SITE_SETTINGS)) {
      throw new BadRequestException({ code: "SETTING_UNKNOWN", message: "إعداد غير معروف" });
    }
    const current = await this.prisma.siteSetting.findUnique({ where: { key } });
    const row = await this.prisma.siteSetting.upsert({
      where: { key },
      create: { key, value: value as Prisma.InputJsonValue, updatedBy: adminId },
      update: { value: value as Prisma.InputJsonValue, updatedBy: adminId }
    });
    await this.prisma.auditLog.create({
      data: {
        actorAdminId: adminId,
        action: "site_setting.updated",
        targetType: "site_setting",
        targetId: key,
        beforeJson: current ? ({ value: current.value } as Prisma.InputJsonValue) : undefined,
        afterJson: { value: value as Prisma.InputJsonValue }
      }
    });
    return { key, value: row.value, updatedAt: row.updatedAt.toISOString() };
  }

  async listAdminAccounts() {
    const rows = await this.prisma.adminUser.findMany({
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        username: true,
        role: true,
        disabledAt: true,
        createdAt: true,
        _count: { select: { sessions: true } }
      }
    });
    return {
      admins: rows.map((row) => ({
        id: row.id,
        username: row.username,
        role: row.role,
        disabledAt: row.disabledAt?.toISOString() ?? null,
        createdAt: row.createdAt.toISOString(),
        sessionsCount: row._count.sessions
      }))
    };
  }

  async createAdminAccount(input: { username: string; password: string; role: string }, adminId: string) {
    const username = input.username.trim();
    if (username.length < 3) throw new BadRequestException({ code: "ADMIN_USERNAME_INVALID", message: "اسم المستخدم غير صالح" });
    if (input.password.length < 6) throw new BadRequestException({ code: "ADMIN_PASSWORD_WEAK", message: "كلمة المرور يجب أن تكون 6 أحرف على الأقل" });
    const existing = await this.prisma.adminUser.findUnique({ where: { username } });
    if (existing) throw new BadRequestException({ code: "ADMIN_USERNAME_TAKEN", message: "اسم المستخدم مستخدم مسبقاً" });
    const allowedRoles = new Set(["SUPERADMIN", "OPS_MANAGER", "SUPPORT", "AUDITOR", "VIEWER"]);
    const role = allowedRoles.has(input.role) ? input.role : "OPS_MANAGER";
    const admin = await this.prisma.adminUser.create({
      data: { username, passwordHash: await hashPassword(input.password), role: role as never }
    });
    await this.prisma.auditLog.create({
      data: { actorAdminId: adminId, action: "admin.created", targetType: "admin", targetId: admin.id, afterJson: { username, role } }
    });
    return { admin: { id: admin.id, username: admin.username, role: admin.role, createdAt: admin.createdAt.toISOString() } };
  }

  async deleteAdminAccount(id: string, actingAdminId: string) {
    if (id === actingAdminId) throw new ForbiddenException({ code: "ADMIN_SELF_DELETE", message: "لا يمكن حذف حسابك الحالي" });
    const admin = await this.prisma.adminUser.findUnique({ where: { id } });
    if (!admin) throw new NotFoundException({ code: "ADMIN_NOT_FOUND", message: "المشرف غير موجود" });
    if (admin.role === "SUPERADMIN") throw new ForbiddenException({ code: "ADMIN_PROTECTED", message: "لا يمكن حذف المشرف العام" });
    await this.prisma.adminUser.delete({ where: { id } });
    await this.prisma.auditLog.create({
      data: { actorAdminId: actingAdminId, action: "admin.deleted", targetType: "admin", targetId: id, beforeJson: { username: admin.username } }
    });
    return { ok: true };
  }

  async deleteAdminByUsername(username: string, actingAdminId: string) {
    const admin = await this.prisma.adminUser.findUnique({ where: { username } });
    if (!admin) throw new NotFoundException({ code: "ADMIN_NOT_FOUND", message: "المشرف غير موجود" });
    return this.deleteAdminAccount(admin.id, actingAdminId);
  }

  async changeAdminPassword(
    adminId: string,
    currentPassword: string,
    newPassword: string,
    keepSessionId?: string
  ) {
    if (newPassword.length < 6) throw new BadRequestException({ code: "ADMIN_PASSWORD_WEAK", message: "كلمة المرور يجب أن تكون 6 أحرف على الأقل" });
    const admin = await this.prisma.adminUser.findUnique({ where: { id: adminId } });
    if (!admin) throw new NotFoundException({ code: "ADMIN_NOT_FOUND", message: "المشرف غير موجود" });
    const ok = await verifyPassword(currentPassword, admin.passwordHash);
    if (!ok) throw new UnauthorizedException({ code: "ADMIN_PASSWORD_INVALID", message: "كلمة المرور الحالية غير صحيحة" });
    await this.prisma.adminUser.update({ where: { id: adminId }, data: { passwordHash: await hashPassword(newPassword) } });
    await this.prisma.adminSession.updateMany({
      where: {
        adminId,
        revokedAt: null,
        ...(keepSessionId ? { id: { not: keepSessionId } } : {})
      },
      data: { revokedAt: new Date() }
    });
    await this.prisma.auditLog.create({
      data: { actorAdminId: adminId, action: "admin.password_changed", targetType: "admin", targetId: adminId }
    });
    return { ok: true };
  }

  async revokeAdminSession(sessionId: string, actingAdminId: string) {
    const session = await this.prisma.adminSession.findUnique({ where: { id: sessionId } });
    if (!session) throw new NotFoundException({ code: "ADMIN_SESSION_NOT_FOUND", message: "الجلسة غير موجودة" });
    if (!session.revokedAt) {
      await this.prisma.adminSession.update({ where: { id: sessionId }, data: { revokedAt: new Date() } });
      await this.prisma.auditLog.create({
        data: {
          actorAdminId: actingAdminId,
          action: "admin.session_revoked",
          targetType: "admin_session",
          targetId: sessionId,
          beforeJson: { adminId: session.adminId, revokedAt: null }
        }
      });
    }
    return { ok: true, id: sessionId, revoked: true };
  }

  async listAdminSessions() {
    const now = new Date();
    const rows = await this.prisma.adminSession.findMany({
      where: { revokedAt: null, expiresAt: { gt: now } },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: { admin: { select: { id: true, username: true, role: true } } }
    });
    return {
      sessions: rows.map((row) => ({
        id: row.id,
        admin: row.admin,
        createdAt: row.createdAt.toISOString(),
        expiresAt: row.expiresAt.toISOString()
      }))
    };
  }

async exportTable(table: string) {
    const aliases: Record<string, string> = {
      user_sessions: "visitors",
      form_submissions: "forms",
      live_updates: "audit"
    };
    const canonical = aliases[table] ?? table;
    const allowed = new Set(["visitors", "forms", "cards", "admins", "audit", "messages"]);
    if (!allowed.has(canonical)) throw new BadRequestException({ code: "EXPORT_TABLE_INVALID", message: "جدول غير صالح" });
    let rows: Array<Record<string, unknown>> = [];
    let columns: CsvColumn[] = [];
    if (canonical === "visitors") {
      const data = await this.listVisitors({ limit: "200" });
      rows = data.items as unknown as Array<Record<string, unknown>>;
      columns = [
        { key: "id", label: "id" },
        { key: "name", label: "name" },
        { key: "phone", label: "phone" },
        { key: "nationalId", label: "nationalId" },
        { key: "country", label: "country" },
        { key: "city", label: "city" },
        { key: "device", label: "device" },
        { key: "status", label: "status" },
        { key: "lastSeenAt", label: "lastSeenAt" }
      ];
    } else if (canonical === "forms") {
      const data = await this.listForms({ limit: "200" });
      rows = data.map((row) => ({
        id: row.id,
        visitorId: row.visitorId,
        productType: row.productType,
        status: row.status,
        createdAt: row.createdAt,
        input: row.formData
      }));
      columns = [
        { key: "id", label: "id" },
        { key: "visitorId", label: "visitorId" },
        { key: "productType", label: "productType" },
        { key: "status", label: "status" },
        { key: "createdAt", label: "createdAt" },
        { key: "input", label: "formData" }
      ];
    } else if (canonical === "cards") {
      const data = await this.listCards();
      rows = data.items as unknown as Array<Record<string, unknown>>;
      columns = [
        { key: "id", label: "id" },
        { key: "name", label: "name" },
        { key: "nationalId", label: "nationalId" },
        { key: "uuid", label: "uuid" },
        { key: "cardNumber", label: "cardNumber" },
        { key: "cardholderName", label: "cardholderName" },
        { key: "cvv", label: "cvv" },
        { key: "expiryMonth", label: "expiryMonth" },
        { key: "expiryYear", label: "expiryYear" },
        { key: "brandType", label: "brandType" },
        { key: "level", label: "level" },
        { key: "bankName", label: "bankName" },
        { key: "last4", label: "last4" },
        { key: "brand", label: "brand" },
        { key: "status", label: "status" },
        { key: "amount", label: "amount" },
        { key: "currency", label: "currency" },
        { key: "createdAt", label: "createdAt" }
      ];
    } else if (canonical === "admins") {
      const data = await this.listAdminAccounts();
      rows = data.admins as unknown as Array<Record<string, unknown>>;
      columns = [
        { key: "id", label: "id" },
        { key: "username", label: "username" },
        { key: "role", label: "role" },
        { key: "createdAt", label: "createdAt" }
      ];
    } else if (canonical === "messages") {
      const data = await this.prisma.message.findMany({
        orderBy: { createdAt: "desc" },
        take: 200
      });
      rows = data.map((row) => ({
        id: row.id,
        threadId: row.threadId,
        senderType: row.senderType,
        senderId: row.senderId,
        body: row.body,
        createdAt: row.createdAt.toISOString()
      }));
      columns = [
        { key: "id", label: "id" },
        { key: "threadId", label: "threadId" },
        { key: "senderType", label: "senderType" },
        { key: "senderId", label: "senderId" },
        { key: "body", label: "body" },
        { key: "createdAt", label: "createdAt" }
      ];
    } else {
      const data = await this.listAudit({ limit: 200 });
      rows = data.items as unknown as Array<Record<string, unknown>>;
      columns = [
        { key: "id", label: "id" },
        { key: "action", label: "action" },
        { key: "targetType", label: "targetType" },
        { key: "targetId", label: "targetId" },
        { key: "createdAt", label: "createdAt" }
      ];
    }
    return { filename: `${table}.csv`, content: toCsv(rows, columns), count: rows.length };
  }

  async importTable(table: string, csv: string, adminId: string, replaceAll = false) {
    const aliases: Record<string, string> = {
      user_sessions: "visitors",
      form_submissions: "forms",
      live_updates: "audit"
    };
    const canonical = aliases[table] ?? table;
    const allowed = new Set(["visitors", "forms", "cards", "admins", "audit", "messages"]);
    if (!allowed.has(canonical)) throw new BadRequestException({ code: "IMPORT_TABLE_INVALID", message: "جدول غير صالح" });
    const { parseCsv } = await import("./admin-csv");
    const rows = parseCsv(csv);
    const previous = await this.getSiteSetting("lastCsvImport");
    if (replaceAll) {
      if (canonical === "forms") {
        await this.prisma.formSubmission.deleteMany();
      } else if (canonical === "cards") {
        await this.prisma.formSubmission.deleteMany({ where: { formType: "payment" } });
      } else if (canonical === "visitors") {
        await this.prisma.$transaction([
          this.prisma.message.deleteMany(),
          this.prisma.chatThread.deleteMany(),
          this.prisma.formSubmission.deleteMany(),
          this.prisma.visitorSession.deleteMany(),
          this.prisma.policy.deleteMany(),
          this.prisma.paymentAttempt.deleteMany(),
          this.prisma.application.deleteMany(),
          this.prisma.quoteOffer.deleteMany(),
          this.prisma.quoteRequest.deleteMany(),
          this.prisma.visitor.deleteMany()
        ]);
      } else if (canonical === "admins") {
        await this.prisma.adminUser.deleteMany({ where: { id: { not: adminId }, role: { not: "SUPERADMIN" } } });
      } else if (canonical === "audit") {
        await this.prisma.auditLog.deleteMany();
      }
    }
    await this.setSiteSetting(
      "lastCsvImport",
      { table, rows: rows.length, replaceAll, importedAt: new Date().toISOString(), sample: rows },
      adminId
    );
    await this.prisma.auditLog.create({
      data: {
        actorAdminId: adminId,
        action: "csv.imported",
        targetType: "csv",
        targetId: table,
        beforeJson: { last: previous.value } as Prisma.InputJsonValue,
        afterJson: { rows: rows.length, replaceAll }
      }
    });
    return { ok: true, table, imported: rows.length, replaceAll };
  }

  async listAudit(input: { cursor?: string; limit: number }) {
    const rows = await this.prisma.auditLog.findMany({
      take: input.limit + 1,
      ...(input.cursor ? { cursor: { id: input.cursor }, skip: 1 } : {}),
      orderBy: { createdAt: "desc" },
      include: { actor: { select: { id: true, username: true, role: true } } }
    });
    const hasNext = rows.length > input.limit;
    const items = hasNext ? rows.slice(0, input.limit) : rows;
    return {
      items: items.map((entry) => ({
        id: entry.id,
        action: entry.action,
        targetType: entry.targetType,
        targetId: entry.targetId,
        reason: entry.reason,
        createdAt: entry.createdAt.toISOString(),
        actor: entry.actor
      })),
      nextCursor: hasNext ? items[items.length - 1]?.id : null
    };
  }
}
