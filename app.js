const STORAGE_KEY = 'coworking-room-tracker';

const state = {
  roomName: 'Conference Room',
  roomEmail: '',
  bookings: [],
};

const elements = {
  settingsForm: document.getElementById('settingsForm'),
  bookingForm: document.getElementById('bookingForm'),
  roomName: document.getElementById('roomName'),
  roomEmail: document.getElementById('roomEmail'),
  roomState: document.getElementById('roomState'),
  statusPanel: document.getElementById('statusPanel'),
  statusDetails: document.getElementById('statusDetails'),
  bookingCountChip: document.getElementById('bookingCountChip'),
  scheduleList: document.getElementById('scheduleList'),
  formMessage: document.getElementById('formMessage'),
  downloadIcsButton: document.getElementById('downloadIcsButton'),
  clearAllButton: document.getElementById('clearAllButton'),
  shareEmail: document.getElementById('shareEmail'),
  copyEmailButton: document.getElementById('copyEmailButton'),
  bookingTemplate: document.getElementById('bookingItemTemplate'),
};

function loadState() {
  const savedState = localStorage.getItem(STORAGE_KEY);
  if (!savedState) {
    return;
  }

  try {
    const parsed = JSON.parse(savedState);
    state.roomName = parsed.roomName || state.roomName;
    state.roomEmail = parsed.roomEmail || '';
    state.bookings = Array.isArray(parsed.bookings) ? parsed.bookings : [];
  } catch {
    state.bookings = [];
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function formatDateTime(dateString) {
  return new Intl.DateTimeFormat([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(dateString));
}

function formatDateTimeRange(start, end) {
  return `${formatDateTime(start)} → ${new Intl.DateTimeFormat([], {
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(end))}`;
}

function compareBookings(a, b) {
  return new Date(a.startTime).getTime() - new Date(b.startTime).getTime();
}

function getActiveBooking(now = new Date()) {
  return state.bookings.find((booking) => {
    const start = new Date(booking.startTime).getTime();
    const end = new Date(booking.endTime).getTime();
    const current = now.getTime();
    return current >= start && current < end;
  });
}

function syncSettingsFields() {
  elements.roomName.value = state.roomName;
  elements.roomEmail.value = state.roomEmail;
  elements.shareEmail.value = state.roomEmail;
}

function updateStatus() {
  const activeBooking = getActiveBooking();
  const todaysBookingCount = state.bookings.filter((booking) => {
    const bookingDate = new Date(booking.startTime);
    const now = new Date();
    return (
      bookingDate.getFullYear() === now.getFullYear() &&
      bookingDate.getMonth() === now.getMonth() &&
      bookingDate.getDate() === now.getDate()
    );
  }).length;

  elements.bookingCountChip.textContent = `${todaysBookingCount} booking${
    todaysBookingCount === 1 ? '' : 's'
  }`;

  if (activeBooking) {
    elements.statusPanel.classList.add('status-busy');
    elements.statusPanel.classList.remove('status-free');
    elements.roomState.textContent = 'Busy';
    elements.statusDetails.textContent = `${activeBooking.title} until ${new Intl.DateTimeFormat([], {
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(activeBooking.endTime))}`;
    return;
  }

  elements.statusPanel.classList.add('status-free');
  elements.statusPanel.classList.remove('status-busy');
  elements.roomState.textContent = 'Available';
  elements.statusDetails.textContent = 'No active booking right now.';
}

function renderBookings() {
  elements.scheduleList.innerHTML = '';

  const upcomingBookings = [...state.bookings].sort(compareBookings);

  if (!upcomingBookings.length) {
    const emptyState = document.createElement('div');
    emptyState.className = 'empty-state';
    emptyState.textContent = 'No bookings yet — add one to start tracking the room.';
    elements.scheduleList.append(emptyState);
    updateStatus();
    return;
  }

  upcomingBookings.forEach((booking) => {
    const fragment = elements.bookingTemplate.content.cloneNode(true);
    fragment.querySelector('.booking-time').textContent = formatDateTimeRange(
      booking.startTime,
      booking.endTime
    );
    fragment.querySelector('.booking-title').textContent = booking.title;
    fragment.querySelector('.booking-meta').textContent = `${booking.hostName} · ${booking.hostEmail}`;
    fragment.querySelector('.booking-notes').textContent = booking.notes || 'No notes added.';
    fragment
      .querySelector('.delete-booking')
      .addEventListener('click', () => deleteBooking(booking.id));

    elements.scheduleList.append(fragment);
  });

  updateStatus();
}

function setMessage(message, isError = false) {
  elements.formMessage.textContent = message;
  elements.formMessage.style.color = isError ? 'var(--danger)' : 'var(--success)';
}

function bookingOverlaps(startTime, endTime) {
  const proposedStart = new Date(startTime).getTime();
  const proposedEnd = new Date(endTime).getTime();

  return state.bookings.some((booking) => {
    const existingStart = new Date(booking.startTime).getTime();
    const existingEnd = new Date(booking.endTime).getTime();
    return proposedStart < existingEnd && proposedEnd > existingStart;
  });
}

function createBookingFromForm() {
  const title = document.getElementById('bookingTitle').value.trim();
  const hostName = document.getElementById('hostName').value.trim();
  const hostEmail = document.getElementById('hostEmail').value.trim();
  const startTime = document.getElementById('startTime').value;
  const endTime = document.getElementById('endTime').value;
  const notes = document.getElementById('bookingNotes').value.trim();

  if (!title || !hostName || !hostEmail || !startTime || !endTime) {
    throw new Error('Please fill in all required fields.');
  }

  if (new Date(endTime) <= new Date(startTime)) {
    throw new Error('End time must be after the start time.');
  }

  if (bookingOverlaps(startTime, endTime)) {
    throw new Error('This booking overlaps with an existing room reservation.');
  }

  return {
    id: crypto.randomUUID(),
    title,
    hostName,
    hostEmail,
    startTime,
    endTime,
    notes,
  };
}

function deleteBooking(id) {
  state.bookings = state.bookings.filter((booking) => booking.id !== id);
  saveState();
  renderBookings();
  setMessage('Booking removed.');
}

function clearAllBookings() {
  state.bookings = [];
  saveState();
  renderBookings();
  setMessage('All bookings cleared.');
}

function toICSDate(dateString) {
  return new Date(dateString).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

function escapeICS(value) {
  return value.replace(/\\/g, '\\\\').replace(/,/g, '\\,').replace(/;/g, '\\;').replace(/\n/g, '\\n');
}

function buildICS(booking) {
  const roomEmailLine = state.roomEmail
    ? `ATTENDEE;CN=${escapeICS(state.roomName)};CUTYPE=RESOURCE:mailto:${state.roomEmail}`
    : '';

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Coworking Room Tracker//EN',
    'BEGIN:VEVENT',
    `UID:${booking.id}`,
    `DTSTAMP:${toICSDate(new Date().toISOString())}`,
    `DTSTART:${toICSDate(booking.startTime)}`,
    `DTEND:${toICSDate(booking.endTime)}`,
    `SUMMARY:${escapeICS(booking.title)}`,
    `DESCRIPTION:${escapeICS(booking.notes || `Booked by ${booking.hostName} (${booking.hostEmail})`)}`,
    `ORGANIZER;CN=${escapeICS(booking.hostName)}:mailto:${booking.hostEmail}`,
    roomEmailLine,
    'END:VEVENT',
    'END:VCALENDAR',
  ]
    .filter(Boolean)
    .join('\r\n');
}

function downloadICS(booking) {
  const blob = new Blob([buildICS(booking)], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeTitle = booking.title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  link.href = url;
  link.download = `${safeTitle || 'room-booking'}.ics`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function handleSettingsSubmit(event) {
  event.preventDefault();
  state.roomName = elements.roomName.value.trim() || 'Conference Room';
  state.roomEmail = elements.roomEmail.value.trim();
  saveState();
  syncSettingsFields();
  setMessage('Room settings saved.');
}

function handleBookingSubmit(event) {
  event.preventDefault();

  try {
    const booking = createBookingFromForm();
    state.bookings.push(booking);
    state.bookings.sort(compareBookings);
    saveState();
    renderBookings();
    elements.bookingForm.reset();
    setMessage('Booking saved.');
  } catch (error) {
    setMessage(error.message, true);
  }
}

function handleDownloadICS() {
  try {
    const booking = createBookingFromForm();
    downloadICS(booking);
    setMessage('ICS invite downloaded — add or send it from your calendar app.');
  } catch (error) {
    setMessage(error.message, true);
  }
}

async function copyRoomEmail() {
  if (!state.roomEmail) {
    setMessage('Add a room email first so coworkers have something to copy.', true);
    return;
  }

  try {
    await navigator.clipboard.writeText(state.roomEmail);
    setMessage('Room email copied to clipboard.');
  } catch {
    setMessage('Clipboard copy failed — you can still select and copy the email manually.', true);
  }
}

function initialize() {
  loadState();
  syncSettingsFields();
  renderBookings();
  updateStatus();

  elements.settingsForm.addEventListener('submit', handleSettingsSubmit);
  elements.bookingForm.addEventListener('submit', handleBookingSubmit);
  elements.downloadIcsButton.addEventListener('click', handleDownloadICS);
  elements.clearAllButton.addEventListener('click', clearAllBookings);
  elements.copyEmailButton.addEventListener('click', copyRoomEmail);

  setInterval(updateStatus, 60_000);
}

initialize();
