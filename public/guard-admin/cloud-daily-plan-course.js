import { make, action, paint } from './cloud-daily-plan-elements.js';
export async function showDriverProgress(endpoint, students) {
  const dialog = make('dialog', 'cloud-modal daily-plan-course-progress');
  const body = make('div', 'daily-plan-course-students'),
    notice = make('p', 'cloud-note');
  notice.setAttribute('role', 'status');
  dialog.append(
    make('h2', '', 'Driver’s Education'),
    notice,
    body,
    action('Close', 'x', () => dialog.close()),
  );
  document.body.append(dialog);
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  dialog.showModal();
  paint(dialog);
  const request = async (payload, message) => {
    const response = await fetch(endpoint, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15000),
    });
    const result = await response.json();
    if (!response.ok) throw Error(result.error || message);
    return result;
  };
  function showScores(container, progress) {
    container.append(
      make(
        'p',
        '',
        progress.completedDays +
          ' of ' +
          progress.totalDays +
          ' course days passed · Day ' +
          progress.currentDay,
      ),
    );
    container.append(make('p', '', 'Chapters passed: ' + progress.chapter + ' of ' + progress.chapters));
    for (const drive of progress.drivingResults || [])
      container.append(
        make(
          'p',
          '',
          'Day ' +
            progress.resultDay +
            ' · ' +
            drive.chapter +
            ': ' +
            drive.score +
            '% · ' +
            (drive.passed ? 'Passed' : 'Retry needed'),
        ),
      );
    if (progress.questionnaireScore != null)
      container.append(make('p', '', 'Last questionnaire: ' + progress.questionnaireScore + '%'));
  }
  function renderProgress(data) {
    body.replaceChildren();
    const byStudent = new Map((data.children || []).map((progress) => [progress.studentId, progress]));
    for (const student of students) {
      const progress = byStudent.get(student.id),
        item = make('article', 'daily-plan-card');
      item.append(make('h3', '', student.name));
      if (progress) {
        showScores(item, progress);
        item.append(make('p', '', progress.nextAction));
        if (progress.retryDriving || progress.retryQuestions)
          item.append(make('p', '', 'Review and retry needed.'));
      } else item.append(make('p', '', 'Not started'));
      const history = progress?.previousAttempts ?? [];
      if (history.length) {
        const list = make('details', 'daily-plan-course-history');
        list.append(make('summary', '', 'Previous attempts (' + history.length + ')'));
        for (const attempt of history) {
          const entry = make('section');
          entry.append(
            make(
              'h4',
              '',
              'Archived ' +
                new Date(attempt.archivedAt).toLocaleDateString() +
                ' · ' +
                (attempt.restartedBy === 'child' ? 'Child restarted' : 'Parent restarted'),
            ),
          );
          showScores(entry, attempt.summary);
          list.append(entry);
        }
        item.append(list);
      }
      if (data.courseRestartAvailable && progress?.canRestart) {
        const confirmBox = make('section', 'daily-plan-course-confirmation');
        const open = action('Start over from Day 1', 'rotate-ccw', () => {
          confirmBox.hidden = false;
          cancel.focus();
        });
        const cancel = action('Keep progress', 'x', () => {
          confirmBox.hidden = true;
          open.focus();
        });
        const restartId = crypto.randomUUID();
        const confirm = action('Yes, start over', 'rotate-ccw', async () => {
          confirm.disabled = cancel.disabled = open.disabled = true;
          notice.textContent = 'Starting a fresh attempt for ' + student.name + '…';
          try {
            const result = await request(
              {
                action: 'drivers-education-restart',
                studentId: student.id,
                restartId,
                expectedAttemptId: progress.attemptId ?? null,
              },
              'Could not restart the course.',
            );
            if (!result.restarted) throw Error('Could not confirm the restart. Refresh and try again.');
            if (dialog.open) {
              notice.textContent = student.name + ' can start at Day 1. Their previous attempt is saved.';
              item.querySelectorAll('button').forEach((button) => {
                button.disabled = true;
              });
              try {
                await loadProgress();
              } catch {
                notice.textContent += ' Close and reopen this view to refresh.';
              }
            }
          } catch (error) {
            notice.textContent = error.message;
            confirm.disabled = cancel.disabled = open.disabled = false;
          }
        });
        confirmBox.hidden = true;
        const actions = make('div', 'daily-plan-course-actions');
        actions.append(cancel, confirm);
        confirmBox.append(
          make('h4', '', 'Start ' + student.name + ' over from Day 1?'),
          make(
            'p',
            '',
            'Their current lessons and scores will clear. You can still see their synced results in Previous attempts. Their time left today stays the same.',
          ),
          actions,
        );
        item.append(open, confirmBox);
      }
      body.append(item);
    }
    paint(dialog);
  }
  async function loadProgress() {
    const data = await request({ action: 'drivers-education-progress' }, 'Could not load course progress.');
    if (dialog.open) renderProgress(data);
  }
  notice.textContent = 'Loading course progress…';
  try {
    await loadProgress();
    notice.textContent = '';
  } catch (error) {
    notice.textContent = error.message;
  }
}
