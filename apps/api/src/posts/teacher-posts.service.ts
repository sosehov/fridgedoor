import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { schema as s, type Db } from '@fridgedoor/db';
import {
  needsDate,
  postProblems,
  schoolDateParts,
  schoolDateTime,
  type PostInput,
  type TeacherClass,
  type TeacherPost,
} from '@fridgedoor/shared';
import { DB } from '../tokens';

/** What the form sends: the post, whether to publish it, and whether the teacher said "No, publish as is" to the nudge. */
export interface SavePost extends PostInput {
  publish: boolean;
  nudgeDeclined: boolean;
}

type ClassRow = TeacherClass & { schoolId: string };

/** Teachers write typed posts for their own classes (US-04). */
@Injectable()
export class TeacherPostsService {
  constructor(@Inject(DB) private readonly db: Db) {}

  /** The classes this teacher teaches. Refused (403) for anyone who isn't a teacher. */
  async classes(userId: string): Promise<ClassRow[]> {
    const [teacher] = await this.db
      .select({ id: s.roles.id })
      .from(s.roles)
      .where(and(eq(s.roles.userId, userId), eq(s.roles.role, 'teacher')));
    if (!teacher) throw new ForbiddenException('Only teachers can do this.');

    const rows = await this.db
      .select({ id: s.classes.id, name: s.classes.name, schoolId: s.schoolYears.schoolId })
      .from(s.teachingAssignments)
      .innerJoin(s.classes, eq(s.classes.id, s.teachingAssignments.classId))
      .innerJoin(s.schoolYears, eq(s.schoolYears.id, s.classes.schoolYearId))
      .where(eq(s.teachingAssignments.userId, userId));
    // Only classes at a school where they are a teacher.
    const schools = await this.db
      .select({ schoolId: s.roles.schoolId })
      .from(s.roles)
      .where(and(eq(s.roles.userId, userId), eq(s.roles.role, 'teacher')));
    const allowed = new Set(schools.map((r) => r.schoolId));
    const unique = new Map(rows.filter((r) => allowed.has(r.schoolId)).map((r) => [r.id, r]));
    return [...unique.values()].sort((a, b) => a.name.localeCompare(b.name));
  }

  /** The teacher's own posts, drafts and published, most recently changed first. */
  async list(userId: string): Promise<TeacherPost[]> {
    await this.classes(userId); // teachers only
    const posts = await this.db
      .select()
      .from(s.posts)
      .where(and(eq(s.posts.authorUserId, userId), inArray(s.posts.status, ['draft', 'published'])))
      .orderBy(desc(s.posts.updatedAt));
    if (posts.length === 0) return [];
    const audiences = await this.db
      .select({ postId: s.postAudiences.postId, classId: s.classes.id, name: s.classes.name })
      .from(s.postAudiences)
      .innerJoin(s.classes, eq(s.classes.id, s.postAudiences.classId))
      .where(inArray(s.postAudiences.postId, posts.map((p) => p.id)));
    return posts.map((p) => toTeacherPost(p, audiences.filter((a) => a.postId === p.id)));
  }

  async create(userId: string, input: SavePost): Promise<TeacherPost> {
    const mine = await this.classes(userId);
    const schoolId = this.check(input, mine) ?? (await this.teacherSchool(userId));
    const id = await this.db.transaction(async (tx) => {
      const [post] = await tx
        .insert(s.posts)
        .values({ ...postValues(input), schoolId, authorUserId: userId })
        .returning({ id: s.posts.id });
      await saveAudience(tx, post!.id, input.classIds);
      await logActivity(tx, userId, post!.id, input.publish ? 'published' : 'drafted', input);
      return post!.id;
    });
    return this.one(userId, id);
  }

  /** Changes a draft, and publishes it if asked. Published posts can't be changed here (US-06). */
  async update(userId: string, postId: string, input: SavePost): Promise<TeacherPost> {
    const mine = await this.classes(userId);
    const [existing] = await this.db
      .select()
      .from(s.posts)
      .where(and(eq(s.posts.id, postId), eq(s.posts.authorUserId, userId)));
    // Someone else's post: answer as if it didn't exist.
    if (!existing) throw new NotFoundException('Post not found.');
    if (existing.status !== 'draft') throw new ConflictException('Only drafts can be changed for now.');
    const schoolId = this.check(input, mine) ?? existing.schoolId;

    await this.db.transaction(async (tx) => {
      await tx
        .update(s.posts)
        .set({ ...postValues(input), schoolId, updatedAt: new Date() })
        .where(eq(s.posts.id, postId));
      await tx.delete(s.postAudiences).where(eq(s.postAudiences.postId, postId));
      await saveAudience(tx, postId, input.classIds);
      await logActivity(tx, userId, postId, input.publish ? 'published' : 'edited', input);
    });
    return this.one(userId, postId);
  }

  /**
   * Checks the post against the rules and the teacher's own classes. Returns
   * the school of those classes (null when no class is chosen yet).
   */
  private check(input: SavePost, mine: ClassRow[]): string | null {
    const problems = postProblems(input, input.publish);
    if (problems.length) throw new BadRequestException({ message: 'The post is not complete.', problems });
    const chosen = input.classIds.map((id) => mine.find((c) => c.id === id));
    // One class that isn't theirs refuses the whole post: nothing is saved.
    if (chosen.some((c) => !c)) throw new ForbiddenException('You can only post to your own classes.');
    const schools = new Set(chosen.map((c) => c!.schoolId));
    if (schools.size > 1) throw new BadRequestException('Post to one school at a time.');
    return [...schools][0] ?? null;
  }

  private async teacherSchool(userId: string): Promise<string> {
    const [role] = await this.db
      .select({ schoolId: s.roles.schoolId })
      .from(s.roles)
      .where(and(eq(s.roles.userId, userId), eq(s.roles.role, 'teacher')));
    return role!.schoolId;
  }

  private async one(userId: string, postId: string): Promise<TeacherPost> {
    return (await this.list(userId)).find((p) => p.id === postId)!;
  }
}

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

function postValues(input: SavePost) {
  const now = new Date();
  const date = needsDate(input.type) ? input.date : null;
  const allDay = input.type === 'event' && input.time === null;
  return {
    type: input.type!,
    title: input.title.trim(),
    body: input.body.trim(),
    // Due at the end of the day on the school's clock.
    dueAt: input.type === 'action' && date ? schoolDateTime(date, '23:59') : null,
    startsAt: input.type === 'event' && date ? schoolDateTime(date, input.time ?? '00:00') : null,
    allDay,
    status: input.publish ? ('published' as const) : ('draft' as const),
    publishedAt: input.publish ? now : null,
  };
}

async function saveAudience(tx: Tx, postId: string, classIds: string[]) {
  if (classIds.length) await tx.insert(s.postAudiences).values([...new Set(classIds)].map((classId) => ({ postId, classId })));
}

async function logActivity(tx: Tx, userId: string, postId: string, action: string, input: SavePost) {
  await tx.insert(s.activities).values({
    actorType: 'user',
    actorUserId: userId,
    action,
    targetType: 'post',
    targetId: postId,
    details: {
      type: input.type,
      classIds: [...new Set(input.classIds)],
      ...(action === 'published' && input.nudgeDeclined ? { nudgeDeclined: true } : {}),
    },
  });
}

function toTeacherPost(p: typeof s.posts.$inferSelect, audiences: { classId: string; name: string }[]): TeacherPost {
  const when = p.type === 'event' ? p.startsAt : p.dueAt;
  const parts = when ? schoolDateParts(when) : null;
  return {
    id: p.id,
    type: p.type,
    title: p.title,
    body: p.body,
    classIds: audiences.map((a) => a.classId),
    classNames: audiences.map((a) => a.name).sort(),
    date: parts?.date ?? null,
    time: p.type === 'event' && parts && !p.allDay ? parts.time : null,
    status: p.status === 'published' ? 'published' : 'draft',
    publishedAt: p.publishedAt?.toISOString() ?? null,
    updatedAt: p.updatedAt.toISOString(),
  };
}
