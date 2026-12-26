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
    !Array.isArray(group.members) ||
    group.members.length !== batch.recipients.length ||
    !group.members.every(member => batch.recipients.some(person => person.studentId === member.studentId))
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
        if (!receipt.saved || receipt.file?.id !== person.uploadId)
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
  if (receipt.id !== batch.id || receipt.saved !== true || receipt.recipients?.length !== batch.recipients.length)
    throw new Error('The group send could not be confirmed. Retry the same draft.');
  return receipt;
}
