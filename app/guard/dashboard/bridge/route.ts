import { gameTimeChanged } from "../../../../shared/family-events.js";
import { auth } from "@clerk/nextjs/server";
import { cloudApi, CloudApiError } from "../cloud-api";
import { notificationResponse } from "../notification-cookie";

const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const response = (body: unknown, status = 200) => Response.json(body, { status, headers });
function failure(error: unknown) {
  return response({ error: error instanceof CloudApiError ? error.message : "The cloud service could not be reached. Your current installation is unchanged." }, error instanceof CloudApiError ? error.status : 503);
}
export async function GET() {
  if (!(await auth()).isAuthenticated) return response({ error: "Please sign in again." }, 401);
  try { return response(await cloudApi()); } catch (error) { return failure(error); }
}
async function readBoundedJson(request: Request, maximum = 96000): Promise<Record<string, unknown>> {
  const reader = request.body?.getReader();
  if (!reader) throw new Error("invalid_json");
  let total = 0;
  const chunks: Uint8Array[] = [];
  try {
    for (;;) {
      const next = await reader.read();
      if (next.done) break;
      total += next.value.length;
      if (total > maximum) { await reader.cancel(); throw new Error("body_too_large"); }
      chunks.push(next.value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  const value = JSON.parse(new TextDecoder().decode(bytes));
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("invalid_json");
  return value;
}
export async function POST(request: Request) {
  return handleDashboardPost(request);
}
async function handleDashboardPost(request: Request, uploadOnly = false) {
  // Cookie-authenticated mutations must originate from this website. Never
  // accept submitted paths, household IDs, tokens, or LAN keys as authority.
  if (request.headers.get("origin") !== new URL(request.url).origin || request.headers.get("sec-fetch-site") === "cross-site") return response({ error: "Open this dashboard on BodeeBooks to make changes." }, 403);
  const parent = await auth();
  if (!parent.isAuthenticated) return response({ error: "Please sign in again." }, 401);
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") return response({ error: "Send a JSON dashboard request." }, 415);
  let input: Record<string, unknown>;
  try { input = await readBoundedJson(request, uploadOnly ? 3 * 1024 * 1024 : 96000); }
  catch (error) { return response({ error: "The dashboard request is invalid or too large." }, error instanceof Error && error.message === "body_too_large" ? 413 : 400); }
  let path: string;
  let method: string;
  let body: unknown;
  if (uploadOnly !== (input.action === "upload-file")) return response({ error: "Use the designated file upload endpoint." }, 400);
    switch (input.action) {
    case "student-preview":
      if (typeof input.studentId !== "string" || !uuid.test(input.studentId)) return response({ error: "Choose a child from your family." }, 400);
      path = "/student-preview"; method = "POST"; body = { studentId: input.studentId }; break;
    case "phone-notifications": path = "/notifications"; method = "POST"; body = { operation: input.operation, subscription: input.subscription, accountUserId: input.accountUserId, deviceId: input.deviceId, viewId: input.viewId, label: input.label, studentId: input.studentId, messageId: input.messageId, messagePreview: input.messagePreview, enabled: input.enabled }; break;
    case "approved-apps": {
      const approving = input.operation === "approve" && input.approved === true;
      const review = input.reviewBuild === "antigravity-ide-2.10.0-x64" || input.reviewBuild === "parent-exe-v1";
      let accessSchedule;
      if (approving && input.accessSchedule !== undefined) {
        const plan = input.accessSchedule;
        if (plan === null) accessSchedule = null;
        else {
          if (typeof plan !== "object" || Array.isArray(plan)) return response({ error: "Choose an app schedule." }, 400);
          const { days, start, end, afterSchool } = plan as Record<string, unknown>;
          if (!Array.isArray(days) || days.length > 7 || !days.every(Number.isInteger) ||
              (start !== null && typeof start !== "string") || (end !== null && typeof end !== "string") ||
              typeof afterSchool !== "boolean") return response({ error: "Choose the days and hours for this app." }, 400);
          accessSchedule = { days, start, end, afterSchool };
        }
      }
      path = "/apps"; method = "POST";
      body = { action: input.operation, id: input.id, deviceId: input.deviceId, studentId: input.studentId,
        sha256: input.sha256, revision: input.revision, approved: input.approved, accessSchedule,
        ...(approving && review ? { reviewBuild: input.reviewBuild } : {}) };
      break;
    }
    case "push-ticket": path = "/push-ticket"; method = "POST"; body = {}; break;
    case "media": path="/media"; method="POST"; body={path:input.path,method:input.method,body:input.body,requestId:input.requestId,ifNoneMatch:input.ifNoneMatch}; break;
    case "white-noise":
      if (!["list", "enabled", "begin", "finish", "preview", "remove"].includes(String(input.operation))) return response({ error: "Choose a White Noise action." }, 400);
      path = "/white-noise"; method = "POST";
      body = { action: input.operation, studentId: input.studentId, enabled: input.enabled, id: input.id, title: input.title, scope: input.scope, size: input.size, sha256: input.sha256 }; break;
    case "find-school-sites":
      if (typeof input.query !== "string" || input.query.trim().length < 2 || input.query.length > 100) return response({ error: "Enter a school or curriculum name (2–100 characters)." }, 400);
      path = "/setup/school-search"; method = "POST"; body = { query: input.query }; break;
    case "setup-school": {
      if (typeof input.studentId !== "string" || !uuid.test(input.studentId)) return response({ error: "Choose a child from your family." }, 400);
      path = `/students/${encodeURIComponent(input.studentId)}/school`; method = "POST";
      if (Object.hasOwn(input, "allowLessonSpeed") && typeof input.allowLessonSpeed !== "boolean")
        return response({ error: "Choose whether this child can adjust lesson speed." }, 400);
      body = { provider: input.provider, title: input.title, url: input.url, revision: input.revision, operation: input.operation, subjectId: input.subjectId,
        allowLessonSpeed: input.allowLessonSpeed }; break;
    }
    case "set-parent-password": path = "/parent-password"; method = "POST"; body = { password: input.password }; break;
    case "list-school": path = "/school/list"; method = "POST"; body = { studentId: input.studentId, date: input.date }; break;
    case "review-school": path = "/school/review"; method = "POST"; body = { id: input.id, studentId: input.studentId, subjectId: input.subjectId, date: input.date,
      revision: input.revision, rulesRevision: input.rulesRevision, completed: input.completed, parentNotes: input.parentNotes }; break;
    case "attendance-list": path = "/attendance/list"; method = "POST"; body = { date: input.date }; break;
    case "attendance-excuse": path = "/attendance/excuse"; method = "POST"; body = { date: input.date, studentId: input.studentId }; break;
    case "daily-plan": path = "/daily-plan"; method = "POST"; body = { studentId: input.studentId }; break;
    case "preview-family-prompt": path = "/setup/family-prompt/preview"; method = "POST"; body = {requestId:input.requestId,prompt:input.prompt}; break;
    case "confirm-family-prompt": path = "/setup/family-prompt/confirm"; method = "POST"; body = { requestId: input.requestId, confirmed: input.confirmed, rulesRevision: input.rulesRevision,
      children: Array.isArray(input.children) ? input.children.map((child: unknown) => {
        const row = child && typeof child === "object" ? child as Record<string, unknown> : {};
        return { name: row.name, grade: row.grade, provider: row.provider, schoolName: row.schoolName, url: row.url };
      }) : input.children }; break;
    case "get-setup": path = "/setup/get"; method = "POST"; body = {}; break;
    case "get-child-setup": path = "/setup/child-get"; method = "POST"; body = { studentId: input.studentId }; break;
    case "save-child-setup": path = "/setup/child-save"; method = "POST"; body = { studentId: input.studentId, revision: input.revision, familyRevision: input.familyRevision, step: input.step, completed: input.completed, features: input.features, contentChoices: input.contentChoices }; break;
    case "preview-starter": path = "/setup/preview"; method = "POST"; body = { itemId: input.itemId, size: input.size }; break;
    case "save-setup": path = "/setup/save"; method = "POST"; body = { catalogVersion: input.catalogVersion, guideVersion: input.guideVersion, revision: input.revision, step: input.step, completed: input.completed, features: input.features, contentChoices: input.contentChoices }; break;
    case "list-daily-questions": path = "/daily-questions/list"; method = "POST"; body = { studentId: input.studentId, offset: input.offset }; break;
    case "list-practice": path = "/practice/list"; method = "POST"; body = { studentId: input.studentId, module: input.module, offset: input.offset }; break;
    case "list-geography": path = "/geography/list"; method = "POST"; body = { studentId: input.studentId, offset: input.offset }; break;
    case "list-spanish": path = "/spanish/list"; method = "POST"; body = { studentId: input.studentId }; break;
    case "coloring-pending": path = "/coloring-studio/pending"; method = "POST"; body = {}; break;
    case "coloring-overview": path = "/coloring-studio/overview"; method = "POST"; body = {}; break;
    case "coloring-global-settings": path = "/coloring-studio/settings"; method = "POST"; body = { scope: "global", family_daily_limit: input.family_daily_limit, family_monthly_limit: input.family_monthly_limit, reuse_matching_pages: input.reuse_matching_pages, auto_share_with_family: input.auto_share_with_family }; break;
    case "coloring-student-settings": path = "/coloring-studio/settings"; method = "POST"; body = { scope: "student", studentId: input.studentId, enabled: input.enabled, daily_limit: input.daily_limit, custom_prompts_enabled: input.custom_prompts_enabled, allow_people: input.allow_people, require_parent_approval: input.require_parent_approval, require_image_approval: input.require_image_approval }; break;
    case "coloring-request-action": path = "/coloring-studio/action"; method = "POST"; body = { requestId: input.requestId, action: input.requestAction }; break;
    case "coloring-image": path = "/coloring-studio/image"; method = "POST"; body = { requestId: input.requestId, delivery: "url", thumbnail: input.thumbnail === true }; break;
    case "computer-command": path = "/computers/command"; method = "POST"; body = { kind: input.kind, ...(["update-queue", "update-cancel"].includes(String(input.kind)) ? {target: input.target} : {}), locked: input.locked, deviceId: input.deviceId, studentId: input.studentId, subjectId: input.subjectId, unlocked: input.unlocked, revision: input.revision, requestId: input.requestId }; break;
    case "refresh-computers": path = "/refresh"; method = "POST"; body = {}; break;
    case "chores": path = "/chores"; method = "POST"; body = {operation:input.operation,reviewedDate:input.reviewedDate,requestId:input.requestId,enabled:input.enabled,revision:input.revision,id:input.id,date:input.date,studentIds:input.studentIds,definition:input.definition,studentId:input.studentId,minutes:input.minutes,targets:input.targets,note:input.note,editScope:input.editScope}; break;
    case "connection-status": path = "/connections"; method = "GET"; body = undefined; break;
    case "screenshots-overview": path = "/screenshots/overview"; method = "POST"; body = {}; break;
    case "request-screenshot": path = "/screenshots/request"; method = "POST"; body = { studentId: input.studentId }; break;
    case "screenshot-action": path = "/screenshots/action"; method = "POST"; body = { screenshotId: input.screenshotId, action: input.screenshotAction }; break;
    case "screenshot-image": path = "/screenshots/image"; method = "POST"; body = { screenshotId: input.screenshotId, delivery: "url", thumbnail: input.thumbnail === true }; break;
    case "math-coach-overview": path = "/math-coach/overview"; method = "POST"; body = {}; break;
    case "math-coach-global-settings": path = "/math-coach/settings"; method = "POST"; body = { scope: "global", monthly_unit_limit: input.monthly_unit_limit }; break;
    case "math-coach-student-settings": path = "/math-coach/settings"; method = "POST"; body = { scope: "student", studentId: input.studentId, enabled: input.enabled, daily_question_limit: input.daily_question_limit, require_daily_approval: input.require_daily_approval }; break;
    case "math-coach-all-settings": path = "/math-coach/settings"; method = "POST"; body = { scope: "all", enabled: input.enabled, daily_question_limit: input.daily_question_limit, require_daily_approval: input.require_daily_approval }; break;
    case "math-coach-bulk-settings": path = "/math-coach/settings"; method = "POST"; body = { scope: "bulk", students: input.students }; break;
    case "math-coach-action": path = "/math-coach/action"; method = "POST"; body = { studentId: input.studentId, action: input.mathAction }; break;
    case "math-coach-transcript": path = "/math-coach/transcript"; method = "POST"; body = { studentId: input.studentId }; break;
    case "list-spelling": path = "/spelling/list"; method = "POST"; body = { studentId: input.studentId, offset: input.offset }; break;
    case "spelling-command": path = "/spelling/command"; method = "POST"; body = { studentId: input.studentId, id: input.id, kind: input.kind, revision: input.revision,
      listId: input.listId, title: input.title, weekStart: input.weekStart, testDate: input.testDate, practiceOnly: input.practiceOnly, status: input.status, words: input.words, enabled: input.enabled,
      correct: input.correct, total: input.total, missed: input.missed, note: input.note }; break;
    case "list-typing": path = "/typing/list"; method = "POST"; body = { studentId: input.studentId, offset: input.offset }; break;
    case "typing-command": path = "/typing/command"; method = "POST"; body = { studentId: input.studentId, id: input.id, kind: input.kind, revision: input.revision,
      course_enabled: input.course_enabled, voice_enabled: input.voice_enabled, daily_goal_minutes: input.daily_goal_minutes, starting_lesson_id: input.starting_lesson_id }; break;
    case "learning-challenges-read": path = "/challenges"; method = "POST"; body = { action: "read" }; break;
    case "learning-challenges-save": path = "/challenges"; method = "POST"; body = { action: "save", id: input.id, revision: input.revision, settings: input.settings }; break;
    case "list-store": path = "/store/list"; method = "POST"; body = { studentId: input.studentId, offset: input.offset }; break;
    case "store-command": path = "/store/command"; method = "POST"; body = { id: input.id, kind: input.kind, studentId: input.studentId, studentIds: input.studentIds, itemId: input.itemId, revision: input.revision, name: input.name,
      description: input.description, icon: input.icon, type: input.type, price: input.price, mediaType: input.mediaType, minutes: input.minutes, dailyLimit: input.dailyLimit,
      order: input.order, active: input.active, redemptionId: input.redemptionId, amount: input.amount, reason: input.reason, settings: input.settings }; break;
    case "list-reading": path = "/reading/list"; method = "POST"; body = { studentId: input.studentId }; break;
    case "reading-history": path = "/reading/history"; method = "POST"; body = { studentId: input.studentId, bookId: input.bookId, offset: input.offset }; break;
    case "reading-command": path = "/reading/command"; method = "POST"; body = { studentId: input.studentId, id: input.id, kind: input.kind, bookId: input.bookId, revision: input.revision,
      title: input.title, author: input.author, emoji: input.emoji, totalPages: input.totalPages, status: input.status, pages: input.pages, note: input.note,
      balance: input.balance, totalEarned: input.totalEarned }; break;
    case "assistant-welcome": path = "/assistant/welcome"; method = "POST"; body = {}; break;
    case "assistant-settings-catalog": path = "/assistant/settings/catalog"; method = "POST"; body = {}; break;
    case "assistant-settings-review": path = "/assistant/settings/review"; method = "POST"; body = { fieldId: input.fieldId, studentIds: input.studentIds, allChildren: input.allChildren, value: input.value }; break;
    case "assistant-music-approve": path = "/assistant/music/approve"; method = "POST"; body = { prompt: input.prompt, requestId: input.requestId, youtubeId: input.youtubeId, approved: input.approved }; break;
    case "assistant-game-time-approve": path = "/assistant/game-time/approve"; method = "POST"; body = { prompt: input.prompt, requestId: input.requestId, minutes: input.minutes, studentId: input.studentId, studentCount: input.studentCount, reviewFingerprint: input.reviewFingerprint, approved: input.approved }; break;
    case "assistant-settings-approve": path = "/assistant/settings/approve"; method = "POST"; body = { prompt: input.prompt, requestId: input.requestId, kind: input.kind, studentCount: input.studentCount, reviewFingerprint: input.reviewFingerprint, reviewToken: input.reviewToken, approved: input.approved }; break;
    case "assistant-ask": path = "/assistant/ask"; method = "POST"; body = { prompt: input.prompt, requestId: input.requestId, ai: input.ai, history: input.history, topicId: input.topicId, contextTab: input.contextTab, surface: input.surface, clarification: input.clarification }; break;
    case "list-learning-videos": path = "/learning-videos/list"; method = "POST"; body = { category: input.category }; break;
    case "save-learning-video": path = "/learning-videos/save"; method = "POST"; body = { id: input.id, revision: input.revision, url: input.url, title: input.title, folder: input.folder, order: input.order, active: input.active, approved: input.approved, libraryKind: input.libraryKind }; break;
    case "drivers-education-progress": path = "/drivers-education"; method = "POST"; body = {}; break;
    case "drivers-education-restart": path = "/drivers-education"; method = "POST"; body = { action: "restart", studentId: input.studentId, restartId: input.restartId, expectedAttemptId: input.expectedAttemptId }; break;
    case "game-room": path = "/games/room"; method = "POST"; body = {}; break;
    case "game-tabletop": path = "/games/tabletop"; method = "POST"; body = { operation: input.operation, role: input.role, id: input.id, roomId: input.roomId, game: input.game, move: input.move }; break;
    case "connection-status": path = "/connections"; method = "GET"; body = undefined; break;
    case "game-license": path = "/games/license"; method = "POST"; body = {
      operation: input.operation, gameKey: input.gameKey, digest: input.digest,
      accepted: input.accepted, studentIds: input.studentIds, approvals: input.approvals
    }; break;
    case "game-settings": path = "/games/settings"; method = "POST"; body = { studentId: input.studentId, revision: input.revision, settings: input.settings, expectedSettings: input.expectedSettings, windowsApproval: input.windowsApproval }; break;
    case "game-add-time": path = "/games/add-time"; method = "POST"; body = { studentId: input.studentId, minutes: input.minutes, requestId: input.requestId }; break;
    case "game-action": path = "/games/action"; method = "POST"; body = { id: input.id, action: input.gameAction, matchId: input.matchId, revision: input.revision }; break;
    case "upload-file": path = "/files/upload"; method = "POST"; body = { id: input.id, studentId: input.studentId, name: input.name, mime: input.mime, purpose: input.purpose, data: input.data, title: input.title, text: input.text }; break;
    case "recovery-backups":
      if (!["list", "settings", "restore", "download", "remove"].includes(String(input.operation))) return response({ error: "Choose a recovery action." }, 400);
      path = "/backups"; method = "POST"; body = { operation: input.operation, id: input.id, deviceId: input.deviceId, revision: input.revision, enabled: input.enabled }; break;
    case "list-files": path = "/files/list"; method = "POST"; body = { studentId: input.studentId }; break;
    case "read-file": path = "/files/read"; method = "POST"; body = { id: input.id }; break;
    case "remove-file": path = "/files/remove"; method = "POST"; body = { id: input.id }; break;
    case "review-file": path = "/files/review"; method = "POST"; body = { id: input.id, rotation: input.rotation, reviewed: input.reviewed, gradeId: input.gradeId }; break;
    case "weekly-activity": path = "/reports/weekly-time"; method = "POST"; body = { studentId: input.studentId, start: input.start, end: input.end }; break;
    case "list-grades":
    case "school-report": {
      path = input.action === "list-grades" ? "/grades/list" : "/reports/school-time";
      method = "POST";
      body = { studentId: input.studentId, subjectId: input.subjectId, start: input.start, end: input.end, before: input.before };
      break;
    }
    case "save-grade": {
      path = "/grades/save"; method = "POST";
      body = { id: input.id, revision: input.revision, studentId: input.studentId, title: input.title, course: input.course,
        date: input.date, category: input.category, scoreEarned: input.scoreEarned, scorePossible: input.scorePossible,
        childFeedback: input.childFeedback, parentNotes: input.parentNotes };
      break;
    }
    case "remove-grade": path = "/grades/remove"; method = "POST"; body = { id: input.id, revision: input.revision }; break;
    case "delete-student": {
      if (typeof input.studentId !== "string" || !uuid.test(input.studentId) || input.confirmation !== true || typeof input.expectedName !== "string" || !input.expectedName.trim() || input.expectedName.length > 100) return response({ error: "Confirm the student you want to delete." }, 400);
      path = `/students/${input.studentId}/delete`; method = "POST"; body = { confirmation: true, expectedName: input.expectedName }; break;
    }
    case "archive-student": {
      if (typeof input.studentId !== "string" || !uuid.test(input.studentId) || typeof input.archived !== "boolean") return response({ error: "Choose a child and archive or restore." }, 400);
      path = `/students/${input.studentId}/archive`; method = "POST"; body = { archived: input.archived }; break;
    }
    case "list-messages":
    case "send-message": {
      if (typeof input.studentId !== "string" || !uuid.test(input.studentId)) return response({ error: "Choose a child from your family." }, 400);
      path = input.action === "send-message" ? "/messages/send" : "/messages/list";
      method = "POST";
      body = input.action === "send-message" ? { studentId: input.studentId, id: input.id, body: input.body, fileId: input.fileId, familyThreadId: input.familyThreadId, groupId: input.groupId }
        : { studentId: input.studentId, before: input.before, receivedIds: input.receivedIds, version: input.version };
      break;
    }
    case "list-family-messages": path = "/messages/family/list"; method = "POST"; body = { before: input.before, version: input.version }; break;
    case "send-shared-message": path = "/messages/shared/send"; method = "POST"; body = { familyThreadId: input.familyThreadId, groupId: input.groupId, body: input.body, recipients: input.recipients }; break;
    case "family-message-settings": path = "/messages/family/settings"; method = "POST"; body = { childrenCanPost: input.childrenCanPost }; break;
    case "peer-message-settings": path = "/messages/peer/settings"; method = "POST"; body = { enabled: input.enabled }; break;
    case "child-peer-message-settings": path = "/messages/peer/child-settings"; method = "POST"; body = { studentId: input.studentId, enabled: input.enabled }; break;
    case "list-message-groups": path = "/messages/groups/list"; method = "POST"; body = {}; break;
    case "create-message-group": path = "/messages/groups/create"; method = "POST"; body = { id: input.id, studentIds: input.studentIds }; break;
    case "close-message-group": path = "/messages/groups/close"; method = "POST"; body = { groupId: input.groupId }; break;
    case "reopen-message-group": path = "/messages/groups/reopen"; method = "POST"; body = { groupId: input.groupId }; break;
    case "list-group-messages": path = "/messages/groups/page"; method = "POST"; body = { groupId: input.groupId, before: input.before, version: input.version }; break;
    case "react-message": {
      if (input.shared === true) {
        path = "/messages/react"; method = "POST";
        body = { shared: true, groupId: input.groupId, messageId: input.messageId, emoji: input.emoji };
        break;
      }
      if (typeof input.studentId !== "string" || !uuid.test(input.studentId)) return response({ error: "Choose a child from your family." }, 400);
      path = "/messages/react"; method = "POST";
      body = { studentId: input.studentId, messageId: input.messageId, emoji: input.emoji };
      break;
    }
    case "add-student": path = "/students"; method = "POST"; body = { name: input.name, grade: input.grade }; break;
    case "parent-exit-settings": path = "/parent-exit/settings"; method = "POST"; body = { studentId: input.studentId, showIcon: input.showIcon }; break;
    case "abeka-assessments-list": path="/abeka-assessments/list"; method="POST"; body={studentId:input.studentId,term:input.term}; break;
    case "abeka-assessments-import": return response({ error: "Use the designated assessment import endpoint." }, 400);
    case "abeka-assessments-review": path="/abeka-assessments/review"; method="POST"; body={studentId:input.studentId,term:input.term,key:input.key,lastSeen:input.lastSeen,decision:input.decision,confirmation:input.confirmation}; break;
    case "quizlet-review-list": path = "/quizlet-review/list"; method = "POST"; body = { studentId: input.studentId, offset: input.offset }; break;
    case "quizlet-review-settings": path = "/quizlet-review/settings"; method = "POST"; body = { studentId: input.studentId, enabled: input.enabled }; break;
    case "quizlet-review-clear": path = "/quizlet-review/clear"; method = "POST"; body = { studentId: input.studentId, confirmation: input.confirmation }; break;
    case "parent-exit-clear": path = "/parent-exit/clear"; method = "POST"; body = { confirmation: input.confirmation, reports: Array.isArray(input.reports) ? input.reports.map(report => ({ id: report?.id, studentId: report?.studentId, sequence: report?.sequence })) : input.reports }; break;
    case "parent-exit-review": path = "/parent-exit/review"; method = "POST"; body = { id: input.id, studentId: input.studentId, decision: input.decision, confirmation: input.confirmation }; break;
    case "edit-student": {
      if (typeof input.studentId !== "string" || !uuid.test(input.studentId)) return response({ error: "Choose a child from your family." }, 400);
      path = `/students/${input.studentId}`; method = "PATCH"; body = { name: input.name, grade: input.grade, ...(Object.hasOwn(input, "photo") ? { photo: input.photo } : {}) };
      break;
    }
    case "save-subjects": path = "/school-rules"; method = "PUT"; body = { subjects: input.subjects, schedule: input.schedule, revision: input.revision,
      ...(Object.hasOwn(input, "dailyPlanTemplate") ? { dailyPlanTemplate: input.dailyPlanTemplate } : {}) }; break;
    case "assign-student":
    case "set-school-pause":
    case "create-recovery": {
      if (typeof input.deviceId !== "string" || !uuid.test(input.deviceId)) return response({ error: "Choose a computer from your family." }, 400);
      path = `/devices/${input.deviceId}`;
      method = "PATCH";
      if (input.action === "create-recovery") { path += "/recovery"; method = "POST"; body = { password: input.password }; }
      else if (input.action === "assign-student") body = { studentId: input.studentId };
      else {
        if (typeof input.locked !== "boolean") return response({ error: "Choose pause or resume." }, 400);
        body = { locked: input.locked };
      }
      break;
    }
    default: return response({ error: "That dashboard feature is not connected to cloud yet." }, 400);
  }
  try {
    const result = await cloudApi<Record<string, unknown>>(path, { method, body: JSON.stringify(body) });
    if (path === "/notifications") return notificationResponse(result, input.operation === "unsubscribe");
    // Score only successful authenticated answers. Never accept a topic, user or
    // count from the browser, and never let measurement change the answer.
    if (path === "/assistant/ask" && !input.skipGuideCount &&
        request.headers.get("sec-gpc") !== "1" && request.headers.get("dnt") !== "1") {
      try {
        const { countMissingGuide } = await import("../../../../shared/guard-guide-demand");
        countMissingGuide(parent.userId, input.prompt, result);
      } catch { console.warn("Video topic counting unavailable."); }
    }
    const saved = response(result);
    if (["game-settings", "game-add-time", "assistant-game-time-approve"].includes(String(input.action)) ||
        (input.action === "computer-command" && input.kind === "game-unlock")) return gameTimeChanged(saved);
    return saved;
  }
  catch (error) { return failure(error); }
}
