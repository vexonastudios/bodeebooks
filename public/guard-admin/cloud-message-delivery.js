// Membership is a set. A count alone cannot distinguish a duplicated or wrong child.
function sameAudience(expected, actual) {
  if (!Array.isArray(actual) || actual.length !== expected.length) return false;
  const ids = new Set(actual.map(person => typeof person === 'string' ? person : person?.studentId));
  return ids.size === expected.length && expected.every(person => ids.has(person.studentId));
}

export function confirmsPost(draft, row) {
  if (!draft?.posted || row.sender !== 'parent' || row.id !== draft.id || row.body !== draft.body) return false;
  // The family page may display any one of the private copies.
  const files = draft.recipients || [draft];
  return files.some(person => (person.fileId || null) === (row.attachment?.id || null));
}

export async function deliverPrivateMessage(message, studentId, request) {
  if (message.attachment && !message.fileId) {
    const upload = await request('upload-file', { ...message.attachment, studentId });
    if (!upload.saved || upload.file?.id !== message.attachment.id ||
        (upload.file.studentId && upload.file.studentId !== studentId))
      throw new Error('The attachment upload could not be confirmed.');
    message.fileId = message.attachment.id;
  }
  const { id, body, fileId } = message;
  const receipt = await request('send-message', { studentId, id, body, ...(fileId ? { fileId } : {}) });
  if (receipt.id !== id || receipt.studentId !== studentId || receipt.saved !== true)
    throw new Error('The message receipt did not match.');
}

// Keep per-child IDs stable across partial uploads, disconnections and retries.
export function createSharedMessage(members, body, groupId) {
  if (!members.length) throw new Error('Choose at least one child.');
  return {
    id: crypto.randomUUID(),
    groupId,
    body,
    recipients: members.map(student => ({
      studentId: student.studentId,
      name: student.name,
      id: crypto.randomUUID(),
      uploadId: crypto.randomUUID(),
    })),
  };
}

export async function createRecipientGroup(batch, request) {
  const created = await request('create-message-group', {
    id: batch.groupId,
    studentIds: batch.recipients.map(person => person.studentId),
  });
  const group = created.group;
  if (
    !group?.id ||
    !sameAudience(batch.recipients, group.members)
  )
    throw new Error('The group could not be confirmed.');
  return group;
}

export async function deliverSharedMessage(batch, request) {
  if (batch.attachment) {
    // Files remain child-scoped; prepare at most three in parallel before publishing the post.
    let next = 0;
    const upload = async () => {
      while (next < batch.recipients.length) {
        const person = batch.recipients[next++];
        if (person.fileId) continue;
        const receipt = await request('upload-file', {
          ...batch.attachment,
          id: person.uploadId,
          studentId: person.studentId,
        });
        if (!receipt.saved || receipt.file?.id !== person.uploadId ||
            (receipt.file.studentId && receipt.file.studentId !== person.studentId))
          throw new Error('Attachment confirmation was interrupted. Retry keeps your draft.');
        person.fileId = person.uploadId;
      }
    };
    const uploads = await Promise.allSettled(Array.from({ length: Math.min(3, batch.recipients.length) }, upload));
    const failure = uploads.find(result => result.status === 'rejected');
    if (failure) throw failure.reason;
  }
  const receipt = await request('send-shared-message', {
    familyThreadId: batch.id,
    groupId: batch.groupId,
    body: batch.body,
    recipients: batch.recipients.map(person => ({
      studentId: person.studentId,
      id: person.id,
      ...(person.fileId ? { fileId: person.fileId } : {}),
    })),
  });
  if (receipt.id !== batch.id || receipt.saved !== true || !sameAudience(batch.recipients, receipt.recipients))
    throw new Error('The group send could not be confirmed. Retry the same draft.');
  return receipt;
}
