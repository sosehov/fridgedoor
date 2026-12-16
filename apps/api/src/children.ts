import { and, asc, eq, inArray } from 'drizzle-orm';
import { schema as s, type Db } from '@fridgedoor/db';

export interface ChildInfo {
  id: string;
  name: string;
  grade: string | null;
  schoolId: string;
  classIds: string[];
  /** This guardian may pay (and skip optional fees) for this child. */
  canPay: boolean;
}

/** The children a guardian may receive information about (`guardian_link.can_receive_info`). */
export async function childrenOf(db: Db, userId: string): Promise<ChildInfo[]> {
  const rows = await db
    .select({ student: s.students, link: s.guardianLinks })
    .from(s.guardianLinks)
    .innerJoin(s.students, eq(s.students.id, s.guardianLinks.studentId))
    .where(and(eq(s.guardianLinks.userId, userId), eq(s.guardianLinks.canReceiveInfo, true)))
    .orderBy(asc(s.students.firstName));
  if (rows.length === 0) return [];

  const enrolled = await db
    .select()
    .from(s.enrollments)
    .where(inArray(s.enrollments.studentId, rows.map((r) => r.student.id)));

  return rows.map(({ student, link }) => ({
    id: student.id,
    name: student.preferredName ?? student.firstName,
    grade: student.grade,
    schoolId: student.schoolId,
    classIds: enrolled.filter((e) => e.studentId === student.id).map((e) => e.classId),
    canPay: link.canPay,
  }));
}
