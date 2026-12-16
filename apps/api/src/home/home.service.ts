import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, asc, eq, inArray, isNull, or, sql } from 'drizzle-orm';
import { schema as s, type Db } from '@fridgedoor/db';
import { buildHomeFeed, type ChildRef, type FeedItem, type HomeFeed, type MediaItem } from '@fridgedoor/shared';
import { childrenOf, type ChildInfo } from '../children';
import { FeesService } from '../fees/fees.service';
import { DB } from '../tokens';


@Injectable()
export class HomeService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(FeesService) private readonly fees: FeesService,
  ) {}

  /** Everything a parent should see on their home screen, already sorted into sections. */
  async getHome(userId: string, now: Date = new Date()): Promise<HomeFeed> {
    const children = await childrenOf(this.db, userId);
    if (children.length === 0) return buildHomeFeed([], [], now);

    const items = [
      ...(await this.postItems(userId, children)),
      ...(await this.fees.feeItems(children)),
      ...(await this.followupItems(children)),
    ];
    return buildHomeFeed(items, children.map((c) => ({ id: c.id, name: c.name })), now);
  }

  /** Marks an action post as done (or not done) for this parent. */
  async setDone(userId: string, postId: string, done: boolean): Promise<void> {
    const children = await childrenOf(this.db, userId);
    const visible = (await this.postItems(userId, children)).some((p) => p.id === postId);
    if (!visible) throw new NotFoundException('Post not found.');

    const doneAt = done ? new Date() : null;
    await this.db
      .insert(s.postStatuses)
      .values({ postId, userId, doneAt, seenAt: new Date() })
      .onConflictDoUpdate({
        target: [s.postStatuses.postId, s.postStatuses.userId],
        set: { doneAt, updatedAt: new Date() },
      });
    await this.db.insert(s.activities).values({
      actorType: 'user',
      actorUserId: userId,
      action: done ? 'marked_done' : 'unmarked_done',
      targetType: 'post',
      targetId: postId,
    });
  }

  /**
   * Records that the parent has seen these posts in the class feed, so they no
   * longer count as new. Posts the parent can't see are ignored. Returns how many
   * were recorded.
   */
  async markSeen(userId: string, postIds: string[]): Promise<number> {
    const children = await childrenOf(this.db, userId);
    const visible = new Set((await this.postItems(userId, children)).map((p) => p.id));
    const ids = [...new Set(postIds)].filter((id) => visible.has(id));
    if (ids.length === 0) return 0;

    const now = new Date();
    await this.db
      .insert(s.postStatuses)
      .values(ids.map((postId) => ({ postId, userId, seenAt: now })))
      .onConflictDoUpdate({
        target: [s.postStatuses.postId, s.postStatuses.userId],
        // Keep the first time it was seen.
        set: { seenAt: sql`coalesce(${s.postStatuses.seenAt}, excluded.seen_at)`, updatedAt: now },
      });
    await this.db.insert(s.activities).values({
      actorType: 'user',
      actorUserId: userId,
      action: 'marked_seen',
      targetType: 'post',
      details: { postIds: ids },
    });
    return ids.length;
  }

  private async postItems(userId: string, children: ChildInfo[]): Promise<FeedItem[]> {
    if (children.length === 0) return [];
    const classIds = [...new Set(children.flatMap((c) => c.classIds))];
    const schoolIds = [...new Set(children.map((c) => c.schoolId))];

    const rows = await this.db
      .select({ post: s.posts, audience: s.postAudiences, cls: s.classes })
      .from(s.postAudiences)
      .innerJoin(s.posts, eq(s.posts.id, s.postAudiences.postId))
      .leftJoin(s.classes, eq(s.classes.id, s.postAudiences.classId))
      .where(
        and(
          eq(s.posts.status, 'published'),
          inArray(s.posts.schoolId, schoolIds),
          or(
            eq(s.postAudiences.wholeSchool, true),
            classIds.length ? inArray(s.postAudiences.classId, classIds) : isNull(s.posts.id),
          ),
        ),
      );
    if (rows.length === 0) return [];

    const postIds = [...new Set(rows.map((r) => r.post.id))];
    const statuses = await this.db
      .select()
      .from(s.postStatuses)
      .where(and(eq(s.postStatuses.userId, userId), inArray(s.postStatuses.postId, postIds)));
    const authors = await this.db
      .select({ id: s.users.id, name: s.users.name })
      .from(s.users)
      .where(inArray(s.users.id, [...new Set(rows.map((r) => r.post.authorUserId))]));
    const attachments = await this.db
      .select()
      .from(s.attachments)
      .where(and(eq(s.attachments.ownerType, 'post'), inArray(s.attachments.ownerId, postIds)))
      .orderBy(asc(s.attachments.createdAt));
    const authorName = new Map(authors.map((a) => [a.id, a.name]));

    // A post can reach the parent through several audiences: merge them.
    const byPost = new Map<string, { post: typeof s.posts.$inferSelect; kids: Map<string, ChildRef>; classNames: Set<string>; wholeSchool: boolean }>();
    for (const { post, audience, cls } of rows) {
      const entry = byPost.get(post.id) ?? { post, kids: new Map(), classNames: new Set(), wholeSchool: false };
      const reached = audience.wholeSchool
        ? children.filter((c) => c.schoolId === post.schoolId)
        : children.filter((c) => audience.classId && c.classIds.includes(audience.classId));
      for (const c of reached) entry.kids.set(c.id, { id: c.id, name: c.name });
      if (audience.wholeSchool) entry.wholeSchool = true;
      if (cls) entry.classNames.add(cls.name);
      byPost.set(post.id, entry);
    }

    return [...byPost.values()].map(({ post, kids, classNames, wholeSchool }) => {
      const status = statuses.find((st) => st.postId === post.id);
      const date = post.type === 'event' ? post.startsAt : post.dueAt;
      return {
        id: post.id,
        kind: 'post',
        type: post.type,
        title: post.title,
        body: post.body,
        author: authorName.get(post.authorUserId) ?? null,
        classNames: [...classNames],
        wholeSchool,
        children: [...kids.values()],
        date: date ? date.toISOString() : null,
        urgent: post.urgent,
        done: !!status?.doneAt,
        seen: !!status?.seenAt,
        allDay: post.allDay,
        media: attachments.filter((a) => a.ownerId === post.id).map(toMediaItem),
        publishedAt: (post.publishedAt ?? post.createdAt).toISOString(),
      } satisfies FeedItem;
    });
  }

  private async followupItems(children: ChildInfo[]): Promise<FeedItem[]> {
    const rows = await this.db
      .select()
      .from(s.absenceFollowups)
      .where(and(eq(s.absenceFollowups.status, 'open'), inArray(s.absenceFollowups.studentId, children.map((c) => c.id))));
    return rows.map((f) => {
      const child = children.find((c) => c.id === f.studentId)!;
      return {
        id: f.id,
        kind: 'followup',
        type: 'action',
        title: '', // the app writes this message in the parent's language
        body: '',
        author: null,
        classNames: [],
        wholeSchool: false,
        children: [{ id: child.id, name: child.name }],
        date: null,
        urgent: true,
        done: false,
        media: [],
        publishedAt: f.createdAt.toISOString(),
      } satisfies FeedItem;
    });
  }
}

function toMediaItem(a: typeof s.attachments.$inferSelect): MediaItem {
  const kind = a.contentType.startsWith('image/') ? 'image' : a.contentType.startsWith('video/') ? 'video' : 'file';
  return {
    id: a.id,
    kind,
    filename: a.filename,
    url: publicUrl(a.storageKey),
    posterUrl: publicUrl(a.posterStorageKey),
    alt: a.altText,
    width: a.width,
    height: a.height,
    durationSeconds: a.durationSeconds,
  };
}

/**
 * Only the demo placeholders, which the web app serves itself, have an address.
 * Real files will need storage and links that check who is asking.
 */
function publicUrl(storageKey: string | null): string | null {
  return storageKey?.startsWith('demo/') ? `/${storageKey}` : null;
}
