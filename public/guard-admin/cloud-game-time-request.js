export const GAME_TIME_REQUEST_MESSAGE =
  "I'm out of game time. Can I have 30 more minutes of Family Games, please?";

// A request belongs to one child and one local game day. An in-flight reply
// cannot mark a new session as sent after the room has been cleared.
export function createGameTimeRequest({
  parent,
  requestExtraTime,
  getRoom,
  isActive,
  outOfTime,
  gameMessage,
  node,
  heading,
  button,
}) {
  let messaging = null,
    timeRequest = null;
  const requestStates = new Map();
  const timeNotice = node('section', '', 'cloud-game-time-notice');
  timeNotice.hidden = true;
  timeNotice.setAttribute('aria-label', 'Game time');
  const timeCopy = node('div', '', 'cloud-game-time-copy');
  const timeHeading = heading('h3', "You're out of game time", 'alarm-clock');
  const timeHelp = node('p', "You've used today's game time. Your parent can add 30 more minutes.");
  const timeStatus = node('p', '', 'cloud-game-request-status');
  timeStatus.setAttribute('role', 'status');
  const askTime = button('Ask for 30 more minutes', askForTime, false, 'message-circle');
  askTime.classList.add('btn-primary');
  timeCopy.append(timeHeading, timeHelp, timeStatus);
  timeNotice.append(timeCopy, askTime);

  function requestKey() {
    const room = getRoom();
    return room?.studentId && room?.date ? room.studentId + ':' + room.date : null;
  }
  function messageDate(value) {
    if (!value) return '';
    try {
      return new Intl.DateTimeFormat('en-CA', {
        timeZone: getRoom().timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date(value));
    } catch (_) {
      return '';
    }
  }
  function requestState() {
    const room = getRoom();
    const key = requestKey();
    if (key && messaging?.studentId === room.studentId) {
      const matches = message =>
        message.body === GAME_TIME_REQUEST_MESSAGE && messageDate(message.createdAt) === room.date;
      if (messaging.messages?.some(message => message.sender === 'child' && matches(message)))
        requestStates.set(key, 'sent');
      else if (messaging.pending?.some(matches)) requestStates.set(key, 'queued');
    }
    return requestStates.get(key);
  }
  function updateTimeNotice() {
    timeNotice.hidden = parent || !outOfTime();
    if (timeNotice.hidden) return;
    const saved = requestState(),
      sending = timeRequest?.key === requestKey();
    askTime.hidden = !requestExtraTime;
    askTime.disabled = !isActive() || sending || !!saved || !requestKey();
    askTime.textContent = sending
      ? 'Sending request…'
      : saved === 'sent'
        ? 'Request sent'
        : saved === 'queued'
          ? 'Request saved'
          : 'Ask for 30 more minutes';
    timeStatus.textContent = sending
      ? 'Sending your parent a message…'
      : saved === 'sent'
        ? 'Your parent has your request. Games stay locked until more time is available.'
        : saved === 'queued'
          ? 'Your request is saved and will send when connected. You can check it in Messages.'
          : timeRequest?.error || '';
  }
  async function askForTime() {
    const key = requestKey(),
      studentId = getRoom()?.studentId;
    if (
      !requestExtraTime ||
      parent ||
      !isActive() ||
      !outOfTime() ||
      !key ||
      timeRequest?.key === key ||
      requestState()
    )
      return;
    const attempt = { key };
    timeRequest = attempt;
    updateTimeNotice();
    try {
      const receipt = await requestExtraTime(studentId, GAME_TIME_REQUEST_MESSAGE);
      if (timeRequest !== attempt) return;
      if (!receipt?.id || receipt.queued !== true)
        throw Error('The request could not be confirmed. Check Messages before trying again.');
      requestStates.set(key, 'queued');
      timeRequest = null;
    } catch (error) {
      if (timeRequest !== attempt) return;
      timeRequest = { error: gameMessage(error) || 'The request could not be sent. Try again.' };
    }
    updateTimeNotice();
  }

  function setMessageState(value) {
    messaging = value;
    updateTimeNotice();
  }
  function clear() {
    messaging = null;
    timeRequest = null;
    requestStates.clear();
  }
  return { timeNotice, updateTimeNotice, setMessageState, clear };
}
