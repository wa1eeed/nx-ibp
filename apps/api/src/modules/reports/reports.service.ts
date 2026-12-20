import { BadRequestException, Injectable } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";

/**
 * التقارير والتحليلات (المرحلة 8ج) — تجميعات على مستوى المستأجر.
 * كل الاستعلامات مفلترة تلقائياً بـ tenantId عبر Prisma middleware (يشمل aggregate/groupBy).
 * تغذّي: لوحة التحكّم، تقرير العمولات، تحليلات الإنتاج/المطالبات، وتقرير هيئة التأمين.
 */
@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  private num(d: unknown): number {
    return d == null ? 0 : Number(d);
  }

  /** مؤشّرات لوحة التحكّم — بيانات حقيقية بدل الوهمية. */
  async dashboard() {
    const now = new Date();
    const in30 = new Date(now.getTime() + 30 * 864e5);
    const in60 = new Date(now.getTime() + 60 * 864e5);

    const [expiring, pendingRequests, pendingPolicies, renewals, commissionAgg, recentPolicies, recentClaims] = await Promise.all([
      this.prisma.policy.count({ where: { status: "ISSUED", endDate: { gte: now, lte: in30 } } }),
      this.prisma.policyRequest.count({ where: { status: { in: ["UNDER_REVIEW", "FINANCE_REVIEW"] } } }),
      this.prisma.policy.count({ where: { status: { in: ["TECHNICAL_REVIEW", "FINANCE_REVIEW"] } } }),
      this.prisma.policy.findMany({ where: { status: "ISSUED", endDate: { gte: now, lte: in60 } }, select: { id: true, sequenceNo: true, totalPremium: true, endDate: true, insurerName: true } }),
      // «عمولات معلّقة» (لم تُستلم بعد) = المستحقّة فقط — مطابقة لبطاقة «المعلّقة» في صفحة العمولات (لا إجمالي العمولات).
      this.prisma.commission.aggregate({ where: { status: "accrued" }, _sum: { amount: true } }),
      this.prisma.policy.findMany({ orderBy: { createdAt: "desc" }, take: 5, select: { id: true, sequenceNo: true, insurerName: true, totalPremium: true, createdAt: true } }),
      this.prisma.claim.findMany({ orderBy: { createdAt: "desc" }, take: 5, select: { id: true, sequenceNo: true, status: true, createdAt: true } }),
    ]);

    const renewalsAmount = renewals.reduce((s, r) => s + this.num(r.totalPremium), 0);

    return {
      kpis: {
        expiring,
        pending: pendingRequests + pendingPolicies,
        renewalsCount: renewals.length,
        renewalsAmount,
        commissions: this.num(commissionAgg._sum.amount),
      },
      renewals: renewals.map((r) => ({ id: r.id, sequenceNo: r.sequenceNo, insurerName: r.insurerName, amount: this.num(r.totalPremium), endDate: r.endDate })),
      recentActivity: [
        ...recentPolicies.map((p) => ({ kind: "policy", ref: p.sequenceNo, amount: this.num(p.totalPremium), at: p.createdAt })),
        ...recentClaims.map((c) => ({ kind: "claim", ref: c.sequenceNo, status: c.status, at: c.createdAt })),
      ].sort((a, b) => +new Date(b.at) - +new Date(a.at)).slice(0, 6),
    };
  }

  /** تقرير العمولات: ملخّص (متوقّع/مستلم/مستحقّ/فرق) + الصفوف. */
  async commissions() {
    const rows = await this.prisma.commission.findMany({
      orderBy: { createdAt: "desc" },
      select: { id: true, policyId: true, insurerName: true, clientName: true, productLine: true, rate: true, amount: true, receivedAmount: true, status: true, periodMonth: true },
    });
    const total = rows.reduce((s, r) => s + this.num(r.amount), 0);
    const received = rows.filter((r) => r.status === "received").reduce((s, r) => s + this.num(r.receivedAmount ?? r.amount), 0);
    const accrued = rows.filter((r) => r.status === "accrued").reduce((s, r) => s + this.num(r.amount), 0);
    const variance = rows.filter((r) => r.status === "variance").reduce((s, r) => s + (this.num(r.amount) - this.num(r.receivedAmount)), 0);
    const receivedPct = total > 0 ? Math.round((received / total) * 100) : 0;
    return { summary: { total, received, accrued, variance, receivedPct }, rows };
  }

  /** تحليلات الإنتاج: إجمالي القسط، حسب الفرع/الشركة، نسبة تحويل العروض، العروض غير المتفق عليها. */
  async production() {
    const [premiumAgg, policyCount, byLine, byInsurer, requestsByStatus] = await Promise.all([
      this.prisma.policy.aggregate({ where: { status: "ISSUED" }, _sum: { premium: true, vat: true, totalPremium: true, commissionAmount: true } }),
      this.prisma.policy.count({ where: { status: "ISSUED" } }),
      this.prisma.policy.groupBy({ by: ["productLineCode"], where: { status: "ISSUED" }, _sum: { totalPremium: true }, _count: true }),
      this.prisma.policy.groupBy({ by: ["insurerName"], where: { status: "ISSUED" }, _sum: { totalPremium: true }, _count: true }),
      this.prisma.policyRequest.groupBy({ by: ["status"], _count: true }),
    ]);

    const statusMap = Object.fromEntries(requestsByStatus.map((r) => [r.status, r._count]));
    const awarded = (statusMap.AWARDED ?? 0) + (statusMap.ISSUED ?? 0) + (statusMap.APPROVED ?? 0);
    const totalReq = requestsByStatus.reduce((s, r) => s + r._count, 0);
    const nonAwarded = (statusMap.QUOTING ?? 0) + (statusMap.DRAFT ?? 0);

    return {
      totalGwp: this.num(premiumAgg._sum.totalPremium),
      netPremium: this.num(premiumAgg._sum.premium),
      vat: this.num(premiumAgg._sum.vat),
      commission: this.num(premiumAgg._sum.commissionAmount),
      policyCount,
      conversionRate: totalReq > 0 ? Math.round((awarded / totalReq) * 100) : 0,
      nonAwardedQuotes: nonAwarded,
      byLine: byLine.map((l) => ({ line: l.productLineCode ?? "—", premium: this.num(l._sum.totalPremium), count: l._count })).sort((a, b) => b.premium - a.premium),
      byInsurer: byInsurer.map((i) => ({ insurer: i.insurerName ?? "—", premium: this.num(i._sum.totalPremium), count: i._count })).sort((a, b) => b.premium - a.premium),
    };
  }

  /** تحليلات المطالبات: حسب الحالة، الإجمالي المطالَب/المُسوّى، نسبة الخسارة التقريبية. */
  async claims() {
    const [byStatus, agg, premiumAgg] = await Promise.all([
      this.prisma.claim.groupBy({ by: ["status"], _count: true }),
      this.prisma.claim.aggregate({ _sum: { claimedAmount: true, settledAmount: true } }),
      this.prisma.policy.aggregate({ where: { status: "ISSUED" }, _sum: { premium: true } }),
    ]);
    const claimed = this.num(agg._sum.claimedAmount);
    const settled = this.num(agg._sum.settledAmount);
    const netPremium = this.num(premiumAgg._sum.premium);
    return {
      byStatus: byStatus.map((s) => ({ status: s.status, count: s._count })),
      totalClaimed: claimed,
      totalSettled: settled,
      lossRatio: netPremium > 0 ? Math.round((settled / netPremium) * 1000) / 10 : 0,
    };
  }

  /** تقرير هيئة التأمين — تجميعات قياسية (إجمالي القسط المكتتب، العمولات، المطالبات، حسب فئة المنتج). */
  async regulatory() {
    const [gwp, commission, claims, byClass] = await Promise.all([
      this.prisma.policy.aggregate({ where: { status: "ISSUED" }, _sum: { premium: true, vat: true, totalPremium: true } }),
      this.prisma.commission.aggregate({ _sum: { amount: true } }),
      this.prisma.claim.aggregate({ _sum: { claimedAmount: true, settledAmount: true }, _count: true }),
      this.prisma.policy.groupBy({ by: ["productLineCode"], where: { status: "ISSUED" }, _sum: { totalPremium: true }, _count: true }),
    ]);
    return {
      grossWrittenPremium: this.num(gwp._sum.totalPremium),
      netPremium: this.num(gwp._sum.premium),
      vat: this.num(gwp._sum.vat),
      brokerageCommission: this.num(commission._sum.amount),
      claimsCount: claims._count,
      claimsSettled: this.num(claims._sum.settledAmount),
      byProductLine: byClass.map((c) => ({ line: c.productLineCode ?? "—", premium: this.num(c._sum.totalPremium), count: c._count })),
    };
  }

  /**
   * **كشف المؤمِّن الدوري (Bordereau)** (§6.3) — وثائق مؤمِّن مُصدَرة خلال فترة، بصافي التوريد
   * (الإجمالي − عمولة الوسيط). أساس تسوية الوسيط مع المؤمِّن وكشوف التقديم التنظيمي الدورية.
   */
  async bordereau(insurer?: string, from?: string, to?: string) {
    const r2 = (n: number) => Math.round(n * 100) / 100;
    const fromD = from ? new Date(from) : null;
    const toD = to ? new Date(`${to}T23:59:59.999Z`) : null;
    const where = {
      status: "ISSUED" as const,
      ...(insurer ? { insurerName: insurer } : {}),
      ...(fromD || toD ? { createdAt: { ...(fromD ? { gte: fromD } : {}), ...(toD ? { lte: toD } : {}) } } : {}),
    };
    const policies = await this.prisma.policy.findMany({
      where,
      orderBy: { createdAt: "asc" },
      select: { sequenceNo: true, clientId: true, insurerName: true, productLineCode: true, premium: true, vat: true, totalPremium: true, commissionAmount: true, startDate: true, endDate: true },
    });
    const clientIds = [...new Set(policies.map((p) => p.clientId).filter((x): x is string => !!x))];
    const clients = clientIds.length ? await this.prisma.client.findMany({ where: { id: { in: clientIds } }, select: { id: true, name: true } }) : [];
    const nameOf = Object.fromEntries(clients.map((c) => [c.id, c.name]));
    const rows = policies.map((p) => {
      const net = this.num(p.premium), vat = this.num(p.vat);
      const gross = this.num(p.totalPremium) || r2(net + vat);
      const commission = this.num(p.commissionAmount);
      return { sequenceNo: p.sequenceNo, clientName: p.clientId ? (nameOf[p.clientId] ?? "—") : "—", productLine: p.productLineCode, insurerName: p.insurerName, startDate: p.startDate, endDate: p.endDate, netPremium: net, vat, gross, commission, netToInsurer: r2(gross - commission) };
    });
    const sum = (f: (r: (typeof rows)[number]) => number) => r2(rows.reduce((s, x) => s + f(x), 0));
    const insurersGroup = await this.prisma.policy.groupBy({ by: ["insurerName"], where: { status: "ISSUED" }, _count: true });
    return {
      insurer: insurer ?? null, from: from ?? null, to: to ?? null,
      insurers: insurersGroup.map((g) => ({ name: g.insurerName ?? "—", count: g._count })).sort((a, b) => b.count - a.count),
      rows,
      totals: { count: rows.length, netPremium: sum((r) => r.netPremium), vat: sum((r) => r.vat), gross: sum((r) => r.gross), commission: sum((r) => r.commission), netToInsurer: sum((r) => r.netToInsurer) },
    };
  }

  /**
   * **العائد التنظيمي الدوري (SAMA/هيئة التأمين)** — تقرير الوسيط المرحلي القياسي لفترة محدّدة.
   * أقسام: (١) الأعمال المنتَجة بحسب فرع التأمين · (٢) دخل الوساطة بحسب المؤمِّن + الحصّة السوقية ·
   * (٣) المطالبات بحسب الفرع (عدد/مطالَب/مُسوّى/معدّل الخسارة). القسط المكتتب الإجمالي أساس النسب.
   * افتراضيًا يشمل كل الفترات (بلا from/to)؛ يُقيَّد بالفترة عند تمريرها (رُبع/سنة تنظيمية).
   */
  async samaReturn(from?: string, to?: string) {
    const r2 = (n: number) => Math.round(n * 100) / 100;
    const fromD = from ? new Date(from) : null;
    const toD = to ? new Date(`${to}T23:59:59.999Z`) : null;
    const period = fromD || toD ? { createdAt: { ...(fromD ? { gte: fromD } : {}), ...(toD ? { lte: toD } : {}) } } : {};

    const [issued, claims] = await Promise.all([
      this.prisma.policy.findMany({
        where: { status: "ISSUED", ...period },
        select: { productLineCode: true, insurerName: true, premium: true, vat: true, totalPremium: true, commissionAmount: true },
      }),
      this.prisma.claim.findMany({
        where: period,
        select: { policyId: true, claimedAmount: true, settledAmount: true, status: true },
      }),
    ]);

    // خريطة الوثيقة ⇐ الفرع (لتصنيف المطالبات بحسب فرع التأمين)
    const claimPolicyIds = [...new Set(claims.map((c) => c.policyId).filter((x): x is string => !!x))];
    const claimPolicies = claimPolicyIds.length
      ? await this.prisma.policy.findMany({ where: { id: { in: claimPolicyIds } }, select: { id: true, productLineCode: true } })
      : [];
    const lineOfPolicy = Object.fromEntries(claimPolicies.map((p) => [p.id, p.productLineCode ?? "—"]));

    // (١) الأعمال المنتَجة بحسب الفرع
    const lines = new Map<string, { line: string; count: number; gwp: number; net: number; vat: number; commission: number; claimsCount: number; claimsSettled: number }>();
    const bump = (line: string) => {
      const k = line || "—";
      if (!lines.has(k)) lines.set(k, { line: k, count: 0, gwp: 0, net: 0, vat: 0, commission: 0, claimsCount: 0, claimsSettled: 0 });
      return lines.get(k)!;
    };
    for (const p of issued) {
      const row = bump(p.productLineCode ?? "—");
      row.count += 1;
      row.net += this.num(p.premium);
      row.vat += this.num(p.vat);
      row.gwp += this.num(p.totalPremium) || r2(this.num(p.premium) + this.num(p.vat));
      row.commission += this.num(p.commissionAmount);
    }
    for (const c of claims) {
      const line = c.policyId ? (lineOfPolicy[c.policyId] ?? "—") : "—";
      const row = bump(line);
      row.claimsCount += 1;
      row.claimsSettled += this.num(c.settledAmount);
    }
    const byLine = [...lines.values()].map((r) => ({
      ...r, gwp: r2(r.gwp), net: r2(r.net), vat: r2(r.vat), commission: r2(r.commission), claimsSettled: r2(r.claimsSettled),
      lossRatio: r.net > 0 ? Math.round((r.claimsSettled / r.net) * 1000) / 10 : 0,
    })).sort((a, b) => b.gwp - a.gwp);

    // (٢) دخل الوساطة والتوزيع بحسب المؤمِّن + الحصّة السوقية
    const insurers = new Map<string, { insurer: string; count: number; gwp: number; net: number; commission: number }>();
    for (const p of issued) {
      const k = p.insurerName ?? "—";
      if (!insurers.has(k)) insurers.set(k, { insurer: k, count: 0, gwp: 0, net: 0, commission: 0 });
      const row = insurers.get(k)!;
      row.count += 1;
      row.net += this.num(p.premium);
      row.gwp += this.num(p.totalPremium) || r2(this.num(p.premium) + this.num(p.vat));
      row.commission += this.num(p.commissionAmount);
    }
    const gwpTotal = r2([...insurers.values()].reduce((s, x) => s + x.gwp, 0));
    const byInsurer = [...insurers.values()].map((r) => ({
      ...r, gwp: r2(r.gwp), net: r2(r.net), commission: r2(r.commission),
      share: gwpTotal > 0 ? Math.round((r.gwp / gwpTotal) * 1000) / 10 : 0,
    })).sort((a, b) => b.gwp - a.gwp);

    // إجماليات التقرير
    const sum = (f: (r: (typeof byLine)[number]) => number) => r2(byLine.reduce((s, x) => s + f(x), 0));
    const claimsClaimed = r2(claims.reduce((s, c) => s + this.num(c.claimedAmount), 0));
    const claimsSettled = r2(claims.reduce((s, c) => s + this.num(c.settledAmount), 0));
    const netTotal = sum((r) => r.net);
    return {
      period: { from: from ?? null, to: to ?? null },
      totals: {
        policies: issued.length,
        grossWrittenPremium: gwpTotal,
        netPremium: netTotal,
        vat: sum((r) => r.vat),
        brokerageCommission: sum((r) => r.commission),
        claimsCount: claims.length,
        claimsClaimed,
        claimsSettled,
        lossRatio: netTotal > 0 ? Math.round((claimsSettled / netTotal) * 1000) / 10 : 0,
      },
      byLine,
      byInsurer,
    };
  }

  /** بناء CSV مع BOM (UTF-8) لدعم العربية في Excel. الفواصل بالإنجليزية، التهريب قياسي. */
  private csv(headers: string[], rows: (string | number | null)[][]): string {
    const esc = (v: string | number | null) => {
      const s = v == null ? "" : String(v);
      return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [headers.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))];
    return "﻿" + lines.join("\r\n");
  }

  /**
   * تصدير تقرير جدولي إلى CSV (§7.1) — bordereau/commissions/receivables.
   * تُصيَّر البيانات نفسها المعروضة في الواجهة كملفّ قابل للفتح في Excel (بترميز عربي سليم).
   */
  async exportCsv(key: string, params: { insurer?: string; from?: string; to?: string } = {}): Promise<{ filename: string; csv: string }> {
    const d = (x: string | Date | null) => (x ? new Date(x).toISOString().slice(0, 10) : "");
    if (key === "bordereau") {
      const b = await this.bordereau(params.insurer, params.from, params.to);
      const headers = ["رقم الوثيقة", "العميل", "الفرع", "المؤمِّن", "بداية", "نهاية", "القسط الصافي", "ض.ق.م", "الإجمالي", "العمولة", "الصافي للمؤمِّن"];
      const rows: (string | number | null)[][] = b.rows.map((r) => [r.sequenceNo, r.clientName, r.productLine ?? "", r.insurerName ?? "", d(r.startDate), d(r.endDate), r.netPremium, r.vat, r.gross, r.commission, r.netToInsurer]);
      rows.push(["الإجمالي", "", "", "", "", "", b.totals.netPremium, b.totals.vat, b.totals.gross, b.totals.commission, b.totals.netToInsurer]);
      return { filename: `bordereau-${params.from ?? "all"}.csv`, csv: this.csv(headers, rows) };
    }
    if (key === "commissions") {
      const c = await this.commissions();
      const headers = ["المؤمِّن", "العميل", "الفرع", "النسبة%", "العمولة", "المستلَم", "الحالة", "الشهر"];
      const rows = c.rows.map((r) => [r.insurerName, r.clientName, r.productLine, this.num(r.rate), this.num(r.amount), this.num(r.receivedAmount), r.status, r.periodMonth]);
      return { filename: "commissions.csv", csv: this.csv(headers, rows) };
    }
    if (key === "sama") {
      const s = await this.samaReturn(params.from, params.to);
      const headers = ["فرع التأمين", "عدد الوثائق", "القسط الإجمالي", "القسط الصافي", "ض.ق.م", "عمولة الوساطة", "عدد المطالبات", "المطالبات المُسوّاة", "معدّل الخسارة%"];
      const rows: (string | number | null)[][] = s.byLine.map((r) => [r.line, r.count, r.gwp, r.net, r.vat, r.commission, r.claimsCount, r.claimsSettled, r.lossRatio]);
      rows.push(["الإجمالي", s.totals.policies, s.totals.grossWrittenPremium, s.totals.netPremium, s.totals.vat, s.totals.brokerageCommission, s.totals.claimsCount, s.totals.claimsSettled, s.totals.lossRatio]);
      rows.push([]);
      rows.push(["المؤمِّن", "عدد الوثائق", "القسط الإجمالي", "القسط الصافي", "عمولة الوساطة", "الحصّة%"]);
      for (const r of s.byInsurer) rows.push([r.insurer, r.count, r.gwp, r.net, r.commission, r.share]);
      const period = params.from || params.to ? `${params.from ?? ""}_${params.to ?? ""}` : "all";
      return { filename: `sama-return-${period}.csv`, csv: this.csv(headers, rows) };
    }
    throw new BadRequestException("تقرير غير قابل للتصدير");
  }

  /** كتالوج التقارير الـ13 (BLUEPRINT §3.8 + العائد التنظيمي الدوري) — وصفية للواجهة. */
  catalog() {
    return [
      { key: "conversion", name: "تحويل العروض إلى وثائق", category: "production" },
      { key: "gwp", name: "إجمالي القسط المكتتب", category: "production" },
      { key: "non_awarded", name: "العروض غير المتفق عليها", category: "production" },
      { key: "by_line", name: "الإنتاج حسب فرع التأمين", category: "production" },
      { key: "by_insurer", name: "الإنتاج حسب شركة التأمين", category: "production" },
      { key: "commissions", name: "تحليل العمولات وتسويتها", category: "finance" },
      { key: "receivables", name: "الذمم المدينة (المستحقّ على العملاء)", category: "finance" },
      { key: "claims_status", name: "المطالبات حسب الحالة", category: "claims" },
      { key: "loss_ratio", name: "نسبة الخسارة (Loss Ratio)", category: "claims" },
      { key: "renewals", name: "الوثائق المستحقّة للتجديد", category: "production" },
      { key: "risk_analysis", name: "تحليل المخاطر والتوصيات", category: "compliance" },
      { key: "regulatory", name: "تقرير هيئة التأمين الموحّد", category: "regulatory" },
      { key: "sama", name: "العائد التنظيمي الدوري (SAMA/هيئة التأمين)", category: "regulatory" },
    ];
  }
}
