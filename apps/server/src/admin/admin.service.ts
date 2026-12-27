import { Injectable, NotFoundException, UnauthorizedException } from "@nestjs/common";
import type { AdminLeadUpdateInput, AdminLoginInput, AdminOfferCreateInput, FeatureFlagUpdateInput } from "@insurance/contracts";
import { Prisma, QuoteRequestStatus } from "@prisma/client";
import { randomBytes } from "node:crypto";
import { env } from "../config/env";
import { PrismaService } from "../prisma/prisma.service";
import { sha256 } from "./admin.auth.guard";
import { verifyPassword } from "./password";
import { verifyTotp } from "./totp";

type AdminLoginResult = {
  token: string;
  admin: { id: string; username: string; role: string };
  csrfToken: string;
  expiresAt: string;
};

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  async login(input: AdminLoginInput): Promise<AdminLoginResult> {
    const admin = await this.prisma.adminUser.findUnique({ where: { username: input.username } });
    const passwordOk = admin ? await verifyPassword(input.password, admin.passwordHash) : false;
    const totpOk = admin?.totpSecret ? verifyTotp(admin.totpSecret, input.totpCode) : false;

    if (!admin || admin.disabledAt || !passwordOk || !totpOk) {
      if (admin) {
        await this.prisma.auditLog.create({
          data: {
            actorAdminId: admin.id,
            action: "admin.login_failed",
            targetType: "admin",
            targetId: admin.id
          }
        }).catch(() => undefined);
      }
      throw new UnauthorizedException({ code: "ADMIN_LOGIN_FAILED", message: "بيانات الدخول أو رمز التحقق غير صحيحة" });
    }

    const token = randomBytes(32).toString("hex");
    const csrfToken = randomBytes(24).toString("hex");
    const expiresAt = new Date(Date.now() + env.ADMIN_SESSION_TTL_SECONDS * 1000);

    await this.prisma.adminSession.create({
      data: {
        adminId: admin.id,
        tokenHash: sha256(token),
        csrfHash: sha256(csrfToken),
        expiresAt
      }
    });

    await this.prisma.auditLog.create({
      data: {
        actorAdminId: admin.id,
        action: "admin.login",
        targetType: "admin",
        targetId: admin.id
      }
    });

    return {
      token,
      admin: { id: admin.id, username: admin.username, role: admin.role },
      csrfToken,
      expiresAt: expiresAt.toISOString()
    };
  }

  async rotateCsrf(sessionId: string): Promise<string> {
    const csrfToken = randomBytes(24).toString("hex");
    await this.prisma.adminSession.update({
      where: { id: sessionId },
      data: { csrfHash: sha256(csrfToken) }
    });
    return csrfToken;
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
