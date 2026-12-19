export const categories = ['Electrical', 'IT & network', 'Plumbing', 'Furniture', 'Other'];
export const priorities = ['Low', 'Normal', 'High', 'Urgent'];
export const statuses = ['Open', 'In progress', 'Resolved'];

export class ValidationError extends Error {
  constructor(fields) {
    super('Please review the highlighted fields.');
    this.fields = fields;
  }
}

export function createTicket(input, now = new Date()) {
  const fields = {};
  const title = text(input?.title, 'title', 100, fields, true);
  const location = text(input?.location, 'location', 100, fields, true);
  const reporter = text(input?.reporter, 'reporter', 80, fields, true);
  const description = text(input?.description, 'description', 1000, fields, true);
  if (!categories.includes(input?.category)) fields.category = 'Choose a category.';
  if (!priorities.includes(input?.priority)) fields.priority = 'Choose a priority.';
  if (Object.keys(fields).length) throw new ValidationError(fields);
  const timestamp = now.toISOString();
  return {
    title, location, reporter, description, category: input.category, priority: input.priority,
    status: 'Open', assignee: '', version: 1, createdAt: timestamp, updatedAt: timestamp,
    history: [{ at: timestamp, text: 'Request reported', note: '' }],
  };
}

export function updateTicket(ticket, input, now = new Date()) {
  const fields = {};
  const status = input?.status;
  const priority = input?.priority;
  const assignee = text(input?.assignee, 'assignee', 80, fields, status === 'In progress');
  const resolving = status === 'Resolved' && ticket.status !== 'Resolved';
  const reopening = ticket.status === 'Resolved' && status === 'Open';
  const note = text(input?.note, 'note', 500, fields, resolving || reopening);
  if (!statuses.includes(status)) fields.status = 'Choose a status.';
  if (!priorities.includes(priority)) fields.priority = 'Choose a priority.';
  if (ticket.status === 'Resolved' && status === 'In progress') fields.status = 'Reopen the request before starting work.';
  const changes = [];
  if (status !== ticket.status) changes.push(`${ticket.status} → ${status}`);
  if (priority !== ticket.priority) changes.push(`Priority: ${ticket.priority} → ${priority}`);
  if (assignee !== ticket.assignee) changes.push(assignee ? `Assigned to ${assignee}` : 'Assignment cleared');
  if (!changes.length && !note) fields.note = 'Add a note or change a field.';
  if (Object.keys(fields).length) throw new ValidationError(fields);
  const timestamp = now.toISOString();
  return { status, priority, assignee, updatedAt: timestamp,
    event: { at: timestamp, text: changes.join(' · ') || 'Note added', note } };
}

function text(value, key, max, fields, required) {
  if (value == null && !required) return '';
  if (typeof value !== 'string') { fields[key] = 'Enter text.'; return ''; }
  const trimmed = value.trim();
  if (required && !trimmed) fields[key] = 'This field is required.';
  else if (trimmed.length > max) fields[key] = `Use ${max} characters or fewer.`;
  else if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(trimmed)) fields[key] = 'Remove unsupported control characters.';
  return trimmed;
}

export function applyUpdate(ticket, change) {
  const { event, ...values } = change;
  return { ...ticket, ...values, version: ticket.version + 1, history: [...ticket.history, event] };
}
