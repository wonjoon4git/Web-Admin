import { Router } from "express";
import { db } from "@workspace/db";
import { careerVerificationRequestsTable, expertsTable } from "@workspace/db/schema";
import { eq, desc, and } from "drizzle-orm";

const router = Router();

type RowWithExpert = {
  id: number;
  expertId: number;
  businessLicenseImageUrl: string;
  status: string;
  reviewedCareerStartYear: number | null;
  rejectionReason: string | null;
  createdAt: Date;
  updatedAt: Date;
  expertName: string | null;
  expertEmail: string | null;
};

function fmt(r: RowWithExpert) {
  return {
    ...r,
    createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : r.createdAt,
    updatedAt: r.updatedAt instanceof Date ? r.updatedAt.toISOString() : r.updatedAt,
  };
}

const selectFields = {
  id: careerVerificationRequestsTable.id,
  expertId: careerVerificationRequestsTable.expertId,
  businessLicenseImageUrl: careerVerificationRequestsTable.businessLicenseImageUrl,
  status: careerVerificationRequestsTable.status,
  reviewedCareerStartYear: careerVerificationRequestsTable.reviewedCareerStartYear,
  rejectionReason: careerVerificationRequestsTable.rejectionReason,
  createdAt: careerVerificationRequestsTable.createdAt,
  updatedAt: careerVerificationRequestsTable.updatedAt,
  expertName: expertsTable.name,
  expertEmail: expertsTable.email,
} as const;

router.get("/", async (req, res) => {
  try {
    const status = req.query.status as string | undefined;
    const expertId = req.query.expertId ? Number(req.query.expertId) : undefined;

    const conditions: ReturnType<typeof eq>[] = [];
    if (status && ["pending", "approved", "rejected"].includes(status)) {
      conditions.push(eq(careerVerificationRequestsTable.status, status));
    }
    if (expertId && !isNaN(expertId)) {
      conditions.push(eq(careerVerificationRequestsTable.expertId, expertId));
    }

    let query = db
      .select(selectFields)
      .from(careerVerificationRequestsTable)
      .leftJoin(expertsTable, eq(careerVerificationRequestsTable.expertId, expertsTable.id))
      .$dynamic();

    if (conditions.length === 1) {
      query = query.where(conditions[0]);
    } else if (conditions.length > 1) {
      query = query.where(and(...conditions));
    }

    const rows = await query.orderBy(desc(careerVerificationRequestsTable.createdAt));
    return void res.json({ requests: rows.map(fmt) });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [row] = await db
      .select(selectFields)
      .from(careerVerificationRequestsTable)
      .leftJoin(expertsTable, eq(careerVerificationRequestsTable.expertId, expertsTable.id))
      .where(eq(careerVerificationRequestsTable.id, id));

    if (!row) return void res.status(404).json({ error: "신청을 찾을 수 없습니다." });
    return void res.json(fmt(row));
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

router.post("/:id/approve", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { careerStartYear } = req.body as { careerStartYear: number };
    if (!careerStartYear || isNaN(Number(careerStartYear))) {
      return void res.status(400).json({ error: "careerStartYear 필수" });
    }

    const [request] = await db
      .select()
      .from(careerVerificationRequestsTable)
      .where(eq(careerVerificationRequestsTable.id, id));

    if (!request) return void res.status(404).json({ error: "신청을 찾을 수 없습니다." });
    if (request.status !== "pending") return void res.status(400).json({ error: "대기 중인 신청만 처리할 수 있습니다." });

    const [updated] = await db
      .update(careerVerificationRequestsTable)
      .set({
        status: "approved",
        reviewedCareerStartYear: Number(careerStartYear),
        updatedAt: new Date(),
      })
      .where(eq(careerVerificationRequestsTable.id, id))
      .returning();

    await db
      .update(expertsTable)
      .set({ careerStartYear: Number(careerStartYear), updatedAt: new Date() })
      .where(eq(expertsTable.id, request.expertId));

    return void res.json({
      ...updated,
      createdAt: updated.createdAt instanceof Date ? updated.createdAt.toISOString() : updated.createdAt,
      updatedAt: updated.updatedAt instanceof Date ? updated.updatedAt.toISOString() : updated.updatedAt,
    });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

router.post("/:id/reject", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { rejectionReason } = req.body as { rejectionReason?: string };

    const [request] = await db
      .select()
      .from(careerVerificationRequestsTable)
      .where(eq(careerVerificationRequestsTable.id, id));

    if (!request) return void res.status(404).json({ error: "신청을 찾을 수 없습니다." });
    if (request.status !== "pending") return void res.status(400).json({ error: "대기 중인 신청만 처리할 수 있습니다." });

    const [updated] = await db
      .update(careerVerificationRequestsTable)
      .set({
        status: "rejected",
        rejectionReason: rejectionReason ?? null,
        updatedAt: new Date(),
      })
      .where(eq(careerVerificationRequestsTable.id, id))
      .returning();

    return void res.json({
      ...updated,
      createdAt: updated.createdAt instanceof Date ? updated.createdAt.toISOString() : updated.createdAt,
      updatedAt: updated.updatedAt instanceof Date ? updated.updatedAt.toISOString() : updated.updatedAt,
    });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

export default router;
